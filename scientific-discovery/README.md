# VOCE scientific discovery: offline research slice

This prototype builds on the existing [VOCE Atlas](../data/atlas.json) rather than replacing its curated, published graph. `atlas-query` reads Atlas schema 3, returns documented relations and their source links, semantic class and inference boundary. The separate tiny **synthetic** fixture tests research graph validation and link prediction. It is not merged into the public Atlas because invented biomedical relationships must never appear as documented facts.

Requires Python 3.10+ and no dependencies or external account. Run from the repository root:

```sh
python3 scientific-discovery/discovery.py atlas-query data/atlas.json --node health
python3 scientific-discovery/discovery.py validate scientific-discovery/fixture.json
python3 scientific-discovery/discovery.py query scientific-discovery/fixture.json --node m3
python3 scientific-discovery/discovery.py evaluate scientific-discovery/fixture.json --top-k 1
python3 -m unittest discover -s scientific-discovery -p 'test_*.py' -v
```

## Research protocol and data contract

`schema_version: 1` accepts `scope: synthetic` or `public_research`. Nodes have stable ID, label and type (molecule, pathway, biomarker). Each edge has ID, typed directed endpoints, relation, source ID, evidence note and a fixed training/holdout status. Every source has title, origin, license and, for public research, a DOI. DOI syntax is checked locally; **a DOI's existence, content, license, and factual support are not verified by this tool**. Public research imports require independent source and rights review before any use or Atlas publication. No automatic DOI fetching, text extraction or publication takes place.

The computational agent proposes *unobserved links*, never biological efficacy claims. It ranks molecule–biomarker pairs by the number of molecule→pathway→biomarker paths in training data; the baseline ranks by the biomarker's popularity in training observed links. Explicit observed links labeled holdout are hidden from both scores and used only for precision@k. Ties are lexical. The output records the input SHA-256, engine version, split protocol, number of holdouts, baseline and path scores, and IDs of each supporting edge path. There is no stochastic step or seed. Query outputs training assertions with their sources; it hides holdouts unless a caller explicitly opts into the Python API's `include_holdout` flag.

The fixture and all entity names and links are invented. On this one tiny fixture, the top pathway hypothesis hits the single held-out link while the popularity baseline does not; this demonstrates implementation mechanics only. No generalisation, scientific validation, healthcare use, patient data, real-world deployment or connection to the 800 regional configurations is implied. Evaluate independently on appropriately licensed public data before proposing scientific conclusions. The published Atlas remains governed by its own editorial review and inference boundaries.
