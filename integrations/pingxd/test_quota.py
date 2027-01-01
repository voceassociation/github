import json
import unittest
from discover import Client, DiscoveryError, LEGACY, STATELESS
from quota import read_quota, summarize_quota, extract_payload
from test_discover import KEY, Response, Connection, rpc

TOOL={'name':'pingxd_get_quota','inputSchema':{'type':'object','properties':{}}}
def fixture(result,tool=TOOL):
    responses=iter([Response(rpc(1,{'protocolVersion':LEGACY,'capabilities':{'tools':{}}})),Response(status=202),Response(rpc(3,{'tools':[tool]})),Response(rpc(4,result))])
    requests=[]
    return Client(KEY,LEGACY,lambda:Connection(next(responses),requests),quota_enabled=True),requests

class QuotaTests(unittest.TestCase):
    def test_read_only_quota_exact(self):
        c,requests=fixture({'structuredContent':{'plan':'free','quota':{'remaining':20,'used':2},'userEmail':'private@example.com','token':KEY}})
        r=read_quota(c); self.assertEqual(r['quota_counters'],{'quota.remaining':20,'quota.used':2}); self.assertEqual(r['recognized_plan'],'free')
        self.assertEqual(requests[-1][2]['params'],{'name':'pingxd_get_quota','arguments':{}})
        self.assertNotIn(KEY,json.dumps(r)); self.assertNotIn('private@example.com',json.dumps(r)); self.assertFalse(r['spending_authorized'])
        self.assertEqual(len(requests),4)
        with self.assertRaises(DiscoveryError): c.request('tools/call',{'name':'pingxd_get_quota','arguments':{}})
    def test_no_quota_before_catalog(self):
        c,_=fixture({})
        with self.assertRaises(DiscoveryError): c.request('tools/call',{'name':'pingxd_get_quota','arguments':{}})
    def test_reject_diagnostic(self):
        c,_=fixture({}); c.discover()
        with self.assertRaises(DiscoveryError): c.request('tools/call',{'name':'pingxd_api_speed_test','arguments':{}})
        with self.assertRaises(DiscoveryError): c.request('tools/call',{'name':'pingxd_get_quota','arguments':{'url':'https://voce.life'}})
    def test_unexpected_catalog(self):
        c,q=fixture({},dict(TOOL,name='other'))
        with self.assertRaisesRegex(DiscoveryError,'quota-capability-not-verified'): read_quota(c)
        self.assertEqual(len(q),3)
    def test_tool_error(self):
        with self.assertRaisesRegex(DiscoveryError,'quota-tool-error'): extract_payload({'isError':True,'content':[{'type':'text','text':KEY}]})
    def test_json_text(self):
        self.assertEqual(extract_payload({'content':[{'type':'text','text':'{"remaining":5}'}]}),{'remaining':5})
    def test_unknown_and_bool_values(self):
        r=summarize_quota({'quota':{'remaining':True,'limit':-2},'credits':{'used':2},'user':{'email':'private','count':123}})
        self.assertEqual(r['quota_counters'],{'credits.used':2})
        self.assertFalse(r['prediction_ready'])
    def test_unknown_shape_never_authorizes(self):
        r=summarize_quota({'message': 'unrecognized', 'id':123})
        self.assertFalse(r['quota_fields_recognized']); self.assertFalse(r['spending_authorized'])
    def test_known_credit_aliases_and_decimal_strings(self):
        r=summarize_quota({'plan':'free','credit_balance':{'daily_credit_limit':150,'credits_used_today':'2','credits_remaining_today':'148'}})
        self.assertEqual(r['quota_counters'],{'creditbalance.dailycreditlimit':150,'creditbalance.creditsusedtoday':2,'creditbalance.creditsremainingtoday':148})
        self.assertEqual(r['quota_counter_types'],{'creditbalance.dailycreditlimit':'integer','creditbalance.creditsusedtoday':'decimal-string','creditbalance.creditsremainingtoday':'decimal-string'})
        self.assertFalse(r['spending_authorized'])
    def test_reject_noncanonical_or_oversized_strings(self):
        r=summarize_quota({'credits_remaining': '000150','daily_credit_limit':'10000001','credits_used': '2.0','used_today': True,'credits_available':' 3'})
        self.assertFalse(r['quota_fields_recognized'])
        self.assertTrue(all(v=='invalid' for v in r['quota_counter_types'].values()))
    def test_unknown_shape_counts_only(self):
        r=summarize_quota({'plan':'free','private-account-9876':123,'secret-name':{'limit':999},'id':'1234','text':'private@example.com'})
        self.assertEqual(r['unmapped_numeric_fields'],2)
        self.assertEqual(r['unmapped_object_fields'],1)
        self.assertFalse(r['quota_fields_recognized'])
        for v in ('private-account-9876','secret-name','private@example.com','999','1234'):
            self.assertNotIn(v,json.dumps(r))
    def test_canonical_alias_collision_fails(self):
        with self.assertRaisesRegex(DiscoveryError,'ambiguous-quota-counter'):
            summarize_quota({'credits_remaining': '148','creditsRemaining':148})
if __name__=='__main__': unittest.main()
