"""The current study entry binds the active report, not an old study capsule."""
from copy import deepcopy
import hashlib
import json
from pathlib import Path
import tempfile
import unittest

from browser_smoke import digest, encoded, public_cases, public_study


class StudyEntryTests(unittest.TestCase):
    def row(self):
        case = dict(case_id='masked-study', corpus='cib', task='redaction', query='A [REDACTION] delegation.', date='1959-02-17', document_id='doc')
        checkpoint = dict(path='saved/native.json', sha256='a' * 64)
        return dict(case=case, collection='withheld_delegation', study_slot='first',
            current_resource_execution=True, reference_answer_kind='unknown_still_withheld',
            selected_demo=False, selected_bench=False, selected_additional=False,
            configurations=dict(llm_readings=dict(native_checkpoint=checkpoint,
                source_view_policy=dict(id='supplied_documents_inclusive'))),
            native_public_case_binding=dict(state='PASS', native_packet_modified=False,
                native_checkpoint=deepcopy(checkpoint), query_sha256=digest(case['query']),
                public_case_sha256=digest(case), native_public_case_sha256=digest(case), native_case_sha256=digest(case)))

    def fixture(self, root, row):
        (root / 'data').mkdir()
        report = encoded(dict(cases=[row]))
        (root / 'data/report-v6.json').write_bytes(report)
        index = encoded(dict(entries={'/data/report-v6.json': dict(sha256=hashlib.sha256(report).hexdigest())}))
        (root / 'data/api-index.json').write_bytes(index)
        index_sha = hashlib.sha256(index).hexdigest()
        (root / 'release-manifest.json').write_bytes(encoded(dict(
            api_index=dict(path='data/api-index.json', sha256=index_sha),
            source_report_ref=dict(sha256=hashlib.sha256(report).hexdigest()), case_ids=[row['case']['case_id']])))
        (root / 'swedish-study.html').write_text('<meta name="source-api-index-sha256" content="' + index_sha + '"><script src="workbench-study-entry.js"></script>')

    def test_current_entry_and_unknown_case_are_bound(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder).resolve()
            row = self.row()
            self.fixture(root, row)
            reference, study = public_study(root)
            self.assertEqual(reference['path'], 'data/report-v6.json')
            self.assertEqual(public_cases(root, study), [row])

    def test_even_resealed_reports_cannot_promote_truth_or_change_native_binding(self):
        mutations = [
            lambda r: r.update(reference_answer='a known answer'),
            lambda r: r.update(reference_answer_available=True),
            lambda r: r.update(study_slot='last'),
            lambda r: r.update(selected_demo=True),
            lambda r: r['case'].update(query='Changed input'),
            lambda r: r['case'].update(corpus='iran'),
            lambda r: r['configurations']['llm_readings']['source_view_policy'].update(id='ordinary'),
            lambda r: r['native_public_case_binding'].update(native_packet_modified=True),
            lambda r: r['configurations']['llm_readings']['native_checkpoint'].update(sha256='b' * 64),
        ]
        for index, mutate in enumerate(mutations):
            with self.subTest(mutation=index), tempfile.TemporaryDirectory() as folder:
                root = Path(folder).resolve()
                row = self.row()
                mutate(row)
                self.fixture(root, row)
                _, study = public_study(root)
                with self.assertRaises(AssertionError):
                    public_cases(root, study)

    def test_changed_report_or_index_bytes_fail(self):
        for name in ('data/report-v6.json', 'data/api-index.json'):
            with self.subTest(name=name), tempfile.TemporaryDirectory() as folder:
                root = Path(folder).resolve()
                self.fixture(root, self.row())
                with (root / name).open('ab') as stream:
                    stream.write(b' ')
                with self.assertRaises(AssertionError):
                    public_study(root)

    def test_cachebusted_local_script_tag_forms_keep_exact_case_binding(self):
        tags = [
            '<script type="module" src="workbench-study-entry.js?v=20261201-closure1"></script>',
            "<script src='workbench-study-entry.js?v=20261201-closure1' type='module'></script>",
            '<SCRIPT\n SRC="workbench-study-entry.js?v=20261201-closure1" TYPE="module"></SCRIPT>',
        ]
        for tag in tags:
            with self.subTest(tag=tag), tempfile.TemporaryDirectory() as folder:
                root = Path(folder).resolve()
                row = self.row()
                self.fixture(root, row)
                page = root / 'swedish-study.html'
                page.write_text(page.read_text().replace('<script src="workbench-study-entry.js"></script>', tag))
                reference, study = public_study(root)
                self.assertEqual(reference['path'], 'data/report-v6.json')
                self.assertEqual(public_cases(root, study), [row])

    def test_foreign_paths_and_query_tricks_do_not_select_current_entry(self):
        sources = [
            'https://foreign.invalid/workbench-study-entry.js?v=20261201-closure1',
            '//foreign.invalid/workbench-study-entry.js', '/workbench-study-entry.js',
            '../workbench-study-entry.js', 'other/workbench-study-entry.js',
            'workbench-study-entry.js.other', 'workbench-study-entry%2ejs',
            'workbench-study-entry.js#entry', 'workbench-study-entry.js?v=',
            'workbench-study-entry.js?v=one&v=two', 'workbench-study-entry.js?mode=current',
            'workbench-study-entry.js?v=one&authority=true',
        ]
        for source in sources:
            with self.subTest(source=source), tempfile.TemporaryDirectory() as folder:
                root = Path(folder).resolve()
                self.fixture(root, self.row())
                page = root / 'swedish-study.html'
                page.write_text(page.read_text().replace('src="workbench-study-entry.js"', 'src="' + source + '"'))
                with self.assertRaises(AssertionError):
                    public_study(root)

    def test_script_comments_text_and_duplicates_do_not_bypass_entry_detection(self):
        tags = [
            '<!-- <script src="workbench-study-entry.js?v=20261201-closure1"></script> -->',
            '<div>src="workbench-study-entry.js"</div>',
            '<script src="workbench-study-entry.js"></script><script src="workbench-study-entry.js?v=two"></script>',
            '<script src="foreign.js" src="workbench-study-entry.js"></script>',
        ]
        for tag in tags:
            with self.subTest(tag=tag), tempfile.TemporaryDirectory() as folder:
                root = Path(folder).resolve()
                self.fixture(root, self.row())
                page = root / 'swedish-study.html'
                page.write_text(page.read_text().replace('<script src="workbench-study-entry.js"></script>', tag))
                with self.assertRaises(AssertionError):
                    public_study(root)

    def test_cachebusted_route_preserves_report_and_index_hash_checks(self):
        for name in ('data/report-v6.json', 'data/api-index.json'):
            with self.subTest(name=name), tempfile.TemporaryDirectory() as folder:
                root = Path(folder).resolve()
                self.fixture(root, self.row())
                page = root / 'swedish-study.html'
                page.write_text(page.read_text().replace('workbench-study-entry.js', 'workbench-study-entry.js?v=20261201-closure1'))
                with (root / name).open('ab') as stream:
                    stream.write(b' ')
                with self.assertRaises(AssertionError):
                    public_study(root)


if __name__ == '__main__':
    unittest.main()
