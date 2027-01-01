# VOCE Predictive Intelligence — public evidence release

**Live publications (30 December 2026):** [six-language evidence explorer](https://huggingface.co/spaces/Voceassociation/voce-predictive-intelligence) · [aggregate benchmark dataset](https://huggingface.co/datasets/Voceassociation/voce-predictive-pulse-benchmark). Hugging Face static Space, public, no inference serving or paid hardware selected. The source implementation and daily research remain on GitHub at [PR #209](https://github.com/voceassociation/github/pull/209).

This directory mirrors the reviewed static distribution bundle. The source data are aggregate reports from GitHub Actions, not raw traces. The latest release is a fixed dated snapshot and does not update automatically or claim new results from scheduled runs. UI selectors compare the three completed runs and MAE/RMSE; the main-run table remains readable without JavaScript.

- [Benchmark CSV](public/benchmark.csv), 42 rows; [evidence JSON](public/evidence.json), exact runs, commit and dataset hashes.
- [Dataset card](PUBLIC-DATASET-CARD.md), [regional replication protocol](REGIONAL-REPLICATION.md), [distribution verification ledger](public-distribution.json).
- Discovery on the public mirror: reciprocal language URLs, sitemap, robots.txt, llms.txt and a structured CITATION.cff; direct Hub listing search verified, wider search indexing not claimed.
- Public multilingual snapshot: EN, FR, IT, zh-Hans, AR (RTL), ES; translations are working research translations, not independently certified.
- Verify using `python3 -m unittest discover -s predictive-intelligence -p 'test_public_benchmark.py' -v`. The browser app performs same-origin reads only, uses no remote model API, and receives no user uploads. Hosting-provider metrics are distinct from app-side tracking.

## Distribution and review

The static public evidence explorer is not the forecasting engine or an API, and does not deploy or alter the main site Worker. Future publication on voce.life is subject to the existing exact-inventory VOCE site review. Use the actual canonical VOCE domain `voce.life`; propose six localized static pages and reciprocal hreflang, accurate sitemap, links from Intelligence/Global and llms.txt, and independently verify live responses before IndexNow. Do not repurpose the pinned 3-page or 11-file site release authorization. Publish genuinely reviewed snapshots only. The ledger records evidence separately from targets; no partner endorsement, China/GCC availability or search index position is inferred.
