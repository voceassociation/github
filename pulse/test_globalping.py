import unittest
from unittest.mock import patch
import globalping

class RegionalTests(unittest.TestCase):
    @patch('globalping.Path.write_text')
    @patch('globalping.request_json')
    def test_missing_probes_are_not_successes(self, req, write):
        req.side_effect = [{'id': 'abc123'}, {'status': 'finished', 'results': [{'probe': {'country': 'SG', 'city': 'Singapore'}, 'result': {'status': 'finished', 'statusCode': 200, 'timings': {'total': 20}}}]}]
        report = globalping.run()
        self.assertEqual(report['results'][0]['http_status'], 200)
        self.assertNotIn('SG', report['missing_countries'])
        self.assertIn('AE', report['missing_countries'])

    @patch('globalping.Path.write_text')
    @patch('globalping.request_json', return_value={'id': '../bad'})
    def test_invalid_id_fails_closed(self, req, write):
        self.assertEqual(globalping.run()['status'], 'provider-error')
        self.assertEqual(req.call_count, 1)

class ConfirmedServerErrorTests(unittest.TestCase):
    def test_only_completed_5xx_responses_are_confirmed(self):
        rows = [
            {'status': 'finished', 'http_status': 503, 'country': 'AE'},
            {'status': 'finished', 'http_status': 200, 'country': 'SG'},
            {'status': 'failed', 'http_status': None, 'country': 'OM'},
            {'status': 'finished', 'http_status': None, 'country': 'QA'},
            {'status': 'finished', 'http_status': '503', 'country': 'BH'},
        ]
        self.assertEqual(globalping.confirmed_server_errors({'results': rows}), [rows[0]])
        self.assertEqual(globalping.confirmed_server_errors({}), [])


class EvidenceVerdictTests(unittest.TestCase):
    @staticmethod
    def probe(country, code=200, status='finished'):
        return {'probe': {'country': country, 'city': country},
                'result': {'status': status, 'statusCode': code, 'timings': {'total': 25, 'dns': 5}}}

    def observe(self, payload):
        with patch('globalping.request_json', side_effect=[{'id': 'abc123'}, payload]) as req, \
             patch('globalping.Path.write_text') as write, patch('builtins.print'):
            report = globalping.run()
        self.assertEqual(req.call_count, 2)
        write.assert_called_once()
        import json
        self.assertEqual(json.loads(write.call_args.args[0]), report)
        return report

    def all_probes(self):
        return [self.probe(c) for c in globalping.COUNTRIES]

    def assert_alert(self, report):
        with patch('globalping.run', return_value=report):
            with self.assertRaises(SystemExit) as raised:
                globalping.main()
        self.assertEqual(raised.exception.code, 1)

    def test_complete_healthy_observation_passes(self):
        report = self.observe({'status': 'finished', 'results': self.all_probes()})
        self.assertEqual(report['verdict'], 'all-requested-countries-http-2xx')
        self.assertEqual(report['coverage'], {'expected_countries': 9,
                         'completed_http_countries': 9, 'healthy_http_countries': 9,
                         'unverified_countries': []})
        self.assertEqual(report['alert_reasons'], [])
        with patch('globalping.run', return_value=report):
            globalping.main()

    def test_missing_country_cannot_be_replaced_by_duplicate_probe(self):
        probes = self.all_probes()[:-1] + [self.probe('SG')]
        report = self.observe({'status': 'finished', 'results': probes})
        self.assertEqual(report['coverage']['completed_http_countries'], 8)
        self.assertEqual(report['missing_countries'], ['OM'])
        self.assertEqual(report['coverage']['unverified_countries'], ['OM'])
        self.assertEqual(report['verdict'], 'insufficient-evidence')
        self.assertEqual(report['alert_reasons'], ['coverage-gap'])
        self.assert_alert(report)

    def test_failed_probe_has_location_but_no_http_coverage(self):
        probes = self.all_probes()[:-1] + [self.probe('OM', None, 'failed')]
        report = self.observe({'status': 'finished', 'results': probes})
        self.assertEqual(report['missing_countries'], [])
        self.assertEqual(report['coverage']['unverified_countries'], ['OM'])
        self.assertEqual(report['alert_reasons'], ['coverage-gap', 'probe-incomplete'])
        self.assertEqual(report['confirmed_server_errors'], [])
        self.assert_alert(report)

    def test_malformed_rows_do_not_hide_confirmed_server_failure(self):
        probes = [None, {'probe': {'country': 'OM'}, 'result': []},
                  self.probe('SG', '200'), self.probe('AE', 503)]
        report = self.observe({'status': 'finished', 'results': probes})
        self.assertEqual(report['malformed_probe_count'], 3)
        self.assertEqual(report['coverage']['completed_http_countries'], 1)
        self.assertEqual(report['confirmed_server_errors'],
                         [{'country': 'AE', 'city': 'AE', 'http_status': 503}])
        self.assertEqual(report['alert_reasons'],
                         ['coverage-gap', 'malformed-probe', 'confirmed-http-5xx'])
        self.assertEqual(report['verdict'], 'http-non-2xx-observed')
        self.assert_alert(report)

    def test_non_2xx_is_not_mislabeled_server_failure_even_with_duplicate_200(self):
        probes = self.all_probes() + [self.probe('SG', 403), self.probe('OM', 302)]
        report = self.observe({'status': 'finished', 'results': probes})
        self.assertEqual(report['coverage']['completed_http_countries'], 9)
        self.assertEqual(report['coverage']['healthy_http_countries'], 7)
        self.assertEqual(report['confirmed_server_errors'], [])
        self.assertEqual([r['http_status'] for r in report['unexpected_http_responses']], [403, 302])
        self.assertEqual(report['alert_reasons'], ['unexpected-http-status'])
        self.assert_alert(report)

    def test_invalid_provider_envelope_still_writes_report(self):
        for payload in (None, [], {'status': 'finished', 'results': {}},
                        {'status': 'finished', 'results': None}):
            with self.subTest(payload=payload):
                report = self.observe(payload)
                self.assertEqual(report['status'], 'provider-error')
                self.assertEqual(report['alert_reasons'], ['provider-error', 'coverage-gap'])
                self.assert_alert(report)

    def test_invalid_http_codes_do_not_verify_coverage(self):
        for value in (True, '200', 200.0, -1, 600, None):
            with self.subTest(value=value):
                probes = self.all_probes()[:-1] + [self.probe('OM', value)]
                report = self.observe({'status': 'finished', 'results': probes})
                self.assertEqual(report['coverage']['unverified_countries'], ['OM'])
                self.assertEqual(report['alert_reasons'], ['coverage-gap', 'malformed-probe'])
                self.assert_alert(report)

    def test_poll_timeout_preserves_partial_evidence_and_alerts(self):
        payload = {'status': 'in-progress', 'results': [self.probe('OM')]}
        with patch('globalping.request_json', side_effect=[{'id': 'abc123'}]+[payload]*10) as req, \
             patch('globalping.time.sleep'), patch('globalping.Path.write_text') as write, patch('builtins.print'):
            report = globalping.run()
        self.assertEqual(req.call_count, 11)
        self.assertEqual(report['coverage']['completed_http_countries'], 1)
        self.assertEqual(report['alert_reasons'], ['measurement-incomplete', 'coverage-gap'])
        write.assert_called_once()
        self.assert_alert(report)


    def test_missing_total_timing_is_not_a_server_failure(self):
        probes = self.all_probes()
        probes[-1]['result']['timings'] = {'dns': 4}
        report = self.observe({'status': 'finished', 'results': probes})
        self.assertEqual(report['coverage']['healthy_http_countries'], 9)
        self.assertEqual(report['timing_evidence']['valid_total_countries'], 8)
        self.assertEqual(report['timing_evidence']['unverified_total_countries'], ['OM'])
        self.assertEqual(report['timing_evidence']['phase_coverage']['dns'], 8)
        self.assertEqual(report['alert_reasons'], ['latency-evidence-gap'])
        self.assertEqual(report['confirmed_server_errors'], [])
        self.assert_alert(report)

    def test_zero_duration_valid_and_missing_optional_phase_not_fabricated(self):
        probes = self.all_probes()
        probes[-1]['result']['timings'] = {'total': 0, 'download': 0, 'dns': None}
        report = self.observe({'status': 'finished', 'results': probes})
        self.assertEqual(report['timing_evidence']['valid_total_countries'], 9)
        self.assertEqual(report['timing_evidence']['phase_coverage']['dns'], 8)
        self.assertEqual(report['timing_evidence']['phase_coverage']['download'], 1)
        self.assertEqual(report['timing_evidence']['phase_coverage']['tls'], 0)
        self.assertEqual(report['results'][-1]['timings']['download'], 0)
        self.assertIsNone(report['results'][-1]['timings']['dns'])
        self.assertEqual(report['alert_reasons'], [])

    def test_invalid_timing_values_are_excluded_without_losing_http_evidence(self):
        for invalid in (True, '42', -1, float('nan'), float('inf'), {}):
            with self.subTest(invalid=invalid):
                probes = self.all_probes()
                probes[-1]['result']['timings'] = {'total': invalid, 'dns': 5}
                report = self.observe({'status': 'finished', 'results': probes})
                self.assertIsNone(report['results'][-1]['timings']['total'])
                self.assertEqual(report['coverage']['healthy_http_countries'], 9)
                self.assertEqual(report['timing_evidence']['unverified_total_countries'], ['OM'])
                self.assertEqual(report['alert_reasons'], ['latency-evidence-gap', 'malformed-timing'])
                self.assert_alert(report)

    def test_invalid_optional_phase_and_real_http_error_both_remain_visible(self):
        probes = self.all_probes()
        probes[-1]['result']['statusCode'] = 503
        probes[-1]['result']['timings'] = {'total': 21.5, 'dns': -2, 'tls': 3}
        report = self.observe({'status': 'finished', 'results': probes})
        self.assertEqual(report['timing_evidence']['valid_total_countries'], 9)
        self.assertEqual(report['timing_evidence']['phase_coverage']['tls'], 1)
        self.assertEqual(report['timing_evidence']['malformed_timing_rows'],
                         [{'country': 'OM', 'city': 'OM', 'fields': ['dns']}])
        self.assertEqual(report['confirmed_server_errors'],
                         [{'country': 'OM', 'city': 'OM', 'http_status': 503}])
        self.assertEqual(report['alert_reasons'], ['confirmed-http-5xx', 'malformed-timing'])
        self.assert_alert(report)

    def test_duplicate_timings_do_not_fill_a_different_countrys_gap(self):
        probes = self.all_probes()
        probes[-1]['result']['timings'] = []
        probes.append(self.probe('SG'))
        report = self.observe({'status': 'finished', 'results': probes})
        self.assertEqual(report['timing_evidence']['valid_total_countries'], 8)
        self.assertEqual(report['timing_evidence']['unverified_total_countries'], ['OM'])
        self.assertEqual(report['timing_evidence']['malformed_timing_rows'],
                         [{'country': 'OM', 'city': 'OM', 'fields': ['timings']}])
        self.assert_alert(report)
