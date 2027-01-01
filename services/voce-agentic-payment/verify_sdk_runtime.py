"""Bounded, credential-free public SDK evidence; synthetic data only."""
import hashlib
import importlib.metadata
import json
import math
import os
from pathlib import Path
import sys
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[2]
TIMER = "timer-base-84m"

def download_timer(target):
    lock = json.loads((ROOT / "predictive-intelligence/chinese-model-lock.json").read_text())[TIMER]
    target.mkdir(parents=True, exist_ok=True)
    for name, expected in lock["files"].items():
        dest = target / name
        tmp = dest.with_suffix(dest.suffix + ".partial")
        limit = 400_000_000 if name.endswith(".safetensors") else 1_000_000
        h = hashlib.sha256()
        total = 0
        try:
            url = f'https://huggingface.co/{lock["source"]}/resolve/{lock["revision"]}/{name}'
            with urlopen(url, timeout=90) as response, tmp.open("wb") as data:
                while chunk := response.read(1024 * 1024):
                    total += len(chunk)
                    if total > limit:
                        raise ValueError("size limit")
                    h.update(chunk)
                    data.write(chunk)
            if h.hexdigest() != expected:
                raise ValueError("checkpoint digest mismatch")
            tmp.replace(dest)
        finally:
            tmp.unlink(missing_ok=True)
    print(json.dumps({"component":"timer","checkpoint_revision":lock["revision"],"hashes_verified":len(lock["files"])}))

def main():
    component = sys.argv[1]
    if component == "modelscope":
        from modelscope.hub.api import HubApi
        api = HubApi()
        model_id = "Qwen/Qwen2.5-0.5B-Instruct"
        result = api.get_model(model_id=model_id)
        if not isinstance(result, dict) or not result:
            raise ValueError("ModelScope did not return model metadata")
        print(json.dumps({"component":component,"sdk":importlib.metadata.version("modelscope"),"model":model_id,"execution":"public-hub-metadata-read","paid_inference_calls":0}))
    elif component == "download-timer":
        download_timer(Path(sys.argv[2]))
    elif component == "tsinghua":
        from intelligence_bridge import timer_forecast
        values = [100 + i * 2 + (i % 7) * 3 for i in range(160)]
        result = timer_forecast(values, Path(sys.argv[2]), data_class="synthetic")
        forecast = result["forecast"]
        assert len(forecast) == 1 and math.isfinite(forecast[0])
        print(json.dumps({"component":component,"execution":"local-cpu","synthetic_observations":len(values),"prediction":forecast,"paid_api_calls":0}))
    elif component == "ibm":
        from intelligence_bridge import ibm_partition_fixture
        result = ibm_partition_fixture(data_class="synthetic")
        assert result["execution"] == "local-statevector"
        print(json.dumps({"component":component,"execution":result["execution"],"qiskit":importlib.metadata.version("qiskit"),"input_sha256":result["input_sha256"],"elapsed_seconds":result["elapsed_seconds"],"qpu_calls":0}))
    else:
        raise ValueError("unknown component")

if __name__ == "__main__":
    main()
