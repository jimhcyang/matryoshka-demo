"""Managed-shell release checks: current UI, unchanged archives, no inference.

Based on installed release-tools/ci/browser_smoke.py, SHA-256
8b3d032043af69ec80e9a2033b789f80baec3a0ff1bdcb6f3610cb35a70dcc16.
Old source/native checks remain; public-study UI expectations follow its OWN pin.
"""
import argparse
import hashlib
from html.parser import HTMLParser
import json
import math
from pathlib import Path
import re
import shutil
import sys
import threading
import traceback
from urllib.parse import parse_qs, urlencode, urlsplit

tools_root = Path(__file__).resolve().parents[1]
if not (tools_root / 'fragment_reader.py').is_file():
    tools_root = next((parent / 'matryoshka_demo_site/release-tools'
        for parent in Path(__file__).resolve().parents
        if (parent / 'matryoshka_demo_site/release-tools/fragment_reader.py').is_file()), None)
    if tools_root is None:
        raise RuntimeError('Run with the installed or contained release-tools closure')
sys.path.insert(0, str(tools_root))
from serve_static import server
from fragment_reader import Reader
from playwright.sync_api import expect, sync_playwright
import fresh_source_smoke


class MemoryReader(Reader):
    """Keep the installed verifier unchanged except its file-only cleanup."""
    def close(self):
        self.pieces.cache_clear()
        self.db.close()


SOURCE_DRAWER_DISPLAY_VERIFY = r'''async ({proof,corpus})=>{
 const check=(v,t)=>{if(!v)throw Error('Saved source drawer: '+t);};
 const drawer=document.querySelector('#study-guide-drawer'),quote=drawer?.querySelector('.source-quotation');
 const page=quote?.closest('.presentation-text'),raw=page?.dataset.originalText;
 check(typeof raw==='string'&&quote?.dataset.originalText===proof.text,'exact raw quotation/page required');
 for(const [key,value]of [['page',proof.canonical_page_id],['hash',proof.page_sha256],['start',proof.start],['end',proof.end]])
   check(drawer.dataset['proof'+key[0].toUpperCase()+key.slice(1)]===String(value),'source '+key+' differs');
 const chars=Array.from(raw);
 check(Number.isSafeInteger(proof.start)&&Number.isSafeInteger(proof.end)&&proof.start>=0&&proof.start<proof.end&&
   proof.end<=chars.length&&chars.slice(proof.start,proof.end).join('')===proof.text&&
   quote.dataset.rawStart===String(proof.start)&&quote.dataset.rawEnd===String(proof.end),'raw code-point span differs');
 const canonical=JSON.stringify(raw).replace(/[\u007f-\uffff]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
 const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical)))].map(v=>v.toString(16).padStart(2,'0')).join('');
 check(/^[a-f0-9]{64}$/.test(proof.page_sha256)&&hash===proof.page_sha256,'full raw source page hash differs');
 const {renderPresentationText}=await import('./workbench-text.js');
 const expected=renderPresentationText(raw,{corpus,anchors:[{start:proof.start,end:proof.end,text:proof.text}]});
 const selected=expected.querySelector('mark');
 check(selected?.dataset.originalText===proof.text&&quote.textContent===selected.textContent,'full-page-context formatter differs');
 return true;
}'''

LEGACY_SOURCE_QUOTE_DISPLAY_VERIFY = r'''async (node,{caseInfo,atoms})=>{
 const check=(v,t)=>{if(!v)throw Error('Legacy source quotation: '+t);};
 const {presentationText,presentationNames}=await import('./workbench-text.js');
 const {renderExactQuotation,exactExcerpt}=await import('./workbench-evidence-details.js?v=20261201-closure1');
 const exact=node.querySelector(':scope > .exact-quotation'),preview=exact?.querySelector('[data-testid=quotation-preview]');
 const full=exact?.querySelector('.full-quotation blockquote'),original=exact?.dataset.originalText;
 check(typeof original==='string'&&original.length>0&&preview,'nonempty original raw quotation/preview required');
 const options={corpus:caseInfo.corpus,focalMarker:caseInfo.focal_marker||'',
   names:presentationNames([caseInfo.query,...atoms.map(atom=>atom.text)])};
 const expected=renderExactQuotation(original,{formatText:text=>presentationText(text,options)}),bounded=exactExcerpt(original);
 check(preview.dataset.originalText===bounded.text&&Array.from(bounded.text).length<=400&&
   (bounded.text.match(/\S+/gu)||[]).length<=60,'raw bounded preview differs');
 check(preview.textContent===expected.querySelector('[data-testid=quotation-preview]').textContent,'preview formatter differs');
 check(bounded.truncated?full?.dataset.originalText===original&&full.textContent===expected.querySelector('.full-quotation blockquote').textContent:
   full===null,'full raw quotation/formatter differs');
 return {visible:full?.textContent??preview.textContent,original,preview:preview.textContent};
}'''

LEGACY_SOURCE_PAGE_DISPLAY_VERIFY = r'''async (node,{caseInfo,atoms,page,quoted})=>{
 const check=(v,t)=>{if(!v)throw Error('Legacy source page: '+t);};
 const raw=page.text,section=node.closest('.transcript-segment'),view=node.querySelector('.presentation-text');
 const id=page.canonical_page_id||page.id,hash=page.source_sha256||page.page_sha256;
 check(typeof raw==='string'&&node.dataset.originalText===raw&&view?.dataset.originalText===raw,'full raw source page differs');
 check(section?.dataset.sourceId===id&&section.dataset.sourceSelected==='true'&&section.dataset.proofHash===hash,'source identity/hash differs');
 const canonical=JSON.stringify(raw).replace(/[\u007f-\uffff]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
 const actualHash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical)))].map(v=>v.toString(16).padStart(2,'0')).join('');
 check(/^[a-f0-9]{64}$/.test(hash)&&actualHash===hash,'full raw source page hash differs');
 const start=Number(section.dataset.proofStart),end=Number(section.dataset.proofEnd),chars=Array.from(raw);
 check(String(start)===section.dataset.proofStart&&String(end)===section.dataset.proofEnd&&
   Number.isSafeInteger(start)&&Number.isSafeInteger(end)&&start>=0&&start<end&&end<=chars.length&&
   typeof quoted==='string'&&quoted.length>0&&chars.slice(start,end).join('')===quoted,'exact raw code-point proof differs');
 const {renderPresentationText,presentationNames}=await import('./workbench-text.js');
 // Source pages use textPresentationOptions, not the input's focal-marker option.
 const options={corpus:caseInfo.corpus,names:presentationNames([caseInfo.query,...atoms.map(atom=>atom.text)])};
 const expected=renderPresentationText(raw,{...options,anchors:[{start,end,text:quoted}]});
 check(view.textContent===expected.textContent&&node.textContent===expected.textContent,'full-page formatter differs');
 const marks=[...node.querySelectorAll('mark')],wanted=[...expected.querySelectorAll('mark')];
 check(marks.length===wanted.length&&marks.length>0,'complete source highlight count differs');
 marks.forEach((mark,i)=>{
   for(const key of ['originalText','rawStart','rawEnd'])check(mark.dataset[key]===wanted[i].dataset[key],'raw highlight '+key+' differs');
   check(mark.textContent===wanted[i].textContent,'full-page-context highlight formatter differs');
 });
 return {raw_marks:marks.map(mark=>mark.dataset.originalText)};
}'''

ARCHIVED_PINS = {
    'swedish-scoped-study-v04.json': '2d239fbce042a2a71323c11fd48bf9f3451660bd82cc40c847d28fa3a65abbae',
    'swedish-scoped-first-v03.json': 'bbd8769c9fe1f773e4cb04acd27ced561ac486403baebda1a2e179058d93b0f0',
    'swedish-scoped-second-v03.json': '5181b8ec3532fb0cbd9834d55c52397cff09be186f6a1ce3a6d00c4661837717',
    'swedish-scoped-first-completion-v03.json': 'aec8fbe816019742bae8f69560f49dd98dcee585a6bc82c9176cb7da77d11bb2',
    'swedish-scoped-second-completion-v03.json': '43ed6a035d52270c6f97bebbc5d866bf9a493169af72452f6677bc66fe75cda7',
}


def encoded(value):
    return json.dumps(value, sort_keys=True, ensure_ascii=True, separators=(',', ':'), allow_nan=False).encode()


def digest(value):
    return hashlib.sha256(encoded(value)).hexdigest()


def safe_path(site, relative):
    assert isinstance(relative, str) and relative and not urlsplit(relative).scheme
    assert not relative.startswith('/') and '\\' not in relative
    assert all(part not in ('', '.', '..') for part in relative.split('/'))
    path = site / relative
    assert path.resolve() == path and path.is_file() and not path.is_symlink()
    return path


def pinned(site, reference):
    assert re.fullmatch('[a-f0-9]{64}', reference.get('sha256', ''))
    raw = safe_path(site, reference['path']).read_bytes()
    assert hashlib.sha256(raw).hexdigest() == reference['sha256'], 'Study byte pin changed: ' + reference['path']
    return json.loads(raw)


class Metadata(HTMLParser):
    def __init__(self, text):
        super().__init__()
        self.values = {}
        self.attributes = {}
        self.script_sources = []
        self.feed(text)

    def handle_starttag(self, tag, attributes):
        attrs = dict(attributes)
        if tag == 'meta' and attrs.get('name'):
            self.values[attrs['name']] = attrs.get('content', '')
            self.attributes[attrs['name']] = attrs
        if tag == 'script':
            sources = [value for name, value in attributes if name == 'src']
            assert len(sources) <= 1, 'Duplicate script src attributes'
            if sources:
                self.script_sources.append(sources[0])


def has_study_entry(metadata):
    entries = []
    for source in metadata.script_sources:
        if not isinstance(source, str):
            continue
        try:
            parts = urlsplit(source)
        except ValueError:
            continue
        if (not parts.scheme and not parts.netloc and not parts.fragment
                and parts.path == 'workbench-study-entry.js'
                and re.fullmatch(r'(?:v=[A-Za-z0-9_-]{1,128})?', parts.query)):
            entries.append(source)
    assert len(entries) <= 1, 'Duplicate study entry scripts'
    return bool(entries)


def public_study(site):
    html = (site / 'swedish-study.html').read_text()
    metadata = Metadata(html)
    meta = metadata.values
    expected = meta.get('study-data-sha256', '')
    if not expected and has_study_entry(metadata):
        manifest = json.loads((site / 'release-manifest.json').read_bytes())
        assert meta.get('source-api-index-sha256') == manifest['api_index']['sha256']
        assert hashlib.sha256(safe_path(site, manifest['api_index']['path']).read_bytes()).hexdigest() == manifest['api_index']['sha256']
        reference = dict(path='data/report-v6.json', sha256=manifest['source_report_ref']['sha256'])
        index = json.loads(safe_path(site, manifest['api_index']['path']).read_bytes())
        assert index['entries']['/data/report-v6.json']['sha256'] == reference['sha256'], 'The runtime report route selects another report'
        report = pinned(site, reference)
        assert [row['case']['case_id'] for row in report['cases']] == manifest['case_ids']
        cases = [row['case']['case_id'] for row in report['cases'] if row.get('collection') == 'withheld_delegation']
        assert len(cases) == 1, 'The retained study needs one exact published unknown-reference input'
        return reference, dict(version='delegation-active-report-entry/1', source_report_ref=reference, case_ids=cases)
    assert re.fullmatch('[a-f0-9]{64}', expected), 'Public study must declare its own byte pin'
    path = meta.get('study-data-path') or metadata.attributes.get('study-data-sha256', {}).get('data-file')
    if not path:
        # Compatibility with the existing page's hash-only declaration. Never
        # substitute the archived study merely because its filename is familiar.
        matches = [p.name for p in site.glob('*.json') if hashlib.sha256(p.read_bytes()).hexdigest() == expected]
        assert len(matches) == 1, 'Declare study-data-path alongside study-data-sha256'
        path = matches[0]
    ref = dict(path=path, sha256=expected)
    study = pinned(site, ref)
    assert study.get('version') in {'swedish-scoped-shared-kernel-ui/3', 'cib-delegation-public-study/1',
                                   'delegation-native-workbench/1'}, 'Unsupported public study contract'
    return ref, study


def validate_archive(site):
    values = {name: pinned(site, dict(path=name, sha256=sha)) for name, sha in ARCHIVED_PINS.items()}
    study = values['swedish-scoped-study-v04.json']
    assert study['execution_performed'] is True and study['canonical_native_run'] is False and study['gold'] is None
    output = []
    for display_ref, completion_ref in zip(study['cases'], study['public_completions'], strict=True):
        display, completion = pinned(site, display_ref), pinned(site, completion_ref)
        assert display['execution_performed'] is True and display['canonical_native_run'] is False and display['gold'] is None
        assert display['execution_version'] == 'narrative-scoped-source-study-execution/3'
        assert display['coordinate_policy_version'] == 'declared-producer-job-local-coordinates/3'
        assert completion['public_display_ref'] == display_ref and completion['gold'] is None
        assert completion['case_id'] == display['case']['case_id'] and completion['position'] == display['position']
        assert completion['source_view_sha256'] == display['source_view_sha256']
        assert completion['query_sha256'] == display['query_sha256'] == digest(display['case']['query'])
        assert completion['executed_snapshot_identity'] == study['executed_snapshot_identity']
        assert completion['raw_result_audit_digest'] == display['raw_result_audit_digest']
        assert any(c['source_variants'] for r in display['readings'] for c in r['candidates'])
        output.append(display)
    return dict(pin_count=len(values), exact_bytes_preserved=True, archived_not_current_evidence=True), output


def study_native_candidates(saved, display, native, reading_id):
    """Preserve the saved corpus/grammar/source controls, independent of its UI."""
    assert native['public_case'] == saved['case']
    assert native['native_checksum'] == digest(native['result']) == display['native_checksum']
    # The saved public condition omits only the private candidate audit and
    # appends its two presentation/navigation projections, not new native scores.
    projection = {k:v for k,v in native['result'].items() if k != '_candidate_audit'}
    assert set(display['result']) == set(projection) | {'flow_targets','retrieval'}
    assert all(display['result'][k] == v for k,v in projection.items()), 'Study condition changed a native field'
    assert display['native_checkpoint'] == saved['configurations']['llm_readings']['native_checkpoint']
    assert display['result'].get('input_nomination') is None
    matches = [r['candidates'] for r in display['result']['readings'] if r['reading']['id'] == reading_id]
    assert len(matches) == 1
    candidates = matches[0]
    assert len(candidates) == 5 and len({c['id'] for c in candidates}) == 5
    swedish = [(i,c) for i,c in enumerate(candidates) if c['fill'] == 'Swedish']
    assert len(swedish) == 1
    index, candidate = swedish[0]
    assert candidate['rank'] == index+1
    assert candidate['final_form_fit']['state'] == 'pass' and candidate['final_form_fit']['head']['pos'] == 'ADJ'
    assert candidate['completed_head_kind_fit']['state'] == 'pass' and candidate['joint_slot_fit']['state'] == 'pass'
    supplied = saved['configurations']['llm_readings']['source_view_policy']['id'] == 'supplied_documents_inclusive'
    assert any('Swedes' in p.get('text','') and p['canonical_page_id'].startswith('supplied_page_') == supplied for p in candidate['sources'])
    score = candidate['terminal_scorecard']['score']
    assert type(score) in (int,float) and math.isfinite(score), 'Finite recorded native score required'
    return candidates, index, candidate


STUDY_NATIVE_VERDICT = r'''async ({saved,display,params})=>{
 const check=(v,t)=>{if(!v)throw Error('Study CI: '+t);};
 const M=await import('./local-decisions-v65.js');
 const url='/api/current/condition-v6?'+new URLSearchParams(params);
 const bytes=await PublicReplay.verified(url);
 const condition=M.verifyCurrentResourceResponse(url,JSON.parse(new TextDecoder().decode(bytes.decoded)));
 const record=condition.configurations.llm_readings;
 check(M.canonicalGateJSON(record)===M.canonicalGateJSON(display),'current condition differs from pinned native display');
 const packet=M.packetFor(record,saved.case),reading=document.querySelector('#case-view')?.dataset.reading;
 const branch=record.result.readings.find(b=>b.reading.id===reading);check(packet&&branch,'verified native reading required');
 const summary=M.verdictSummary(record,saved.case,reading),top=branch.candidates[0];
 const label=top?M.decisionLabel(M.unitFor(packet,top,'redaction'),'redaction'):'';
 const expected=summary.recommendation?.text?'Recommend: '+summary.recommendation.text:
   top?(/context/i.test(label)?'Contextual lead; no evidence-backed answer':'Leading suggestion'):'Abstain';
 const verdicts=[...document.querySelectorAll('#case-view .sw-local-verdict')];check(verdicts.length===1,'one shared Local Verdict required');
 const verdict=verdicts[0];
 check(verdict.previousElementSibling?.id==='stage-05'&&verdict.nextElementSibling?.id==='stage-06','verdict must precede Analyst Summary');
 check(verdict.querySelector(':scope > [data-testid=local-verdict-title]')?.textContent===expected,'verdict differs from recorded native decision');
 return {reading_id:reading,conclusion:expected,top_id:top?.id??null,recommendation:summary.recommendation?.id??null};
}'''


def public_cases(site, study):
    if study['version'] == 'delegation-active-report-entry/1':
        report = pinned(site, study['source_report_ref'])
        cases = [row for row in report['cases'] if row['case']['case_id'] in study['case_ids']]
        assert len(cases) == len(study['case_ids']) == 1
        row = cases[0]
        case, binding, item = row['case'], row['native_public_case_binding'], row['configurations']['llm_readings']
        assert row['collection'] == 'withheld_delegation' and row['study_slot'] == 'first'
        assert case['task'] == 'redaction' and case['corpus'] == 'cib'
        assert row['current_resource_execution'] is True and row['reference_answer_kind'] == 'unknown_still_withheld'
        assert row.get('reference_answer_available') is not True and row.get('reference_answer') is None and row.get('gold') is None
        assert all(row.get(key) is False for key in ('selected_demo', 'selected_bench', 'selected_additional'))
        if item['source_view_policy']['id']=='later_release_inclusive':
            from later_source_smoke import assert_policy
            assert_policy(item['source_view_policy'])
        else:
            assert item['source_view_policy']['id'] == 'supplied_documents_inclusive'
        assert binding['state'] == 'PASS' and binding['native_packet_modified'] is False
        assert binding['native_checkpoint'] == item['native_checkpoint']
        assert binding['query_sha256'] == digest(case['query'])
        assert binding['public_case_sha256'] == binding['native_public_case_sha256'] == binding['native_case_sha256'] == digest(case)
        assert re.fullmatch('[a-f0-9]{64}', item['native_checkpoint']['sha256'])
        return cases
    if study['version']=='delegation-native-workbench/1':
        raw=(site/'data/report-v6.json').read_bytes()
        assert hashlib.sha256(raw).hexdigest()==study['source_report_ref']['sha256']
        report=json.loads(raw)
        assert study['gold'] is None and study['native_results_modified'] is False
        cases=[]
        for entry in study['cases']:
            matches=[r for r in report['cases'] if r['case']['case_id']==entry['case_id']]
            assert len(matches)==1
            row=matches[0]
            assert row['study_slot']==entry['position']
            assert row['reference_answer_kind']=='unknown_still_withheld'
            assert row['configurations']['llm_readings']['native_checkpoint']==entry['native_checkpoint']
            assert row['configurations']['llm_readings']['source_view_policy']==study['source_view_policy']
            cases.append(row)
        assert len(cases) in (1,2)
        if len(cases)==2:
            assert {r['study_slot'] for r in cases}=={'first','last'}
            assert cases[0]['study_companion_case_id']==cases[1]['case']['case_id']
            assert cases[1]['study_companion_case_id']==cases[0]['case']['case_id']
        else:
            assert study['corpus_only'] is True and study['cases'][0]['qualified'] is True
            assert cases[0]['study_slot']=='first' and study['source_view_policy']['id']=='supplied_documents_inclusive'
            comparisons=study['comparison_cases']
            assert len(comparisons)==1 and study['comparison_case_ids']==[c['case_id'] for c in comparisons]
            item=comparisons[0]
            assert item['position']=='last' and item['qualified'] is False and item['role']=='FRESH_NEGATIVE_COMPARISON_NOT_PUBLIC_STUDY'
            negatives=[r for r in report['cases'] if r['case']['case_id']==item['case_id']]
            assert len(negatives)==1
            negative=negatives[0]
            assert negative['study_slot']=='last' and negative['reference_answer_kind']=='unknown_still_withheld'
            assert negative.get('reference_answer_available') is not True and negative.get('reference_answer') is None and negative.get('gold') is None
            assert negative['configurations']['llm_readings']['native_checkpoint']==item['native_checkpoint']
            assert negative['configurations']['llm_readings']['source_view_policy']==study['source_view_policy']
            assert cases[0]['study_companion_case_id']==negative['case']['case_id']
            assert negative['study_companion_case_id']==cases[0]['case']['case_id']
            assert {r['case']['case_id'] for r in report['cases'] if r.get('study_slot')}=={cases[0]['case']['case_id'],item['case_id']}
        assert all(r.get('reference_answer_available') is not True and r.get('reference_answer') is None and r.get('gold') is None for r in cases)
        return cases
    if study['version'] == 'swedish-scoped-shared-kernel-ui/3':
        cases = [pinned(site, ref) for ref in study['cases']]
        assert len(study['public_completions']) == len(cases)
        for case, ref, seal in zip(cases, study['cases'], study['public_completions'], strict=True):
            completion = pinned(site, seal)
            assert completion['public_display_ref'] == ref
            assert completion['case_id'] == case['case']['case_id'] and completion['gold'] is None
        return cases
    projection = study.get('projection')
    if projection:
        assert projection['native_decisions_or_ranks_modified'] is False
        assert projection['all_input_arms_preserved'] is True and projection['technical_audits_abbreviated'] is True
        assert re.fullmatch('[a-f0-9]{64}', projection['source_ref']['sha256'])
    else:
        assert study['canonical_baseline_modified'] is False
    assert study['design']['preregistered'] is True and study['design']['unknown_gold'] is True
    assert study['trace_policy']['fresh_graph_routes_invented'] is False
    assert study['trace_policy']['direct_source_handoffs_only'] is True
    cases = study['cases']
    design = study['design']
    expected = {(arm['id'], position) for arm in design['window_arms'] for position in design['focal_positions']}
    assert len(cases) == len(expected)
    assert {(c['window_arm'], c['position']) for c in cases} == expected, 'Missing preregistered arm/focal case'
    assert study['completeness']['all_variants_visible'] is True
    assert study['completeness']['executed_cases'] == sum(c['execution_performed'] for c in cases)
    origin = study['origin']
    assert origin['input_only'] is True and origin['eligible_as_corpus_evidence'] is False
    assert origin['entire_origin_excluded'] is True
    assert origin.get('visible_clue_is_corpus_proof', False) is False
    window = origin['full_window']
    assert digest(window['text']) == window['page_text_sha256']
    assert hashlib.sha256(window['text'].encode()).hexdigest() == window['raw_utf8_sha256']
    mappings = {item['case_id']: item for item in origin['input_window_mappings']}
    for case in cases:
        assert case['gold'] is None and case['reference_answer'] is None
        assert case['scope']['strict_prior'] is True and case['scope']['whole_origin_excluded'] is True
        assert case['scope']['exact_origin_admitted'] is False and case['visible_clue_is_corpus_proof'] is False
        mapping = mappings[case['case']['case_id']]
        assert mapping['query_sha256'] == digest(case['case']['query'])
        for segment in mapping['segments']:
            a, b = segment['source_span']
            c, d = segment['query_span']
            original = window['text'][a:b]
            assert original == segment['exact_source_text'] and digest(original) == segment['source_text_sha256']
            assert case['case']['query'][c:d] == segment['rendered_query_text']
        if case['execution_performed']:
            assert re.fullmatch('[a-f0-9]{64}', case['execution_ref']['sha256'])
            if not projection:
                assert re.fullmatch('[a-f0-9]{64}', case['native_result_sha256'])
                assert case['original_canonical_native_execution'] is False
        for reading in case['readings']:
            for candidate in reading['candidates']:
                if projection:
                    assert re.fullmatch('[a-f0-9]{64}', candidate['native_candidate_sha256'])
                else:
                    assert candidate['citation_union_is_support_proof'] is False
                    assert candidate['individual_source_decisions_preserved'] is True
                for variant in candidate['source_variants']:
                    if projection:
                        assert re.fullmatch('[a-f0-9]{64}', variant['native_variant_sha256'])
                    for ref in variant.get('sources', []):
                        assert ref['document_id'] != case['case']['document_id'] and ref['date'] < case['case']['date']
                        assert re.fullmatch('[a-f0-9]{64}', ref['page_sha256'])
                        assert type(ref['start']) is int and type(ref['end']) is int and 0 <= ref['start'] < ref['end']
                        assert len(ref['text']) == ref['end'] - ref['start']
                        page = study.get('source_pages', {}).get(ref['canonical_page_id'])
                        if page:
                            assert page['document_id'] == ref['document_id'] and page['date'] == ref['date']
                            assert page['permitted'] is True and not page.get('quarantined')
                            assert page.get('origin_control_or_input_only') is not True
                            assert digest(page['text']) == ref['page_sha256']
                            assert page['text'][ref['start']:ref['end']] == ref['text']
    for control in study.get('historical_exact_origin_controls', []):
        assert control['control_only'] is True and control['ordinary_evidence'] is False
        assert control['scope']['exact_origin_admitted'] is True and control['gold'] is None
    return cases


def citation_refs(value):
    """Saved native/display references, not generated UI strings or gold."""
    if isinstance(value, dict):
        if {'canonical_page_id', 'text', 'start', 'end', 'page_sha256'} <= value.keys():
            yield value
        for item in value.values():
            yield from citation_refs(item)
    elif isinstance(value, list):
        for item in value:
            yield from citation_refs(item)


def assert_saved_source(row, config, source, *, full_page=False, execution=None, envelope=None):
    case=row['case']
    policy=row['configurations'][config].get('source_view_policy')
    if policy and policy.get('id')=='later_release_inclusive':
        from later_source_smoke import assert_source
        assert_source(row,config,source,full_page=full_page,execution=execution,envelope=envelope,digest=digest)
        return
    supplied=(str(source.get('canonical_page_id',source.get('id',''))).startswith('supplied_page_')
              or 'supplied_source' in source or source.get('visibility')=='supplied_registered')
    if policy is None or policy.get('id')!='supplied_documents_inclusive':
        assert not supplied, 'An ordinary source view cannot admit a supplied edition row'
    if policy is None or policy.get('id')=='strict_prior':
        assert source['date'] < case['date'] and source['document_id'] != case['document_id']
        return
    if policy.get('id')=='supplied_documents_inclusive':
        expected=dict(version='trusted-corpus-source-view/1',id='supplied_documents_inclusive',date_relation='<=',
            cutoff_role='source_document_date',cib_source_document='EARLIER_OR_BOTH_OR_REGISTERED_PUBLIC_SUPPLIED_EDITION',
            cable_origin='WHOLE_DOCUMENT_EXCLUDED',cable_classification='CONFIDENTIAL',cable_document_wide_handling_veto=True,
            later_or_secret_version_admitted=True,source_dates_or_document_ids_rewritten=False,
            supplied_document_registration_required=True,supplied_document_scope='HASH_BOUND_REGISTERED_PUBLIC_CIB_EDITIONS_ONLY',
            ordinary_source_views_unchanged=True)
        assert policy==expected
        assert source['date'] <= case['date']
        if supplied:
            assert case['corpus']=='cib'
            if not full_page:
                return  # Native quotation is checked against its full source below.
            assert execution and envelope and execution['resource_binding']==row['resource_binding']==envelope['resource_binding']
            assert execution['index_ref']['sha256']==row['resource_binding']['index_sha256']
            assert execution['index_ref']['registry_sha256']==row['resource_binding']['registry_sha256']
            assert digest(envelope['binding'])==execution['index_ref']['source_binding_sha256']
            context=envelope['binding'];registration=context['native_registry']['registered_supplied_documents']
            assert context['source_edition_id']==context['native_registry']['source_edition_id']
            assert envelope['source_view_policy']==policy and registration['version']=='registered-full-source-documents/1'
            s=source['supplied_source'];raw=source['native_page'];release=s['source_release'];n=s['physical_page']
            assert source['corpus']=='cib' and source['permitted'] is True and source['visibility']=='supplied_registered'
            assert s['version']==registration['version'] and s['source_manifest_ref']==registration['manifest_ref']
            assert s['source_edition_id']==context['source_edition_id'] and release['public_release'] is True
            assert re.fullmatch(r'\d{4}-\d{2}-\d{2}',release['release_date'])
            assert source['view']==release['edition']==raw['edition'] and source['view'] in {'earlier','later'}
            assert type(n) is int and n>0 and source['source_page']==source['pdf_page']==raw['physical_page']==n
            assert source['earlier_page'] is None and raw['remaining_unknowns_filled'] is False
            assert s['pdf_ref']==raw['pdf_ref'] and re.fullmatch(r'[a-f0-9]{64}',s['pdf_ref']['sha256'])
            assert raw['document_id']==source['document_id'] and raw['document_date']==source['date']
            assert raw['source_page_id']==s['original_source_page_id'] and raw['source_edition_id']==s['original_source_edition_id']
            assert raw['text']==source['text'] and digest(source['text'])==source['source_sha256']
            assert hashlib.sha256(source['text'].encode()).hexdigest()==source['raw_text_sha256']==raw['text_sha256_utf8']
            assert raw['clean_text_ref']['sha256']==source['raw_text_sha256']
            assert source['id']==source['canonical_page_id']=='supplied_page_'+digest([
                s['source_edition_id'],s['source_manifest_ref'],source['document_id'],n,source['raw_text_sha256']])[:24]
            assert source['original_canonical_page_ids']==s['original_canonical_page_ids']==raw['existing_canonical_page_ids']
            original=source['original_canonical_page_ids']
            assert source['original_canonical_page_id']==(original[0] if len(original)==1 else None)
            assert source['structured_classification']==raw['classification_level']
            assert source['classification']==source['structured_classification'] or s['classification_evidence_ref']
            assert s['semantic_observations_added'] is False and s['identity_or_task_support_certified'] is False
            return
        if case['corpus']!='cib':
            assert source['document_id']!=case['document_id']
            if full_page:assert source['classification']=='CONFIDENTIAL'
        elif full_page:
            assert source['visibility'] in ('earlier','both')
            assert source.get('native_page',{}).get('view','earlier') in ('earlier','both')
        return
    assert policy['version']=='trusted-corpus-source-view/1' and policy['id']=='source_day_inclusive'
    assert policy['date_relation']=='<=' and policy['later_or_secret_version_admitted'] is False
    assert policy['cib_source_document']=='EARLIER_OR_BOTH_ONLY'
    assert policy['cable_origin']=='WHOLE_DOCUMENT_EXCLUDED'
    assert policy['cable_classification']=='CONFIDENTIAL' and policy['cable_document_wide_handling_veto'] is True
    assert policy['source_dates_or_document_ids_rewritten'] is False
    assert source['date'] <= case['date']
    if case['corpus']!='cib':
        assert source['document_id'] != case['document_id']
        if full_page:assert source['classification']=='CONFIDENTIAL'
    elif full_page:
        assert source['visibility'] in ('earlier','both')
        assert source.get('native_page',{}).get('view','earlier') in ('earlier','both')


def checked_case_inventory(report, manifest, expected_cases=None):
    ids = [row['case']['case_id'] for row in report['cases']]
    assert ids == manifest['case_ids'], 'Report and manifest active inventory differ'
    assert len(ids) == len(set(ids)), 'Repeated active case'
    if expected_cases is not None:
        assert len(ids) == expected_cases, 'Explicit expected case count differs'
    return len(ids)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--site', type=Path, required=True)
    parser.add_argument('--output', type=Path, required=True)
    parser.add_argument('--datasets-root', type=Path)
    parser.add_argument('--minimum-free-gib', type=int, choices=(3, 8), default=8)
    parser.add_argument('--expected-cases', type=int, default=None, help='Optional exact count; default derives the ordered active manifest inventory')
    parser.add_argument('--only', help='Development subset: archive,study,graph,walk,workbench,live; omitted means ALL')
    args = parser.parse_args()
    selected = set(args.only.split(',')) if args.only else {'archive', 'study', 'graph', 'walk', 'workbench', 'live'}
    assert selected <= {'archive', 'study', 'graph', 'walk', 'workbench', 'live'} and selected
    site, out = args.site.resolve(), args.output.absolute()
    manifest_pin = hashlib.sha256((site / 'release-manifest.json').read_bytes()).hexdigest()
    harness_pin = hashlib.sha256(Path(__file__).read_bytes()).hexdigest()
    assert shutil.disk_usage(out.parent).free >= args.minimum_free_gib * 1024**3, 'Disk reserve exhausted'
    out.mkdir(parents=True, exist_ok=False)
    entries = json.loads((site / 'data/api-index.json').read_bytes())['entries']
    from same_repo import dataset
    for key, entry in entries.items():
        if entry.get('external_url'):
            dataset(key, entry)
    report = json.loads((site / 'data/report-v6.json').read_bytes())
    manifest = json.loads((site / 'release-manifest.json').read_bytes())
    args.expected_cases = checked_case_inventory(report, manifest, args.expected_cases)
    current_cases = {row['case']['case_id']: row for row in report['cases']}
    assert len(current_cases) == args.expected_cases
    fresh_inventory = fresh_source_smoke.read_publication(site, report)
    fresh_matrix = fresh_source_smoke.cell_matrix(report, fresh_inventory)
    fresh_harness_pin = hashlib.sha256(Path(fresh_source_smoke.__file__).read_bytes()).hexdigest()
    leaked, external, rows = [], [], []
    http = server(site, prefix='/nested/matryoshka-demo/', logs=leaked, datasets_root=args.datasets_root)
    thread = threading.Thread(target=http.serve_forever, daemon=True)
    thread.start()
    origin = 'http://127.0.0.1:' + str(http.server_port)
    base = origin + '/nested/matryoshka-demo/'
    # Identical hash-checking Reader, but its SQLite fragment index stays in
    # memory. The installed packet pack is ~490MB; duplicating it on this
    # workstation would breach the 3 GiB floor. No dataset copy is made.
    reader = MemoryReader(site, Path(':memory:'), minimum_free_bytes=args.minimum_free_gib * 1024**3)
    def packet(path, params):
        key = path + '?' + urlencode(sorted(params.items()))
        assert key in entries, 'No exact saved packet: ' + key
        return json.loads(reader.read(entries[key]))
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            def run(name, operation, mobile=False):
                context = browser.new_context(viewport=dict(width=390, height=844) if mobile else dict(width=1440, height=1000), reduced_motion='reduce')
                context.route('**/*', lambda r: r.continue_() if r.request.url.startswith(origin + '/') else (external.append(r.request.url), r.abort())[-1])
                page = context.new_page()
                errors, row = [], dict(name=name)
                page.on('pageerror', lambda error: errors.append(str(error)))
                try:
                    operation(page, row)
                    assert not errors, errors
                    row['pass'] = True
                except Exception:
                    row.update(**{'pass': False, 'error': traceback.format_exc()})
                try:
                    assert shutil.disk_usage(out).free >= args.minimum_free_gib * 1024**3
                    page.screenshot(path=str(out / (name + '.png')))
                finally:
                    context.close()
                rows.append(row)
                print(name, 'PASS' if row['pass'] else row['error'], flush=True)

            def graph(corpus):
                def check(page, row):
                    page.goto(base + 'graph-full-v6.html?corpus=' + corpus, wait_until='domcontentloaded')
                    page.wait_for_function("()=>document.body.dataset.graphReady==='true'", timeout=120000)
                    value = page.evaluate('async()=>{await ensureSlotCensus();return slotOverlayState.payload;}')
                    assert value['corpus'] == corpus and value['coverage']['complete'] and value['hidden_values_read'] is False
                    page.locator('#slots-menu > summary').click()
                    box = page.locator('#show-slot-overlay')
                    box.uncheck()
                    box.check()
                    row['node_count'] = page.evaluate('()=>state.panels.current.nodes.length')
                    assert row['node_count'] > 0
                    row['canvas_pixels'] = page.evaluate('''async()=>{
                        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
                        const panel=state.panels.current, canvas=panel.canvas;
                        const count=()=>{const pixels=panel.ctx.getImageData(0,0,canvas.width,canvas.height).data;
                            let total=0;for(let i=3;i<pixels.length;i+=4)if(pixels[i])total++;return total;};
                        const before=count();panel.resize();const after=count();
                        return {before,after,width:canvas.width,height:canvas.height};
                    }''')
                    assert row['canvas_pixels']['before'] > 500, 'Loaded graph must paint visible bubbles'
                    assert row['canvas_pixels']['after'] == row['canvas_pixels']['before'], 'Same-size resize erased graph'
                    row['slots'] = value['coverage']['total_slots']
                return check
            if 'graph' in selected:
                for corpus in ('iran', 'cib', 'vietnam'):
                    run('graph-' + corpus, graph(corpus), mobile=corpus == 'cib')

            fixtures, traces = {}, {}
            if selected & {'walk', 'workbench'}:
                for key, entry in entries.items():
                    if not key.startswith('/api/narrative-v1/trace?'):
                        continue
                    params = {k: v[0] for k, v in parse_qs(urlsplit(key).query, keep_blank_values=True).items()}
                    # The index also retains immutable traces for replaced cases.
                    if params['case_id'] not in current_cases:
                        continue
                    trace = json.loads(reader.read(entry))
                    saved = current_cases[params['case_id']]
                    if trace['reading_id'] != params['reading']:
                        assert params['reading'] == '' and saved['case']['task'] == 'redaction'
                        continue
                    traces.setdefault(params['case_id'], []).append(trace)
                    for path in trace['paths']:
                        steps = [next(s for s in trace['steps'] if s['id'] == identity) for identity in path['steps']]
                        true = [(i, n) for i, s in enumerate(steps) for n in s['nodes'] if n.get('is_graph_node') is True]
                        label = saved['case']['corpus'] + ('-graph' if true else '-source')
                        fixtures.setdefault(label, (params, saved, path, steps, true, trace))

            def walk(fixture):
                params, saved, path, steps, true, trace = fixture
                actual = {node['id']: node for step in steps for node in step['nodes'] if node.get('is_graph_node') is True}
                actions, last = [], None
                # Raw query/match records are not navigation actions. Derive the
                # expected action sequence from actual saved graph endpoints.
                for step in steps:
                    used = set()
                    for edge in step['edges']:
                        if edge['source'] not in actual or edge['target'] not in actual:
                            assert step['kind'] != 'SOURCE_GRAPH_NAVIGATION'
                            continue
                        origin = edge.get('traversal_from') or edge['source']
                        target = edge.get('traversal_to') or edge['target']
                        assert origin != target and {origin, target} == {edge['source'], edge['target']}
                        if last != origin:
                            actions.append(dict(kind='community', node=origin, step=step['id']))
                        actions.append(dict(kind='connection', node=target, previous=origin, edge=edge['id'], edge_record=edge, step=step['id']))
                        last = target
                        used.update((origin, target))
                    for node in step['nodes']:
                        if node.get('is_graph_node') is True and node['id'] not in used and last != node['id']:
                            actions.append(dict(kind='community', node=node['id'], step=step['id']))
                            last = node['id']
                    if step['kind'] == 'SOURCE_READOUT':
                        actions.append(dict(kind='source', step=step['id']))
                assert actions and actions[-1]['kind'] == 'source'
                if actual:
                    assert path['route_mode'] == 'POSTRUN_GRAPH_VIEW'
                    assert actions[0]['kind'] == 'community' and any(a['kind'] == 'connection' for a in actions)
                else:
                    assert path['route_mode'] == 'DIRECT_SOURCE_HANDOFF'
                    assert all(a['kind'] == 'source' for a in actions)
                proof = (path.get('decision_source_refs') or path['source_refs'])[0]
                if isinstance(proof, str):
                    proof = (trace.get('sources') or trace['source_refs_by_id'])[proof]
                assert_saved_source(saved,params['config'],proof)
                ascii_lower = str.maketrans('ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz')
                def check(page, row):
                    query = dict(corpus=saved['case']['corpus'], walk_case=params['case_id'], walk_config=params['config'],
                        walk_reading=params['reading'], walk_path=path['id'], walk_source=proof['canonical_page_id'],
                        walk_start=proof['start'], walk_end=proof['end'], walk_hash=proof['page_sha256'],
                        **{k: params[k] for k in ('resource_id', 'registry_sha256', 'index_sha256')})
                    page.goto(base + 'graph-full-v6.html?' + urlencode(query), wait_until='domcontentloaded')
                    expect(page.get_by_test_id('kg-walk-reveal')).to_have_count(0)
                    page.wait_for_function("()=>document.querySelector('#saved-kg-walk')?.dataset.status==='ready'&&document.body.dataset.graphReady==='true'", timeout=120000)
                    page.evaluate("""()=>{
                        window.releaseWalkCanvas=state.panels.current.canvas;
                        window.releaseWalkCalls=[];
                        const native=window.navigateSavedWalkNode;
                        window.navigateSavedWalkNode=async function(node,options){
                            const call={node:node.id,previous:options.previousNode?.id||null,
                                transition:options.transition,edge:options.connection?JSON.parse(JSON.stringify(options.connection)):null,
                                step:options.context?.step_id,path:options.context?.path_id};
                            window.releaseWalkCalls.push(call);
                            const result=await native(node,options);
                            call.result=JSON.parse(JSON.stringify(result));
                            return result;
                        };
                    }""")
                    boxes = page.locator('[data-walk-stage]')
                    assert boxes.count() == len(actions)
                    assert page.locator('.walk-nodes, [data-walk-node]').count() == 0
                    assert page.locator('#saved-kg-walk .guide-actions button:not([hidden])').count() <= 1
                    initial_source = page.locator('#study-guide-drawer')
                    if initial_source.count():
                        assert actions[0]['kind'] == 'source'
                        assert initial_source.get_attribute('data-proof-page') == proof['canonical_page_id']
                        assert initial_source.get_attribute('data-proof-hash') == proof['page_sha256']
                        initial_source.locator('[data-study-close]').click()
                        expect(initial_source).to_have_count(0)
                    graph_calls = 0
                    for index, action in enumerate(actions):
                        assert boxes.nth(index).get_attribute('data-walk-action') == action['kind']
                        boxes.nth(index).click()
                        page.wait_for_function("()=>document.querySelector('#saved-kg-walk')?.getAttribute('aria-busy')==='false'", timeout=120000)
                        state = page.evaluate("""()=>{const h=document.querySelector('#saved-kg-walk'),p=state.panels.current;return {
                            step:h.dataset.traceStep,transition:h.dataset.transition,edge:h.dataset.traceEdge,
                            status:h.dataset.mapStatus,focused:h.dataset.focusedNode||null,selected:p.selected?.id||null,
                            sameCanvas:p.canvas===window.releaseWalkCanvas,study:!!p.studyContext};}""")
                        assert state['step'] == action['step'] and state['transition'] == action['kind']
                        assert state['sameCanvas'] and not state['study']
                        if action['kind'] != 'source':
                            graph_calls += 1
                            assert state['status'] == 'focused' and state['focused'] == state['selected'] == action['node']
                            page.wait_for_function("id=>state.panels.current.nodeMap.has(id)", arg=action['node'], timeout=120000)
                            calls = page.evaluate('()=>window.releaseWalkCalls')
                            assert len(calls) == graph_calls
                            call = calls[-1]
                            assert call['node'] == action['node'] and call['transition'] == action['kind']
                            assert call['step'] == action['step'] and call['path'] == path['id']
                            result = call['result']
                            assert result['status'] == 'focused' and result['id'] == action['node']
                            assert result['navigation_contract'] == 'saved-walk-navigation/2'
                            assert result['existing_map_only'] is True and result['original_traversal_claimed'] is False
                        if action['kind'] == 'connection':
                            assert call['previous'] == action['previous'] and call['edge'] == action['edge_record']
                            assert 'connection' in result['phases']
                            assert result['connection']['trace_edge_id'] == action['edge']
                            assert result['connection']['browser_edge_ids']
                            assert result['connection']['verification'] in {'context-only', 'exact-source'}
                            assert state['edge'] == action['edge']
                            assert page.locator('[data-walk-origin]').text_content()
                            assert page.locator('[data-walk-target]').text_content()
                    assert page.evaluate('()=>window.releaseWalkCalls.length') == graph_calls
                    quotes = page.locator('.walk-current blockquote')
                    assert quotes.count() == 1
                    quote = quotes.first
                    assert quote.get_attribute('data-proof-raw-text') == proof['text']
                    assert quote.text_content().translate(ascii_lower) == proof['text'].translate(ascii_lower)
                    if saved['case']['corpus'] == 'cib':
                        assert quote.text_content() == proof['text']
                    for key, value in [('page', proof['canonical_page_id']), ('hash', proof['page_sha256']), ('start', proof['start']), ('end', proof['end'])]:
                        assert quote.get_attribute('data-proof-' + key) == str(value)
                    drawer = page.locator('#study-guide-drawer')
                    expect(drawer).to_be_visible()
                    for key in ('page', 'hash', 'start', 'end'):
                        assert drawer.get_attribute('data-proof-' + key) == quote.get_attribute('data-proof-' + key)
                    source_quote = drawer.locator('.source-quotation')
                    assert source_quote.get_attribute('data-original-text') == proof['text']
                    page.evaluate(SOURCE_DRAWER_DISPLAY_VERIFY, dict(proof=proof, corpus=saved['case']['corpus']))
                    row.update(source_only=not bool(true), opens_immediately=True, raw_records=len(steps),
                        presentation_actions=len(actions), actual_saved_node_ids_checked=list(actual),
                        actual_graph_connection_calls=graph_calls, unchanged_edge_call_arguments=True,
                        same_existing_canvas=True, exact_final_source_highlight=True)
                return check
            if 'walk' in selected:
                for label in ('iran-graph', 'cib-graph', 'cib-source', 'vietnam-source'):
                    if label in fixtures:
                        run('walk-' + label, walk(fixtures[label]), mobile='source' in label)

            if 'archive' in selected:
                def archive(page, row):
                    result, displays = validate_archive(site)
                    row.update(result, cases=[c['case']['case_id'] for c in displays])
                run('archived-study-exact-pins', archive)

            if 'study' in selected:
                def study_check(page, row):
                    reference, study = public_study(site)
                    cases = public_cases(site, study)
                    private_requests = []
                    page.on('request', lambda request: private_requests.append(request.url)
                        if '/phase/' in request.url or '/attempt0' in request.url or 'execution.json.gz' in request.url else None)
                    page.goto(base + 'swedish-study.html', wait_until='domcontentloaded')
                    if study['version'] in {'delegation-native-workbench/1', 'delegation-active-report-entry/1'}:
                        page.wait_for_url('**/workbench-v6.html?**',timeout=60000)
                        row.update(public_study_ref=reference,public_study_version=study['version'],cases=[])
                        for saved in cases:
                            if len(cases)==2:page.locator('[data-study-slot="'+saved['study_slot']+'"]').click()
                            page.wait_for_function("id=>new URLSearchParams(location.search).get('case')===id&&document.querySelector('#case-view')?.getAttribute('aria-busy')==='false'",arg=saved['case']['case_id'],timeout=60000)
                            params=dict(case_id=saved['case']['case_id'],config='llm_readings',
                                **{k:saved['resource_binding'][k] for k in ('resource_id','registry_sha256','index_sha256')})
                            display=packet('/api/current/condition-v6',params)['configurations']['llm_readings']
                            original=packet('/api/current/native-v6',params)['native']
                            fresh=[e for e in fresh_inventory['entries'] if e['case']['case_id']==saved['case']['case_id'] or e['original_case_id']==saved['case']['case_id']]
                            assert len(fresh)<=1, 'Ambiguous fresh study overlay'
                            if fresh:
                                # Check the unchanged baseline before validating the actual approved
                                # overlay. Its own output may honestly be empty; no old fill is borrowed.
                                baseline=[b for b in display['result']['readings'] if any(c['fill']=='Swedish' for c in b['candidates'])]
                                assert len(baseline)==1
                                _,_,baseline_candidate=study_native_candidates(saved,display,original,baseline[0]['reading']['id'])
                                for proof in baseline_candidate['sources']:
                                    source=packet('/api/current/source-v6',dict(params,source_id=proof['canonical_page_id']))
                                    source_page=source.get('page',source)
                                    assert_saved_source(saved,'llm_readings',source_page,full_page=True,execution=display,envelope=source)
                                    assert digest(source_page['text'])==proof['page_sha256']
                                    assert source_page['text'][proof['start']:proof['end']]==proof['text']
                                fresh_source_smoke.check(page,row,fresh[0],fresh_inventory,base,[original['native_checksum']])
                                assert not page.get_by_test_id('input-context-candidate').count()
                                assert not page.get_by_test_id('study-primary-channel').count()
                                row['cases'].append(dict(case_id=saved['case']['case_id'],displayed_case_id=fresh[0]['case']['case_id'],
                                    position=saved['study_slot'],gold=None,ordinary_native_workbench=False,fresh_saved_checked=True))
                                continue
                            assert not page.locator('#case-view').get_attribute('data-source-method-sha'), 'Unbound fresh study overlay'
                            expect(page.locator('.sw-local-verdict')).to_be_visible()
                            verdict=page.evaluate(STUDY_NATIVE_VERDICT,dict(saved=saved,display=display,params=params))
                            expect(page.get_by_test_id('evidence-map')).to_have_count(1,timeout=90000)
                            assert page.locator('[data-study-slot]').count()==(2 if len(cases)==2 else 0)
                            assert {node.get_attribute('data-study-slot') for node in page.locator('[data-study-slot]').all()}==({case['study_slot'] for case in cases} if len(cases)==2 else set())
                            assert page.locator('#query-text').count()==0, 'No separate legacy study renderer'
                            if saved['configurations']['llm_readings']['source_view_policy']['id'] in {'supplied_documents_inclusive','later_release_inclusive'}:
                                assert display['result'].get('input_nomination') is None
                                active=page.locator('#case-view').get_attribute('data-reading')
                                native,index,candidate=study_native_candidates(saved,display,original,active)
                                cards=page.locator('#result-body > [data-testid="construction-grid"] > [data-testid="candidate-card"]')
                                assert len(native)==cards.count()==5
                                assert [c.get_attribute('data-proposal-id') for c in cards.all()]==[c['id'] for c in native]
                                assert all(c.get_attribute('data-provenance')=='CORPUS' for c in cards.all())
                                card=cards.nth(index)
                                assert card.locator('h3').text_content()=='Swedish' and candidate['rank']==index+1
                                assert candidate['final_form_fit']['state']=='pass' and candidate['final_form_fit']['head']['pos']=='ADJ'
                                assert candidate['completed_head_kind_fit']['state']=='pass' and candidate['joint_slot_fit']['state']=='pass'
                                assert any('Swedes' in p.get('text','') and (p['canonical_page_id'].startswith('supplied_page_') == (saved['configurations']['llm_readings']['source_view_policy']['id']=='supplied_documents_inclusive')) for p in candidate['sources'])
                                for proof in candidate['sources']:
                                    source=packet('/api/current/source-v6',dict(params,source_id=proof['canonical_page_id']))
                                    source_page=source.get('page',source)
                                    assert_saved_source(saved,'llm_readings',source_page,full_page=True,execution=display,envelope=source)
                                    assert digest(source_page['text'])==proof['page_sha256']
                                    assert source_page['text'][proof['start']:proof['end']]==proof['text']
                                assert page.get_by_test_id('proposal-pool-order').count()==0
                                assert page.get_by_test_id('input-context-candidate').count()==0
                                assert page.get_by_test_id('study-primary-channel').count()==0
                                card.get_by_test_id('candidate-detail').wait_for(state='visible')
                                card.get_by_role('button',name='Routes',exact=True).wait_for(state='visible')
                                assert all('No comparable ranking points' in c.inner_text() for c in cards.all())
                                assert cards.locator('[data-testid=context-priority-value],.sw-score-value').count()==0
                                audit=page.locator('#result-body > details.original-score-audit')
                                assert audit.count()==1 and not audit.evaluate('n=>n.open')
                                assert audit.locator('summary').inner_text()=='Original method indices / not comparable across methods'
                                audit.locator('summary').click()
                                if candidate['terminal_scorecard']['version']=='terminal-evidence-fit/8':
                                    score=audit.locator('[data-candidate-id="'+candidate['id']+'"] [data-testid=context-priority-value]')
                                    assert score.text_content()==format(candidate['terminal_scorecard']['score'],'.4f')
                                else:
                                    score=audit.locator('[data-score-candidate="'+candidate['id']+'"] [data-score-value]')
                                    assert float(score.get_attribute('data-score-value'))==candidate['terminal_scorecard']['score']
                                expect(score).to_be_visible()
                                audit.locator('summary').click()
                            row['cases'].append(dict(case_id=saved['case']['case_id'],position=saved['study_slot'],gold=None,
                                ordinary_native_workbench=True,shared_verdict=verdict['conclusion'],native_score_noncomparable=True))
                        assert not private_requests,private_requests
                        row.update(unknown_reference=True,ordinary_pipeline=True)
                        return
                    page.wait_for_function("()=>document.body.dataset.studyReady==='true'", timeout=60000)
                    expect(page.locator('.study-badge')).to_contain_text('Reference')
                    expect(page.locator('.study-badge')).to_contain_text('Not given')
                    assert page.locator('input[type="checkbox"], [data-testid="origin-exception-ack"], [data-testid="open-saved-result"]').count() == 0
                    row.update(public_study_ref=reference, public_study_version=study['version'], cases=[])
                    for case in cases:
                        if 'window_arm' in case:
                            selector = page.get_by_test_id('study-window-select')
                            if selector.count():
                                selector.select_option(case['window_arm'])
                            else:
                                controls = page.locator('#window-controls button')
                                assert controls.count() == len(study['design']['window_arms'])
                                for index in range(controls.count()):
                                    controls.nth(index).click()
                                    if parse_qs(urlsplit(page.url).query).get('window') == [case['window_arm']]:
                                        break
                                else:
                                    raise AssertionError('No public control reaches this declared context arm')
                        tab = page.locator('[role="tab"][data-slot="' + case['position'] + '"]')
                        expect(tab).to_have_count(1)
                        tab.click()
                        expect(tab).to_have_attribute('aria-selected', 'true')
                        assert page.locator('#fact-list li').count() == len(case['facts'])
                        assert page.locator('#query-text mark').count() == case['case']['query'].count(case['case']['focal_marker'])
                        expected_readings = case['readings']
                        assert page.locator('#reading-select option').count() == len(expected_readings)
                        inspected = 0
                        for number, reading in enumerate(expected_readings):
                            page.select_option('#reading-select', str(number))
                            expected = reading['candidates']
                            expect(page.get_by_test_id('scoped-candidate')).to_have_count(len(expected))
                            assert page.locator('[data-testid="scoped-candidate"] .fill').all_text_contents() == [c['fill'] for c in expected]
                            if expected and expected[0].get('source_variants'):
                                variants = expected[0]['source_variants']
                                citations = [ref for variant in variants for ref in variant.get('sources', [])]
                                if citations:
                                    control = page.get_by_test_id('inspect-variants').first
                                    button_text = control.text_content()
                                    control.click()
                                    expect(page.locator('#source-dialog')).to_be_visible()
                                    if button_text == 'View sources':
                                        for citation in citations:
                                            expect(page.locator('#dialog-body')).to_contain_text(citation['text'])
                                    else:
                                        assert any(citation['text'] == button_text for citation in [*citations, *expected[0].get('sources', [])])
                                        expect(page.locator('#dialog-body')).to_contain_text(button_text)
                                    page.get_by_role('button', name='Close', exact=True).click()
                                    inspected += 1
                        archive = page.locator('#archive')
                        if archive.count() and archive.is_visible():
                            assert not archive.evaluate('element=>element.open')
                            archive.locator('summary').click()
                            for candidate in case.get('archived_lexical', {}).get('candidates', []):
                                expect(page.locator('#archive-results')).to_contain_text(candidate['fill'])
                            archive.locator('summary').click()
                        row['cases'].append(dict(case_id=case['case']['case_id'], window_arm=case.get('window_arm'),
                            position=case['position'], exact_sources_inspected=inspected,
                            execution_performed=case['execution_performed'], gold=None))
                    assert not private_requests, private_requests
                    row.update(unknown_reference=True, old_literal_counts_not_assumed=True)
                run('public-delegation-study', study_check, mobile=True)

            def workbench(saved):
                def check(page, row):
                    case = saved['case']
                    checksums = []
                    known_refs = []
                    active_params = None
                    for config, item in saved['configurations'].items():
                        params = dict(case_id=case['case_id'], config=config,
                            **{k: saved['resource_binding'][k] for k in ('resource_id', 'registry_sha256', 'index_sha256')})
                        condition = packet('/api/current/condition-v6', params)
                        assert condition['case'] == case and condition['resource_binding'] == saved['resource_binding']
                        display = condition['configurations'][config]
                        assert display['native_checkpoint'] == item['native_checkpoint']
                        native = packet('/api/current/native-v6', params)['native']
                        assert native['public_case'] == case
                        assert native['native_checksum'] == digest(native['result']) == display['native_checksum']
                        checksums.append(native['native_checksum'])
                        known_refs.extend(citation_refs(native['result']))
                        known_refs.extend(citation_refs(display.get('local_decisions_v65', {})))
                        active_params = params
                    fresh = fresh_inventory['by_case'].get(case['case_id'])
                    if fresh:
                        fresh_source_smoke.check(page, row, fresh, fresh_inventory, base, checksums)
                        return
                    page.goto(base + 'workbench-v6.html?' + urlencode(dict(case=case['case_id'])), wait_until='domcontentloaded')
                    if saved.get('reviewed_source_assessment'):
                        from current_source_smoke import check as check_current_source
                        check_current_source(page,row,saved,display,active_params,packet,assert_saved_source,digest,checksums)
                        return
                    page.get_by_test_id('evidence-map').wait_for(state='visible', timeout=90000)
                    assert page.locator('#page-error').is_hidden()
                    nav = page.locator('.workflow-nav').inner_text()
                    assert re.match(r'01\s+Input\s+02\s+Facts', nav), nav
                    assert not page.get_by_text('Open saved result', exact=True).count()
                    assert not page.get_by_text('Reveal all story answers', exact=True).count()
                    assert not page.locator('#retrieval-paths-v6 select, [data-testid="trace-path-target"]').count()
                    assert page.get_by_test_id('plan-atom').count() == len(display['plan']['atoms'])
                    fills = page.locator('[data-testid="candidate-card"] h3').all_text_contents()
                    if case['task']=='redaction' and display['result'].get('proposal_pool') is not None and display['result'].get('input_nomination') is None:
                        active=page.locator('#case-view').get_attribute('data-reading')
                        native=next(r['candidates'] for r in display['result']['readings'] if r['reading']['id']==active)
                        cards=page.locator('#result-body > [data-testid="construction-grid"] > [data-testid="candidate-card"]')
                        assert [c.get_attribute('data-proposal-id') for c in cards.all()]==[c['id'] for c in native[:5]]
                        assert len({c['id'] for c in native})==len(native), 'Duplicate native IDs'
                    else:
                        assert len(fills) == len({text.casefold().strip() for text in fills}), 'Duplicate visible surfaces'
                    quotes = page.get_by_test_id('used-source-quote')
                    ascii_lower = str.maketrans('ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz')
                    quote_rows = []
                    for q in quotes.all():
                        values=q.evaluate(LEGACY_SOURCE_QUOTE_DISPLAY_VERIFY, dict(caseInfo=case, atoms=display['plan']['atoms']))
                        visible,original=values['visible'],values['original']
                        assert isinstance(values['preview'],str), 'Bounded quotation preview missing'
                        assert visible.startswith(values['preview'])
                        assert len(values['preview'])<=400 and len(values['preview'].split())<=60
                        assert isinstance(original,str) and original
                        quote_rows.append((q.get_attribute('data-source-id'), original))
                    witnesses = [*known_refs, *(ref for trace in traces.get(case['case_id'], []) for step in trace['steps'] for ref in step['source_refs'])]
                    for page_id, text in quote_rows:
                        assert any(ref['canonical_page_id'] == page_id and text in ref['text'] for ref in witnesses), 'UI quotation is outside saved native/decision/trace evidence'
                    inspected = False
                    if quote_rows:
                        source_id, quoted = quote_rows[0]
                        source = packet('/api/current/source-v6', dict(active_params, source_id=source_id))
                        source_page = source.get('page', source)
                        assert_saved_source(saved,config,source_page,full_page=True,execution=display,envelope=source)
                        assert digest(source_page['text']) == source_page.get('source_sha256', source_page.get('page_sha256'))
                        quotes.first.click()
                        page.locator('#detail-drawer[open] [data-testid="source-document"]').wait_for(state='visible', timeout=60000)
                        for button in page.get_by_role('button', name='Show full highlight', exact=True).all():
                            button.click()
                        source_view=page.get_by_test_id('source-document')
                        assert source_view.get_attribute('data-original-text')==source_page['text']
                        source_display=source_view.evaluate(LEGACY_SOURCE_PAGE_DISPLAY_VERIFY,
                            dict(caseInfo=case, atoms=display['plan']['atoms'], page=source_page, quoted=quoted))
                        assert page.locator('#detail-drawer .transcript-segment').count() >= 1
                        if quoted != source_page['text']:
                            expect(page.locator('#detail-drawer .source-document mark')).not_to_have_count(0)
                            marks=page.locator('#detail-drawer .source-document mark').all()
                            assert len(marks)==len(source_display['raw_marks'])
                            raw_marks=[]
                            for index,mark in enumerate(marks):
                                raw=mark.get_attribute('data-original-text')
                                assert isinstance(raw,str) and raw==source_display['raw_marks'][index]
                                raw_marks.append(raw)
                            assert quoted in ''.join(raw_marks)
                        else:
                            expect(page.locator('#detail-drawer')).to_contain_text('entire segment')
                        page.locator('#detail-close').click()
                        inspected = True
                    row.update(case_id=case['case_id'], native_checksums=checksums, facts=page.get_by_test_id('plan-atom').count(),
                               used_quotes=len(quote_rows), exact_source_inspected=inspected, no_result_gates=True)
                    assert page.evaluate('()=>document.documentElement.scrollWidth<=innerWidth+2'), 'Outer horizontal overflow'
                return check
            if 'workbench' in selected:
                for index, saved in enumerate(report['cases']):
                    run('workbench-' + str(index + 1).zfill(2), workbench(saved))
                run('workbench-mobile', workbench(report['cases'][0]), mobile=True)
                for case_id in fresh_matrix['fresh_nonbase_case_ids']:
                    entry = fresh_inventory['by_case'][case_id]
                    run(fresh_matrix['desktop_cells'][case_id],
                        lambda page, row, entry=entry: fresh_source_smoke.check(page, row, entry, fresh_inventory, base))
                for case_id, name in fresh_matrix['fresh_mobile_cells'].items():
                    entry = fresh_inventory['by_case'][case_id]
                    run(name, lambda page, row, entry=entry: fresh_source_smoke.check(page, row, entry, fresh_inventory, base), mobile=True)

            if 'archive' in selected:
                for case_id, name in fresh_matrix['historical_archive_cells'].items():
                    entry = fresh_inventory['by_case'][case_id]
                    run(name, lambda page, row, entry=entry: fresh_source_smoke.check_archive(page, row, entry, base))

            if 'live' in selected:
                def live(page, row):
                    requests = []
                    page.on('request', lambda request: requests.append(request.url))
                    page.goto(base + 'live.html', wait_until='networkidle')
                    expect(page.locator('#availability')).to_contain_text('Log in to analyze an input')
                    expect(page.locator('.question-panel')).to_be_visible()
                    expect(page.locator('#local-companion')).to_be_hidden()
                    expect(page.locator('#legacy-connection')).to_be_hidden()
                    assert page.locator('#run').is_disabled()
                    assert page.locator('#capability').input_value() == ''
                    assert page.locator('#capability').get_attribute('autocomplete') == 'off'
                    assert page.locator('#login-password').input_value() == ''
                    assert page.locator('#login-password').get_attribute('autocomplete') == 'off'
                    assert page.locator('input[name*="api_key" i],input[id*="api-key" i],input[id*="apikey" i]').count() == 0
                    assert not page.evaluate('()=>Boolean(window.PublicReplay)||localStorage.length||sessionStorage.length')
                    before = len(requests)
                    page.locator('#login-password').fill('sk-fixture-only')
                    page.locator('#login-submit').click()
                    expect(page.locator('#availability')).to_contain_text('not a model API key')
                    assert page.locator('#login-password').input_value() == '' and len(requests) == before
                    assert page.locator('#capability').input_value() == '' and len(requests) == before
                    assert not any('/live-api/' in url or '/api.openai.com/' in url for url in requests)
                    csp = page.locator('meta[http-equiv="Content-Security-Policy"]').get_attribute('content')
                    connect = next(part.strip().split()[1:] for part in csp.split(';') if part.strip().startswith('connect-src '))
                    assert "'self'" in connect and '*' not in connect
                    assert all(value == "'self'" or re.fullmatch(r'http://127\.0\.0\.1:\d+', value) for value in connect), connect
                    row.update(local_password_entry=True, password_login_no_provider_key=True, provider_key_rejected_before_transport=True,
                               automatic_backend_requests=False, browser_credential_storage=False, connect_src=connect)
                run('live-unconfigured', live, mobile=True)
            browser.close()
    finally:
        reader.close()
        http.shutdown()
        http.server_close()
        thread.join()
    assert hashlib.sha256((site / 'release-manifest.json').read_bytes()).hexdigest() == manifest_pin
    assert hashlib.sha256(Path(__file__).read_bytes()).hexdigest() == harness_pin
    assert hashlib.sha256(Path(fresh_source_smoke.__file__).read_bytes()).hexdigest() == fresh_harness_pin
    assert fresh_source_smoke.read_publication(site, report) == fresh_inventory
    result = dict(success=all(r['pass'] for r in rows) and not leaked and not external, cells=rows,
        leaked_api_requests=leaked, external_requests=external, managed_chromium_headless_shell=True,
        model_api_calls=0, native_executions=0, browser_closed=True,
        candidate_manifest_sha256=manifest_pin, harness_sha256=harness_pin, frozen_during_checks=True,
        full_release_matrix=args.only is None, selected_groups=sorted(selected), expected_cases=args.expected_cases,
        fresh_ci_matrix=fresh_matrix, fresh_catalog_sha256=fresh_inventory.get("catalog_sha256"),
        fresh_manifest_sha256=fresh_inventory.get("manifest_sha256"),
        fresh_harness_sha256=fresh_harness_pin,
        installed_source_sha256='8b3d032043af69ec80e9a2033b789f80baec3a0ff1bdcb6f3610cb35a70dcc16')
    (out / 'receipt.json').write_text(json.dumps(result, indent=2) + '\n')
    if not result['success']:
        raise SystemExit(1)


if __name__ == '__main__':
    main()
