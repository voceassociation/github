# VOCE Agent Router

VOCE can route public or synthetic tasks to configured inference servers by task, language, compute backend and priority. Each worker has an exact model alias. The local adapter connects to loopback; an authorised remote worker can be attached through an existing SSH identity. Status checks query the advertised model list. The task trace records attempts and timing. The default API budget is zero. The operator remains responsible for the costs of hardware, hosting and any underlying service.

[Configure and run the network](voce-multimodal-pilot.md#international-worker-network). The bilingual dossier command also checks that each requested point has a verbatim source quotation. Human review establishes whether the quotation supports the interpretation.

## Execution evidence

- [Bilingual CPU pilot](https://github.com/voceassociation/github/actions/runs/47640660950): four paired synthetic dossiers per system. The mechanical number-and-citation check passed for Ministral on four, Qwen on three and the language-based VOCE pilot on three. The current per-question evidence check was added after that experiment.
- [International CPU inference](https://github.com/voceassociation/github/actions/runs/47677064464): IBM Granite 3.3 2B Instruct and Sakana AI TinySwallow 1.5B Instruct served on distinct ports and both extracted the expected day from a single synthetic sentence, in English and Japanese respectively. Both ran temporarily on a GitHub-hosted CPU.
- [Regional CPU language tools](https://github.com/voceassociation/github/actions/runs/47676911853): five source texts processed by Jieba, PyCantonese, SudachiPy, Indic NLP Library and NLTK, with offsets verified against the input.

GPU model execution, commercial readiness and comparative quality on held-out client workflows require separate evidence. Research entries in the catalogue identify candidate technologies. Kaggle runs private batch jobs separately from local serving.
