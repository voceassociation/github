import importlib.util, tempfile, unittest, json
from pathlib import Path
root=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location("gate",root/"scripts/voce_learning_prepare.py")
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
class Gate(unittest.TestCase):
 def example(self,n=1,split="train",group="group-a"):
  u="https://voce.life/agents"
  return {"id":str(n),"question":"Synthetic test question "+str(n),"answer":"Synthetic test answer "+u,"sources":[u],"status":"approved","rights_confirmed":True,"no_personal_data":True,"reviewed_by":"test fixture only","reviewed_on":"2026-12-05","purpose":"voce-supervised-adaptation","split":split,"group":group}
 def test_approval(self):
  x=self.example();x["status"]="draft"
  with self.assertRaises(ValueError):m.validate([x])
 def test_private(self):
  x=self.example();x["sources"]=["https://voce.life/art/vault"]
  with self.assertRaises(ValueError):m.validate([x])
 def test_duplicate(self):
  with self.assertRaises(ValueError):m.validate([self.example(),self.example()])
 def test_group_leak(self):
  with self.assertRaises(ValueError):m.validate([self.example(),self.example(2,"holdout")])
 def test_prepare(self):
  rows=[self.example(i,"train","train-"+str(i%3)) for i in range(20)]+[self.example(i,"holdout","holdout-"+str(i%2)) for i in range(20,28)]
  with tempfile.TemporaryDirectory() as d:
   p=Path(d)/"input.json";p.write_text(json.dumps(rows));out=Path(d)/"prepared";r=m.prepare(p,out)
   self.assertEqual((r["train"],r["holdout"]),(20,8));self.assertFalse(r["automatic_promotion"])
   self.assertEqual(len((out/"holdout.jsonl").read_text().splitlines()),8)
if __name__=="__main__":unittest.main()
