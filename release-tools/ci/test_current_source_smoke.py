"""Real standard renderer, formatter and CI DOM assertions; API0 synthetic inputs."""
from copy import deepcopy
import hashlib
import json
import mimetypes
from pathlib import Path
import re
import sys
import unittest
from unittest.mock import MagicMock, Mock
from urllib.parse import unquote, urlsplit

from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
SITE = HERE.parents[1] / 'site'
sys.path.insert(0, str(HERE))
from current_source_smoke import STANDARD_VERIFY, VERIFY, LEGACY_VERIFY, check


def digest(value):
    return hashlib.sha256(json.dumps(value, ensure_ascii=True, separators=(',', ':')).encode()).hexdigest()


def fixture(*, task='mosaic', long=False, mode='contained'):
    raw = '😀 THE COUNCIL\nSUPPORTED THE PROPOSAL. THE BOARD ACCEPTED IT.'
    if long:
        raw += ' ' + ' '.join('ADDITIONAL RECORDED DETAIL' for _ in range(45)) + '.'
    page = dict(page_id='page1', document_id='doc1', date='1974-03-11', corpus='vietnam',
        page_sha256=digest(raw), windows=[dict(start=0, end=len(raw), text=raw)])
    def proof(a, b, owner=page):
        return dict(corpus=owner['corpus'], canonical_page_id=owner['page_id'], document_id=owner['document_id'],
            date=owner['date'], page_sha256=owner['page_sha256'], start=a, end=b, text=owner['windows'][0]['text'][a:b])
    outer = proof(2, len(raw))
    start = raw.index('SUPPORTED')
    inner = proof(start, raw.index('.', start) + 1)
    pages, proofs = [page], [inner, outer]
    if mode == 'single': proofs = [outer]
    if mode == 'duplicate': proofs = [outer, deepcopy(outer)]
    if mode == 'nested':
        mid = proof(2, raw.index('THE BOARD') - 1)
        proofs = [inner, mid, outer]
    if mode == 'overlap': proofs = [proof(2, raw.index('THE BOARD') + 3), proof(start, len(raw))]
    if mode == 'different_page':
        other = deepcopy(page)
        other.update(page_id='page2', document_id='doc2')
        pages.append(other)
        proofs = [outer, proof(outer['start'], outer['end'], other)]
    if mode == 'repeated_text':
        text = 'REPEATED SOURCE SENTENCE.'
        raw = text + ' OTHER WORDS. ' + text
        page.update(page_sha256=digest(raw), windows=[dict(start=0, end=len(raw), text=raw)])
        proofs = [proof(0, len(text)), proof(len(raw) - len(text), len(raw))]
    case = dict(case_id='synthetic-dom', corpus='vietnam', task=task,
        query='The council requested [REDACTION].', focal_marker='[REDACTION]')
    facts = [dict(id='a1', text=case['query'])]
    candidates, originals, units = [], None, []
    if task == 'redaction':
        candidates = [dict(id='c1', rank=1, fill='THE HARBOR BOARD', priority=.75,
            label='Contextual source suggestion', proofs=proofs,
            recordedIndex=dict(kind='RECORDED_SOURCE_INDEX', probability=False, method='Synthetic recorded index',
                formula='Synthetic fixture, not a probability', value=.75))]
        originals = [dict(id='c1', rank=1, fill=candidates[0]['fill'], priority=dict(value=.75))]
    else:
        units = [dict(id='a1', text=facts[0]['text'], status='SOURCE_ASCRIBED', complete=True, label='Supported source account',
            score=.75, proofs=proofs, evidence=[dict(proof=p, direction='SUPPORT', score=.75) for p in proofs])]
    branch = dict(proofs=proofs, candidates=candidates, units=units)
    data = dict(task=task, caseInfo=case, facts=facts, readings=[], candidates=candidates, units=units,
        proofs=proofs, summary=dict(tone='supported'))
    return dict(data=data, branch=branch, sourcePages=pages, formatFacts=facts, originalCandidates=originals)


HTML = '''<!doctype html><meta charset="utf-8"><main id="root"></main>
<script type="module">
import {renderStandardWorkbench} from '/site/workbench-standard-view.js?v=20261202-local1';
import {presentationText,presentationNames} from '/site/workbench-text.js';
import {readerText} from '/site/reader-casing.js';
window.renderFixture=async input=>{
 const sourceTexts=(input.formatSourceTexts||[]).map(text=>readerText(text,input.data.caseInfo.corpus));
 const quotes=(input.formatTracePaths||[]).flatMap(path=>path.decision_source_refs?.length?path.decision_source_refs:path.source_refs||[])
  .filter(ref=>ref&&typeof ref==='object').map(ref=>readerText(ref.text,input.data.caseInfo.corpus));
 const {data,branch}=input,options={corpus:data.caseInfo.corpus,focalMarker:data.caseInfo.focal_marker||'',
  names:presentationNames([data.caseInfo.query,...input.formatFacts.map(f=>f.text),...sourceTexts,...quotes])};
 const stage=(id,title)=>{const outer=document.createElement('section'),body=document.createElement('div');
  outer.id='stage-'+id;outer.append(Object.assign(document.createElement('h2'),{textContent:title}),body);return{outer,body};};
 window.inspected=[];window.previous?.destroy();
 window.previous=renderStandardWorkbench({...data,...branch,stage,formatText:text=>presentationText(text,options),
  onSource:p=>inspected.push(p),renderDigest:async()=>Object.assign(document.createElement('p'),{textContent:'Synthetic API0 summary.'})});
 document.querySelector('#root').replaceChildren(...previous);
};window.ready=true;
</script>'''


class CurrentStandardSourceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pw = sync_playwright().start()
        cls.browser = cls.pw.chromium.launch(headless=True)

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.pw.stop()

    def setUp(self):
        self.page = self.browser.new_page()
        self.errors, self.blocked = [], []
        self.page.on('pageerror', lambda error: self.errors.append(str(error)))
        self.page.route('**/*', self.route)
        self.page.goto('http://127.0.0.1:8997/site/test.html')
        self.page.wait_for_function('()=>window.ready===true')

    def route(self, route):
        url = urlsplit(route.request.url)
        if route.request.method == 'GET' and url.netloc == '127.0.0.1:8997' and url.path == '/site/test.html':
            route.fulfill(body=HTML, content_type='text/html')
            return
        path = (SITE / unquote(url.path.removeprefix('/site/'))).resolve()
        if route.request.method != 'GET' or url.netloc != '127.0.0.1:8997' or not url.path.startswith('/site/') or not path.is_relative_to(SITE) or not path.is_file():
            self.blocked.append(route.request.url)
            route.abort()
            return
        route.fulfill(body=path.read_bytes(), content_type=mimetypes.guess_type(path)[0] or 'text/plain')

    def tearDown(self):
        self.assertEqual(self.errors, [])
        self.assertEqual(self.blocked, [])
        self.page.close()

    def render(self, value):
        self.page.evaluate('(input)=>renderFixture(input)', value)

    def verify(self, value):
        return self.page.evaluate(STANDARD_VERIFY, value)

    def reject(self, value):
        with self.assertRaises(Exception) as failure:
            self.verify(value)
        self.assertIn('Current standard DOM:', str(failure.exception))

    def test_real_casing_reflow_and_codepoint_source_span(self):
        value = fixture(mode='single')
        self.render(value)
        node = self.page.locator('[data-testid=quotation-preview]')
        self.assertNotEqual(node.text_content(), node.get_attribute('data-original-text'))
        self.assertEqual(self.verify(value)['source_count'], 1)

    def test_contained_quotes_are_all_retained_without_extra_primary_cards(self):
        for mode, cards, raw in [('contained', 1, 2), ('nested', 1, 3), ('overlap', 2, 2),
                                 ('different_page', 2, 2), ('repeated_text', 2, 2), ('duplicate', 1, 1)]:
            with self.subTest(mode=mode):
                value = fixture(mode=mode)
                self.render(value)
                result = self.verify(value)
                self.assertEqual((result['primary_source_cards'], result['source_count']), (cards, raw))
                self.assertEqual(result['used_quotes'], raw)

    def test_contained_source_actions_retain_exact_original_proof_objects(self):
        value = fixture(mode='nested')
        self.render(value)
        for quote in self.page.locator('[data-testid=used-source-quote]').all():
            quote.evaluate("n=>{for(let p=n.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;}")
            self.assertEqual(quote.get_by_role('button', name='Inspect source', exact=True).count(), 0)
            preview = quote.get_by_test_id('quotation-preview')
            self.assertEqual(preview.get_attribute('role'), 'button')
            preview.click()
            preview.focus()
            preview.press('Enter')
            preview.press(' ')
        proofs = self.page.evaluate('inspected')
        identity = lambda p: (p['canonical_page_id'], p['page_sha256'], p['start'], p['end'], p['text'])
        self.assertCountEqual([identity(p) for p in proofs], [identity(p) for p in value['branch']['proofs']] * 3)

    def test_long_quote_preserves_full_raw_and_exact_formatted_details(self):
        value = fixture(long=True)
        self.render(value)
        self.assertEqual(self.verify(value)['source_count'], 2)
        self.assertTrue(self.page.locator('.full-quotation').count())

    def test_source_and_trace_names_match_main_documented_context(self):
        for context in (dict(formatSourceTexts=['A report from the Harbor Board.']),
                        dict(formatTracePaths=[dict(source_refs=[dict(text='The Harbor Board is waiting.')])])):
            with self.subTest(context=context):
                value = fixture(task='redaction', long=True)
                value.update(context)
                self.render(value)
                self.verify(value)
                omitted = deepcopy(value)
                omitted.pop(next(iter(context)))
                self.reject(omitted)

    def test_formatter_context_rejects_nonstring_source_and_preserves_proof_hash(self):
        value = fixture(task='redaction')
        value['formatSourceTexts'] = ['A report from the Harbor Board.']
        self.render(value)
        bad = deepcopy(value)
        bad['formatSourceTexts'] = [dict(text='not a raw source string')]
        self.reject(bad)
        bad = deepcopy(value)
        bad['sourcePages'][0]['page_sha256'] = '0'*64
        self.reject(bad)

    def test_archive_input_headers_and_trailing_masks_use_input_presentation(self):
        from fresh_source_smoke import ARCHIVE_QUERY_DISPLAY_VERIFY
        for query in ('Comment: Nepal: THE COUNCIL ASKED [REDACTION].',
                      '1. EGYPTIAN CABINET CHANGES\nTHE COUNCIL ASKED [REDACTION].\n[MASKED]'):
            case = dict(case_id='archive-input-fixture', corpus='cib', query=query, focal_marker='[REDACTION]')
            args = dict(id=case['case_id'], caseInfo=case, atoms=[])
            self.page.evaluate('''async ({caseInfo})=>{
              const T=await import('./workbench-text.js'),host=document.createElement('main');
              host.dataset.recoveryStudy=caseInfo.case_id;
              const stage=document.createElement('section');stage.id='stage-01';
              const query=document.createElement('div');query.className='query-block';
              query.dataset.originalText=caseInfo.query;query.dataset.nativeText=caseInfo.query;
              query.append(T.renderPresentationText(caseInfo.query,{input:true,corpus:caseInfo.corpus,
                focalMarker:caseInfo.focal_marker,names:T.presentationNames([caseInfo.query])}));
              stage.append(query);host.append(stage);document.querySelector('#root').replaceChildren(host);
            }''', args)
            self.assertTrue(self.page.evaluate(ARCHIVE_QUERY_DISPLAY_VERIFY, args))
            self.page.locator('.query-block').evaluate("n=>n.dataset.originalText+=' changed'")
            with self.assertRaises(Exception): self.page.evaluate(ARCHIVE_QUERY_DISPLAY_VERIFY, args)

    def test_archive_input_wrong_display_or_case_still_rejected(self):
        from fresh_source_smoke import ARCHIVE_QUERY_DISPLAY_VERIFY
        case = dict(case_id='archive-input-fixture', corpus='cib', query='Comment: THE COUNCIL ASKED [REDACTION].', focal_marker='[REDACTION]')
        self.page.evaluate('''async c=>{
          const T=await import('./workbench-text.js'),host=document.createElement('main');host.dataset.recoveryStudy=c.case_id;
          const stage=document.createElement('section');stage.id='stage-01';const q=document.createElement('div');
          q.className='query-block';q.dataset.originalText=c.query;q.append(T.renderPresentationText(c.query,
            {input:true,corpus:c.corpus,focalMarker:c.focal_marker,names:T.presentationNames([c.query])}));
          stage.append(q);host.append(stage);document.querySelector('#root').replaceChildren(host);
        }''', case)
        args = dict(id=case['case_id'], caseInfo=case, atoms=[])
        self.assertTrue(self.page.evaluate(ARCHIVE_QUERY_DISPLAY_VERIFY, args))
        self.page.locator('.presentation-text').evaluate("n=>n.append(' fabricated')")
        with self.assertRaises(Exception): self.page.evaluate(ARCHIVE_QUERY_DISPLAY_VERIFY, args)

    def test_raw_preview_full_source_and_format_tampering_rejected(self):
        mutations = [
            "document.querySelector('.exact-quotation').dataset.originalText='fabricated'",
            "document.querySelector('[data-testid=quotation-preview]').dataset.originalText='fabricated'",
            "document.querySelector('[data-testid=quotation-preview]').textContent='Different displayed assertion.'",
            "document.querySelector('[data-testid=quotation-preview]').removeAttribute('role')",
            "document.querySelector('[data-testid=quotation-preview]').tabIndex=-1",
            "document.querySelector('.full-quotation blockquote').dataset.originalText='fabricated'",
            "document.querySelector('.full-quotation blockquote').textContent+=' extra'",
            "document.querySelector('[data-testid=used-source-quote]').dataset.sourceId='foreign'",
            "document.querySelector('[data-testid=used-source-quote]').dataset.documentId='foreign'",
        ]
        for mutation in mutations:
            with self.subTest(mutation=mutation):
                value = fixture(long=True)
                self.render(value)
                self.page.evaluate(mutation)
                self.reject(value)

    def test_missing_duplicate_or_moved_contained_citation_rejected(self):
        for mutation in [
            "document.querySelector('.sw-contained-spans [data-testid=used-source-quote]').remove()",
            "{const q=document.querySelector('.sw-contained-spans [data-testid=used-source-quote]');q.after(q.cloneNode(true));}",
            "{const q=document.querySelector('.sw-contained-spans [data-testid=used-source-quote]');q.closest('article').append(q);}",
            "document.querySelector('.sw-contained-spans .exact-quotation').dataset.originalText='foreign'",
        ]:
            with self.subTest(mutation=mutation):
                value = fixture()
                self.render(value)
                self.page.evaluate(mutation)
                self.reject(value)

    def test_related_context_cannot_replace_a_missing_selected_quote(self):
        value = fixture(mode='single')
        related = deepcopy(value['branch']['proofs'][0])
        related['start'] += 1
        related['text'] = related['text'][1:]
        value['data']['relatedProofs'] = [related]
        self.render(value)
        self.page.locator('[data-testid=standard-source-card]').evaluate('(n)=>n.remove()')
        self.reject(value)

    def test_wrong_expected_source_hash_date_or_offsets_rejected(self):
        for field in ['page_sha256', 'document_id', 'date', 'start', 'end']:
            with self.subTest(field=field):
                value = fixture(mode='single')
                self.render(value)
                changed = deepcopy(value)
                proof = changed['branch']['proofs'][0]
                proof[field] = proof[field] + 1 if isinstance(proof[field], int) else 'foreign'
                self.reject(changed)
        value = fixture(mode='single')
        self.render(value)
        value['sourcePages'][0]['windows'][0]['text'] += ' forged'
        self.reject(value)

    def test_candidate_native_binding_order_rank_score_fill_and_label_rejected(self):
        mutations = [
            "document.querySelector('[data-testid=standard-candidate]').dataset.candidateId='other'",
            "document.querySelector('[data-testid=standard-candidate] h3').textContent='A different fill'",
            "document.querySelector('[data-testid=standard-candidate] .sw-fact-label').textContent='#2'",
            "document.querySelector('[data-testid=standard-candidate] .sw-score-value').textContent='0.9999'",
            "document.querySelector('[data-testid=standard-candidate] .sw-result-label').textContent='Evidence-backed'",
        ]
        for mutation in mutations:
            with self.subTest(mutation=mutation):
                value = fixture(task='redaction')
                self.render(value)
                self.verify(value)
                self.page.evaluate(mutation)
                self.reject(value)
        value = fixture(task='redaction')
        self.render(value)
        value['branch']['candidates'][0]['fill'] = 'Changed normalizer surface'
        self.reject(value)

    def test_fact_identity_and_display_tamper_rejected(self):
        for mutation in ["document.querySelector('[data-testid=plan-atom]').dataset.atomId='other'",
                         "document.querySelector('[data-testid=plan-atom] p').textContent='Different fact'"]:
            with self.subTest(mutation=mutation):
                value = fixture()
                self.render(value)
                self.page.evaluate(mutation)
                self.reject(value)

    def test_compiled_current_verify_keeps_legacy_and_core_checks(self):
        self.assertNotIn('__STANDARD_VERIFY__', VERIFY)
        for guard in ['Normalizer changed original candidate', 'Wrong candidate score', 'Wrong evidence label',
                      'Wrong independently recomputed directional total', 'Wrong fact verdict count',
                      'Changed source verdict', 'Facts-to-evidence map missing']:
            self.assertIn(guard, VERIFY)
        self.assertIn("blockquote')?.textContent===e.citation.text", LEGACY_VERIFY)
        # Only local asset URL versions changed in the retained verifier.
        epochs = set(re.findall(r'\?v=([0-9]{8}-[a-z0-9._-]+)', LEGACY_VERIFY))
        self.assertEqual(len(epochs), 1)
        epoch = next(iter(epochs))
        legacy = LEGACY_VERIFY.replace('?v=' + epoch, '?v=20261129-consistency3')
        self.assertEqual(hashlib.sha256(legacy.encode()).hexdigest(),
            'd74c3acf650ccbd7e862abec6919e0039796ec3419e74d0a1ca5c422dd3e30c7')


class SourceEndpointReplayTests(unittest.TestCase):
    """The Python adapter must recheck every proof, not just the clicked card."""

    def test_separate_study_requires_original_metadata_not_missing_sidebar_or_fill(self):
        from fresh_source_smoke import _is_separate_study
        self.assertTrue(_is_separate_study(dict(reference_answer_kind='unknown_still_withheld')))
        self.assertTrue(_is_separate_study(dict(study_slot=dict(separate_entry=True))))
        for row in (None, {}, dict(study_slot='slot1'), dict(study_slot=dict(separate_entry=1)),
                    dict(case_id='delegation', fill='Swedish'), dict(status_missing=True)):
            self.assertFalse(_is_separate_study(row))

    def inputs(self):
        value = fixture(mode='different_page')
        proof = value['branch']['proofs'][0]
        inner = deepcopy(proof)
        inner.update(start=proof['start'] + 1, text=proof['text'][1:])
        proofs = [proof, inner, value['branch']['proofs'][1]]
        sources = {p['page_id']: dict(page=dict(document_id=p['document_id'], date=p['date'], text=p['windows'][0]['text']))
                   for p in value['sourcePages']}
        result = dict(proof=proof, proofs=proofs, control='quote', facts=1, used_quotes=3,
            primary_source_cards=2, contained_source_quotes=1, source_count=3, method_id='synthetic-only')
        browser = MagicMock()
        nodes = {}
        def locator(selector):
            if selector not in nodes:
                node = nodes[selector] = MagicMock()
                node.inner_text.return_value = '01 Input 02 Facts' if selector == '.workflow-nav' else ''
            return nodes[selector]
        browser.locator.side_effect = locator
        browser.evaluate.side_effect = [result, True]
        browser.get_by_role.return_value.all.return_value = []
        browser.get_by_test_id.return_value.get_attribute.return_value = sources['page1']['page']['text']
        mark = Mock()
        mark.get_attribute.return_value = proof['text']
        locator('#detail-drawer .source-document mark').all.return_value = [mark]
        packet = Mock(side_effect=lambda route, params: sources[params['source_id']])
        return browser, packet, Mock(), sources

    def run_check(self, browser, packet, source_guard):
        row = {}
        check(browser, row, dict(case=dict(case_id='synthetic-dom', corpus='vietnam')), {},
            dict(config='A'), packet, source_guard, digest, dict(native='unchanged'))
        return row

    def test_replays_all_unique_pages_and_every_contained_raw_span(self):
        browser, packet, guard, _ = self.inputs()
        row = self.run_check(browser, packet, guard)
        self.assertEqual(packet.call_count, 2)
        self.assertEqual(guard.call_count, 2)
        self.assertEqual([call.args[0] for call in packet.call_args_list], ['/api/current/source-v6'] * 2)
        self.assertEqual([call.args[1]['source_id'] for call in packet.call_args_list], ['page1', 'page2'])
        self.assertEqual((row['primary_source_cards'], row['contained_source_quotes'], row['used_quotes']), (2, 1, 3))
        browser.locator.assert_any_call('quote')

    def test_secondary_page_source_tamper_is_not_hidden_by_first_success(self):
        for field in ['document_id', 'date', 'text']:
            with self.subTest(field=field):
                browser, packet, guard, sources = self.inputs()
                sources['page2']['page'][field] += ' altered'
                with self.assertRaises(AssertionError):
                    self.run_check(browser, packet, guard)

    def test_contained_span_tamper_rejected_even_with_correct_page_and_primary(self):
        browser, packet, guard, _ = self.inputs()
        # Replace the explicit CI result rather than any source authority fixture.
        value = fixture(mode='single')['branch']['proofs'][0]
        changed = deepcopy(value)
        changed.update(start=value['start'] + 1)
        browser.evaluate.side_effect = [dict(proof=value, proofs=[value, changed]), True]
        with self.assertRaises(AssertionError):
            self.run_check(browser, packet, guard)


if __name__ == '__main__':
    unittest.main()
