"""One bounded existing-history read: never start a diagnostic or expose raw history."""
import datetime as dt
import json
import math
import os
import sys
from discover import Client, DiscoveryError

TARGETS = {'https://voce.life': 'voce-web', 'https://voce.life/': 'voce-web',
           'https://voce.life/mcp': 'voce-public-mcp'}
REGIONS = {'india': 'IN', 'in': 'IN', 'singapore': 'SG', 'sg': 'SG',
           'dubai': 'AE-DU', 'muscat': 'OM-MA', 'united arab emirates': 'AE',
           'oman': 'OM', 'japan': 'JP', 'jp': 'JP', 'united states': 'US', 'us': 'US',
           'united kingdom': 'GB', 'gb': 'GB', 'germany': 'DE', 'de': 'DE',
           'france': 'FR', 'fr': 'FR', 'australia': 'AU', 'au': 'AU',
           'canada': 'CA', 'ca': 'CA', 'brazil': 'BR', 'br': 'BR'}
LIST_NAMES = {'history', 'records', 'items', 'tests', 'results', 'data'}
WRAPPERS = {'data', 'result', 'history', 'response'}


def extract_records(result):
    if not isinstance(result, dict) or result.get('isError') is True:
        raise DiscoveryError('history-tool-error')
    value = result.get('structuredContent')
    if not isinstance(value, dict):
        content = result.get('content')
        if (not isinstance(content, list) or len(content) != 1
                or not isinstance(content[0], dict) or content[0].get('type') != 'text'):
            raise DiscoveryError('unsupported-history-envelope')
        try:
            value = json.loads(content[0]['text'])
        except (ValueError, TypeError, KeyError):
            raise DiscoveryError('unsupported-history-envelope') from None
    lists = []
    if isinstance(value, list):
        lists.append(value)
    def visit(node, depth=0):
        if not isinstance(node, dict) or len(node) > 100 or depth > 3:
            return
        for k, v in node.items():
            if k in LIST_NAMES and isinstance(v, list):
                lists.append(v)
            elif k in WRAPPERS and isinstance(v, dict):
                visit(v, depth + 1)
    visit(value)
    if len(lists) != 1:
        raise DiscoveryError('unknown-or-ambiguous-history-schema')
    if len(lists[0]) > 25:
        raise DiscoveryError('history-page-exceeds-request')
    return lists[0]


def _single(record, keys):
    vals = [record[k] for k in keys if k in record]
    return vals[0] if len(vals) == 1 else None


def normalize(row, now):
    if not isinstance(row, dict):
        return None
    target = _single(row, ('url', 'target_url', 'targetUrl'))
    if not isinstance(target, str) or target not in TARGETS:
        return None
    region = _single(row, ('actual_location', 'actualLocation', 'probe_location', 'probeLocation'))
    if not isinstance(region, str) or region.lower() not in REGIONS:
        return None
    instant = _single(row, ('measured_at', 'measuredAt', 'observed_at', 'observedAt'))
    if not isinstance(instant, str) or len(instant) > 40:
        return None
    try:
        when = dt.datetime.fromisoformat(instant.replace('Z', '+00:00'))
    except ValueError:
        return None
    if when.tzinfo is None or not now - dt.timedelta(days=30) <= when <= now:
        return None
    method = row.get('method')
    if method not in ('GET', 'POST') or (TARGETS[target] == 'voce-web' and method != 'GET'):
        return None
    code = _single(row, ('status_code', 'statusCode', 'http_status', 'httpStatus'))
    latency = _single(row, ('latency_ms', 'latencyMs'))
    if type(code) is not int or not 200 <= code < 300 or type(latency) not in (int, float) or not 0 <= latency <= 600_000 or not math.isfinite(latency):
        return None
    return {'provider': 'PingXD', 'target': TARGETS[target], 'reported_probe_region': REGIONS[region.lower()],
            'observed_utc': when.astimezone(dt.timezone.utc).isoformat(), 'http_method': method,
            'http_status': code, 'provider_latency_ms': latency, 'metric': 'provider-reported-http-latency'}


def summarize_records(rows, now=None):
    now = now or dt.datetime.now(dt.timezone.utc)
    observations = []
    # Repeated timestamp/region/target/method is ambiguous, not extra independent evidence.
    by_key = {}
    duplicates = set()
    for row in rows:
        v = normalize(row, now)
        if v is None:
            continue
        key = (v['target'], v['reported_probe_region'], v['observed_utc'], v['http_method'])
        if key in by_key:
            duplicates.add(key)
        else:
            by_key[key] = v
    for key, value in sorted(by_key.items()):
        if key not in duplicates:
            observations.append(value)
    return {'provider': 'PingXD', 'history_response_received': True, 'page_limit': 25,
            'records_returned': len(rows), 'admitted_public_observations': len(observations),
            'ambiguous_duplicate_groups': len(duplicates), 'observations': observations,
            'diagnostic_calls': 0, 'new_regional_measurements': 0, 'spending_authorized': False,
            'prediction_ready': False, 'mcp_protocol_verified': False,
            'sampling': 'historical-irregular; not fixed-cadence model input'}


def read_history(client):
    cat = client.discover()
    if not cat['catalog_complete'] or not any(
            t['name'] == 'pingxd_get_history' and t['fields'] == ['limit', 'page'] and not t['required']
            for t in cat['tools']):
        raise DiscoveryError('history-capability-not-verified')
    result = client.request('tools/call', {'name': 'pingxd_get_history', 'arguments': {'page': 1, 'limit': 25}})
    return summarize_records(extract_records(result))


def main():
    try:
        result = read_history(Client(os.environ.get('PINGXD_API_KEY'), history_enabled=True))
    except DiscoveryError as err:
        print(json.dumps({'provider': 'PingXD', 'history_response_received': False,
                          'reason': str(err), 'diagnostic_calls': 0}))
        return 1
    print(json.dumps(result, indent=2, sort_keys=True))
    return 0


if __name__ == '__main__':
    sys.exit(main())
