import contextlib
import hashlib
import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import zipfile

from scripts import voce_site_review as review


class SiteReviewTests(unittest.TestCase):
    def test_exact_scope_and_hashes(self):
        paths = {'intelligence.html', 'fr/intelligence.html', 'it/intelligence.html'}
        with tempfile.TemporaryDirectory() as tmp, contextlib.redirect_stdout(io.StringIO()):
            out = Path(tmp) / 'review.zip'
            review.prepare(out)
            with zipfile.ZipFile(out) as z:
                self.assertCountEqual(z.namelist(), [*paths, 'manifest.json'])
                manifest = json.loads(z.read('manifest.json'))
                self.assertEqual(manifest['purpose'], 'review-only')
                self.assertEqual(manifest['commit'], review.git('rev-parse', 'HEAD').decode().strip())
                self.assertEqual(manifest['sha256'], {
                    path: hashlib.sha256(z.read(path)).hexdigest() for path in paths})
            with self.assertRaises(FileExistsError):
                review.prepare(out)

    def test_non_regular_blob_is_rejected_before_output(self):
        real = review.git

        def symlink(command, *args):
            return b'120000 blob fake' if command == 'ls-tree' else real(command, *args)

        with tempfile.TemporaryDirectory() as tmp, patch.object(review, 'git', symlink):
            out = Path(tmp) / 'review.zip'
            with self.assertRaises(ValueError):
                review.prepare(out)
            self.assertFalse(out.exists())

    def test_rendered_regressions(self):
        name = 'fr/intelligence.html'
        source = (review.ROOT / name).read_bytes()
        self.assertEqual(review.check(name, source), [])
        for bad, expected in [
            (source.replace(b'fr_FR', b'en_US'), 'og:locale'),
            (source.replace(b'og:url', b'removed'), 'og:url'),
            (source.replace(b'</head>', b'<link rel="canonical" href="/"></head>'), 'canonical'),
            (source.replace(b'hreflang="it"', b'hreflang="es"'), 'alternate-it'),
            (source.replace(b'<h2 ', b'<div '), 'answer-heading'),
            (source.replace(b'/mcp-connect', b'/'), 'mcp-link'),
        ]:
            with self.subTest(expected=expected):
                self.assertIn(expected, review.check(name, bad))
