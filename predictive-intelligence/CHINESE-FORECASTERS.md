# Experimental local forecasting adapters

This module prepares local CPU inference for Time-MoE 50M and Tsinghua THUML Timer base 84M. It is not a deployed API, does not download models, and has not been tested against actual weights in this environment. It does not provide clinical predictions or client isolation.

Sources and model cards:
- Time-MoE: https://github.com/Time-MoE/Time-MoE and https://huggingface.co/Maple728/TimeMoE-50M (model card states Apache-2.0).
- Timer: https://huggingface.co/thuml/timer-base-84m (model card states Apache-2.0). Timer base is not Timer-XL.

Before running: verify exact model revision, code and weight hashes and applicable licenses, review all custom Python code and transitive dependencies, and provision them in an isolated, network-disabled environment with approved resources. The upstream examples require custom model code (`trust_remote_code=True`), which executes Python; never point this adapter at an unreviewed checkpoint. Upstream specifies transformers 4.40.1; this has not been installed or validated here. There are no automatic downloads, paid calls or fallbacks. The caller is responsible for preserving input confidentiality, and must never use patient data in experimental tests.

Example after provisioning and review:

```python
from chinese_forecasters import load_local_predictor, compare
predictor = load_local_predictor('/reviewed/local/checkpoint', reviewed_custom_code=True)
result = compare([1,2,3,4,5,6,7,8,9,10], 'time-moe-50m', predictor, min_train=8, horizon=1)
print(result)
```

The comparator uses expanding time windows and the same origins and horizons for each model and seasonal-naive baseline. Samples overlap for horizons above one; the result reports forecast observations, not independent samples. Backtests require ordered, equally spaced observations. MAE and RMSE are descriptive, not uncertainty intervals or evidence of future performance. Retain dataset provenance, source license, timestamps, model revision, code hashes, environment, runtime and cost. Validate on held-out datasets with honest splits and check for training-data contamination. Independently evaluate before integration into a service.

Local tests: `python3 -m unittest discover -s predictive-intelligence -p 'test_chinese_forecasters.py' -v`. These use an injected stub and do not establish that a real checkpoint loads or generates predictions.
