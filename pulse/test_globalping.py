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

class ConfirmedServerErrorTests(unittest.TestCase):
    def test_only_completed_5xx_responses_are_confirmed(self):
        rows = [
            {'status': 'finished', 'http_status': 503, 'country': 'AE'},
            {'status': 'finished', 'http_status': 200, 'country': 'SG'},
            {'status': 'failed', 'http_status': None, 'country': 'OM'},
            {'status': 'finished', 'http_status': None, 'country': 'QA'},
            {'status': 'finished', 'http_status': '503', 'country': 'BH'},
        ]
        self.assertEqual(globalping.confirmed_server_errors({'results': rows}), [rows[0]])
        self.assertEqual(globalping.confirmed_server_errors({}), [])
