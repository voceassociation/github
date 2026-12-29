#!/usr/bin/env python3
"""Build a fail-closed cross-network queue from VOCE's VERIFIED LinkedIn archive.

This job NEVER publishes to a social platform; a separately authorised ChatGPT agent
uses this queue and Metricool to distribute posts already approved on LinkedIn.
"""

import argparse
import hashlib
import json
import os
import re
from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo
from pathlib import Path
from urllib.parse import urlparse

SCHEMA = "voce.linkedin-secondary-syndication.v1"
POST_ID_RE = re.compile(r"^(?:urn:li:(?:ugcPost|share):)?(\d{15,22})$")
POST_URL_RE = re.compile(r"^/feed/update/urn:li:(?:ugcPost|share):(\d{15,22})/?$")
PROFILE_POST_RE = re.compile(r"^/posts/voce-association-0030763b6_[^/?#]*activity-(\d{15,22})-[^/?#]+/?$", re.I)


def valid_original(post):
    """Accept only the VOCE archive's LinkedIn originals, not external drafts."""
    if post.get("platform") != "linkedin" or not str(post.get("id", "")).startswith("linkedin:"):
        return None
    text = post.get("text")
    if not isinstance(text, str) or not text.strip():
        return None
    source_url = post.get("source_url", "")
    if not isinstance(source_url, str):
        return None
    parsed = urlparse(source_url)
    if parsed.scheme != "https" or parsed.hostname not in {"www.linkedin.com", "fr.linkedin.com", "linkedin.com"}:
        return None
    match = POST_URL_RE.fullmatch(parsed.path) or PROFILE_POST_RE.fullmatch(parsed.path)
    if not match:
        return None
    match_id = POST_ID_RE.fullmatch(str(post.get("platform_id", "")))
    if not match_id or match_id.group(1) != match.group(1):
        return None
    try:
        raw_date = post["date_published"]
        if re.fullmatch(r"\d{4}-\d{2}-\d{2}", raw_date):
            if post.get("date_precision") != "day":
                return None
            published_on = date.fromisoformat(raw_date).isoformat()
            published_at = None
        else:
            when = datetime.fromisoformat(raw_date.replace("Z", "+00:00"))
            if when.tzinfo is None:
                return None
            published_on = when.astimezone(ZoneInfo("Europe/Podgorica")).date().isoformat()
            published_at = when.isoformat()
    except (TypeError, ValueError, KeyError):
        return None
    return {
        "id": match.group(1),
        "url": source_url,
        "published_at": published_at,
        "published_on": published_on,
        "date_precision": "day" if published_at is None else "instant",
        "text": text,
        "text_sha256": hashlib.sha256(text.encode("utf-8")).hexdigest(),
        "verified_in": "data/corpus.ndjson",
    }


def build(corpus_path: Path, output_path: Path, now: datetime, days: int, limit: int):
    since = now - timedelta(days=days)
    found = {}
    conflicts = set()
    if not corpus_path.is_file():
        raise FileNotFoundError(f"Verified VOCE corpus not found: {corpus_path}")
    for line in corpus_path.read_text(encoding="utf-8").splitlines():
        if not line.strip():
            continue
        try:
            item = json.loads(line)
        except json.JSONDecodeError:
            raise ValueError("Invalid verified corpus NDJSON; stop without publishing")
        post = valid_original(item)
        if not post:
            continue
        if post["published_at"]:
            published = datetime.fromisoformat(post["published_at"]).astimezone(timezone.utc)
            in_window = since <= published <= now
        else:
            # Browser captures can verify a civil date without an exact hour.
            # Compare calendar days; never invent a timestamp for syndication.
            local_today = now.astimezone(ZoneInfo("Europe/Podgorica")).date()
            published_day = date.fromisoformat(post["published_on"])
            in_window = local_today - timedelta(days=days) <= published_day <= local_today
        if in_window:
            post_id = post["id"]
            if post_id in conflicts:
                continue
            previous = found.get(post_id)
            if previous and (previous["text_sha256"], previous["published_on"]) != (post["text_sha256"], post["published_on"]):
                # Never pick an arbitrary revision or date for distribution.
                conflicts.add(post_id)
                del found[post_id]
                continue
            if previous is None:
                found[post_id] = post
    posts = sorted(found.values(), key=lambda p: (p["published_on"], p["published_at"] or "", p["id"]), reverse=True)[:limit]
    result = {
        "schema": SCHEMA,
        "source": "VOCE archived and verified LinkedIn original publications only",
        "linkedin_profile": "https://fr.linkedin.com/in/voce-association-0030763b6",
        "window_days": days,
        "state": "verified_sources_ready" if posts else ("blocked_conflicting_linkedin_sources" if conflicts else "blocked_no_recent_verified_linkedin_sources"),
        "conflicting_source_count": len(conflicts),
        "posts": posts,
        "note": "Not a publication log: ChatGPT checks Metricool for duplicates and final publication status.",
    }
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return result


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--corpus", type=Path, default=Path("data/corpus.ndjson"))
    parser.add_argument("--output", type=Path, default=Path("data/syndication/linkedin-verified-queue.json"))
    parser.add_argument("--days", type=int, default=7)
    parser.add_argument("--limit", type=int, default=40)
    parser.add_argument("--now", help="UTC ISO timestamp; for deterministic testing only")
    args = parser.parse_args()
    if args.days not in range(1, 31) or args.limit not in range(1, 201):
        parser.error("--days must be 1-30 and --limit 1-200")
    now = datetime.fromisoformat(args.now.replace("Z", "+00:00")) if args.now else datetime.now(timezone.utc)
    if now.tzinfo is None:
        parser.error("--now must include a timezone")
    now = now.astimezone(timezone.utc)
    result = build(args.corpus, args.output, now, args.days, args.limit)
    print(f"VOCE secondary syndication source gate: {result['state']} ({len(result['posts'])} verified posts)")
    summary = Path(os.environ.get("GITHUB_STEP_SUMMARY", "/dev/null"))
    if summary.exists():
        with summary.open("a", encoding="utf-8") as f:
            f.write(f"### VOCE LinkedIn to secondary networks\n\nStatus: **{result['state']}**. Verified source posts in last {args.days} days: **{len(result['posts'])}**.\n\n")
            if result["state"] == "blocked_conflicting_linkedin_sources":
                f.write("Conflicting recent verified records were excluded. Resolve the source before cross-posting.\n")
            elif not result["posts"]:
                f.write("No verified fresh LinkedIn original found in the GitHub archive. Do not cross-post. This is not an Adobe re-approval request.\n")
            else:
                if result["conflicting_source_count"]:
                    f.write(f"Excluded {result['conflicting_source_count']} conflicting recent source IDs.\n\n")
                for post in result["posts"][:5]:
                    f.write(f"- {post['published_at'] or post['published_on']}: {post['url']}\n")


if __name__ == "__main__":
    main()

