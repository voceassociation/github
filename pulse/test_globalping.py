import unittest
from unittest.mock import patch
import globalping

class RegionalTests(unittest.TestCase):
    @patch('globalping.Path.write_text')
    @patch('globalping.request_json')
    def test_missing_probes_are_not_successes(self, req, write):
        req.side_effect = [{'id': 'abc123'}, {'status': 'finished', 'results': [{'probe': {'country': 'SG', 'city': 'Singapore'}, 'result': {'status': 'finished', 'statusCode': 200, 'timings': {'total': 20}}}]}]
        report = globalping.run()
        self.assertEqual(report['results'][0]['http_status'], 200)
        self.assertNotIn('SG', report['missing_countries'])
        self.assertIn('AE', report['missing_countries'])

    @patch('globalping.Path.write_text')
    @patch('globalping.request_json', return_value={'id': '../bad'})
    def test_invalid_id_fails_closed(self, req, write):
        self.assertEqual(globalping.run()['status'], 'provider-error')
        self.assertEqual(req.call_count, 1)
