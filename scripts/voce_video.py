"""VOCE's offline video worker. Run with --help for catalogue, prepare or render."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import tempfile
import time

REGISTRY = Path(__file__).resolve().parents[1] / "data/voce_multimodal_registry.json"


def load_entries():
    return json.loads(REGISTRY.read_text(encoding="utf-8"))["technologies"]


def adapter(entries, provider):
    for entry in entries:
        if entry["id"] == provider and entry["status"] == "local-adapter":
            return entry
    raise ValueError(f"{provider} has no enabled local video adapter")


def render(args, entry):
    from huggingface_hub import snapshot_download
    import torch
    import diffusers
    from diffusers.utils import export_to_video

    if not torch.cuda.is_available():
        raise RuntimeError("CUDA GPU unavailable")
    checkpoint = snapshot_download(entry["model"], revision=args.revision, local_files_only=True)
    local = dict(local_files_only=True, use_safetensors=True)
    is_wan = entry["id"].startswith("wan-")
    if is_wan:
        pipeline = diffusers.WanVACEPipeline if args.reference else diffusers.WanPipeline
        vae = diffusers.AutoencoderKLWan.from_pretrained(checkpoint, subfolder="vae", torch_dtype=torch.float32, local_files_only=True)
        dtype = torch.bfloat16 if torch.cuda.is_bf16_supported() else torch.float16
        pipe = pipeline.from_pretrained(checkpoint, vae=vae, torch_dtype=dtype, **local)
        settings = dict(height=480, width=832, num_frames=81, guidance_scale=5)
        fps = 16
    else:
        pipe = diffusers.CogVideoXPipeline.from_pretrained(checkpoint, torch_dtype=torch.float16, **local)
        settings = dict(height=480, width=720, num_frames=49, guidance_scale=6)
        fps = 8
    if args.reference:
        from PIL import Image
        with Image.open(args.reference) as image:
            settings["reference_images"] = [image.convert("RGB")]
    pipe.enable_model_cpu_offload()
    torch.cuda.reset_peak_memory_stats()
    torch.cuda.synchronize()
    start = time.monotonic()
    frames = pipe(prompt=args.prompt, generator=torch.Generator(device="cpu").manual_seed(args.seed),
                  num_inference_steps=50, **settings).frames[0]
    torch.cuda.synchronize()
    elapsed = round(time.monotonic() - start, 3)
    if len(frames) != settings["num_frames"]:
        raise RuntimeError("Unexpected generated frame count")
    with tempfile.TemporaryDirectory(dir=args.output.parent) as tmp:
        movie = Path(tmp) / "render.mp4"
        export_to_video(frames, str(movie), fps=fps)
        # A hard link publishes the finished MP4 atomically and never replaces user work.
        os.link(movie, args.output)
    return dict(model=entry["model"], revision=args.revision, seed=args.seed, torch=torch.__version__,
                diffusers=diffusers.__version__, gpu=torch.cuda.get_device_name(), frames=len(frames), fps=fps,
                inference_seconds=elapsed, peak_allocated_bytes=torch.cuda.max_memory_allocated(),
                video_sha256=hashlib.sha256(args.output.read_bytes()).hexdigest(), output=str(args.output))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    listing = commands.add_parser("list")
    listing.add_argument("--task", help="Filter by catalogue task")
    prepare = commands.add_parser("prepare", help="Download public weights once and print their exact revision")
    prepare.add_argument("provider")
    prepare.add_argument("--revision", default="main")
    job = commands.add_parser("render", help="Render from cached weights on an existing CUDA GPU")
    job.add_argument("provider")
    job.add_argument("--revision", required=True)
    job.add_argument("--prompt", required=True)
    job.add_argument("--reference", type=Path)
    job.add_argument("--output", required=True, type=Path)
    job.add_argument("--seed", default=42, type=int)
    args = parser.parse_args()
    entries = load_entries()
    if args.command == "list":
        print(json.dumps([e for e in entries if not args.task or e["task"] == args.task], indent=2))
        return
    entry = adapter(entries, args.provider)
    if args.command == "prepare":
        from huggingface_hub import HfApi, snapshot_download
        revision = HfApi(token=False).model_info(entry["model"],revision=args.revision).sha
        snapshot_download(entry["model"], revision=revision, token=False,
                          ignore_patterns=["*.bin","*.ckpt","*.pt","*.pth","*.onnx","*.h5","*.msgpack"])
        print(revision)
        return
    if not re.fullmatch(r"[a-fA-F0-9]{40}", args.revision):
        parser.error("render requires a full model revision from prepare")
    if not args.prompt.strip() or len(args.prompt) > 4000:
        parser.error("use a prompt of 1 to 4000 characters")
    if (entry["task"] == "reference-to-video") != bool(args.reference):
        parser.error("only wan-vace requires a local reference image")
    if args.reference and not args.reference.is_file():
        parser.error("reference image is missing")
    if args.output.suffix.lower() != ".mp4" or args.output.exists() or not args.output.parent.is_dir():
        parser.error("provide a new MP4 path in an existing directory")
    os.environ.update(HF_HUB_OFFLINE="1", TRANSFORMERS_OFFLINE="1", HF_HUB_DISABLE_TELEMETRY="1")
    print(json.dumps(render(args,entry), indent=2))


if __name__ == "__main__":
    try:
        main()
    except (ImportError, ValueError, OSError, RuntimeError) as exc:
        raise SystemExit(str(exc))
