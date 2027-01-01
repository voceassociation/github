import datetime as dt
import json
import unittest
from discover import Client, DiscoveryError, LEGACY
from history import extract_records, normalize, read_history, summarize_records
from test_discover import KEY, Response, Connection, rpc

TOOL = {'name': 'pingxd_get_history', 'inputSchema': {'type': 'object', 'properties': {'page': {}, 'limit': {}}}}
NOW = dt.datetime(2027, 1, 1, tzinfo=dt.timezone.utc)
ROW = {'url': 'https://voce.life', 'probe_location': 'Singapore', 'measured_at': '2026-12-31T23:00:00Z',
       'method': 'GET', 'status_code': 200, 'latency_ms': 40, 'raw': 'private'}


def fixture(result, tool=TOOL):
    responses = iter([Response(rpc(1, {'protocolVersion': LEGACY, 'capabilities': {'tools': {}}})), Response(status=202),
                      Response(rpc(3, {'tools': [tool]})), Response(rpc(4, result))])
    requests = []
    return Client(KEY, LEGACY, lambda: Connection(next(responses), requests), history_enabled=True), requests


class HistoryTests(unittest.TestCase):
    def test_bounded_history(self):
        c, requests = fixture({'structuredContent': {'data': []}})
        r = read_history(c)
        self.assertEqual(r['records_returned'], 0)
        self.assertEqual(requests[-1][2]['params'], {'name': 'pingxd_get_history', 'arguments': {'page': 1, 'limit': 25}})
        self.assertEqual(len(requests), 4)
        with self.assertRaises(DiscoveryError):
            c.request('tools/call', {'name': 'pingxd_get_history', 'arguments': {'page': 1, 'limit': 25}})
    def test_block_diagnostic_quota_and_bad_page(self):
        c, _ = fixture({})
        c.discover()
        for params in ({'name': 'pingxd_api_speed_test', 'arguments': {}},
                       {'name': 'pingxd_get_quota', 'arguments': {}},
                       {'name': 'pingxd_get_history', 'arguments': {'page': 2, 'limit': 25}}):
            with self.assertRaises(DiscoveryError):
                c.request('tools/call', params)
        with self.assertRaises(DiscoveryError):
            Client(KEY, history_enabled=True, quota_enabled=True)
    def test_wrong_schema(self):
        c, req = fixture({}, dict(TOOL, inputSchema={'type': 'object', 'properties': {}}))
        with self.assertRaisesRegex(DiscoveryError, 'history-capability-not-verified'):
            read_history(c)
        self.assertEqual(len(req), 3)
    def test_record_allowlist_and_private_data(self):
        rows = [ROW, dict(ROW, url='https://private.example/' + KEY)]
        r = summarize_records(rows, NOW)
        self.assertEqual(r['admitted_public_observations'], 1)
        self.assertEqual(r['observations'][0]['reported_probe_region'], 'SG')
        self.assertNotIn('private', json.dumps(r))
        self.assertNotIn(KEY, json.dumps(r))
        self.assertFalse(r['prediction_ready'])
    def test_required_provenance(self):
        for updates in ({'probe_location': 'Unknown'}, {'measured_at': '2027-01-02T00:00:00Z'},
                        {'latency_ms': '55'}, {'status_code': 503}, {'url': 'https://voce.life/?token=x'},
                        {'probe_location': None, 'location': 'Singapore'}):
            self.assertIsNone(normalize(dict(ROW, **updates), NOW))
    def test_duplicates_are_excluded(self):
        self.assertEqual(summarize_records([ROW, dict(ROW, latency_ms=41)], NOW)['admitted_public_observations'], 0)
    def test_envelope_schema_bounds(self):
        for v in ({'data': [{}] * 26}, {'data': [], 'history': []}, {'other': []}):
            with self.assertRaises(DiscoveryError):
                extract_records({'structuredContent': v})
        self.assertEqual(extract_records({'content': [{'type':'text', 'text':'[]'}]}), [])
    def test_mcp_post_not_protocol_evidence(self):
        r = summarize_records([dict(ROW, url='https://voce.life/mcp', method='POST')], NOW)
        self.assertEqual(r['admitted_public_observations'], 1)
        self.assertFalse(r['mcp_protocol_verified'])
        self.assertFalse(r['prediction_ready'])


if __name__ == '__main__':
    unittest.main()
