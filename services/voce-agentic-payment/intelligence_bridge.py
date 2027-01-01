"""Optional offline research bridge. Only synthetic aggregate series/graphs.
Run in network-disabled isolation with preinstalled reviewed dependencies and local model weights.
No auto-install, download, PSP call or QPU submission.
"""
import math
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

def _isolation():
    if os.environ.get("VOCE_OFFLINE_REVIEWED") != "1":
        raise RuntimeError("Reviewed network-disabled environment required")
    os.environ["HF_HUB_OFFLINE"] = "1"
    os.environ["TRANSFORMERS_OFFLINE"] = "1"

def timer_forecast(values, checkpoint, *, data_class):
    if data_class != "synthetic":
        raise ValueError("Synthetic aggregate series only")
    _isolation()
    sys.path.insert(0, str(ROOT / "predictive-intelligence"))
    from chinese_forecasters import forecast, load_local_predictor
    predict = load_local_predictor(checkpoint, model="timer-base-84m", reviewed_custom_code=True)
    return {"source":"THUML Timer", "execution":"local-cpu", "forecast":forecast("timer-base-84m", values, 1, predictor=predict)}

def modelscope_classify_fixture(*, checkpoint, data_class):
    if data_class != "synthetic":
        raise ValueError("Synthetic text only")
    _isolation()
    path = Path(checkpoint).resolve()
    if not path.is_dir():
        raise ValueError("Existing reviewed local ModelScope checkpoint required")
    from modelscope.pipelines import pipeline
    from modelscope.utils.constant import Tasks
    classify = pipeline(Tasks.text_classification, model=str(path), device="cpu")
    return {"source":"ModelScope", "execution":"local-cpu", "result":classify("Synthetic payment service status: degraded")}

def ibm_partition_fixture(*, data_class):
    if data_class != "synthetic":
        raise ValueError("Synthetic graph only")
    _isolation()
    sys.path.insert(0, str(ROOT / "quantum-sdk"))
    from voce_quantum.experiment import run_experiment
    return run_experiment(4, [(0,1,3.0),(1,2,1.0),(2,3,2.0)], shots=128, maxiter=12)
