"""Synthetic-only accelerator validation; no network or training data."""
import argparse
import json
from importlib.metadata import version, PackageNotFoundError

def probe(torch):
    result = {"status": "GPU_UNAVAILABLE", "fixture": "synthetic-only",
              "torch": str(torch.__version__), "cuda": torch.version.cuda,
              "hip": getattr(torch.version, "hip", None), "devices": [], "packages": {}}
    for pkg in ("transformers", "peft", "accelerate", "bitsandbytes"):
        try:
            result["packages"][pkg] = version(pkg)
        except PackageNotFoundError:
            result["packages"][pkg] = None
    if not torch.cuda.is_available():
        return result
    torch.manual_seed(42)
    for i in range(torch.cuda.device_count()):
        p = torch.cuda.get_device_properties(i)
        x = torch.randn(128, 128, device=f"cuda:{i}", requires_grad=True)
        loss = (x @ x.T).square().mean()
        loss.backward()
        torch.cuda.synchronize(i)
        result["devices"].append({"index": i, "name": p.name, "vram_bytes": int(p.total_memory),
            "finite_loss": bool(loss.isfinite().item()),
            "finite_gradient": bool(x.grad.isfinite().all().item())})
    result["status"] = "GPU_FIXTURE_PASS" if result["devices"] and all(
        d["finite_loss"] and d["finite_gradient"] for d in result["devices"]
    ) else "GPU_FIXTURE_FAIL"
    return result

def main():
    try:
        import torch
    except ImportError:
        print(json.dumps({"status": "TORCH_UNAVAILABLE"}))
        return 2
    r = probe(torch)
    print(json.dumps(r, indent=2))
    return 0 if r["status"] == "GPU_FIXTURE_PASS" else 1

if __name__ == "__main__":
    raise SystemExit(main())
