import importlib.util
import json
import tempfile
import unittest
from datetime import datetime, timezone
from pathlib import Path

spec = importlib.util.spec_from_file_location('queue', Path(__file__).resolve().parents[1] / 'scripts' / 'build-linkedin-syndication-queue.py')
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
NOW = datetime(2026, 12, 29, 12, tzinfo=timezone.utc)

def post(identifier, text='Verified original', day='2026-12-28'):
    return {'platform':'linkedin', 'id':'linkedin:'+identifier, 'platform_id':identifier,
            'text':text, 'date_published':day, 'date_precision':'day',
            'source_url':'https://www.linkedin.com/feed/update/urn:li:share:'+identifier}

class QueueTest(unittest.TestCase):
    def run_queue(self, entries):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            corpus = root / 'corpus.ndjson'
            corpus.write_text(''.join(json.dumps(x)+'\n' for x in entries), encoding='utf-8')
            return module.build(corpus, root / 'queue.json', NOW, 7, 40)

    def test_conflict_excludes_only_conflicting_id_in_any_order(self):
        a, b = post('123456789012345'), post('123456789012346')
        changed = dict(a, text='Conflicting revision')
        for entries in ([a, changed, b, a], [changed, a, b]):
            result = self.run_queue(entries)
            self.assertEqual([x['id'] for x in result['posts']], ['123456789012346'])
            self.assertEqual(result['conflicting_source_count'], 1)
            self.assertEqual(result['state'], 'verified_sources_ready')

    def test_conflicting_date_and_empty_result_block(self):
        a = post('123456789012345')
        result = self.run_queue([a, dict(a, date_published='2026-12-27')])
        self.assertEqual(result['state'], 'blocked_conflicting_linkedin_sources')
        self.assertEqual(result['posts'], [])

    def test_exact_duplicate_remains_one(self):
        a = post('123456789012345')
        result = self.run_queue([a, a])
        self.assertEqual(len(result['posts']), 1)
        self.assertEqual(result['conflicting_source_count'], 0)

    def test_unverified_does_not_poison_valid(self):
        a = post('123456789012345')
        result = self.run_queue([a, dict(a, source_url='https://example.com/fake', text='bad')])
        self.assertEqual(len(result['posts']), 1)
        self.assertEqual(result['conflicting_source_count'], 0)

if __name__ == '__main__':
    unittest.main()
