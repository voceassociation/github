import io
import json
import unittest
import urllib.error
from check import check_service, mcp_valid, edge_metadata, MAX_BODY


class Response(io.BytesIO):
    def __init__(self, data, status=200, content_type="application/json"):
        super().__init__(data)
        self.status = status
        self.headers = {"Content-Type": content_type}


class PulseTests(unittest.TestCase):
    def setUp(self):
        self.service = {'id': 'test', 'url': 'https://example.com/mcp', 'probe': 'mcp_initialize'}
        self.good = {'jsonrpc': '2.0', 'id': 1, 'result': {'protocolVersion': '2025-03-26', 'serverInfo': {'name': 'server'}}}

    def test_mcp_json_and_sse(self):
        body = json.dumps(self.good).encode()
        self.assertTrue(mcp_valid(body))
        self.assertTrue(mcp_valid(b'data: ' + body + b'\n\n'))
        self.assertFalse(mcp_valid(b'{'))
        for update in ({'id': 2}, {'jsonrpc': '1.0'}, {'error': {'code': -1}}):
            self.assertFalse(mcp_valid(json.dumps({**self.good, **update}).encode()))
        self.assertFalse(mcp_valid(json.dumps({**self.good, 'result': {'protocolVersion': 'x', 'serverInfo': {}}}).encode()))

    def test_probe_success_and_contract_failure(self):
        result = check_service(self.service, lambda *a, **k: Response(json.dumps(self.good).encode()))
        self.assertTrue(result['verified'])
        self.assertGreaterEqual(result['latency_ms'], 0)
        result = check_service(self.service, lambda *a, **k: Response(b'{}'))
        self.assertEqual(result['failure'], 'mcp-contract-mismatch')
        result = check_service(self.service, lambda *a, **k: Response(b'x' * (MAX_BODY + 1)))
        self.assertEqual(result['failure'], 'response-too-large')

    def test_persistent_sse_stops_after_matching_event(self):
        class Stream(Response):
            def read(self, *args):
                raise AssertionError('must not wait for stream EOF')
        stream = Stream(b': heartbeat\n\ndata: {"jsonrpc":"2.0",\ndata: "id":1,"result":{"protocolVersion":"v","serverInfo":{"name":"ok"}}}\n\n', content_type='text/event-stream; charset=utf-8')
        result = check_service(self.service, lambda *a, **k: stream)
        self.assertTrue(result['verified'])

    def test_sse_invalid_and_oversized(self):
        bad = b'data: {"jsonrpc":"2.0","id":1,"error":{"code":-1}}\n\n'
        response = lambda payload: Response(payload, content_type='text/event-stream')
        self.assertEqual(check_service(self.service, lambda *a, **k: response(bad))['failure'], 'mcp-contract-mismatch')
        self.assertEqual(check_service(self.service, lambda *a, **k: response(b'x' * (MAX_BODY + 1)))['failure'], 'response-too-large')

    def test_edge_metadata_is_bounded_and_does_not_include_request_id(self):
        headers = {'CF-Ray': 'a1b2c3d4e5f67890-LHR', 'CF-Cache-Status': 'HIT'}
        self.assertEqual(edge_metadata(headers), {'cloudflare_edge_code': 'LHR', 'cache_status': 'HIT'})
        self.assertEqual(edge_metadata({'CF-Ray': 'untrusted-LHR', 'CF-Cache-Status': 'arbitrary'}),
                         {'cloudflare_edge_code': None, 'cache_status': None})
        self.assertEqual(edge_metadata({}), {'cloudflare_edge_code': None, 'cache_status': None})

    def test_http_error_and_unsupported_probe(self):
        def fail(*args, **kwargs):
            raise urllib.error.HTTPError('https://example.com', 503, 'error', {}, None)
        result = check_service(self.service, fail)
        self.assertEqual((result['http_status'], result['failure']), (503, 'http-status'))
        result = check_service({**self.service, 'probe': 'unknown'}, fail)
        self.assertEqual(result['failure'], 'unsupported-probe')
        self.assertIn('latency_ms', result)


if __name__ == '__main__':
    unittest.main()
