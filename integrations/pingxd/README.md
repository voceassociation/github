# VOCE PingXD private research connector

This isolated connector prepares PingXD as an independent evidence source for VOCE Predictive Intelligence and Pulse. It does not replace Globalping, alter the public MCP, change a Worker, run an automatic schedule, introduce paid infrastructure or send client information.

## Activation

1. In the existing `voceassociation/github` repository, configure **Actions secret** `PINGXD_API_KEY` (never a variable, source file, issue or public MCP header). Prefer a named key dedicated to the VOCE monitoring job. The credential is supplied only to the pinned HTTPS host `api.pingxd.com` and is never included in the report. Rotate a key shared in screenshots or other logs.
2. After independent review and merge, manually run **VOCE PingXD capability discovery** on `main`. The public standard CPU runner first runs the offline tests, then executes read-only MCP discovery with at most three HTTPS requests. No operation uses `tools/call` and no diagnostic or measurement is launched. No artifacts are uploaded. Missing credentials or protocol errors fail closed.
3. Review the actual sanitized tool catalog (names, field names, required fields and read-only hints). The default legacy MCP connection supports a negotiated protocol and optional session. A separate explicit stateless protocol is offered; no automatic retry or fallback.
4. Confirm the account's real free-tier quota, permitted regions and the exact quota/history and diagnostic tool contracts before any test. PingXD documents shared web/API credits and free availability in India and Singapore. Do not assume GCC nodes are free; maintain existing Globalping coverage independently. See https://www.pingxd.com/mcp and https://www.pingxd.com/pricing.

## Evidence admission after live discovery

Do not treat the MCP catalog as a measurement, latency or proof of quota. Admit real timing only after a reviewed schema mapping and explicit remaining-free-quota check. Preserve timestamp, provider, requested and actual location, target (`voce.life` or public MCP), HTTP method/status and independently reported timing phases. A missing, failed, malformed, duplicate or throttled sample is not numeric evidence. Keep PingXD and Globalping samples separated by provider/location/metric and compare only equivalent observations. Irregular regional samples must not be substituted for the existing fixed two-second series used by Time-MoE and Timer. No geographic performance or forecasting uplift is claimed until an out-of-sample validation exists.

The present PR intentionally only connects/discovers the provider; separate reviewed quota and schema-aware collection code is required after the real catalog is observed. There is no new regional monitoring schedule or live diagnostic charge.
