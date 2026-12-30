"""Bounded synthetic health checks; one observation is not an availability SLO."""
import datetime
import json
import re
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

MAX_BODY = 65536


def mcp_valid(body):
    text = body.decode('utf-8', errors='replace')
    payloads = [line[5:].strip() for line in text.splitlines() if line.startswith('data:')]
    for payload in payloads or [text]:
        try:
            obj = json.loads(payload)
            value = obj.get('result')
            if (obj.get('jsonrpc') == '2.0' and obj.get('id') == 1
                    and isinstance(value, dict)
                    and isinstance(value.get('protocolVersion'), str)
                    and value['protocolVersion']
                    and isinstance(value.get('serverInfo'), dict)
                    and value['serverInfo'].get('name')
                    and not obj.get('error')):
                return True
        except (ValueError, AttributeError):
            continue
    return False


def read_mcp_response(response):
    """Read one complete SSE event without waiting for a persistent stream to close."""
    content_type = response.headers.get('Content-Type', '').split(';', 1)[0].strip().lower()
    if content_type != 'text/event-stream':
        body = response.read(MAX_BODY + 1)
        return 'response-too-large' if len(body) > MAX_BODY else (None if mcp_valid(body) else 'mcp-contract-mismatch')
    size = 0
    data = []
    while True:
        line = response.readline(MAX_BODY + 1)
        size += len(line)
        if size > MAX_BODY:
            return 'response-too-large'
        if not line:
            return 'mcp-contract-mismatch'
        line = line.rstrip(b'\r\n')
        if not line:
            if data:
                body = b'\n'.join(data)
                try:
                    obj = json.loads(body)
                except (ValueError, UnicodeDecodeError):
                    data = []
                    continue
                if isinstance(obj, dict) and obj.get('id') == 1:
                    return None if mcp_valid(body) else 'mcp-contract-mismatch'
            data = []
        elif line.startswith(b'data:'):
            data.append(line[5:].removeprefix(b' '))


def edge_metadata(headers):
    """Return only bounded Cloudflare response metadata, never the request identifier."""
    ray = headers.get('CF-Ray', '')
    match = re.fullmatch(r'[0-9a-fA-F]{16,32}-([A-Z]{3})', ray)
    cache = headers.get('CF-Cache-Status', '').upper()
    allowed = {'HIT', 'MISS', 'BYPASS', 'DYNAMIC', 'EXPIRED', 'STALE', 'UPDATING', 'REVALIDATED'}
    return {'cloudflare_edge_code': match.group(1) if match else None,
            'cache_status': cache if cache in allowed else None}


def check_service(service, opener=urllib.request.urlopen):
    result = {'id': service['id'], 'url': service['url'], 'verified': False,
              'http_status': None, 'failure': None}
    start = time.monotonic()
    try:
        headers = {'User-Agent': 'VOCE-Pulse/1.1'}
        data = None
        if service['probe'] == 'mcp_initialize':
            headers.update({'Content-Type': 'application/json', 'Accept': 'application/json, text/event-stream'})
            data = json.dumps({'jsonrpc': '2.0', 'id': 1, 'method': 'initialize', 'params': {
                'protocolVersion': '2025-03-26', 'capabilities': {},
                'clientInfo': {'name': 'VOCE Pulse', 'version': '1.1'}}}).encode()
        elif service['probe'] != 'http':
            result['failure'] = 'unsupported-probe'
            return result
        request = urllib.request.Request(service['url'], data=data, headers=headers)
        with opener(request, timeout=15) as response:
            result['http_status'] = response.status
            result['edge'] = edge_metadata(response.headers)
            if not 200 <= response.status < 300:
                result['failure'] = 'http-status'
            elif data:
                result['failure'] = read_mcp_response(response)
                result['verified'] = result['failure'] is None
            else:
                result['verified'] = True
    except urllib.error.HTTPError as exc:
        result['http_status'] = exc.code
        result['failure'] = 'http-status'
    except (TimeoutError, urllib.error.URLError, OSError):
        result['failure'] = 'transport-or-timeout'
    finally:
        result['latency_ms'] = round((time.monotonic() - start) * 1000, 2)
    return result


def main():
    registry = json.loads(Path('pulse/registry.json').read_text())
    services = registry['services']
    with ThreadPoolExecutor(max_workers=4) as pool:
        results = list(pool.map(check_service, services))
    report = {'checked_at': datetime.datetime.now(datetime.timezone.utc).isoformat(),
              'targets': registry['targets'], 'services': results,
              'registered_agent_records': len(registry['agents']),
              'verified_agent_count': None, 'verified_country_count': None,
              'observation': {'vantage': 'single GitHub Actions runner; region unknown',
                              'expected': len(services), 'observed': len(results),
                              'successful': sum(r['verified'] for r in results),
                              'latency': 'one end-to-end request per service, not p95 or uptime',
                              'edge_scope': 'Cloudflare response edge code only; not user location or global coverage'},
              'note': 'Service checks do not establish third-party agent integration or activity.'}
    Path('pulse-report.json').write_text(json.dumps(report, indent=2) + '\n')
    print(json.dumps(report, indent=2))
    if not all(r['verified'] for r in results):
        raise SystemExit(1)


if __name__ == '__main__':
    main()
