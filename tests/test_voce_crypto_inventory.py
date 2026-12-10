"""The inventory must stay read-only and never print matching values."""
import importlib.util
import pathlib
import tempfile
import unittest


ROOT = pathlib.Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location("voce_crypto_inventory", ROOT / "scripts" / "voce_crypto_inventory.py")
MODULE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MODULE)


class InventoryTests(unittest.TestCase):
    def test_selects_deployable_paths_only(self):
        with tempfile.TemporaryDirectory() as directory:
            root = pathlib.Path(directory)
            (root / "scripts").mkdir()
            (root / "docs").mkdir()
            (root / "scripts" / "auth.py").write_text("algorithm = 'RSA'\nTOKEN='private-test-value'\n")
            (root / "docs" / "lesson.py").write_text("ML-KEM", encoding="utf-8")
            result = MODULE.inventory(root, ["scripts/auth.py", "docs/lesson.py"])
            self.assertEqual(result["filesScanned"], 1)
            self.assertEqual(result["candidatePaths"]["classical_key_exchange"], ["scripts/auth.py"])
            self.assertEqual(result["candidatePaths"]["pqc_kem"], [])
            self.assertNotIn("private-test-value", str(result))
            self.assertFalse(result["runtimeVerified"])
            self.assertFalse(result["pqcDeployed"])

    def test_rejects_escape_symlink_and_oversized_files(self):
        with tempfile.TemporaryDirectory() as directory:
            root = pathlib.Path(directory)
            (root / "scripts").mkdir()
            (root / "outside.py").write_text("ML-KEM", encoding="utf-8")
            (root / "scripts" / "link.py").symlink_to(root / "outside.py")
            (root / "scripts" / "huge.py").write_text("RSA" * 400_000, encoding="utf-8")
            result = MODULE.inventory(root, ["../outside.py", "scripts/link.py", "scripts/huge.py"])
            self.assertEqual(result["filesScanned"], 0)
            self.assertTrue(all(not paths for paths in result["candidatePaths"].values()))

    def test_scanner_does_not_inventory_its_own_patterns(self):
        result = MODULE.inventory(ROOT, ["scripts/voce_crypto_inventory.py"])
        self.assertEqual(result["filesScanned"], 0)
        self.assertTrue(all(not paths for paths in result["candidatePaths"].values()))

    def test_pqc_name_is_only_candidate_not_deployment_proof(self):
        with tempfile.TemporaryDirectory() as directory:
            root = pathlib.Path(directory)
            (root / "scripts").mkdir()
            (root / "scripts" / "candidate.py").write_text("ML-KEM-768", encoding="utf-8")
            result = MODULE.inventory(root, ["scripts/candidate.py"])
            self.assertEqual(result["candidatePaths"]["pqc_kem"], ["scripts/candidate.py"])
            self.assertFalse(result["pqcDeployed"])


if __name__ == "__main__":
    unittest.main()
