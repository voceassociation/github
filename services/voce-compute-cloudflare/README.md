# VOCE Compute Cloudflare trial

## Regional on-demand missions

The authenticated POST `/regional/trials` accepts only a bounded synthetic copy check with a valid `slotId` from the 800-slot regional catalogue and a language listed for that cohort. It dispatches one independent Cloudflare Workflow per idempotency key and stores an outcome in a Durable Object. Read it through authenticated GET `/trials/regional_KEY`. A failing mission records `failed` without cancelling other workflow instances. Example request body: `{"kind":"synthetic-copy-check","dataClass":"synthetic","slotId":"europe-balkans--brand-guardian","language":"fr","text":"Publication 17 décembre.","approved":"19 décembre","superseded":"17 décembre"}`. The operator supplies a unique `X-Idempotency-Key` of 8–80 ASCII letters, digits, underscores or hyphens. This is one shared deterministic CPU runtime addressing 800 configured slots. It does **not** connect 800 independent external agents or hosted models. Customer jobs remain operator-only, and VOCE must verify invoice payment before submitting one.

## Client preview and payment gate

GET `/demo` is a public, read-only preview of the **actual completed synthetic** mission `maxcut-trial-20261212-a1`. GET `/demo.json` returns a deliberately limited projection of its stored receipt, without the operator token, any client input, or a route to submit work. If the receipt cannot be read, the preview says it is unavailable rather than inventing a result. It does not demonstrate QPU hardware or clinical utility.

For the first commercial missions, VOCE agrees scope and price in a quote, issues an invoice, and confirms receipt of the bank transfer before an operator launches a private mission. An emailed promise to pay is not payment confirmation. No payment webhook or automatic entitlement exists yet. The operator-only `/trials` route is not a client checkout and must not be published as one. Rotate the trial token exposed in the planning conversation before granting any commercial access.

Isolated Worker, separate from production `art-vault-private-download-entry.js`. It installs the Agents SDK on a SQLite Durable Object to retain one mission status and receipt, a Workflow to resume a bounded synthetic VOCE MaxCut evaluation (the existing `quantum-sdk/voce_quantum_eval.mjs`), and an AI Gateway configuration gate. No AI Gateway request, model inference, GPU/QPU execution, or paid provider call is implemented or claimed. The public Compute API remains read-only.

## Check and deploy

`npm ci && npm test && npm run check` in this directory. Inspect Wrangler diff and account limits, then create `COMPUTE_OPERATOR_TOKEN` as a Worker secret using the intended Cloudflare account. Deploy this **separate** Worker only after tests and account review. Do not route `voce.life` to it until a live end-to-end check has passed. POST `/trials` with `Authorization: Bearer ...`, `X-Idempotency-Key: unique-trial-001` and `{"kind":"maxcut-evaluation","dataClass":"synthetic","graph":{"dataClass":"synthetic","vertices":3,"edges":[[0,1],[1,2],[0,2]]}}`; poll GET `/trials/{id}`. Reusing the key cannot launch another run. No secrets or inputs are written to GitHub.

## AI Gateway

AI Gateway is gated by `AI_GATEWAY_ENABLED=true`, `CF_ACCOUNT_ID`, `AI_GATEWAY_ID`, `CF_AI_GATEWAY_TOKEN` and positive `AI_MAX_COST_MICROS`. This stage makes **zero** gateway calls even when configured. Before a model route is added, configure authentication, verified spend/model policies and disable prompt/response logging for sensitive use. No confidential or health data may enter this trial. Cloudflare's dashboard defaults and actual pricing must be checked in the account. QPU access requires a separate provider authorization and budget.

## Rollback and evidence

Disable or remove only this separate Worker route; do not delete Durable Object storage without preserving receipts. Record actual account, Worker deployment ID, successful synthetic request and receipt, compute cost and Cloudflare billing evidence before reporting these three levers as operational. Local unit tests and dry-run do not demonstrate deployment.
