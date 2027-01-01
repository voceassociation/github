import datetime as dt
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import freshness


class FreshnessTests(unittest.TestCase):
    def setUp(self):
        self.start = dt.datetime(2026, 12, 31, 18, 0, tzinfo=dt.timezone.utc)
        self.end = self.start + dt.timedelta(seconds=10)
        self.report = {'verdict': 'all-requested-countries-http-2xx',
                       'freshness': freshness.stamp(self.start, self.end)}

    def after(self, seconds):
        return self.start + dt.timedelta(seconds=seconds)

    def check(self, seconds):
        return freshness.check_freshness(self.report, self.after(seconds))

    def test_fresh_then_expired_without_mutating_original_green_verdict(self):
        self.assertEqual(self.check(5399)['status'], 'fresh')
        self.assertEqual(self.check(5400)['status'], 'stale')
        self.assertEqual(self.check(5401)['reason'], 'freshness-expired')
        self.assertEqual(self.report['verdict'], 'all-requested-countries-http-2xx')

    def test_expiry_anchored_to_observation_start_not_report_write(self):
        self.assertEqual(self.report['freshness']['expires_at'], self.after(5400).isoformat())
        self.assertEqual(self.check(60)['age_seconds'], 60)

    def test_legacy_report_not_assumed_current(self):
        for report in ({'status': 'finished'}, None, {'freshness': {}}, []):
            with self.subTest(report=report):
                self.assertEqual(freshness.check_freshness(report, self.after(60))['status'], 'unverified')

    def test_forged_extended_expiry_or_policy_is_rejected(self):
        self.report['freshness']['expires_at'] = self.after(10800).isoformat()
        self.assertEqual(self.check(60)['reason'], 'freshness-policy-mismatch')
        self.report['freshness']['max_age_seconds'] = 10800
        self.assertEqual(self.check(60)['status'], 'unverified')

    def test_future_or_reversed_clock_is_rejected(self):
        self.assertEqual(self.check(9)['reason'], 'freshness-clock-inconsistent')
        self.report['freshness']['observed_until'] = self.after(-1).isoformat()
        self.assertEqual(self.check(60)['reason'], 'freshness-clock-inconsistent')

    def test_naive_invalid_non_utc_timestamps_fail(self):
        for value in ('not a date', '2026-12-31T18:00:00', '2026-12-31T18:00:00+01:00', None, 42):
            with self.subTest(value=value):
                self.report['freshness']['observed_from'] = value
                self.assertEqual(self.check(60)['reason'], 'freshness-timestamp-invalid')

    def test_fresh_provider_failure_not_labeled_healthy(self):
        self.report['verdict'] = 'insufficient-evidence'
        self.report['alert_reasons'] = ['provider-error']
        self.assertEqual(self.check(60)['status'], 'fresh')
        self.assertEqual(self.report['alert_reasons'], ['provider-error'])

    def test_cli_rejects_stale_artifact_and_writes_audit(self):
        with tempfile.TemporaryDirectory() as directory:
            report_path = Path(directory) / 'regional.json'
            audit_path = Path(directory) / 'audit.json'
            report_path.write_text(json.dumps(self.report))
            with patch('freshness.utc_now', return_value=self.after(5400)), patch('builtins.print'):
                self.assertEqual(freshness.main([str(report_path), '--output', str(audit_path)]), 1)
            self.assertEqual(json.loads(audit_path.read_text())['status'], 'stale')
            with patch('freshness.utc_now', return_value=self.after(60)), patch('builtins.print'):
                self.assertEqual(freshness.main([str(report_path), '--output', str(audit_path)]), 0)
            self.assertEqual(json.loads(audit_path.read_text())['status'], 'fresh')

    def test_missing_or_malformed_artifact_fails_closed(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'regional.json'
            self.assertEqual(freshness.audit_file(path, self.after(60))['reason'], 'freshness-report-unreadable')
            path.write_text('{invalid')
            self.assertEqual(freshness.audit_file(path, self.after(60))['status'], 'unverified')

    def test_regional_collector_stamps_the_observation_even_if_provider_fails(self):
        import globalping
        with patch('globalping.utc_now', side_effect=[self.start, self.end]), \
             patch('globalping.request_json', return_value={'id': '../bad'}), \
             patch('globalping.Path.write_text') as write, patch('builtins.print'):
            report = globalping.run()
        write.assert_called_once()
        self.assertEqual(report['status'], 'provider-error')
        self.assertEqual(report['freshness'], freshness.stamp(self.start, self.end))
        self.assertEqual(freshness.check_freshness(report, self.after(60))['status'], 'fresh')
        self.assertIn('provider-error', report['alert_reasons'])

    def test_regional_main_rejects_old_report_even_with_no_http_alerts(self):
        import globalping
        self.report['alert_reasons'] = []
        with patch('globalping.run', return_value=self.report), \
             patch('freshness.utc_now', return_value=self.after(5400)):
            with self.assertRaises(SystemExit) as raised:
                globalping.main()
        self.assertEqual(raised.exception.code, 1)
