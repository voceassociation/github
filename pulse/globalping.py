"""Bounded independent HTTPS observations, not an uptime or geographic coverage claim."""
import json
import time
import urllib.request
import urllib.error
from pathlib import Path

API = 'https://api.globalping.io/v1/measurements'
COUNTRIES = ('SG', 'JP', 'IN', 'AE', 'SA', 'QA', 'BH', 'KW', 'OM')


def request_json(url, data=None):
    req = urllib.request.Request(url, data=data, headers={'User-Agent': 'VOCE-Pulse/1.0', 'Content-Type': 'application/json', 'Accept': 'application/json'})
    with urllib.request.urlopen(req, timeout=12) as response:
        return json.load(response)


def confirmed_server_errors(report):
    """Count only completed regional responses explicitly reporting HTTP 5xx."""
    return [r for r in report.get('results', [])
            if r.get('status') == 'finished'
            and type(r.get('http_status')) is int
            and 500 <= r['http_status'] <= 599]


def run():
    output = {'provider': 'Globalping', 'scope': 'HTTPS root only; not MCP; selected probes are independent and availability is not guaranteed', 'requested_countries': list(COUNTRIES), 'measurement': None, 'status': 'unknown', 'results': [], 'missing_countries': list(COUNTRIES)}
    body = json.dumps({'type': 'http', 'target': 'voce.life', 'locations': [{'country': c, 'limit': 1} for c in COUNTRIES]}).encode()
    try:
        created = request_json(API, body)
        mid = created['id']
        if not isinstance(mid, str) or not mid.isalnum() or len(mid) > 64:
            raise ValueError('invalid measurement id')
        output['measurement'] = mid
        for _ in range(10):
            data = request_json(API + '/' + mid)
            if data.get('status') == 'finished':
                break
            time.sleep(3)
        output['status'] = data.get('status', 'unknown')
        seen = set()
        for item in data.get('results', []):
            probe, result = item.get('probe', {}), item.get('result', {})
            country = probe.get('country')
            if country not in COUNTRIES:
                continue
            seen.add(country)
            output['results'].append({'country': country, 'city': probe.get('city'), 'status': result.get('status'), 'http_status': result.get('statusCode'), 'timings': result.get('timings')})
        output['missing_countries'] = [c for c in COUNTRIES if c not in seen]
    except (urllib.error.URLError, TimeoutError, ValueError, KeyError, OSError) as exc:
        output['status'] = 'provider-error'
        output['error_type'] = type(exc).__name__
    output['confirmed_server_errors'] = [
        {'country': r['country'], 'city': r.get('city'), 'http_status': r['http_status']}
        for r in confirmed_server_errors(output)
    ]
    Path('pulse-globalping.json').write_text(json.dumps(output, indent=2) + '\n')
    print(json.dumps(output, indent=2))
    return output

if __name__ == '__main__':
    report = run()
    if report['status'] != 'finished' or confirmed_server_errors(report):
        raise SystemExit(1)
