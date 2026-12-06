"""Segment a public or synthetic source on CPU; return spans in Unicode code points."""
import json
from importlib.metadata import version
from pathlib import Path
import sys

PACKAGES = {"zh":"jieba","yue":"pycantonese","ja":"SudachiPy","hi":"indic-nlp-library","en":"nltk",
            "ru":"razdel","uk":"tokenize-uk"}


def surfaces(language, text):
    if language == "ru":
        from razdel import tokenize
        return [token.text for token in tokenize(text)]
    if language == "uk":
        from tokenize_uk import tokenize_words_with_spans
        # The tokenizer may canonicalize an apostrophe. Preserve the source spelling.
        return [text[start:end] for _, start, end in tokenize_words_with_spans(text)]
    if language == "zh":
        import jieba
        return jieba.lcut(text)
    if language == "yue":
        import pycantonese
        return pycantonese.segment(text)
    if language == "ja":
        from sudachipy import dictionary
        return [word.surface() for word in dictionary.Dictionary().create().tokenize(text)]
    if language == "hi":
        from indicnlp.tokenize.indic_tokenize import trivial_tokenize
        return trivial_tokenize(text, lang="hi")
    from nltk.tokenize.treebank import TreebankWordTokenizer
    return [text[a:b] for a,b in TreebankWordTokenizer().span_tokenize(text)]


def segment(document):
    if document.get("dataClass") not in ("public","synthetic"):
        raise ValueError("Choose public or synthetic data")
    language = document.get("language")
    text = document.get("text")
    if language not in PACKAGES or not isinstance(text,str) or not text.strip() or len(text)>20000:
        raise ValueError("Provide a supported language and 1–20000 characters")
    cursor = 0
    spans = []
    for word in surfaces(language,text):
        if not word.strip():
            continue
        begin = text.find(word,cursor)
        if begin == -1 or text[cursor:begin].strip():
            raise ValueError("Cannot align the segmentation with the source")
        cursor = begin+len(word)
        spans.append({"text":word,"start":begin,"end":cursor})
    if text[cursor:].strip():
        raise ValueError("Incomplete source coverage")
    package = PACKAGES[language]
    return {"language":language,"engine":package,"version":version(package),"offset_unit":"unicode_code_point","spans":spans}


if __name__ == "__main__":
    if len(sys.argv)!=2:
        raise SystemExit("Usage: python scripts/voce_segment.py DOCUMENT.json")
    print(json.dumps(segment(json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))),ensure_ascii=False))
