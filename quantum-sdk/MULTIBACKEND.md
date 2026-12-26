# VOCE Quantum local multibackend (experimental)
Install Python 3.11 and Qiskit 2.2.3, then one provider in an isolated virtual environment. Qibo 0.3.7 requires Python 3.12:
- pennylane==0.45.1
- amazon-braket-sdk==1.128.2
- cudaq==0.17.0
- pyqpanda==3.8.5
- qibo==0.3.7 (TII-supported Qibo; local NumPy CPU backend)

From quantum-sdk, run e.g. `VOCE_PROVIDER=pennylane python -m unittest -v test_multibackend`.
The benchmark compares 21 cases per provider against native Qiskit statevector expectation for unweighted path/cycle graphs with 2–8 vertices and three angle pairs, to six decimal places. This is a numerical agreement test, not a performance or quantum advantage benchmark.

All adapters use local CPU simulation only. CUDA-Q selects qpp-cpu; Braket uses LocalSimulator; pyQPanda uses CPUQVM; PennyLane uses default.qubit. No cloud credentials, remote jobs, GPU execution or clinical validation are provided. Dependency versions are pinned at the direct dependency level, not a complete transitive lock. Support and licence follow SUPPORT.md and LICENSE in this directory.

Qibo integration is local numerical testing only and does not connect to TII hardware. See the CI results for the exact commit before treating agreement as verified.
