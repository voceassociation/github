# VOCE Agent Router

VOCE can route public or synthetic tasks to configured inference servers by task, language, compute backend and priority. Each worker has an exact model alias. The local adapter connects to loopback; an authorised remote worker can be attached through an existing SSH identity. Status checks query the advertised model list. The task trace records attempts and timing. The default API budget is zero. The operator remains responsible for the costs of hardware, hosting and any underlying service.

[Configure and run the network](voce-multimodal-pilot.md#international-worker-network). The bilingual dossier command also checks that each requested point has a verbatim source quotation. Human review establishes whether the quotation supports the interpretation.

## Execution evidence

- [Bilingual CPU pilot](https://github.com/voceassociation/github/actions/runs/47640660950): four paired synthetic dossiers per system. The mechanical number-and-citation check passed for Ministral on four, Qwen on three and the language-based VOCE pilot on three. The current per-question evidence check was added after that experiment.
- [International CPU inference](https://github.com/voceassociation/github/actions/runs/47677064464): IBM Granite 3.3 2B Instruct and Sakana AI TinySwallow 1.5B Instruct served on distinct ports and both extracted the expected day from a single synthetic sentence, in English and Japanese respectively. Both ran temporarily on a GitHub-hosted CPU.
- [Regional CPU language tools](https://github.com/voceassociation/github/actions/runs/47676911853): five source texts processed by Jieba, PyCantonese, SudachiPy, Indic NLP Library and NLTK, with offsets verified against the input.

GPU model execution, commercial readiness and comparative quality on held-out client workflows require separate evidence. Research entries in the catalogue identify candidate technologies. Kaggle runs private batch jobs separately from local serving.

## Regional publication checks

Run `node scripts/voce_network.mjs check-copy copy.json` after installing `scripts/voce-segmentation-requirements.txt`. For example, use this UTF-8 input:

    {"dataClass":"synthetic","language":"uk","text":"Прем’єра 17 грудня.","approved":"19 грудня","superseded":"17 грудня"}

The checker reports each literal occurrence with its original quotation and zero-based Unicode code-point offsets (exclusive end). Exit 0 means the approved wording was found and no superseded wording was found. Exit 2 requests editorial review. Case, punctuation, whitespace and inflection matter. Matches must start and end at tokenizer boundaries, except that a supplied label of two or more Han ideographs is matched literally inside a Mandarin or Cantonese compound. A historical reference to a superseded date is also flagged for human review. Supply localized wording separately for each asset.

Supported codes are zh, yue, ja, hi, en, ru and uk. Russian uses [Razdel](https://github.com/natasha/razdel). Ukrainian uses the original source slices from [tokenize-uk](https://github.com/lang-uk/tokenize-uk), preserving typographic apostrophes.

### Mistral comparison

Include a named Mistral-family reference in every VOCE Intelligence benchmark. Record the exact model, inputs, rubric, compute and failures. If a modality has no comparable reference, identify the uncovered part and withhold a comparative score for it. For the regional copy task, run `bash scripts/voce_cpu_pilot.sh --check-copy` with the segmentation dependencies installed. The pull-request workflow runs this comparison for changes to the listed router, regional language tools and benchmark files. It uses a pinned, quantized Ministral 3 8B Instruct on CPU against the production VOCE CLI. Nine fixed synthetic cases are scored for occurrence counts and exact quoted spans. Scoring accepts a single enclosing Markdown JSON fence for either system. Both arms receive identical document fields, the model also receives the task and output specification. Timings include per-case CLI startup for VOCE and exclude model download and server startup for Ministral. These public regression cases measure literal copy checking.

### Regional candidates for evaluation

- India: [AI4Bharat IndicXlit](https://github.com/AI4Bharat/IndicXlit). Test whether a curator can find the same name in Latin and Indic scripts. Score candidate recall and false name matches.
- China and Hong Kong Cantonese: [SenseVoice](https://github.com/QwenAudio/SenseVoice). Pair a licensed recording with a human transcript and test changed dates in speech. The [LSHK pronunciation table](https://github.com/lshk-org/jyutping-table) could supply candidate Cantonese readings for editorial review.
- United States: [Allen Institute for AI olmOCR](https://github.com/allenai/olmocr). Test a scanned exhibition catalogue with a two-column reading order and captions; compare extracted names and dates with a human transcription.
- Belgium: [Ghent University's Panako](https://github.com/JorenSix/Panako). Test identification of a known audio excerpt in edited trailers with a speed change, including clips from other recordings as negative controls.

## Local media checks

Run `node scripts/voce_network.mjs check-media job.json`. Asset paths are relative to the job file. Provide public or synthetic inputs, and configure only the adapter needed for the job. The free CPU trial environment and exact package/model versions are in [the workflow](../.github/workflows/voce-media.yml) and [its setup script](../tests/voce_media_trial.sh).

- Cantonese speech. Set `VOCE_SENSEVOICE_DIR` to the extracted 2025-09-09 Sherpa SenseVoice model directory. Supply a mono PCM16 WAV at 16 kHz of up to 30 seconds. Example: `{"kind":"speech-copy","dataClass":"public","language":"yue","asset":"ferry.wav","approved":"星期六","superseded":"星期五"}`. Optionally add a localized plain-text subtitle in `subtitleText`: one report returns separate findings for the soundtrack and the caption, with a combined review decision. The report quotes the ASR transcript. Positions refer to characters in that transcript. Check the recording when a date is unclear.
- Scanned page. Point `VOCE_OCR_PORT` and `VOCE_OCR_MODEL` at a local vision-capable llama-server with the matching model projector. Use `page-copy` with the same fields and a PNG page under 8 MiB. Reading order and association of dates with entries need separate evaluation from literal date detection.
- Hindi catalogue. Set `VOCE_INDICXLIT_DIR` to the local en-to-Indic checkpoint with its transformer, dictionaries and language list. Example: `{"kind":"hindi-name","dataClass":"synthetic","language":"hi","word":"Meera","catalogue":["मीरा","रानी"]}`. The result returns up to five spellings and their literal matches in the supplied list. Establish identity separately.
- Soundtrack. Set `VOCE_PANAKO_JAR` to the local Panako fat jar, with Java and ffmpeg installed. Example: `{"kind":"audio-match","dataClass":"synthetic","reference":"master.wav","asset":"excerpt.wav"}`. The check builds a temporary single-reference index, queries it, and returns match scores and intervals in the reference recording.

The CPU trial compares the identical page with Ministral 3 8B vision, the same three Hindi names with Ministral, and the same audio files with Voxtral Mini 4B Realtime. Panako is evaluated against known source tracks with an unrelated negative control. These are small integration fixtures; they do not measure general recognition accuracy.
