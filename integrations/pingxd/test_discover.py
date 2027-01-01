import io
import json
import unittest
from discover import Client, DiscoveryError, LEGACY, STATELESS, MAX_BYTES, envelope, read_response, summarize

KEY = 'pxd_live_' + 'T' * 32  # synthetic test fixture only
TOOL = {'name': 'get_quota', 'inputSchema': {'type': 'object', 'properties': {}}, 'annotations': {'readOnlyHint': True}}

class Response(io.BytesIO):
    def __init__(self, body=b'', status=200, headers=None):
        super().__init__(body); self.status=status; self.headers=headers or {'Content-Type':'application/json'}
    def getheader(self, name, default=None):
        return self.headers.get(name, default)

class Connection:
    def __init__(self, response, requests):
        self.response=response; self.requests=requests; self.closed=False
    def request(self, method, path, body, headers):
        self.requests.append((method,path,json.loads(body),headers.copy()))
    def getresponse(self): return self.response
    def close(self): self.closed=True

def rpc(id, result):
    return json.dumps({'jsonrpc':'2.0','id':id,'result':result}).encode()

class Tests(unittest.TestCase):
    def client(self, responses, protocol=LEGACY):
        requests=[]; queue=iter(responses)
        return Client(KEY, protocol, lambda: Connection(next(queue),requests)), requests
    def test_legacy_session(self):
        c, q=self.client([Response(rpc(1,{'protocolVersion':LEGACY,'capabilities':{'tools':{}}}),headers={'Content-Type':'application/json','Mcp-Session-Id':'abc'}),Response(status=202),Response(rpc(3,{'tools':[TOOL]}))])
        output=c.discover(); self.assertEqual(output['tool_count'],1); self.assertEqual(output['diagnostic_calls'],0); self.assertFalse(output['prediction_ready'])
        self.assertEqual([r[2]['method'] for r in q],['initialize','notifications/initialized','tools/list']); self.assertEqual(q[2][3]['Mcp-Session-Id'],'abc'); self.assertEqual(q[0][3]['Authorization'],'Bearer '+KEY); self.assertNotIn(KEY,json.dumps(output))
    def test_stateless(self):
        c,q=self.client([Response(rpc(1,{'tools':[TOOL]}))],STATELESS); self.assertEqual(c.discover()['protocol'],STATELESS); self.assertEqual(len(q),1); self.assertEqual(q[0][3]['Mcp-Method'],'tools/list')
    def test_no_diagnostic(self):
        c,_=self.client([])
        with self.assertRaisesRegex(DiscoveryError,'method-not-allowed'): c.request('tools/call')
    def test_missing_key(self):
        with self.assertRaisesRegex(DiscoveryError,'missing-or-invalid-secret'): Client(None)
    def test_no_redirect(self):
        c,q=self.client([Response(status=302)],STATELESS)
        with self.assertRaisesRegex(DiscoveryError,'http-302'): c.discover()
        self.assertEqual(len(q),1)
    def test_401(self):
        c,_=self.client([Response(KEY.encode(),status=401)],STATELESS)
        with self.assertRaisesRegex(DiscoveryError,'http-401'): c.discover()
    def test_sse(self):
        r=Response(b'data: '+rpc(2,{'tools':[TOOL]})+b'\n\n',headers={'Content-Type':'text/event-stream'}); self.assertIn('tools',read_response(r,2))
    def test_oversize(self):
        with self.assertRaisesRegex(DiscoveryError,'oversize-response'): read_response(Response(b' '* (MAX_BYTES+1)),1)
    def test_mismatched_id(self):
        with self.assertRaisesRegex(DiscoveryError,'invalid-rpc-envelope'): envelope(rpc(3,{}),2)
    def test_secret_not_exported(self):
        bad=dict(TOOL,name=KEY)
        with self.assertRaisesRegex(DiscoveryError,'invalid-tool-or-schema'): summarize({'tools':[bad]},LEGACY,KEY)
    def test_partial_catalog(self):
        self.assertFalse(summarize({'tools':[TOOL],'nextCursor':'secret-cursor'},LEGACY,KEY)['catalog_complete'])
    def test_duplicate_and_invalid_required(self):
        with self.assertRaises(DiscoveryError): summarize({'tools':[TOOL,TOOL]},LEGACY,KEY)
        bad=dict(TOOL,inputSchema={'type':'object','required':['unknown']})
        with self.assertRaises(DiscoveryError): summarize({'tools':[bad]},LEGACY,KEY)

if __name__=='__main__': unittest.main()
