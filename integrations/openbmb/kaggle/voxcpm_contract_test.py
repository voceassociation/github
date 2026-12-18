"""Fast negative controls independent of model or GPU availability."""
import unittest
import tempfile
import pathlib
import zipfile
from voxcpm import safe_path, unpack, verify_model, draft_input
from voxcpm_wheelhouse import checked_entries

class Contracts(unittest.TestCase):
    def test_paths(self):
        for v in ('../escape','/root','a/../b','a\\b','./a','a//b',''):
            with self.subTest(v=v), self.assertRaises(ValueError):safe_path(v)
        self.assertEqual(str(safe_path('runtime/wheels/test.whl')),'runtime/wheels/test.whl')
    def test_archive_traversal(self):
        with tempfile.TemporaryDirectory() as tmp:
            p=pathlib.Path(tmp)
            with zipfile.ZipFile(p/'offline-bundle.zip','w') as z:z.writestr('../escape','x')
            with self.assertRaises(ValueError):unpack(p,p/'target')
            self.assertFalse((p/'escape').exists())
    def test_missing_model(self):
        with tempfile.TemporaryDirectory() as tmp:
            with self.assertRaises(ValueError):verify_model(pathlib.Path(tmp))
    def test_draft_input(self):
        with tempfile.TemporaryDirectory() as tmp:
            p=pathlib.Path(tmp)/"brief.txt"
            p.write_text("Approved VOCE sentence.")
            self.assertEqual(draft_input(p,"en","public"),{"en":"Approved VOCE sentence."})
            with self.assertRaises(ValueError):draft_input(p,"en","private")
            with self.assertRaises(ValueError):draft_input(p,"fr","public")
            p.write_text("x"*81)
            with self.assertRaises(ValueError):draft_input(p,"en","synthetic")
    def test_untrusted_origin(self):
        row={'metadata':{'name':'argbind','version':'0.3.9'},'download_info':{'url':'https://evil.example/argbind.tar.gz','archive_info':{'hashes':{'sha256':'a'*64}}}}
        with self.assertRaisesRegex(ValueError,'origin'):checked_entries({'install':[row]})
    def test_unapproved_source(self):
        row={'metadata':{'name':'unknown','version':'1.0'},'download_info':{'url':'https://files.pythonhosted.org/unknown.tar.gz','archive_info':{'hashes':{'sha256':'a'*64}}}}
        with self.assertRaisesRegex(ValueError,'Unapproved source'):checked_entries({'install':[row]})
    def test_missing_hash(self):
        row={'metadata':{'name':'argbind','version':'0.3.9'},'download_info':{'url':'https://files.pythonhosted.org/argbind.tar.gz','archive_info':{}}}
        with self.assertRaisesRegex(ValueError,'Unpinned'):checked_entries({'install':[row]})

if __name__=='__main__':unittest.main()
