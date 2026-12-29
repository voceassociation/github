"""Validate the corrected ART002–ART004 readers.

The 14 December generator is intentionally retired: it appended repeated
boilerplate to every section and could overwrite the corrected professional
editions. The course HTML is now the maintained source for this batch.
"""

from collections import Counter, defaultdict
from hashlib import sha256
from html.parser import HTMLParser
from pathlib import Path
import json
import re

ROOT = Path(__file__).resolve().parents[1]
COURSE_IDS = ("VOCE-ART-002", "VOCE-ART-003", "VOCE-ART-004")
MINIMUM = 20_000


class LessonParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.stack = []
        self.parts = []
        self.paragraphs = []
        self.current_paragraph = None

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        active = (self.stack[-1][1] if self.stack else False) or values.get("data-voce-count") == "lesson"
        self.stack.append((tag, active))
        if tag == "p" and values.get("data-voce-count") == "lesson":
            self.current_paragraph = []

    def handle_data(self, data):
        if self.stack and self.stack[-1][1]:
            self.parts.append(data)
        if self.current_paragraph is not None:
            self.current_paragraph.append(data)

    def handle_endtag(self, tag):
        if tag == "p" and self.current_paragraph is not None:
            text = re.sub(r"\s+", " ", " ".join(self.current_paragraph)).strip()
            self.paragraphs.append(text)
            self.current_paragraph = None
        for index in range(len(self.stack) - 1, -1, -1):
            if self.stack[index][0] == tag:
                del self.stack[index:]
                break

    @property
    def lesson(self):
        return re.sub(r"\s+", " ", " ".join(self.parts)).strip()


registry = json.loads((ROOT / "data/voce-vclf-public.json").read_text())
entries = {item["id"]: item for item in registry["courses"]}
results = {}
cross_course = defaultdict(set)

for course_id in COURSE_IDS:
    slug = course_id.lower()
    path = ROOT / "cours" / f"{slug}.html"
    source = path.read_text()
    parser = LessonParser()
    parser.feed(source)

    long_sentences = []
    for paragraph in parser.paragraphs:
        long_sentences.extend(
            re.sub(r"\s+", " ", sentence).strip().lower()
            for sentence in re.split(r"(?<=[.!?])\s+", paragraph)
            if len(sentence.strip()) > 70
        )
    duplicates = [sentence for sentence, count in Counter(long_sentences).items() if count > 1]
    for sentence in long_sentences:
        cross_course[sentence].add(course_id)

    characters = len(parser.lesson)
    digest = sha256(source.encode()).hexdigest()
    entry = entries[course_id]
    if characters < MINIMUM:
        raise SystemExit(f"{course_id}: {characters} characters, below {MINIMUM}")
    if duplicates:
        raise SystemExit(f"{course_id}: {len(duplicates)} duplicated long sentences")
    if entry["eligible_pedagogical_characters"] != characters:
        raise SystemExit(f"{course_id}: registry character count is stale")
    if entry["content_hash"] != digest:
        raise SystemExit(f"{course_id}: registry hash is stale")
    if entry["version"] != "0.6.0":
        raise SystemExit(f"{course_id}: expected registry version 0.6.0")

    results[course_id] = {
        "eligible_pedagogical_characters": characters,
        "paragraphs": len(parser.paragraphs),
        "sha256": digest,
    }

shared = [sentence for sentence, course_ids in cross_course.items() if len(course_ids) > 1]
if shared:
    raise SystemExit(f"Cross-course duplication: {len(shared)} long sentences")

print(json.dumps(results, ensure_ascii=False, indent=2))
