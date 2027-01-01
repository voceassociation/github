"""Read a single, verified PingXD quota tool response; no diagnostic requests."""
import json
import os
import sys
from discover import Client, DiscoveryError

# Never publish arbitrary strings, provider identifiers, URLs or account details.
# Allow only a bounded, explicitly named quota/plan vocabulary in the report.
CONTAINERS = {'data','quota','quotas','usage','limits','credits','daily','monthly','remaining','used','total','api','network','web','tests','diagnostics','dailyquota','monthlyquota','dailycredits','monthlycredits','result'}
COUNTERS = {'quota','limit','remaining','used','total','available','max','credits','remainingcredits','usedcredits','totalcredits','dailylimit','dailyremaining','dailyused','dailyquota','monthlylimit','monthlyremaining','monthlyused','monthlyquota','remainingquota','quotaused','quotalimit','dailycredits','monthlycredits','count','maxrequests','remainingrequests','requestsused','requestlimit'}
PLANS = {'free','free member','free_member','free-member','unsigned','pro','enterprise','starter','basic','premium','trial'}
def canonical(s):
    return s.lower().replace('_','').replace('-','') if isinstance(s,str) else ''
def extract_payload(result):
    if not isinstance(result,dict) or result.get('isError') is True:
        raise DiscoveryError('quota-tool-error')
    if isinstance(result.get('structuredContent'),dict):
        return result['structuredContent']
    content=result.get('content')
    if not isinstance(content,list) or len(content)!=1 or not isinstance(content[0],dict) or content[0].get('type')!='text':
        raise DiscoveryError('unsupported-quota-envelope')
    try:
        value=json.loads(content[0]['text'])
    except (ValueError, KeyError, TypeError):
        raise DiscoveryError('unrecognized-quota-format') from None
    if not isinstance(value,dict):
        raise DiscoveryError('unrecognized-quota-format')
    return value

def summarize_quota(payload):
    counters={}; plans=set(); checked=0
    def walk(node,path=(),depth=0):
        nonlocal checked
        if not isinstance(node,dict) or depth>5 or len(node)>100:
            return
        for k,v in node.items():
            checked+=1
            if checked>400: raise DiscoveryError('quota-schema-too-large')
            name=canonical(k)
            if name in ('plan','tier','subscriptionplan','accountplan','membership') and isinstance(v,str) and v.lower() in PLANS:
                plans.add(v.lower())
            if name in COUNTERS and type(v) is int and 0 <= v <= 10_000_000:
                newpath='.'.join((*path,name))
                if newpath in counters: raise DiscoveryError('ambiguous-quota-counter')
                counters[newpath]=v
            if name in CONTAINERS and isinstance(v,dict):
                walk(v,(*path,name),depth+1)
    walk(payload)
    return {'quota_response_received':True,'recognized_plan':next(iter(plans)) if len(plans)==1 else None,
            'quota_counters':counters,'quota_fields_recognized':bool(counters),
            'diagnostic_calls':0,'regional_measurements':0,'prediction_ready':False,
            'spending_authorized':False}

def read_quota(client):
    cat=client.discover()
    if not cat['catalog_complete'] or not any(t['name']=='pingxd_get_quota' and not t['fields'] and not t['required'] for t in cat['tools']):
        raise DiscoveryError('quota-capability-not-verified')
    result=client.request('tools/call',{'name':'pingxd_get_quota','arguments':{}})
    return summarize_quota(extract_payload(result))

def main():
    try:
        result=read_quota(Client(os.environ.get('PINGXD_API_KEY'),quota_enabled=True))
    except DiscoveryError as err:
        print(json.dumps({'provider':'PingXD','quota_response_received':False,'reason':str(err),'diagnostic_calls':0}))
        return 1
    print(json.dumps({'provider':'PingXD',**result},indent=2,sort_keys=True))
    # Unknown schema is observational evidence, not authorization to spend credits.
    return 0

if __name__=='__main__':
    sys.exit(main())
