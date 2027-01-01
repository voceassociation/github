"""Bounded independent HTTPS observations, not an uptime or geographic coverage claim."""
import json
import math
import time
import urllib.request
import urllib.error
from pathlib import Path

if __package__:
    from .freshness import check_freshness, stamp, utc_now
else:
    from freshness import check_freshness, stamp, utc_now

API = 'https://api.globalping.io/v1/measurements'
COUNTRIES = ('SG', 'JP', 'IN', 'AE', 'SA', 'QA', 'BH', 'KW', 'OM')
TIMING_PHASES = ('dns', 'tcp', 'tls', 'firstByte', 'download')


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


def completed_http_response(row):
    return (row.get('status') == 'finished'
            and type(row.get('http_status')) is int
            and 100 <= row['http_status'] <= 599)


def valid_duration(value):
    """Accept only finite nonnegative JSON numbers, not booleans or strings."""
    return (type(value) is int and value >= 0
            or type(value) is float and math.isfinite(value) and value >= 0)


def validate_timings(raw):
    """Validate reported durations without inferring missing phases or network causes."""
    values = {}
    invalid = []
    if isinstance(raw, dict):
        for name in ('total', *TIMING_PHASES):
            if name not in raw:
                continue
            value = raw[name]
            if valid_duration(value):
                values[name] = value
            else:
                values[name] = None
                if value is not None:
                    invalid.append(name)
    elif raw is not None:
        invalid.append('timings')
    return values if isinstance(raw, dict) else None, {
        'total_valid': valid_duration(values.get('total')),
        'valid_phases': [name for name in TIMING_PHASES if valid_duration(values.get(name))],
        'invalid_fields': invalid,
    }


def add_timing_evidence(report, completed):
    """HTTP coverage and timing evidence are orthogonal; no missing timing becomes zero."""
    observed = {r['country'] for r in completed}
    timed = {r['country'] for r in completed if r['timing_quality']['total_valid']}
    malformed = [r for r in completed if r['timing_quality']['invalid_fields']]
    report['timing_evidence'] = {
        'scope': 'numeric validation of provider-reported durations only; no causal inference or percentile',
        'http_observed_countries': len(observed),
        'valid_total_countries': len(timed),
        'unverified_total_countries': [c for c in COUNTRIES if c in observed and c not in timed],
        'phase_coverage': {
            name: len({r['country'] for r in completed if r['timing_quality']['total_valid']
                       and name in r['timing_quality']['valid_phases']})
            for name in TIMING_PHASES
        },
        'malformed_timing_rows': [
            {'country': r['country'], 'city': r['city'], 'fields': r['timing_quality']['invalid_fields']}
            for r in malformed
        ],
    }


def add_evidence_verdict(report):
    """A successful provider job is not sufficient evidence of healthy coverage."""
    completed = [r for r in report['results'] if completed_http_response(r)]
    observed = {r['country'] for r in completed}
    healthy = observed - {r['country'] for r in completed if not 200 <= r['http_status'] <= 299}
    report['coverage'] = {
        'expected_countries': len(COUNTRIES),
        'completed_http_countries': len(observed),
        'healthy_http_countries': len(healthy),
        'unverified_countries': [c for c in COUNTRIES if c not in observed],
    }
    report['confirmed_server_errors'] = [
        {'country': r['country'], 'city': r.get('city'), 'http_status': r['http_status']}
        for r in confirmed_server_errors(report)
    ]
    report['unexpected_http_responses'] = [
        {'country': r['country'], 'city': r.get('city'), 'http_status': r['http_status']}
        for r in completed if not 200 <= r['http_status'] <= 299 and r['http_status'] < 500
    ]
    add_timing_evidence(report, completed)
    reasons = []
    if report['status'] == 'provider-error':
        reasons.append('provider-error')
    elif report['status'] != 'finished':
        reasons.append('measurement-incomplete')
    if report['coverage']['unverified_countries']:
        reasons.append('coverage-gap')
    if report['malformed_probe_count']:
        reasons.append('malformed-probe')
    if report['incomplete_probe_count']:
        reasons.append('probe-incomplete')
    if report['confirmed_server_errors']:
        reasons.append('confirmed-http-5xx')
    if report['unexpected_http_responses']:
        reasons.append('unexpected-http-status')
    if report['timing_evidence']['unverified_total_countries']:
        reasons.append('latency-evidence-gap')
    if report['timing_evidence']['malformed_timing_rows']:
        reasons.append('malformed-timing')
    report['alert_reasons'] = reasons
    report['verdict'] = (
        'http-non-2xx-observed' if report['confirmed_server_errors'] or report['unexpected_http_responses']
        else 'insufficient-evidence' if reasons
        else 'all-requested-countries-http-2xx'
    )


def require_object(value):
    if not isinstance(value, dict):
        raise ValueError('expected provider JSON object')
    return value


def run():
    started_at = utc_now()
    output = {'provider': 'Globalping', 'scope': 'HTTPS root only; not MCP; selected probes are independent and availability is not guaranteed', 'requested_countries': list(COUNTRIES), 'measurement': None, 'status': 'unknown', 'results': [], 'missing_countries': list(COUNTRIES), 'malformed_probe_count': 0, 'incomplete_probe_count': 0}
    body = json.dumps({'type': 'http', 'target': 'voce.life', 'locations': [{'country': c, 'limit': 1} for c in COUNTRIES]}).encode()
    seen = set()
    try:
        created = require_object(request_json(API, body))
        mid = created['id']
        if not isinstance(mid, str) or not mid.isalnum() or len(mid) > 64:
            raise ValueError('invalid measurement id')
        output['measurement'] = mid
        for _ in range(10):
            data = require_object(request_json(API + '/' + mid))
            if data.get('status') == 'finished':
                break
            time.sleep(3)
        output['status'] = data.get('status', 'unknown')
        if not isinstance(output['status'], str):
            raise ValueError('invalid measurement status')
        items = data.get('results', [])
        if not isinstance(items, list):
            raise ValueError('invalid measurement results')
        for item in items:
            if not isinstance(item, dict) or not isinstance(item.get('probe'), dict):
                output['malformed_probe_count'] += 1
                continue
            probe, result = item['probe'], item.get('result')
            country = probe.get('country')
            if not isinstance(country, str):
                output['malformed_probe_count'] += 1
                continue
            if country not in COUNTRIES:
                continue
            seen.add(country)
            if not isinstance(result, dict):
                output['malformed_probe_count'] += 1
                continue
            timings, quality = validate_timings(result.get('timings'))
            row = {'country': country, 'city': probe.get('city'), 'status': result.get('status'),
                   'http_status': result.get('statusCode'), 'timings': timings, 'timing_quality': quality}
            if not isinstance(row['status'], str) or (row['status'] == 'finished' and not completed_http_response(row)):
                output['malformed_probe_count'] += 1
            elif row['status'] != 'finished':
                output['incomplete_probe_count'] += 1
            output['results'].append(row)
    except (urllib.error.URLError, TimeoutError, ValueError, KeyError, OSError) as exc:
        output['status'] = 'provider-error'
        output['error_type'] = type(exc).__name__
    output['missing_countries'] = [c for c in COUNTRIES if c not in seen]
    add_evidence_verdict(output)
    output['freshness'] = stamp(started_at, utc_now())
    Path('pulse-globalping.json').write_text(json.dumps(output, indent=2) + '\n')
    print(json.dumps(output, indent=2))
    return output


def main():
    report = run()
    if report['alert_reasons'] or check_freshness(report)['status'] != 'fresh':
        raise SystemExit(1)


if __name__ == '__main__':
    main()
