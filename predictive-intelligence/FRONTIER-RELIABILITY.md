# VOCE Frontier Reliability: selective forecasting research

This extension complements (does not replace) the existing Health Industry Robotics pilot and the shared VOCE Predictive / MCP / Quantum SDK architecture. It adds a data-quality and uncertainty experiment across five independent synthetic telemetry tracks.

| Track | Research signal | Outside this experiment |
|---|---|---|
| Civil inspection drone | Artificial battery-bench capacity proxy | Navigation, mission planning, flight or battery-control actions |
| Autonomous mobility | Synthetic sensor-pipeline delay | Perception safety claims, steering, braking or vehicle control |
| Education avatars | Artificial media-delivery delay | Learner profiling, grading, identity recognition, avatar generation |
| Exoskeleton | Synthetic device-bench thermal proxy | Torque, motion, rehabilitation or treatment recommendations |
| Predictive medicine | Fictional cohort-level longitudinal biomarker index | Individual disease risk, diagnosis, treatment or patient decisions |

Every signal, limit, fault and time index is fictional. The program accepts only bounded lists of artificial telemetry and does not connect to a simulator, device, patient, LMS or cloud. The reference is persistence on exactly the same accepted origins, and the two research policies differ only by a causal observation-outlier quarantine. A predictable value is not evidence of safety.

## Reproduce

From the repository root, no additional dependencies or model download:

~~~sh
python3 predictive-intelligence/frontier_reliability.py > frontier-replay.json
python3 -m unittest discover -s predictive-intelligence -p test_frontier_reliability.py -v
~~~

Five tracks x five conditions (clean, abrupt shift, missing, corrupt, clock fault) x eight seeded fixtures = 200 synthetic sequences. Each has 240 points and 120 decision origins. The two policies each replay 24,000 origins. The last three seeds were added after the guard was specified; they are an additional synthetic robustness check, not an independent real-world cohort. UTC evidence date: 2027-01-01. Python 3.12.16. The evidence JSON contains summaries, fixture digests and the hash of the full replay. No network calls, foundation-model inference, paid compute or action commands.

## What improved, and what did not

- Corrupt-context decisions accepted (all seeds): 774/2,560 without the extra guard, 28/2,560 with it.
- Additional three seeds: 291/960 versus 12/960.
- Clean acceptance across all seeds: 4,242/4,800 versus 3,971/4,800. The guard sacrifices availability; also rejects some legitimate shifts and needs recalibration.
- Missing and malformed clock context accepted: zero in the generated fixtures. Plausible corruption can still get through (28 decisions); no production safety claim.
- On accepted origins, MAE is compared with persistence separately in each track's units. The compact mixture does not win in every track. Empirical bands are not coverage guarantees under shift, and loss comparisons after rejection do not measure performance on rejected observations.

No automatic mechanism promotes this policy. The pilot has no patient, learner or real-device decision authority. The intentionally strict quarantine is an experiment in selective reporting; it is not an emergency response or operational fallback.

## Next independent evidence lanes

Use existing reviewed infrastructure and obtain dataset provenance, rights, revision, SHA-256, held-out split and a sector-specific validation protocol before any external input or model execution.

- Drone/asset battery research: NASA Ames Li-ion Battery Aging Datasets (https://data.nasa.gov/dataset/li-ion-battery-aging-datasets). The laboratory cells are not flight-certified drone packs; test generalization before drawing conclusions.
- Mobility research: CARLA (https://carla.org/), offline recorded simulator sensor-delivery traces only; no actuator command adapter.
- Avatar education: locally collected technical stream-delay and frame-delivery metrics from consenting, controlled sessions; no learner traits, identity processing or educational decisions. Avatar synthesis and learning design remain separate products.
- Exoskeleton: manufacturer-authorized bench telemetry without a person attached, documented calibration and operating conditions; no physical device actuation or rehabilitation advice.
- Predictive medicine: Synthea (https://synthetichealth.github.io/synthea/) for synthetic FHIR pipeline and cohort aggregation research. Synthetic records cannot establish clinical validity; real-world research requires ethics/data approvals and independent clinical validation.

### Candidate forecast models (not run in this experiment)

- China: the existing hash-pinned Time-MoE 50M and THUML Timer base 84M checkpoints are registered in chinese-model-lock.json. See CHINESE-FORECASTERS.md for their separate CPU evidence and isolated execution constraints.
- IBM: Granite Time Series FlowState, Tiny Time Mixer and TSPulse are candidates for time-scale, forecasting and data-quality research; see https://www.ibm.com/granite/docs/models/time-series and https://developer.ibm.com/tutorials/awb-foundation-model-time-series-forecasting/. Pin and independently review source, weights, rights and dependencies before integration. No IBM model weights were loaded for this replay.
- ModelScope: retain the VOCE organisation profile for later technical evidence distribution. A matching upstream snapshot was not verified for this experiment; do not use unverified mirrors or claim ModelScope publication.

This is a qualification layer, not a new registry or scheduler. It does not alter public MCP transport, Pulse Monitor, the production or MCP Worker, customer billing, or the existing clinical/physical-authorisation architecture. No new paid service or secret. The existing predictive offline CI discovers the tests automatically.
