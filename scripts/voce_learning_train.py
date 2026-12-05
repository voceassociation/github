#!/usr/bin/env python3
"""Explicit local QLoRA pilot. No downloads, network access, deployment or auto-promotion."""
import argparse, hashlib, json, os, re
from pathlib import Path
os.environ["HF_HUB_OFFLINE"]="1"
os.environ["TRANSFORMERS_OFFLINE"]="1"
os.environ["WANDB_DISABLED"]="true"
def digest(x):return hashlib.sha256(json.dumps(x,ensure_ascii=False,sort_keys=True,separators=(",",":")).encode()).hexdigest()
def read_rows(p):return [json.loads(l) for l in p.read_text(encoding="utf-8").splitlines() if l.strip()]
def main():
    p=argparse.ArgumentParser()
    p.add_argument("--model-dir",required=True,help="Reviewed, locally downloaded safetensors snapshot")
    p.add_argument("--dataset-dir",required=True);p.add_argument("--output-dir",required=True)
    p.add_argument("--model",choices=["qwen","glm","deepseek"],required=True)
    p.add_argument("--revision",required=True,help="Exact reviewed upstream 40-character commit")
    p.add_argument("--authorize-training",action="store_true")
    args=p.parse_args()
    if not args.authorize_training: raise SystemExit("Training requires explicit authorization")
    if not re.fullmatch(r"[a-f0-9]{40}",args.revision): raise SystemExit("Pin a reviewed model revision")
    model_path=Path(args.model_dir).resolve();data=Path(args.dataset_dir).resolve();out=Path(args.output_dir).resolve()
    root=Path(__file__).resolve().parents[1]
    if any(x==root or root in x.parents for x in [data,out]): raise SystemExit("Keep training data and adapters outside public repository")
    if out.exists() or not model_path.is_dir() or not list(model_path.glob("*.safetensors")): raise SystemExit("Require local safetensors model and new output directory")
    if list(model_path.glob("*.bin")) or list(model_path.glob("*.pkl")): raise SystemExit("Unsafe model serialization present")
    registry=json.loads((root/"docs/voce-learning/models.json").read_text())
    model_record=next(m for m in registry if m["id"]==args.model)
    manifest=json.loads((data/"manifest.json").read_text())
    rows={s:read_rows(data/(s+".jsonl")) for s in ("train","holdout")}
    for s,records in rows.items():
        if manifest["dataset_sha256"][s]!=digest(records):raise SystemExit("Dataset digest mismatch")
    if len(rows["train"])<20 or len(rows["holdout"])<8:raise SystemExit("Insufficient reviewed pilot records")
    if {r["group"] for r in rows["train"]}&{r["group"] for r in rows["holdout"]}:raise SystemExit("Holdout leakage")
    import torch
    from transformers import AutoModelForCausalLM,AutoTokenizer,BitsAndBytesConfig,Trainer,TrainingArguments
    from peft import LoraConfig,get_peft_model,prepare_model_for_kbit_training
    if not torch.cuda.is_available():raise SystemExit("CUDA GPU required; no cloud fallback")
    dtype=torch.bfloat16 if torch.cuda.is_bf16_supported() else torch.float16
    tokenizer=AutoTokenizer.from_pretrained(str(model_path),local_files_only=True,trust_remote_code=False)
    if tokenizer.pad_token_id is None:tokenizer.pad_token=tokenizer.eos_token
    def encode(row):
        m=row["messages"]
        prompt=tokenizer.apply_chat_template(m[:-1],tokenize=True,add_generation_prompt=True)
        full=tokenizer.apply_chat_template(m,tokenize=True,add_generation_prompt=False)
        if not isinstance(prompt,list) or not isinstance(full,list) or full[:len(prompt)]!=prompt or len(full)<=len(prompt) or len(full)>2048:
            raise ValueError("Unsupported chat template or sequence >2048; inspect example "+row["id"])
        return {"input_ids":full,"attention_mask":[1]*len(full),"labels":[-100]*len(prompt)+full[len(prompt):]}
    # Holdout stays untouched by fitting; evaluate independently before promotion.
    train=[encode(r) for r in rows["train"]]
    model=AutoModelForCausalLM.from_pretrained(str(model_path),local_files_only=True,trust_remote_code=False,use_safetensors=True,device_map={"":0},quantization_config=BitsAndBytesConfig(load_in_4bit=True,bnb_4bit_quant_type="nf4",bnb_4bit_use_double_quant=True,bnb_4bit_compute_dtype=dtype))
    model=prepare_model_for_kbit_training(model)
    model=get_peft_model(model,LoraConfig(r=8,lora_alpha=16,lora_dropout=0.05,target_modules="all-linear",task_type="CAUSAL_LM"))
    model.config.use_cache=False
    def collate(examples):
        n=max(len(x["input_ids"]) for x in examples)
        return {k:torch.tensor([x[k]+[pad]*(n-len(x[k])) for x in examples]) for k,pad in [("input_ids",tokenizer.pad_token_id),("attention_mask",0),("labels",-100)]}
    cfg=TrainingArguments(output_dir=str(out),num_train_epochs=1,per_device_train_batch_size=1,gradient_accumulation_steps=4,learning_rate=1e-4,logging_steps=5,save_strategy="no",report_to=[],seed=42,bf16=dtype==torch.bfloat16,fp16=dtype==torch.float16,gradient_checkpointing=True,remove_unused_columns=False)
    Trainer(model=model,args=cfg,train_dataset=train,data_collator=collate).train()
    model.save_pretrained(str(out/"adapter"),safe_serialization=True)
    tokenizer.save_pretrained(str(out/"adapter"))
    (out/"voce-run.json").write_text(json.dumps({"base_model":model_record["repository"],"declared_reviewed_revision":args.revision,"dataset":manifest,"status":"UNVALIDATED_PILOT","automatic_promotion":False},indent=2))
    print("Local adapter saved. Independent evaluation and expert approval required; no deployment.")
if __name__=="__main__":main()
