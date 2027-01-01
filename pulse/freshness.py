"""Temporal validity of a Pulse regional observation, independent of its HTTP verdict."""
import argparse
import datetime as dt
import json
from pathlib import Path

MAX_AGE_SECONDS = 90 * 60  # Hourly observation cadence plus 30 minutes of grace.
SCHEMA = 'voce.pulse.regional-freshness.v1'
UTC = dt.timezone.utc


def utc_now():
    return dt.datetime.now(UTC)


def stamp(started_at, finished_at):
    """Runner UTC bounds for this observation; not provider-signed timestamps."""
    return {
        'schema': SCHEMA,
        'observed_from': started_at.isoformat(),
        'observed_until': finished_at.isoformat(),
        'expires_at': (started_at + dt.timedelta(seconds=MAX_AGE_SECONDS)).isoformat(),
        'max_age_seconds': MAX_AGE_SECONDS,
        'clock': 'observer-runner UTC; not provider-signed',
    }


def parse_utc(value):
    if not isinstance(value, str) or 'T' not in value:
        raise ValueError('timestamp must be an ISO UTC datetime')
    parsed = dt.datetime.fromisoformat(value)
    if parsed.utcoffset() != dt.timedelta(0):
        raise ValueError('timestamp must be UTC')
    return parsed


def check_freshness(report, now=None):
    """Re-evaluate age at consumption time; never trust a previously green verdict."""
    now = utc_now() if now is None else now
    result = {'status': 'unverified', 'reason': None, 'checked_at': now.isoformat(),
              'age_seconds': None, 'expires_at': None, 'max_age_seconds': MAX_AGE_SECONDS}
    metadata = report.get('freshness') if isinstance(report, dict) else None
    if not isinstance(metadata, dict) or metadata.get('schema') != SCHEMA:
        result['reason'] = 'freshness-metadata-missing-or-unsupported'
        return result
    try:
        start = parse_utc(metadata.get('observed_from'))
        end = parse_utc(metadata.get('observed_until'))
        expiry = parse_utc(metadata.get('expires_at'))
        expected = start + dt.timedelta(seconds=MAX_AGE_SECONDS)
    except (ValueError, OverflowError):
        result['reason'] = 'freshness-timestamp-invalid'
        return result
    if type(metadata.get('max_age_seconds')) is not int or metadata['max_age_seconds'] != MAX_AGE_SECONDS or expiry != expected:
        result['reason'] = 'freshness-policy-mismatch'
        return result
    if end < start or end > now:
        result['reason'] = 'freshness-clock-inconsistent'
        return result
    result['expires_at'] = expiry.isoformat()
    result['age_seconds'] = round((now - start).total_seconds(), 3)
    if now >= expiry:
        result.update(status='stale', reason='freshness-expired')
    else:
        result.update(status='fresh', reason=None)
    return result


def audit_file(path, now=None):
    now = utc_now() if now is None else now
    try:
        report = json.loads(Path(path).read_text(encoding='utf-8'))
    except (OSError, UnicodeError, ValueError):
        result = check_freshness(None, now)
        result['reason'] = 'freshness-report-unreadable'
        return result
    return check_freshness(report, now)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('report', help='local pulse-globalping.json')
    parser.add_argument('--output', help='optional JSON audit output')
    args = parser.parse_args(argv)
    result = audit_file(args.report)
    text = json.dumps(result, indent=2) + '\n'
    if args.output:
        Path(args.output).write_text(text, encoding='utf-8')
    print(text, end='')
    return 0 if result['status'] == 'fresh' else 1


if __name__ == '__main__':
    raise SystemExit(main())
