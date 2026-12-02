"""Proposed fresh saved CI. No model calls, legacy native overrides or result edits."""
import hashlib
import json
import math
from pathlib import Path
import re
from urllib.parse import urlencode

from current_source_smoke import STANDARD_VERIFY, PRESENTATION_FORMATTER

SHA = re.compile(r'[a-f0-9]{64}')


def _json(raw):
    def pairs(items):
        result = {}
        for key, value in items:
            assert key not in result, 'Duplicate JSON key'
            result[key] = value
        return result
    def finite(token):
        value = float(token)
        assert math.isfinite(value), 'Nonfinite JSON'
        return value
    return json.loads(raw, object_pairs_hook=pairs, parse_float=finite,
        parse_constant=lambda _: (_ for _ in ()).throw(AssertionError('Nonfinite JSON')))


def _bytes(site, ref, kind):
    assert type(ref) is dict and set(ref) == {'path', 'sha256', 'bytes'}
    assert isinstance(ref['sha256'], str) and SHA.fullmatch(ref['sha256'])
    assert type(ref['bytes']) is int and 0 < ref['bytes'] <= (24 if kind == 'wire' else 8) * 1024**2
    name = ref['path']
    assert isinstance(name, str)
    if kind == 'report':
        assert name == 'data/report-v6.json'
    elif kind == 'code':
        assert name in {'live-result-adapter.js', 'workbench-live-source.js'}
    else:
        assert name == 'data/fresh-saved-v1/' + kind + '/' + ref['sha256'] + '.json'
    path = (site / name).resolve()
    assert path.is_relative_to(site.resolve()) and path.is_file() and not (site / name).is_symlink()
    raw = path.read_bytes()
    assert len(raw) == ref['bytes'] and hashlib.sha256(raw).hexdigest() == ref['sha256'], name
    return raw


def read_publication(site, report):
    """Actual refs-only catalog, never executing JS or inferring a newer result."""
    site = Path(site).resolve()
    path = site / 'workbench-fresh-publication-catalog.js'
    if not path.exists():
        return {'enabled': False, 'entries': [], 'by_case': {}}
    raw = path.read_bytes()
    assert len(raw) <= 16384
    text = raw.decode('utf-8')
    # Accept the exact old inert two-export literal, not executable JS expressions.
    legacy = re.fullmatch(r"export const manifestRef\s*=\s*null;\s*export const reportRef\s*=\s*Object\.freeze\(\{path:'data/report-v6.json',sha256:'([a-f0-9]{64})',bytes:([1-9][0-9]*)\}\);\s*", text)
    if legacy:
        _bytes(site, {'path': 'data/report-v6.json', 'sha256': legacy[1], 'bytes': int(legacy[2])}, 'report')
        return {'enabled': False, 'entries': [], 'by_case': {}, 'catalog_sha256': hashlib.sha256(raw).hexdigest()}
    statements = text.strip().splitlines()
    assert len(statements) in {3, 4}, 'Fresh catalog requires exact three or four refs-only exports'
    refs = {}
    for statement in statements:
        match = re.fullmatch(r'export const (manifestRef|reportRef|secondaryCatalogRef|supplementaryCatalogRef)\s*=\s*(null|Object\.freeze\((.+)\));', statement)
        assert match and match[1] not in refs, 'Unexpected executable catalog content'
        refs[match[1]] = None if match[2] == 'null' else _json(match[3])
    required = {'manifestRef', 'reportRef', 'secondaryCatalogRef'}
    assert set(refs) in [required, required | {'supplementaryCatalogRef'}]
    base_raw = _bytes(site, refs['reportRef'], 'report')
    assert _json(base_raw) == report, 'Fresh catalog binds another immutable base report'
    if refs['manifestRef'] is None:
        assert refs['secondaryCatalogRef'] is None and refs.get('supplementaryCatalogRef') is None
        return {'enabled': False, 'entries': [], 'by_case': {}, 'catalog_sha256': hashlib.sha256(raw).hexdigest()}
    manifest = _json(_bytes(site, refs['manifestRef'], 'publications'))
    assert manifest['version'] in {'fresh-saved-publication/1', 'fresh-saved-publication/2', 'fresh-saved-publication/3'}
    assert manifest['status'] == 'APPROVED_COMPLETED_RESULTS' and manifest['fixture_only'] is False
    assert manifest['scope'] == 'diagnostic_demo_with_declared_limitations'
    assert manifest['no_native_or_old_grade_rewrite'] is True and manifest['benchmark_accuracy_claimed'] is False
    assert manifest['base_report_ref'] == refs['reportRef']
    secondary = refs['secondaryCatalogRef']
    assert manifest.get('secondary_catalog_ref') == secondary
    supplementary = refs.get('supplementaryCatalogRef')
    if manifest['version'] == 'fresh-saved-publication/3':
        assert len(refs) == 4 and supplementary is not None, 'V3 requires explicit supplementary catalog ref'
        assert manifest.get('supplementary_catalog_ref') == supplementary
        _bytes(site, manifest['supplementary_catalog_ref'], 'publications')
    else:
        assert supplementary is None and manifest.get('supplementary_catalog_ref') is None
        assert (manifest['version'] == 'fresh-saved-publication/2') == (secondary is not None)
    if secondary:
        _bytes(site, secondary, 'publications')
    for field in ['adapter_ref', 'receiver_ref']:
        _bytes(site, manifest[field], 'code')
    curated = {}
    if supplementary is not None:
        # Metadata/provenance parity with the hash-bound canonical /3 reader.
        # Result semantics, raw wire replay and interactive PDF/quote checks stay below.
        from datetime import date
        encoded = lambda v: json.dumps(v, ensure_ascii=True, sort_keys=True, separators=(',', ':')).encode('ascii')
        digest = lambda v: hashlib.sha256(encoded(v)).hexdigest()
        same = lambda a, b: encoded(a) == encoded(b)
        closed = lambda v, fields: type(v) is dict and set(v) == set(fields)
        case_fields = {'case_id', 'corpus', 'task', 'query', 'date', 'document_id', 'focal_marker'}
        identity = lambda c: encoded([c[k] for k in ['corpus', 'task', 'document_id', 'date', 'query', 'focal_marker']])
        policy = {'version': 'trusted-corpus-source-view/1', 'id': 'source_day_inclusive', 'date_relation': '<=',
            'cutoff_role': 'source_document_date', 'cib_source_document': 'EARLIER_OR_BOTH_ONLY',
            'cable_origin': 'WHOLE_DOCUMENT_EXCLUDED', 'cable_classification': 'CONFIDENTIAL',
            'cable_document_wide_handling_veto': True, 'later_or_secret_version_admitted': False,
            'source_dates_or_document_ids_rewritten': False}
        assert manifest['adapter_ref']['path'] == 'live-result-adapter.js'
        assert manifest['receiver_ref']['path'] == 'workbench-live-source.js'
        catalog = _json(_bytes(site, supplementary, 'publications'))
        assert closed(catalog, ['version', 'kind', 'base_report_ref', 'records', 'source_only', 'QA_answers_or_grades_exported'])
        assert catalog['version'] == 'fresh-source-curated-original-catalog/1' and catalog['kind'] == 'SOURCE_CURATED_ORIGINALS'
        assert same(catalog['base_report_ref'], refs['reportRef']) and catalog['source_only'] is True
        assert catalog['QA_answers_or_grades_exported'] is False
        assert type(catalog['records']) is list and 0 < len(catalog['records']) <= 16
        known_sha = '822babd9ca06dc3f85a9bac0dc96b395b14fcf5c8599d0d677befe06c8074ec3'
        known = _json(_bytes(site, {'path': 'data/fresh-saved-v1/publications/' + known_sha + '.json',
            'sha256': known_sha, 'bytes': 18098}, 'publications'))
        assert known['version'] == 'historical-recovery-studies-manifest/1' and known['historical_study_only'] is True
        assert known['source_cases'] == 10 and known['QA_answers_or_grades_exported'] is False
        assert type(known['cases']) is list and len(known['cases']) == 10
        excluded_ids = {r['case']['case_id'] for r in report['cases']}
        identities = {identity(r['case']) for r in report['cases']}
        historical_ids = set()
        for old in known['cases']:
            assert old['case_id'] not in historical_ids
            historical_ids.add(old['case_id'])
            origin_ref = {**old['origin_ref'], 'path': 'data/fresh-saved-v1/origins/' + old['origin_ref']['sha256'] + '.json'}
            old_case = _json(_bytes(site, origin_ref, 'origins'))['case']
            assert old_case['case_id'] == old['case_id'] and digest(old_case) == old['public_case_sha256']
            assert digest(old_case['query']) == old['query_sha256']
            identities.add(identity(old_case))
        excluded_ids.update(historical_ids)
        nullable = {'reference_answer', 'answer', 'gold', 'ground_truth', 'QA_answer', 'grade'}
        origin_fields = {'version', 'case', 'query_sha256', 'source_document_id', 'source_date', 'focal_reference',
            'reveal_available', 'QA_answer_or_grade_included', 'source_masks_replaced_or_revealed', 'postrun_provenance_only',
            'eligible_inference_evidence_added', 'recorded_public_projection_matches_case', 'complete_listed_raw_pages',
            'complete_original_document', 'earlier_masked_pages', 'pdfs', 'ambiguous_context_not_highlighted',
            'original_context_receipt_sha256', 'source_context_projection_sha256'}
        def span(text, value):
            return type(value) is dict and type(value.get('start')) is int and type(value.get('end')) is int and \
                0 <= value['start'] < value['end'] <= len(text) and text[value['start']:value['end']] == value.get('text')
        for item in catalog['records']:
            assert closed(item, ['case', 'case_sha256', 'query_sha256', 'context_ref', 'origin_ref'])
            c = item['case']
            assert closed(c, case_fields) and c['corpus'] == 'cib' and c['task'] == 'redaction'
            assert all(type(c[k]) is str and c[k] for k in case_fields)
            assert c['query'].count(c['focal_marker']) == 1 and re.fullmatch(r'\d{4}-\d{2}-\d{2}', c['date'])
            assert date.fromisoformat(c['date']).isoformat() == c['date']
            assert c['case_id'] not in excluded_ids and identity(c) not in identities
            excluded_ids.add(c['case_id']); identities.add(identity(c))
            assert item['case_sha256'] == digest(c) and item['query_sha256'] == digest(c['query'])
            context = _json(_bytes(site, item['context_ref'], 'publications'))
            assert closed(context, ['version', 'case_id', 'public_case_sha256', 'query_sha256', 'origin_ref', 'source_view_policy'])
            assert context['version'] == 'current-source-curated-original-context/1' and context['case_id'] == c['case_id']
            assert context['public_case_sha256'] == item['case_sha256'] and context['query_sha256'] == item['query_sha256']
            assert same(context['origin_ref'], item['origin_ref']) and same(context['source_view_policy'], policy)
            origin = _json(_bytes(site, item['origin_ref'], 'origins'))
            assert type(origin) is dict and set(origin) == origin_fields | (set(origin) & nullable)
            assert all(origin[k] is None for k in set(origin) & nullable)
            assert origin['version'] == 'historical-recovery-study-origin/1' and same(origin['case'], c)
            assert origin['query_sha256'] == item['query_sha256'] and origin['source_document_id'] == c['document_id'] and origin['source_date'] == c['date']
            assert origin['focal_reference'] is None and type(origin['complete_original_document']) is bool
            assert all(origin[k] is False for k in ['reveal_available', 'QA_answer_or_grade_included', 'source_masks_replaced_or_revealed', 'eligible_inference_evidence_added'])
            assert all(origin[k] is True for k in ['postrun_provenance_only', 'recorded_public_projection_matches_case', 'complete_listed_raw_pages', 'ambiguous_context_not_highlighted'])
            assert all(type(origin[k]) is str and SHA.fullmatch(origin[k]) for k in ['original_context_receipt_sha256', 'source_context_projection_sha256'])
            assert closed(origin['pdfs'], ['earlier', 'later'])
            for edition, pdf in origin['pdfs'].items():
                assert pdf['edition'] == edition and type(pdf['physical_page']) is int and type(pdf['physical_page_count']) is int
                assert 0 < pdf['physical_page'] <= pdf['physical_page_count']
                pdf_ref = pdf['ref']
                assert closed(pdf_ref, ['path', 'sha256', 'bytes']) and type(pdf_ref['sha256']) is str and SHA.fullmatch(pdf_ref['sha256'])
                assert type(pdf_ref['bytes']) is int and 0 < pdf_ref['bytes'] <= 32 * 1024**2
                assert pdf_ref['path'] == 'data/recovery-studies-v1/pdfs/' + pdf_ref['sha256'] + '.pdf'
                assert pdf['later_pdf_is_postrun_provenance_not_inference'] is True and pdf['text_projection_exported'] is (edition == 'earlier')
            pages = origin['earlier_masked_pages']
            assert type(pages) is list and 0 < len(pages) <= 32
            page_ids, physical, focal, visible = set(), set(), [], 0
            for page in pages:
                assert page['edition'] == 'earlier' and all(page[k] == c[k] for k in ['corpus', 'document_id', 'date'])
                assert type(page['canonical_page_id']) is str and page['canonical_page_id'] not in page_ids
                assert type(page['physical_page']) is int and 0 < page['physical_page'] <= origin['pdfs']['earlier']['physical_page_count']
                assert page['physical_page'] not in physical
                page_ids.add(page['canonical_page_id']); physical.add(page['physical_page'])
                text = page['text']
                assert type(text) is str and digest(text) == page['text_sha256'] and hashlib.sha256(text.encode()).hexdigest() == page['text_utf8_sha256']
                assert type(page['anchors']) is list
                for anchor in page['anchors']:
                    assert span(text, anchor) and span(c['query'], anchor['query_span'])
                    if anchor['kind'] == 'EXACT_VISIBLE_QUERY_CONTEXT':
                        assert anchor['text'] == anchor['query_span']['text']
                        visible += bool(anchor['text'].strip())
                    else:
                        assert anchor['kind'] == 'ORIGINAL_OPAQUE_FOCAL_SLOT' and re.fullmatch(r'\[\[REDACTION_SLOT:[A-Za-z0-9_:-]{1,128}\]\]', anchor['text'])
                        assert anchor['query_span']['text'] == c['focal_marker']
                        focal.append(page['physical_page'])
            assert visible > 0 and focal == [origin['pdfs']['earlier']['physical_page']]
            curated[c['case_id']] = item
    entries = manifest['entries']
    assert isinstance(entries, list) and 0 < len(entries) <= 64
    ids = [entry['case']['case_id'] for entry in entries]
    assert len(ids) == len(set(ids)) and len({e['original_case_id'] for e in entries}) == len(entries)
    for entry in entries:
        for field, kind in [('wire_ref', 'wire'), ('origin_ref', 'origins'),
            ('original_origin_ref', 'origins'), ('approval_ref', 'approvals')]:
            _bytes(site, entry[field], kind)
        assert SHA.fullmatch(entry['source_method_sha256']) and SHA.fullmatch(entry['query_sha256'])
        if entry['original_case_id'] in curated or entry['case']['case_id'] in curated:
            assert entry.get('original_catalog_kind') == 'SOURCE_CURATED_ORIGINALS'
        if entry.get('original_catalog_kind') == 'SOURCE_CURATED_ORIGINALS':
            original = curated.get(entry['original_case_id'])
            assert original is not None and entry['replacement'] is False and same(entry['case'], original['case'])
            assert entry['case_sha256'] == original['case_sha256'] and entry['query_sha256'] == original['query_sha256']
            assert same(entry['origin_ref'], original['origin_ref']) and same(entry['original_origin_ref'], original['origin_ref'])
            assert entry['original_origin_attachment_sha256'] == original['origin_ref']['sha256'] and same(entry['source_view_policy'], policy)
            assert entry['source_policy_sha256'] == digest(policy)
    return {'enabled': True, 'refs': refs, 'entries': entries, 'by_case': dict(zip(ids, entries)),
        'catalog_sha256': hashlib.sha256(raw).hexdigest(), 'manifest_sha256': refs['manifestRef']['sha256']}


def cell_matrix(report, inventory):
    base_ids = [r['case']['case_id'] for r in report['cases']]
    assert len(base_ids) == len(set(base_ids))
    fresh_ids = [e['case']['case_id'] for e in inventory['entries']]
    extras = [case_id for case_id in fresh_ids if case_id not in base_ids]
    desktop = {case_id: 'workbench-' + str(i + 1).zfill(2) for i, case_id in enumerate(base_ids)}
    desktop.update({case_id: 'fresh-workbench-extra-' + str(i + 1).zfill(2) for i, case_id in enumerate(extras)})
    mobile = {case_id: 'fresh-workbench-mobile-' + str(i + 1).zfill(2) for i, case_id in enumerate(fresh_ids)}
    historical = [e['case']['case_id'] for e in inventory['entries'] if e.get('original_catalog_kind') == 'HISTORICAL_RECOVERY_TEN']
    archives = {case_id: 'fresh-historical-archive-' + str(i + 1).zfill(2) for i, case_id in enumerate(historical)}
    return {'version': 'fresh-saved-ci-matrix/1', 'base_case_ids': base_ids, 'fresh_case_ids': fresh_ids,
        'fresh_nonbase_case_ids': extras, 'desktop_cells': desktop, 'fresh_mobile_cells': mobile,
        'historical_archive_cells': archives,
        'expected_fresh_cells': [desktop[i] for i in fresh_ids] + list(mobile.values()) +
            (['workbench-mobile'] if base_ids and base_ids[0] in fresh_ids else []),
        'expected_additional_cells': [desktop[i] for i in extras] + list(mobile.values()) + list(archives.values()),
        'required_fresh_groups': ['workbench'] + (['archive'] if archives else []),
        'base_native_transport_unchanged': True, 'fresh_manifest_required_for_release': bool(fresh_ids),
        'expected_case_checks': [{'case_id': i, 'desktop_cell': desktop[i], 'fresh': i in fresh_ids} for i in [*base_ids, *extras]]}


def archive_url(base, case_id):
    return base + 'workbench-v6.html?' + urlencode({'recovery': case_id, 'historical': '1'})


FRESH_DIGEST_VERIFY = r'''({data,method})=>{
 const must=(v,t)=>{if(!v)throw Error('Fresh CI digest: '+t);};
 const digest=document.querySelector('[data-testid=standard-digest]');
 must(digest&&digest.getAttribute('aria-busy')!=='true','digest unsettled');
 const interrupted=digest.querySelector('[data-testid=interrupted-summary]');
 if(data.summary.analysis_incomplete===true){
   const notice='The analysis was interrupted before a decision could be assessed. The original summary is retained in the saved result.';
   must(interrupted&&interrupted.textContent===notice&&digest.textContent===notice&&!digest.querySelector('button'),
     'interrupted analysis must not display an unassessed raw digest');
   return {analysis_incomplete:true,digest_displayed:false};
 }
 must(!interrupted,'completed analysis replaced by interrupted notice');
 if(method.digest.available)must(digest.textContent===method.digest.text,'actual digest changed');
 else must(digest.textContent==='Analyst summary unavailable.','missing digest fabricated or legacy digest substituted');
 return {analysis_incomplete:false,digest_displayed:method.digest.available};
}'''


ARCHIVE_DIGEST_VERIFY = r'''({overlay})=>{
 const node=document.querySelector('[data-testid=recovery-actual-digest]');
 if(!node||node.textContent!==overlay.text||node.dataset.textSha256!==overlay.text_utf8_sha256)
   throw Error('Archive actual digest text/binding changed');
}'''


ENDPOINT_VERIFY = r'''async ({proof,corpus})=>{
 const node=document.querySelector('[data-testid=inspection-endpoint-quote]');
 const T=await import('./workbench-text.js');
 const expected=T.renderPresentationText(proof.text,{corpus});
 if(!node||node.dataset.originalText!==proof.text||node.dataset.rawStart!==String(proof.start)||
   node.dataset.rawEnd!==String(proof.end)||node.textContent!==expected.textContent)
   throw Error('KG endpoint raw span/formatted quotation changed');
}'''


EPISODE_ALIAS = r'''async ({entry,refs})=>{
 const F=await import('./workbench-fresh-saved.js?v=20261202-local1');
 const H=await import('./home-catalog-v2.js?v=20261202-local1');
 const D=await import('./workbench-display-catalog.js?v=20261202-local1');
 const publication=await F.loadFreshPublication({...refs,fetchBytes:(r,o)=>PublicReplay.staticBytes(r,o)});
 const groups=D.casebookEpisodeGroups.filter(g=>g.case_ids.includes(entry.case.case_id)&&g.preferred_case_id!==entry.case.case_id);
 if(!groups.length)return null;
 const require=(v,message)=>{if(!v)throw Error('Registered alias: '+message);};
 require(groups.length===1,'ambiguous group');const group=groups[0];
 const old=publication.entries.find(e=>e.case.case_id===entry.case.case_id);
 const preferred=publication.entries.find(e=>e.case.case_id===group.preferred_case_id);
 require(old&&preferred&&group.dedup_kind==='SAME_UNDERLYING_SLOT'&&group.case_ids.length===2&&
   new Set(group.case_ids).size===2&&group.case_ids.includes(old.case.case_id)&&
   group.case_ids.includes(preferred.case.case_id),'exact published slot pair required');
 require(['run_id','query_sha256','source_method_sha256','case_sha256'].every(k=>old[k]===entry[k])&&
   old.wire_ref.sha256===entry.wire_ref.sha256,'direct old input binding changed');
 require([old,preferred].every(e=>e.original_catalog_kind==='SOURCE_CURATED_ORIGINALS'&&e.replacement===false&&
   e.case.case_id===e.original_case_id&&e.case.corpus==='cib'&&e.case.task==='redaction'), 'source-curated identity required');
 require(old.case.document_id===preferred.case.document_id&&old.case.date===preferred.case.date&&
   group.episode_key==='cib:'+old.case.document_id+':source-original:'+old.case.case_id,'source episode changed');
 const selection=H.homeCurationSelection(publication,{publicationRef:refs.manifestRef});
 require(selection.selected_additional_case_ids.includes(preferred.case.case_id)&&
   !selection.selected_additional_case_ids.includes(old.case.case_id)&&!selection.reserve_case_ids.includes(old.case.case_id),
   'preferred successor is not the selected representative');
 const focal=origin=>origin.earlier_masked_pages.flatMap(page=>page.anchors.filter(a=>a.kind==='ORIGINAL_OPAQUE_FOCAL_SLOT')
   .map(a=>({page:page.canonical_page_id,text:a.text})));
 const oldInput=await F.loadFreshSavedInput(old.case.case_id,{publication});
 const newInput=await F.loadFreshSavedInput(preferred.case.case_id,{publication});
 F.assertLoadedFreshInput(oldInput);F.assertLoadedFreshInput(newInput);
 const a=focal(oldInput.origin),b=focal(newInput.origin);
 require(a.length===1&&b.length===1&&a[0].page===b[0].page&&a[0].text===b[0].text,'canonical opaque slot differs');
 return {case_id:old.case.case_id,run_id:old.run_id,source_method_sha256:old.source_method_sha256,
   preferred_case_id:preferred.case.case_id,preferred_run_id:preferred.run_id,
   preferred_source_method_sha256:preferred.source_method_sha256,canonical_page_id:a[0].page};
}'''


REPLAY = r'''async ({entry,refs})=>{
 const must=(v,t)=>{if(!v)throw Error('Fresh CI: '+t);},stable=v=>v&&typeof v==='object'?
   Array.isArray(v)?v.map(stable):Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v;
 const same=(a,b)=>JSON.stringify(stable(a))===JSON.stringify(stable(b)),q=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
 const mapReady=()=>q('[data-testid=evidence-map][data-map-method=RECORDED_SOURCE_ACCOUNTS]');
 const mapDeadline=performance.now()+60000;
 while(!mapReady()&&performance.now()<mapDeadline)await new Promise(resolve=>setTimeout(resolve,50));
 must(mapReady(),'source graph map did not finish');
 must(mapReady().dataset.graphPathHolds==='0','source graph path verification held');
 const catalog=await import('./workbench-fresh-publication-catalog.js?v=20261202-local1');
 for(const key of ['manifestRef','reportRef','secondaryCatalogRef','supplementaryCatalogRef'])must(same(catalog[key]??null,refs[key]??null),'catalog ref drift '+key);
 must(typeof PublicReplay.staticBytes==='function','closed static transport missing');
 const F=await import('./workbench-fresh-saved.js?v=20261202-local1');
 const publication=await F.loadFreshPublication({...refs,base:location.href,fetchBytes:(r,o)=>PublicReplay.staticBytes(r,o)});
 const declared=publication.entries.find(e=>e.case.case_id===entry.case.case_id);
 must(declared&&same(declared,entry),'exact approved fresh entry missing');
 const input=await F.loadFreshSavedInput(entry.case.case_id,{publication});F.assertLoadedFreshInput(input);
 const p=F.freshSavedPacket(input),root=q('#case-view');
 must(root?.dataset.sourceMethodSha===entry.source_method_sha256&&root.dataset.sourceRunId===entry.run_id,'main mount uses another run/method');
 must(p.run_id===entry.run_id&&p.source_method.sha256===entry.source_method_sha256&&same(input.inputCase,entry.case),'packet identity differs');
 must(!new URL(location.href).searchParams.has('live_run'),'static mount entered authenticated Live route');
 must(q('#stage-01 [data-testid=query-text]')?.dataset.nativeText===entry.case.query,'executed query changed');
 const S=await import('./workbench-live-source.js?v=20261202-local1'),selected=q('[data-testid=plan-reading-select]')?.value;
 const data=S.normalizeLiveSourceMethod(p.source_method_handle,{selectedReadingId:selected||undefined}),m=p.source_method;
 const T=await import('./workbench-text.js'),formatFacts=p.condition.plan.atoms;
 const formatSourceTexts=Object.values(p.sources).map(page=>page.text),formatTracePaths=m.trace?.paths||[];
 const format=await (__PRESENTATION_FORMATTER__)({caseInfo:data.caseInfo,formatFacts,formatSourceTexts,formatTracePaths});
 const complete=data.units.filter(u=>u.complete===true).length;
 const top=data.candidates[0],sourceBacked=top?.evidenceState==='DIRECT_TARGET_SOURCE'&&top.label==='Evidence-backed source suggestion'||
   top?.evidenceState==='DIRECT_SOURCE_APPROVED'&&top.label==='Evidence-backed suggestion';
 const contextual=['INFERENTIAL_CONTEXT','CONTEXT_ONLY'].includes(top?.evidenceState)||/context/i.test(top?.label||'');
 const expectedVerdict=data.summary.analysis_incomplete===true?'Analysis incomplete':data.task==='redaction'?data.summary.recommendation?.text?'Recommend: '+data.summary.recommendation.text:
   top?(sourceBacked?'Evidence-backed leading suggestion':contextual?'Contextual lead; no evidence-backed answer':'Leading suggestion'):'Abstain':
   data.task==='hypothesis'?({mixed:'Mixed evidence',supported:'Supported',opposed:'Opposed'})[data.summary.tone]||'Insufficient evidence':
   data.units.length&&complete===data.units.length&&data.summary.tone==='supported'?'Reconstructible':complete>0?'Partially reconstructible':'Insufficient evidence';
 must(q('[data-testid=local-verdict-title]')?.textContent===expectedVerdict,'local verdict differs from recorded decision');
 const verdict=q('.sw-local-verdict');
 must(verdict?.previousElementSibling?.id==='stage-05'&&verdict?.nextElementSibling?.id==='stage-06','local verdict must precede summary');
 const facts=all('#stage-02 [data-testid=plan-atom]');
 must(facts.length===data.facts.length&&facts.every((f,i)=>f.dataset.atomId===data.facts[i].id),'exact fact IDs/order differ');
 facts.forEach((f,i)=>must(f.querySelector('p')?.textContent===format(data.facts[i].text),'fact formatted raw text differs'));
 let branch=data,cardRows;
 if(data.task==='redaction'){
   const ids=m.readings.map(b=>b.reading.id),select=q('[data-testid=plan-reading-select]');
   const visible=select?[...select.options].map(o=>o.value):[];
   must(select&&new Set(visible).size===visible.length&&visible.includes(selected)&&visible.every(id=>ids.includes(id)),'changed reading authority');
   const key=r=>(r.explanation||r.label||'').replace(/\s*(?:Function:|Legacy subset route:)[\s\S]*$/i,'').trim().replace(/\s+/g,' ')||r.id;
   for(const reading of data.readings)if(!visible.includes(reading.id))
     must(!reading.candidates.length||data.readings.some(other=>visible.includes(other.id)&&key(other)===key(reading)),'nonempty distinct reading hidden');
   const original=m.readings.find(b=>b.reading.id===selected);
   const deadline=performance.now()+15000;
   while(!q('#stage-05 [data-testid=recorded-candidate-reviews]')&&performance.now()<deadline)
     await new Promise(resolve=>setTimeout(resolve,25));
   const unified=q('#stage-05 [data-testid=recorded-candidate-reviews]');
   must(unified,'unified candidate presentation did not finish');
   const primary=unified.querySelector(':scope > [data-testid=unified-candidate-grid]');
   const more=unified.querySelector(':scope > [data-testid=more-candidates]');
   cardRows=all('#stage-05 [data-testid=standard-candidate]');
   const expected=data.candidates,top5=expected.slice(0,5);
   must(same(cardRows.map(n=>n.dataset.candidateId),original.candidates.map(c=>c.id)),'complete eligible inventory/order differs');
   must(same([...primary.children].filter(n=>n.matches('[data-testid=standard-candidate]')).map(n=>n.dataset.candidateId),top5.map(c=>c.id))&&
     same(original.top5_ids,top5.map(c=>c.id)),'fresh primary top5 inventory differs');
   must(same(cardRows.filter(n=>more?.contains(n)).map(n=>n.dataset.candidateId),expected.slice(5).map(c=>c.id)),'eligible reserves differ');
   const held=[...unified.querySelectorAll('[data-testid=recorded-candidate-review]')];
   must(held.every(n=>n.dataset.eligible==='false'&&n.dataset.authority==='INSPECTION_ONLY'&&
     !n.matches('[data-testid=standard-candidate]')&&!n.hasAttribute('data-candidate-id')&&
     n.querySelector('.sw-fact-label')?.textContent==='#Unranked'&&!n.querySelector('.sw-score,meter')),
     'unranked option acquired ranking authority');
   const primaryCards=[...primary.children].filter(n=>n.matches('[data-testid=standard-candidate],[data-testid=recorded-candidate-review]'));
   const expectedPrimary=Math.min(5,expected.length+held.length);
   must(primaryCards.length===expectedPrimary,'primary unified card count differs');
   must(expectedPrimary?primary.children.length===expectedPrimary:
     primary.children.length===1&&primary.firstElementChild.matches('.candidate-review-empty'),
     'unexpected primary candidate-grid content');
   cardRows.forEach((card,i)=>{const c=expected[i],raw=original.candidates[i];
     must(c.id===raw.id&&c.fill===raw.fill&&c.rank===raw.rank&&c.priority===raw.priority_index,'normalizer changed raw candidate');
     must(card.dataset.candidateId===raw.id&&card.querySelector('h3')?.textContent===format(raw.fill),'fill/order differs');
     must(card.querySelector('.sw-fact-label')?.textContent==='#'+raw.rank,'rank differs');
     must(card.querySelector('.sw-score-value')?.textContent===raw.priority_index.toFixed(4),'priority four decimals differ');
     must(card.querySelector('.sw-result-label')?.textContent===c.label,'source appraisal label differs');});
 }else{
   cardRows=all('#stage-05 [data-testid=result-atom]');must(cardRows.length===m.atoms.length,'source result inventory differs');
   cardRows.forEach((card,i)=>{const raw=m.atoms[i],unit=data.units[i];
     must(unit.id===raw.id&&unit.status===raw.status&&card.dataset.atomId===raw.id,'source atom status/ID changed');
     must(card.querySelector('.sw-result-label')?.textContent===unit.label,'source status label differs');
     if(data.task==='hypothesis')for(const direction of ['SUPPORT','OPPOSE']){
       const docs=new Map();for(const row of raw.evidence.filter(r=>r.effective_direction===direction))
         docs.set(row.document_id,Math.max(docs.get(row.document_id)||0,row.context_priority_index));
       const total=[...docs.values()].reduce((a,b)=>a+b,0);
       must(Math.abs(total-unit.directionalTotals[direction])<=1e-12&&card.querySelector('[data-direction='+direction+'] .sw-score-value')?.textContent===total.toFixed(4),'signed document total differs');
     }else if(unit.score!=null)must(card.querySelector('.sw-score-value')?.textContent===unit.score.toFixed(4),'source score differs');
     else must(!card.querySelector(':scope > .sw-score .sw-score-value'),'unrecorded source score fabricated');
   });
 }
 const sourcePages=Object.entries(p.sources).map(([page_id,page])=>({...page,page_id,page_sha256:page.source_sha256,raw_text:page.text}));
 const checkedDOM=await (__STANDARD_VERIFY__)({data,branch:data,sourcePages,formatFacts,allowEmpty:true,formatSourceTexts,formatTracePaths});
 const matched=checkedDOM.displayed_proofs.map((proof,index)=>({index,proof,page_text:p.sources[proof.canonical_page_id].text}));
 if(entry.case.corpus==='cib'){
   const P=await import('./source-inspection.js');
   for(const own of matched){const pair=await P.cibPDFPair({page:p.sources[own.proof.canonical_page_id],proof:own.proof});
     must(pair.length===2&&new Set(pair.map(p=>p.release)).size===2,'both exact PDF releases unavailable');
     own.pdfs=pair.map(p=>({release:p.release,page:p.page,sha256:p.sha256,document_id:p.document_id}));}
 }
 const digestState=(__FRESH_DIGEST_VERIFY__)({data,method:m});
 must(q('[data-testid=evidence-map][data-map-method=RECORDED_SOURCE_ACCOUNTS]')?.dataset.originalTraversalClaimed==='false','source map became retrieval claim');
 const report=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await PublicReplay.staticBytes(refs.reportRef)));
 const original=report.cases.find(row=>row.case.case_id===entry.original_case_id);
 const separateStudy=original?.reference_answer_kind==='unknown_still_withheld'||original?.study_slot?.separate_entry===true;
 const status=q('[data-case="'+CSS.escape(entry.case.case_id)+'"] [data-testid=casebook-status-dot]');
 const initialSummary=S.liveSourceSummary(p.source_method_handle);
 if(separateStudy)must(!status&&q('[data-testid=study-unknown-truth]')&&q('[data-testid=focal-mask]')?.disabled,
   'separate unknown study must remain outside ordinary rail and unrevealable');
 else {
   const H=await import('./home-catalog-v2.js?v=20261202-local1');
   const selection=H.homeCurationSelection(publication,{publicationRef:refs.manifestRef});
   const alias=await (__EPISODE_ALIAS__)({entry,refs});
   if(alias)must(!status,'retained alias must remain outside the ordinary rail');
   else if(selection.reserve_case_ids.includes(entry.case.case_id))must(!status,'reserve must not acquire a casebook dot');
   else must(status?.dataset.tone===initialSummary.tone&&status.getAttribute('aria-label')===initialSummary.title,'fresh fixed status differs');
 }
 const digestProofs=[];
 if(digestState.digest_displayed)for(const match of m.digest.text.matchAll(/\[S(\d+)\]|\bS(\d+)\b/g)){
   const proof=m.digest.sources[Number(match[1]||match[2])-1].citations[0].citation;
   digestProofs.push({proof,page_text:p.sources[proof.canonical_page_id].text});
 }
 let originPlan=null,displayOrigin=input.origin;
 if(input.origin.full_transcription){
   const O=await import('./workbench-origin.js?v=20261202-local1'),D=await import('./workbench-display-catalog.js?v=20261202-local1');
   must(D.displayReportSHA===refs.reportRef.sha256,'minimal Origin catalog belongs to another base report');
   const report=JSON.parse(new TextDecoder().decode(await PublicReplay.staticBytes(refs.reportRef)));
   const original=report.cases.find(row=>row.case.case_id===entry.original_case_id);
   if(!entry.replacement&&original){
     const M=await import('./local-decisions-v65.js');
     const url=M.currentResourceURL('/api/origin-v63?'+new URLSearchParams({case_id:entry.case.case_id,config:'llm_readings',reveal_focal:'0'}),original.resource_binding);
     const raw=await PublicReplay.verified(url);
     displayOrigin=M.verifyCurrentResourceResponse(url,JSON.parse(new TextDecoder().decode(raw.decoded)));
     must(displayOrigin.case_id===entry.case.case_id&&displayOrigin.query===entry.case.query&&
       displayOrigin.document_id===entry.case.document_id&&displayOrigin.date===entry.case.date&&
       displayOrigin.eligible_evidence===false&&displayOrigin.full_transcription?.text===input.origin.full_transcription.text&&
       displayOrigin.full_transcription.text_sha256===input.origin.full_transcription.text_sha256,
       'displayed original Origin differs from the approved input/source body');
     if(entry.case.task==='redaction')must(displayOrigin.focal_revealed===false,'masked Origin was revealed');
   }
   const minimal=entry.replacement?input.origin.minimal_selection:D.minimalOriginSelections[entry.case.case_id]||null;
   originPlan=O.originHighlightPlan(displayOrigin,entry.case,{sourceQuerySpans:entry.replacement?[]:original?.source_query_spans||[],minimalSpans:minimal});
 }
 must(root===q('#case-view')&&root.isConnected!==false&&root.dataset.sourceMethodSha===entry.source_method_sha256&&root.dataset.sourceRunId===entry.run_id&&
   (q('[data-testid=plan-reading-select]')?.value??null)===(selected??null),'selection changed during asynchronous fresh replay');
 return {case_id:entry.case.case_id,task:data.task,run_id:p.run_id,method_sha256:m.sha256,query_sha256:entry.query_sha256,
   method_status:m.status,reading_ids:all('[data-testid=plan-reading-select] option').map(o=>o.value),declared_reading_ids:m.readings.map(b=>b.reading.id),selected_reading:selected||null,
   facts:data.facts.length,rows:cardRows.length,matched,origin:displayOrigin,origin_plan:originPlan,
   primary_source_cards:checkedDOM.primary_source_cards,contained_source_quotes:checkedDOM.contained_source_quotes,
   digest_available:m.digest.available,...digestState,digest_proofs:digestProofs,
   digest_characters:digestState.digest_displayed?m.digest.text.length:0,
   retained_digest_characters:m.digest.available?m.digest.text.length:0};
}'''
REPLAY = REPLAY.replace('__STANDARD_VERIFY__', STANDARD_VERIFY).replace('__FRESH_DIGEST_VERIFY__', FRESH_DIGEST_VERIFY).replace('__PRESENTATION_FORMATTER__', PRESENTATION_FORMATTER).replace('__EPISODE_ALIAS__', EPISODE_ALIAS)


def _source(page, proof, text):
    page.locator('#detail-drawer[open] [data-testid=source-document]').wait_for(timeout=60000)
    selected = page.locator('#detail-drawer .transcript-segment[data-source-selected=true]')
    assert selected.count() == 1 and selected.get_attribute('data-source-id') == proof['canonical_page_id']
    assert selected.get_attribute('data-proof-start') == str(proof['start'])
    assert selected.get_attribute('data-proof-end') == str(proof['end'])
    assert selected.get_attribute('data-proof-hash') == proof['page_sha256']
    assert selected.locator('[data-testid=source-document]').get_attribute('data-original-text') == text
    assert proof['text'] == text[proof['start']:proof['end']]


def assert_origin_segments(full, rows):
    text = full['text']
    end = 0
    separators = full.get('display_segment_mapping', {}).get('separator_spans', full.get('separator_spans', []))
    for row in rows:
        start, stop = row['start'], row['end']
        assert type(start) is int and type(stop) is int and end <= start <= stop <= len(text)
        assert start == end or any(gap['raw_start'] == end and gap['raw_end'] == start and gap['text'] == text[end:start] for gap in separators), 'Unrecorded Origin omission'
        assert row['text'] == text[start:stop], 'Original raw Origin segment changed'
        end = stop
    assert end == len(text), 'Origin omitted its tail'


def _pdfs(page, corpus, expected):
    if corpus != 'cib':
        return 0
    canvases = page.locator('#detail-drawer canvas[data-render-state=verified]')
    canvases.nth(1).wait_for(timeout=60000)
    assert canvases.count() == 2, 'Both recorded CIB PDF releases required'
    actual = canvases.evaluate_all('ns=>ns.map(n=>({release:n.dataset.release,page:Number(n.dataset.pdfPage),sha256:n.dataset.pdfSha256}))')
    assert sorted(actual, key=lambda p: p['release']) == sorted([
        {k: item[k] for k in ['release', 'page', 'sha256']} for item in expected], key=lambda p: p['release']), 'Wrong verified PDF file or physical page'
    for canvas in canvases.all():
        assert canvas.evaluate('''n=>{if(n.width<10||n.height<10)return false;
          const p=n.getContext('2d').getImageData(0,0,n.width,n.height).data;
          for(let i=0;i<p.length;i+=64)if(p[i+3]&&Math.min(p[i],p[i+1],p[i+2])<230)return true;return false;}'''), 'Blank verified PDF canvas'
    return 2


def _is_separate_study(row):
    row = row or {}
    slot = row.get('study_slot')
    return row.get('reference_answer_kind') == 'unknown_still_withheld' or isinstance(slot, dict) and slot.get('separate_entry') is True


def _study_group(page, saved, entry, base):
    assert _is_separate_study(saved) and entry['replacement'] is False
    assert entry['original_case_id'] == saved['case']['case_id']
    assert entry['case'] == saved['case'], 'Separate study public input differs'
    home = page.context.new_page()
    try:
        home.goto(base + 'index.html', wait_until='domcontentloaded')
        home.wait_for_function("()=>document.querySelector('#narrative-stories')?.dataset.status==='ready'", timeout=60000)
        target = home.locator('#delegation-studies [data-case-id="' + entry['case']['case_id'] + '"]')
        assert target.count() == 1 and home.locator('#delegation-section').is_visible(), 'Exact external study entry is missing'
        assert home.locator('#narrative-stories [data-case-id="' + entry['case']['case_id'] + '"],#additional-redaction-cases [data-case-id="' + entry['case']['case_id'] + '"]').count() == 0, 'Separate study duplicated in ordinary groups'
        href = target.get_attribute('href')
        from urllib.parse import urljoin, urlsplit, parse_qs
        url = urljoin(base, href)
        actual, origin = urlsplit(url), urlsplit(base)
        assert actual.scheme == origin.scheme and actual.netloc == origin.netloc and actual.path == origin.path + 'workbench-v6.html'
        assert parse_qs(actual.query) == {'case': [entry['case']['case_id']], 'arm': ['A']} and not actual.fragment, 'External study URL differs'
    finally:
        home.close()
    toggle = page.locator('#examples-toggle')
    if toggle.get_attribute('aria-expanded') != 'true': toggle.click()
    page.locator('.filter-buttons [data-corpus="cib"]').click()
    page.locator('.filter-buttons [data-task="redaction"]').click()
    assert page.locator('[data-case="' + entry['case']['case_id'] + '"]').count() == 0, 'Separate study entered ordinary CIB R rail'
    if toggle.get_attribute('aria-expanded') == 'true': page.locator('#examples-close').click()
    # Filters may have selected another primary case. Restore the actual Home
    # study link, never manufacture a sidebar status dot.
    page.goto(url, wait_until='domcontentloaded')
    page.wait_for_function("e=>{const n=document.querySelector('#case-view');return n?.getAttribute('aria-busy')==='false'&&n.dataset.sourceRunId===e.run_id&&n.dataset.sourceMethodSha===e.source_method_sha256;}", arg=entry, timeout=90000)
    page.wait_for_function("()=>document.querySelector('[data-testid=standard-digest]')?.getAttribute('aria-busy')!=='true'")
    return dict(external_study_entry=True, excluded_from_ordinary_CIB_R=True)


def _open_casebook_entry(page, entry, status):
    toggle = page.locator('#examples-toggle')
    if toggle.get_attribute('aria-expanded') != 'true':
        toggle.click()
    page.locator('.filter-buttons [data-corpus="cib"]').click()
    page.locator('.filter-buttons [data-task="redaction"]').click()
    status.wait_for(state='attached', timeout=15000)
    page.locator('[data-case="' + entry['case']['case_id'] + '"]').click()
    page.wait_for_function("e=>{const n=document.querySelector('#case-view');return n?.getAttribute('aria-busy')==='false'&&n.dataset.sourceRunId===e.run_id&&n.dataset.sourceMethodSha===e.source_method_sha256;}", arg=entry, timeout=90000)
    page.wait_for_function("()=>document.querySelector('[data-testid=standard-digest]')?.getAttribute('aria-busy')!=='true'")
    if toggle.get_attribute('aria-expanded') == 'true':
        page.locator('#examples-close').click()


def _alias_group(page, entry, alias, base):
    assert alias['case_id'] == entry['case']['case_id'] and alias['run_id'] == entry['run_id']
    assert alias['source_method_sha256'] == entry['source_method_sha256']
    toggle = page.locator('#examples-toggle')
    if toggle.get_attribute('aria-expanded') != 'true':
        toggle.click()
    page.locator('.filter-buttons [data-corpus="cib"]').click()
    page.locator('.filter-buttons [data-task="redaction"]').click()
    assert page.locator('[data-case="' + alias['case_id'] + '"]').count() == 0
    preferred = page.locator('[data-case="' + alias['preferred_case_id'] + '"] [data-testid=casebook-status-dot]')
    preferred.wait_for(state='attached', timeout=15000)
    assert preferred.count() == 1
    if toggle.get_attribute('aria-expanded') == 'true':
        page.locator('#examples-close').click()
    page.goto(base + 'workbench-v6.html?' + urlencode({'case': entry['case']['case_id']}), wait_until='domcontentloaded')
    page.wait_for_function("e=>{const n=document.querySelector('#case-view');return n?.getAttribute('aria-busy')==='false'&&n.dataset.sourceRunId===e.run_id&&n.dataset.sourceMethodSha===e.source_method_sha256;}", arg=entry, timeout=90000)
    page.wait_for_function("()=>document.querySelector('[data-testid=standard-digest]')?.getAttribute('aria-busy')!=='true'")
    return alias


def check(page, row, entry, inventory, base, native_checksums=None):
    page.goto(base + 'workbench-v6.html?' + urlencode({'case': entry['case']['case_id']}), wait_until='domcontentloaded')
    page.locator('#case-view[aria-busy=false] [data-testid=standard-summary]').wait_for(timeout=90000)
    assert not page.locator('#page-error').inner_text().strip()
    page.wait_for_function("()=>document.querySelector('[data-testid=standard-digest]')?.getAttribute('aria-busy')!=='true'")
    status = page.locator('[data-case="' + entry['case']['case_id'] + '"] [data-testid=casebook-status-dot]')
    original = page.evaluate('''async ({entry,refs})=>{
      const bytes=await PublicReplay.staticBytes(refs.reportRef);
      const report=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
      const original=report.cases.find(row=>row.case.case_id===entry.original_case_id);
      return original?{case:original.case,reference_answer_kind:original.reference_answer_kind,study_slot:original.study_slot}:null;
    }''', {'entry': entry, 'refs': inventory['refs']})
    if _is_separate_study(original):
        row['separate_study_grouping'] = _study_group(page, original, entry, base)
    elif not status.count():
        assert entry['case']['corpus'] == 'cib' and entry['case']['task'] == 'redaction', 'Fresh input is absent from its published casebook'
        alias = page.evaluate(EPISODE_ALIAS, {'entry': entry, 'refs': inventory['refs']})
        reserve = page.evaluate('''async ({entry,refs})=>{
          const F=await import('./workbench-fresh-saved.js?v=20261202-local1');
          const H=await import('./home-catalog-v2.js?v=20261202-local1');
          const publication=await F.loadFreshPublication({...refs,fetchBytes:(r,o)=>PublicReplay.staticBytes(r,o)});
          return H.homeCurationSelection(publication,{publicationRef:refs.manifestRef}).reserve_case_ids.includes(entry.case.case_id);
        }''', {'entry':entry,'refs':inventory['refs']})
        if alias:
            assert not reserve, 'Retained aliases are not reserves'
            row['registered_episode_alias_direct_link'] = _alias_group(page, entry, alias, base)
        elif reserve:
            row['curated_reserve_direct_link'] = True
        else:
            _open_casebook_entry(page, entry, status)
    initial = page.evaluate(REPLAY, {'entry': entry, 'refs': inventory['refs']})
    selected_readings = initial['reading_ids'] if initial['task'] == 'redaction' else [None]
    callbacks, pdfs, hops, quote_coverage = 0, 0, [], []
    for reading in selected_readings:
        if reading is not None:
            page.get_by_test_id('plan-reading-select').select_option(reading)
            page.wait_for_function('id=>document.querySelector("#case-view")?.dataset.reading===id', arg=reading)
        value = page.evaluate(REPLAY, {'entry': entry, 'refs': inventory['refs']})
        quote_coverage.append(dict(reading_id=reading, raw_proofs=len(value['matched']),
            primary_source_cards=value['primary_source_cards'], contained_source_quotes=value['contained_source_quotes']))
        if not value['matched']:
            continue  # An actual empty/held reading is checked, never supplied fake evidence.
        own = value['matched'][0]; proof = own['proof']
        control = page.locator('#stage-04 [data-testid=used-source-quote]:not(.sw-related-context [data-testid=used-source-quote])').nth(own['index'])
        control.get_by_test_id('quotation-preview').click(); _source(page, proof, own['page_text']); pdfs += _pdfs(page, entry['case']['corpus'], own.get('pdfs', []))
        page.locator('#detail-close').click(); callbacks += 1
        page.locator('#stage-04 [data-testid=standard-view-on-kg]:not(.sw-related-context [data-testid=standard-view-on-kg])').nth(own['index']).click()
        page.wait_for_function("()=>document.querySelector('#detail-drawer [data-testid=source-inspection-guide][aria-busy=false]')||document.querySelector('#detail-drawer [data-testid=source-document]')||document.querySelector('#detail-drawer .error-card')", timeout=90000)
        assert not page.locator('#detail-drawer .error-card').count(), 'KG callback failed rather than verified source handoff'
        guide = page.get_by_test_id('source-inspection-guide')
        if guide.count():
            steps = guide.locator('[data-inspection-step]').count()
            assert 0 < steps <= 128
            next_button = guide.get_by_role('button', name='Next', exact=True)
            for _ in range(steps):
                if next_button.is_disabled():
                    break
                next_button.click(); page.wait_for_function("()=>document.querySelector('[data-testid=source-inspection-guide]')?.getAttribute('aria-busy')==='false'", timeout=60000)
            page.evaluate(ENDPOINT_VERIFY, {'proof': proof, 'corpus': entry['case']['corpus']})
            host = page.locator('[data-testid=workbench-kg-inspection]')
            hops.append(int(host.get_attribute('data-graph-hops') or '0'))
            page.get_by_test_id('workbench-kg-inspection').get_by_role('button', name='Inspect source', exact=True).click()
        else:
            hops.append(0)  # Verified postselection source-only handoff, not a graph traversal.
        _source(page, proof, own['page_text']); pdfs += _pdfs(page, entry['case']['corpus'], own.get('pdfs', [])); page.locator('#detail-close').click()
        # Re-check source method/reading after both callbacks; no stale model/view swap.
        page.evaluate(REPLAY, {'entry': entry, 'refs': inventory['refs']})
    digest_callbacks = 0
    for index, own in enumerate(initial['digest_proofs']):
        page.locator('[data-testid=standard-digest] button').nth(index).click()
        _source(page, own['proof'], own['page_text'])
        page.locator('#detail-close').click(); digest_callbacks += 1
    page.get_by_role('button', name='Origin', exact=True).first.click()
    page.locator('#detail-drawer[open] [data-testid=origin-document]').first.wait_for(timeout=60000)
    for button in page.get_by_role('button', name='Show full highlight', exact=True).all():
        button.click()
    origin = initial['origin']
    raw = page.locator('#detail-drawer .source-document[data-original-text]').evaluate_all('nodes=>nodes.map(n=>n.dataset.originalText)')
    if origin['version'] == 'historical-recovery-study-origin/1':
        assert raw == [p['text'] for p in origin['earlier_masked_pages']]
        expected = page.evaluate('''async ({origin,caseInfo})=>{
          const R=await import('./workbench-recovery-studies.js?v=20261202-local1');
          return origin.earlier_masked_pages.flatMap(p=>R.recoveryOriginHighlights(p,caseInfo).map(s=>s.text));
        }''', {'origin': origin, 'caseInfo': entry['case']})
        marks = page.locator('#detail-drawer mark').evaluate_all('ns=>ns.map(n=>n.dataset.originalText||n.textContent)')
        assert ''.join(marks) == ''.join(expected), 'Historical minimal input Origin marks differ'
    else:
        segments = page.locator('#detail-drawer [data-testid=origin-document] .transcript-segment').evaluate_all('ns=>ns.map(n=>({start:Number(n.dataset.rawStart),end:Number(n.dataset.rawEnd),text:n.querySelector(".source-document").dataset.originalText}))')
        assert_origin_segments(origin['full_transcription'], segments)
        marks = page.locator('#detail-drawer mark').evaluate_all('nodes=>nodes.map(n=>n.dataset.originalText||n.textContent)')
        assert ''.join(marks) == ''.join(p['text'] for p in initial['origin_plan']['anchors']), 'Minimal input Origin marks differ'
        if initial['origin_plan']['requiresReview']:
            assert 'precise input correspondence needs review' in page.locator('#detail-drawer').inner_text()
    page.locator('#detail-close').click()
    assert page.evaluate('()=>document.documentElement.scrollWidth<=innerWidth+2')
    row.update(case_id=entry['case']['case_id'],workbench_checked=True,fresh_saved_checked=True,
        fresh_wire_sha256=entry['wire_ref']['sha256'],fresh_run_id=entry['run_id'],fresh_method_sha256=entry['source_method_sha256'],
        query_sha256=entry['query_sha256'],method_status=initial['method_status'],facts=initial['facts'],
        analysis_incomplete=initial['analysis_incomplete'],digest_displayed=initial['digest_displayed'],
        visible_readings_checked=len(selected_readings),
        declared_reading_ids=initial['declared_reading_ids'],
        hidden_reading_ids=[identity for identity in initial['declared_reading_ids'] if identity not in selected_readings],
        all_declared_branches_receiver_verified=True,source_callbacks_checked=callbacks,original_pdf_canvases=pdfs,
        reading_quote_coverage=quote_coverage,
        postselection_graph_hops=hops,original_retrieval_claimed=False,origin_checked=True,
        digest_available=initial['digest_available'],digest_characters=initial['digest_characters'],
        digest_source_callbacks_checked=digest_callbacks,
        legacy_native_checksums=native_checksums or [],legacy_base_native_transport_preserved=native_checksums is not None,
        source_truth_certified=False,benchmark_accuracy_claimed=False)


ARCHIVE_QUERY_DISPLAY_VERIFY = r'''async ({id,caseInfo,atoms})=>{
 const hosts=[...document.querySelectorAll('#stage-01 .query-block[data-original-text]')];
 const query=hosts[0],workflow=query?.closest('[data-recovery-study]');
 if(caseInfo.case_id!==id||hosts.length!==1||workflow?.dataset.recoveryStudy!==id||
   query.dataset.originalText!==caseInfo.query||
   query.dataset.nativeText!==undefined&&query.dataset.nativeText!==caseInfo.query)
   throw Error('Historical archive was substituted');
 const T=await import('./workbench-text.js');
 const expected=T.renderPresentationText(caseInfo.query,{input:true,corpus:caseInfo.corpus,focalMarker:caseInfo.focal_marker||'',
   names:T.presentationNames([caseInfo.query,...atoms.map(atom=>atom.text)])});
 const view=query.querySelector('.presentation-text');
 if(view?.dataset.originalText!==caseInfo.query||query.textContent!==expected.textContent)
   throw Error('Historical query raw source/formatted projection differs');
 return true;
}'''

ARCHIVE_VERIFY = r'''async id=>{
      const R=await import('./workbench-recovery-studies.js?v=20261202-local1'),catalog=await R.loadRecoveryStudies();
      const handle=await R.loadRecoveryStudy(id,{catalog}),data=R.normalizeRecoveryStudy(handle);
      const T=await import('./workbench-text.js');
      const format=text=>T.presentationText(text,{corpus:data.caseInfo.corpus,focalMarker:data.caseInfo.focal_marker||'',
        names:T.presentationNames([data.caseInfo.query])});
      await (__ARCHIVE_QUERY_DISPLAY_VERIFY__)({id,caseInfo:handle.case,atoms:handle.packet.plan?.atoms||[]});
      const select=document.querySelector('[data-testid=plan-reading-select]'),declared=data.readings.map(r=>r.id),ids=[...select.options].map(o=>o.value);
      if(new Set(ids).size!==ids.length||!ids.includes(select.value)||ids.some(id=>!declared.includes(id)))throw Error('Archive reading authority changed');
      const key=r=>(r.explanation||r.label||'').replace(/\s*(?:Function:|Legacy subset route:)[\s\S]*$/i,'').trim().replace(/\s+/g,' ')||r.id;
      for(const reading of data.readings)if(!ids.includes(reading.id)&&reading.candidates.length&&!data.readings.some(other=>ids.includes(other.id)&&key(other)===key(reading)))throw Error('Distinct nonempty archive reading hidden');
      const branch=data.readings.find(r=>r.id===select.value),cards=[...document.querySelectorAll('#stage-05 [data-testid=standard-candidate]')].filter(c=>!c.closest('.sw-reserves'));
      if(cards.length!==branch.candidates.slice(0,5).length)throw Error('Original archive top five changed');
      cards.forEach((card,i)=>{const c=branch.candidates[i];
        if(card.dataset.candidateId!==c.id||card.querySelector('h3')?.textContent!==format(c.fill)||
          card.querySelector('.sw-fact-label')?.textContent!=='#'+c.rank||card.querySelector('.sw-score-value')?.textContent!==c.priority.toFixed(4)||
          card.querySelector('.sw-result-label')?.textContent!==c.label)throw Error('Archive candidate/source score changed');});
      const sourcePages=handle.sourcePages.map(page=>({...page,page_id:page.id,page_sha256:page.source_sha256,raw_text:page.text}));
      const checkedDOM=await (__STANDARD_VERIFY__)({data,branch,sourcePages,formatFacts:[],allowEmpty:true});
      for(const proof of checkedDOM.proofs)R.recoverySourcePacket(handle,proof);
      const D=await import('./workbench-recovery-digests.js?v=20261202-local1'),loaded=await D.loadRecoveryDigest(handle);
      (__ARCHIVE_DIGEST_VERIFY__)({overlay:loaded.overlay});
      return {case_id:id,query:data.caseInfo.query,metadata:handle.metadata.packet_ref.sha256,reading_ids:ids,selected_reading:select.value,
        raw_proofs:checkedDOM.source_count,primary_source_cards:checkedDOM.primary_source_cards,
        contained_source_quotes:checkedDOM.contained_source_quotes};
    }'''
ARCHIVE_VERIFY = ARCHIVE_VERIFY.replace('__STANDARD_VERIFY__', STANDARD_VERIFY).replace('__ARCHIVE_DIGEST_VERIFY__', ARCHIVE_DIGEST_VERIFY).replace('__ARCHIVE_QUERY_DISPLAY_VERIFY__', ARCHIVE_QUERY_DISPLAY_VERIFY)


def check_archive(page, row, entry, base):
    page.goto(archive_url(base, entry['case']['case_id']), wait_until='domcontentloaded')
    page.locator('#case-view[aria-busy=false] [data-testid=standard-summary]').wait_for(timeout=90000)
    assert not page.locator('#page-error').inner_text().strip()
    assert 'historical=1' in page.url
    assert page.locator('#case-view').get_attribute('data-source-method-sha') != entry['source_method_sha256']
    page.wait_for_function("()=>document.querySelector('[data-testid=standard-digest]')?.getAttribute('aria-busy')!=='true'")
    result = page.evaluate(ARCHIVE_VERIFY, entry['case']['case_id'])
    quote_coverage = []
    for reading in result['reading_ids']:
        page.get_by_test_id('plan-reading-select').select_option(reading)
        page.wait_for_function('id=>document.querySelector("#case-view")?.dataset.reading===id', arg=reading)
        page.wait_for_function("()=>document.querySelector('[data-testid=standard-digest]')?.getAttribute('aria-busy')!=='true'")
        checked = page.evaluate(ARCHIVE_VERIFY, entry['case']['case_id'])
        quote_coverage.append(dict(reading_id=checked['selected_reading'], raw_proofs=checked['raw_proofs'],
            primary_source_cards=checked['primary_source_cards'], contained_source_quotes=checked['contained_source_quotes']))
        assert 'historical=1' in page.url, 'Archive flag disappeared on reading change'
    page.reload(wait_until='domcontentloaded')
    page.locator('#case-view[aria-busy=false] [data-testid=standard-summary]').wait_for(timeout=90000)
    page.wait_for_function("()=>document.querySelector('[data-testid=standard-digest]')?.getAttribute('aria-busy')!=='true'")
    page.evaluate(ARCHIVE_VERIFY, entry['case']['case_id'])
    assert 'historical=1' in page.url
    row.update(case_id=result['case_id'],historical_archive_checked=True,explicit_historical_URL=True,
        original_packet_sha256=result['metadata'],fresh_result_substituted=False,
        archive_reading_quote_coverage=quote_coverage,actual_postrun_digest_verified=True,
        archived_readings_checked=len(result['reading_ids']),archive_reload_checked=True)
