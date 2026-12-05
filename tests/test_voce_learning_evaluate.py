import importlib.util, unittest
from pathlib import Path
p=Path(__file__).resolve().parents[1]/"scripts/voce_learning_evaluate.py";s=importlib.util.spec_from_file_location("e",p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m)
class Review(unittest.TestCase):
 def test_both(self):
  h=[{"id":"a"}]; r=[{"id":"a","variant":v,"reviewer":"test fixture","blind_review_confirmed":True,**{k:1 for k in m.CATEGORIES},"critical_error":v=="adapter"} for v in ("base","adapter")]
  x=m.score(h,r);self.assertEqual(x["results"][1]["critical_errors"],1);self.assertFalse(x["automatic_promotion"])
  with self.assertRaises(ValueError):m.score(h,r[:1])
if __name__=="__main__":unittest.main()
