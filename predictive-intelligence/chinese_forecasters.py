"""Optional CPU adapters for locally reviewed Time-MoE and Timer checkpoints.

No download occurs here. Local checkpoint code must be reviewed before use because
Transformers executes custom model code. See CHINESE-FORECASTERS.md.
"""
import math
import json
import hashlib
from pathlib import Path

MODELS = {
    'time-moe-50m': {'source': 'Maple728/TimeMoE-50M', 'max_context': 4096, 'max_total': 4096},
    'timer-base-84m': {'source': 'thuml/timer-base-84m', 'max_context': 2880, 'max_total': None},
}


def forecast(model, values, horizon, *, predictor):
    """Predict using an injected local callable; never receives future values."""
    if model not in MODELS:
        raise ValueError('Unknown model')
    if not isinstance(values, (list, tuple)) or len(values) < 2 or any(isinstance(x, bool) or not isinstance(x, (int, float)) or not math.isfinite(x) for x in values):
        raise ValueError('Expected at least two finite numeric observations')
    if isinstance(horizon, bool) or not isinstance(horizon, int) or not 1 <= horizon <= 512:
        raise ValueError('Invalid forecast horizon')
    spec = MODELS[model]
    if len(values) > spec['max_context'] or (spec['max_total'] and len(values) + horizon > spec['max_total']):
        raise ValueError('Model context limit exceeded')
    predictions = predictor(list(values), horizon)
    if not isinstance(predictions, (list, tuple)) or len(predictions) != horizon or any(isinstance(x, bool) or not isinstance(x, (int, float)) or not math.isfinite(x) for x in predictions):
        raise ValueError('Invalid model output')
    return list(predictions)


def load_local_predictor(checkpoint, *, model=None, reviewed_custom_code=False):
    """Load reviewed local weights/code. No automatic installation or network."""
    path = Path(checkpoint).expanduser().resolve()
    if not reviewed_custom_code or not path.is_dir():
        raise ValueError('Reviewed local checkpoint and explicit opt-in required')
    lock = json.loads(Path(__file__).with_name('chinese-model-lock.json').read_text())
    if model not in lock:
        raise ValueError('Unknown pinned checkpoint')
    for filename, expected in lock[model]['files'].items():
        f = path / filename
        if not f.is_file() or f.is_symlink():
            raise ValueError('Checkpoint file missing or symlinked: '+filename)
        with f.open('rb') as stream:
            digest = hashlib.file_digest(stream, 'sha256').hexdigest()
        if digest != expected:
            raise ValueError('Checkpoint hash mismatch: '+filename)
    if any(f.name not in lock[model]['files'] and f.suffix in ('.py','.json','.safetensors','.bin','.pt','.pth') for f in path.iterdir()):
        raise ValueError('Unexpected executable or model file in checkpoint')
    import torch
    from transformers import AutoModelForCausalLM
    model = AutoModelForCausalLM.from_pretrained(str(path), local_files_only=True, trust_remote_code=True, use_safetensors=True).to('cpu').eval()
    def predict(values, horizon):
        seq = torch.tensor([values], dtype=torch.float32)
        mean, std = seq.mean(dim=-1, keepdim=True), seq.std(dim=-1, keepdim=True, unbiased=False)
        std = torch.where(std < 1e-8, torch.ones_like(std), std)
        with torch.inference_mode():
            generated = model.generate((seq - mean) / std, max_new_tokens=horizon, do_sample=False)
        return ((generated[:, -horizon:] * std) + mean)[0].tolist()
    return predict


def compare(values, model, predictor, *, min_train=8, horizon=1, season=1):
    """Compare model with seasonal naive over identical expanding windows."""
    if not isinstance(min_train, int) or isinstance(min_train, bool) or not isinstance(season, int) or isinstance(season, bool) or season < 1 or min_train < max(2, season):
        raise ValueError('Invalid backtest settings')
    if not isinstance(values, (list, tuple)) or isinstance(horizon, bool) or not isinstance(horizon, int) or horizon < 1 or len(values) < min_train + horizon:
        raise ValueError('Insufficient backtest data')
    errors = {'model': [], 'seasonal_naive': []}
    for origin in range(min_train, len(values) - horizon + 1):
        history = values[:origin]
        predicted = forecast(model, history, horizon, predictor=predictor)
        actual = values[origin:origin+horizon]
        for k, value in enumerate(actual):
            if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value):
                raise ValueError('Invalid observation')
            errors['model'].append(predicted[k] - value)
            errors['seasonal_naive'].append(history[-season + k % season] - value)
    def metrics(xs):
        return {'mae': sum(abs(x) for x in xs)/len(xs), 'rmse': math.sqrt(sum(x*x for x in xs)/len(xs))}
    return {'model': model, 'horizon': horizon, 'season': season, 'origins': len(values)-min_train-horizon+1, 'observations': len(errors['model']), 'metrics': {key: metrics(err) for key, err in errors.items()}}
