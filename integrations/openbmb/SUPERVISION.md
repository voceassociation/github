# VOCE technology supervision: #153 on top of #158

The existing Qwen/provider review (#158) owns generation and advisory model review.
The technology layer (#153) consumes that interface and uses the existing global slot coordinator;
it does not create a second roster, scheduler, provider router, publication path or audit authority.
The 12 technology adapters remain qualification candidates until their existing runtime, rights,
cost and ARGOS gates pass. Failures remain visible and do not invalidate the base interface.

For an authorised public/synthetic technical task, prepare a role-bound mission:

```sh
node integrations/openbmb/supervision.mjs prepare china--evidence-collector zh task.txt synthetic > mission.txt
```

Use #158's existing execution command only after the chosen account, model, remaining free quota,
data permission and zero-cost limits are verified by the operator. The adapter itself makes no external
calls and does not activate providers. Preserve the original task file and exact mission. With the
result JSON from #158, inspect it locally:

```sh
node integrations/openbmb/supervision.mjs inspect china--evidence-collector zh task.txt synthetic provider-review.json
```

The report binds the configured slot, language, canonical role digest, mission and returned output
digests; it rejects inconsistent results and records a structural check, not a signed receipt, model
attestation, semantic quality decision or proof of actual work. It must not complete a mission lease,
count an active agent, approve new model spending, change ARGOS status or authorize publication.
Keep the original result in an authorized evidence location for independent ARGOS review.
For growth, localization and SEO/GEO/AEO tasks, follow the existing growth mandate, 29-indicator
measurement contract and established editorial routes; no automatic distribution is added.

Offline regression: `node integrations/openbmb/supervision.test.mjs`. Checks all 800 configured slots,
all seven #158 provider response contracts using synthetic fixtures, and rejection of mismatched or failed
results. No live inference, deployment, growth measurement or external publication is demonstrated.
