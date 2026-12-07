---
title: VOCE Intelligence Announcement Check
sdk: static
app_file: index.html
short_description: Check a public announcement against approved wording on device.
---

# VOCE Intelligence Announcement Check

Open the [live application](https://voce.life/announcement-check/) or serve this directory from a static HTTP server. No build step, hosted model, or key is needed. The directory is self-contained for a static Hugging Face Space or another static host. Preserve the VOCE attribution and institutional wordmark.

The example checks a fictional invitation in French, English and Cantonese. Custom mode checks one announcement against user-supplied current and previous literals. It preserves accents and case and excludes partial digit sequences. This is a browser literal check; the separate [local agent implementation](https://github.com/voceassociation/github/tree/main/integrations/agents) also uses language-specific tokenization and has its own supported languages.

Inputs and results stay in page memory. Pilot participation and usage feedback open the visitor's email application with an editable message. It contains no announcement text. Sending it is voluntary.
