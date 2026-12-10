# VOCE Quantique — QUAFU read-only circuit preflight

The manually dispatched `voce-quafu-preflight.yml` checks a fixed synthetic
triangle or square MaxCut benchmark. The coordinator produces one locally
optimized QAOA p=1 OpenQASM 2.0 circuit. The Python adapter validates its
shape, then reads QUAFU identity, real-device **task** quota and current
device capabilities. It never calls `submit`, polls jobs, retries, or sends
the circuit to QUAFU. The 1,024 shots are a proposed bound for a future run.

The protected `quantum-access` GitHub environment holds `QUAFU_API_KEY` and
its branch/reviewer protection. Manual dispatch on `main` is the only workflow
entry point. Input choices are fixed benchmark and named target; no freeform
graph, patient data or genomic record is accepted through the workflow.

`stats()['quota']['real'].remaining` is a count of tasks, **not a price or
monetary limit**. SPQC optimization credits are separate from gate-hardware
usage. A successful preflight means authentication, task quota and live device
limits were read; it does not establish free hardware use. Hardware submission
is intentionally absent until QUAFU pricing/free-mode terms and a technically
enforced VOCE monetary ceiling are independently verified and reviewed.

Local verification:

```sh
python -m unittest discover -s tests -p 'test_quafu_preflight.py'
python scripts/voce_quafu_preflight.py route.json --target Dongling
```

The second command only inspects a previously generated VOCE coordinator
route. `--probe` additionally reads QUAFU account and device metadata using
the protected secret; neither command submits a job.
