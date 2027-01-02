"""Reproduce the artificial matrix calculation in OMICS-MATRIX-VALIDATION.ipynb.
No biological or personal data. A single timing is not a speed benchmark.
"""
import json
import time
import torch

def run():
    torch.set_num_threads(2)
    g = torch.Generator(device="cpu").manual_seed(42)
    x = torch.randn(512, 256, generator=g)
    x = x - x.mean(dim=0, keepdim=True)
    start = time.perf_counter()
    c = x.T @ x / (x.shape[0] - 1)
    eig = torch.linalg.eigvalsh(c)
    elapsed = time.perf_counter() - start
    out = {
        "fixture": "artificial matrix only",
        "clinical_validated": False,
        "torch": str(torch.__version__),
        "cpu_seconds": elapsed,
        "cpu_finite": bool(torch.isfinite(eig).all()),
        "gpu_status": "unavailable" if not torch.cuda.is_available() else "not_tested",
        "matrix_shape": list(x.shape),
        "values": x.numel(),
        "cpu_threads": torch.get_num_threads(),
        "covariance_symmetry_max_error": float((c-c.T).abs().max()),
        "minimum_eigenvalue": float(eig.min()),
        "maximum_eigenvalue": float(eig.max()),
        "trace_agreement_abs_error": float((c.trace()-eig.sum()).abs()),
    }
    assert out["cpu_finite"]
    assert out["covariance_symmetry_max_error"] < 1e-6
    assert out["minimum_eigenvalue"] >= -1e-5
    assert out["trace_agreement_abs_error"] < 1e-3
    return out

if __name__ == "__main__":
    print(json.dumps(run(), indent=2))
