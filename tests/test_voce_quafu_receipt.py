import json
import unittest
from unittest.mock import patch

from scripts import voce_quafu_receipt as receipt


def step_log(*lines):
    timestamp = "2026-12-10T17:49:00.8064999Z "
    return "\n".join(timestamp + line for line in
                     (receipt.COMMAND_HEADER, "##[endgroup]", *lines, "Post job cleanup."))


class ReceiptTests(unittest.TestCase):
    record = '{"jobId":"prior-1","backend":"Dongling","shotsRequested":1024}'

    def test_read_original_submission_log_only(self):
        bogus = '{"jobId":"elsewhere","backend":"Baihua","shotsRequested":100}'
        self.assertEqual(receipt.from_log(bogus + "\n" + step_log(self.record) + "\n" + bogus),
                         ("prior-1", "Dongling", 1024))

    def test_reject_polluted_or_malformed_receipt(self):
        for lines in [(self.record, self.record), (self.record + " trailing",),
                      (self.record.replace("Dongling", "Dongling\\nshots=99"),),
                      (self.record.replace("1024", "true"),),
                      (self.record.replace("1024", "2048"),),
                      (self.record.replace('"jobId":', '"jobId":"first","jobId":'),),
                      ("##[group]Run other step", self.record)]:
            with self.subTest(lines=lines), self.assertRaises(ValueError):
                receipt.from_log(step_log(*lines))

    def test_validates_original_run_job_and_step(self):
        run = dict(id=10, path=receipt.WORKFLOW, head_branch="main", event="workflow_dispatch",
                   head_repository={"full_name": receipt.REPOSITORY}, head_sha="commit")
        job = dict(id=20, name="submit", run_id=10, run_attempt=1, head_sha="commit",
                   conclusion="success", steps=[{"name": receipt.STEP, "conclusion": "success"}])
        for run_patch, job_patch in [
            ({}, {}), ({"path": "other.yml"}, {}), ({"event": "pull_request"}, {}),
            ({"head_branch": "other"}, {}), ({"head_repository": {"full_name": "fork/repo"}}, {}),
            ({}, {"name": "recover"}), ({}, {"run_attempt": 2}), ({}, {"head_sha": "other"}),
            ({}, {"conclusion": "skipped"}), ({}, {"steps": []}),
            ({}, {"steps": [{"name": receipt.STEP, "conclusion": "failure"}]}),
        ]:
            with self.subTest(run_patch=run_patch, job_patch=job_patch), patch.object(
                    receipt, "api", side_effect=[json.dumps(run | run_patch),
                                                  json.dumps({"jobs": [job | job_patch]}),
                                                  step_log(self.record)]) as api:
                if run_patch or job_patch:
                    with self.assertRaises(ValueError):
                        receipt.recover("10")
                    self.assertLess(api.call_count, 3)
                else:
                    self.assertEqual(receipt.recover("10"), ("prior-1", "Dongling", 1024))
                    self.assertEqual([call.args[0] for call in api.call_args_list],
                                     ["runs/10", "runs/10/attempts/1/jobs?per_page=100", "jobs/20/logs"])

    def test_rejects_non_numeric_id_without_api_access(self):
        with patch.object(receipt, "api") as api, self.assertRaises(ValueError):
            receipt.recover("../jobs/99")
        api.assert_not_called()
