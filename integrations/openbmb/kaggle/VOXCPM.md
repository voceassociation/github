# VOCE VoxCPM 1.5 offline speech qualification

This is the speech candidate in #153, complementary to the unchanged #158 intelligence
core. Do not dispatch automatically or substitute it for the existing production media
voice. The software package (1.5.0) and six model artifacts (VoxCPM1.5 at
`cdaae72f8ca2d51971c93f0a02430c4209016f6b`) are pinned independently of the upstream
VoxCPM2 repository provenance used by the technology registry.

## Reproducible qualification
- Linux x86_64 / CPython 3.12, torch and torchaudio 2.8.0 paired, transformers 4.57.6,
  FunASR 1.4.29, Hydra 1.3.2 and ANTLR 4.9.3.
- The approved source-only dependencies are built on a credential-free runner; each
  resolved archive is tied to its SHA-256. The resulting wheelhouse has its own
  hash lock. No unrestricted source installation on the execution host.
- CPU and CUDA wheels have distinct resolutions. The CUDA branch must pass
  resolution and the approved private bundle/staging gates; runtime uses an isolated
  venv instead of replacing the Kaggle kernel's torch.
- The model is loaded locally, with the optional network-dependent denoiser disabled.
  The pilot bounds the cache, disables compile/warmup optimisation and uses no
  reference audio. Two fixed EN/ZH sentences are synthesized, checked for finite,
  non-silent 44.1 kHz mono audio and read back as WAV. Receipts include model/lock
  digests, hardware, runtime versions, signal measurements and timing. They do not
  establish semantic quality, multilingual coverage beyond the tested inputs, or
  production readiness.

```sh
python3.12 integrations/openbmb/kaggle/voxcpm_wheelhouse.py --backend cpu --output cpu-wheelhouse
python3.12 -m venv .voxcpm-env
.voxcpm-env/bin/python -m pip --isolated install --no-index --require-hashes --find-links cpu-wheelhouse/wheels -r cpu-wheelhouse/runtime-lock.txt
.voxcpm-env/bin/python -m pip check
python3.12 integrations/openbmb/kaggle/voxcpm_fetch_model.py --output model
.voxcpm-env/bin/python integrations/openbmb/kaggle/voxcpm.py --model-dir model --device cpu --output speech-test --runtime-lock cpu-wheelhouse/runtime-lock.txt
```

For a short, operator-approved local draft, add `--text-file approved.txt --language en --data-class public` (one sentence, maximum 80 characters). This never publishes or completes a mission. Only EN/ZH are enabled for the 1.5 candidate.

GPU staging is still permission/rights/quota gated. Verify the actual Kaggle
CPython 3.12 image, GPU availability, CUDA driver, storage ceiling and model rights
before any private transfer. No paid fallback, automatic external publication or
ARGOS approval is implied. A live GPU receipt and independent ARGOS review are
required before enabling the candidate in #153. Synthetic audio is not a human
voice clone and should not be represented as a real person speaking.
