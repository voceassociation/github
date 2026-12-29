"""Prepare a deterministic public-page review bundle or check rendered HTML offline."""
import argparse
from hashlib import sha256
from html.parser import HTMLParser
import json
from pathlib import Path
import subprocess
import sys
import zipfile

ROOT = Path(__file__).resolve().parents[1]
PAGES = {
    'intelligence.html': ('en_US', 'What is VOCE Intelligence?'),
    'fr/intelligence.html': ('fr_FR', 'Qu’est-ce que VOCE Intelligence?'),
    'it/intelligence.html': ('it_IT', 'Che cos’è VOCE Intelligence?'),
}
ORIGIN = 'https://voce.life/'


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.fields = {}
        self.links = []
        self.heading = False
        self.questions = []
        self.head = False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'head':
            self.head = True
        if tag == 'h2':
            self.heading = True
        if tag == 'a':
            self.links.append(a.get('href'))
        key = None
        if tag == 'html':
            key, value = 'lang', a.get('lang')
        elif self.head and tag == 'meta':
            key, value = a.get('property') or a.get('name'), a.get('content')
        elif self.head and tag == 'link':
            if a.get('rel') == 'canonical':
                key, value = 'canonical', a.get('href')
            elif a.get('rel') == 'alternate' and a.get('hreflang'):
                key, value = 'alternate-' + a['hreflang'], a.get('href')
        if key:
            self.fields.setdefault(key, []).append(value)

    def handle_endtag(self, tag):
        if tag == 'head':
            self.head = False
        if tag == 'h2':
            self.heading = False

    def handle_data(self, data):
        if self.heading:
            self.questions.append(data.strip())


def check(path, raw):
    locale, question = PAGES[path]
    page = Page()
    page.feed(raw.decode('utf-8'))
    page.close()
    url = ORIGIN + path[:-5]
    expected = {'lang': locale[:2], 'canonical': url, 'og:url': url, 'og:locale': locale,
                'og:site_name': 'VOCE', 'twitter:card': 'summary_large_image',
                'alternate-x-default': ORIGIN + 'intelligence'}
    for name, (language, _) in PAGES.items():
        expected['alternate-' + language[:2]] = ORIGIN + name[:-5]
    errors = [key for key, value in expected.items() if page.fields.get(key) != [value]]
    if question not in page.questions:
        errors.append('answer-heading')
    if '/mcp-connect' not in page.links:
        errors.append('mcp-link')
    return errors


def git(*args):
    return subprocess.check_output(['git', *args], cwd=ROOT)


def prepare(output):
    commit = git('rev-parse', '--verify', 'HEAD^{commit}').decode().strip()
    files = {}
    for path in PAGES:
        if not git('ls-tree', commit, '--', path).startswith(b'100644 blob '):
            raise ValueError('Expected a regular Git blob: ' + path)
        raw = git('cat-file', 'blob', commit + ':' + path)
        issues = check(path, raw)
        if issues:
            raise ValueError(f'{path}: {issues}')
        files[path] = raw
    manifest = {'schema': 'voce-site-review-v1', 'repository': 'voceassociation/github',
                'commit': commit, 'purpose': 'review-only',
                'sha256': {p: sha256(data).hexdigest() for p, data in files.items()}}
    files['manifest.json'] = (json.dumps(manifest, sort_keys=True) + '\n').encode()
    with zipfile.ZipFile(output, 'x') as archive:
        for path, raw in files.items():
            archive.writestr(zipfile.ZipInfo(path), raw)
    print(files['manifest.json'].decode().strip())
    print('Review ZIP SHA-256', sha256(output.read_bytes()).hexdigest())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument('--prepare', type=Path, metavar='NEW_ZIP')
    group.add_argument('--rendered', type=Path, metavar='SNAPSHOT_DIRECTORY')
    args = parser.parse_args()
    if args.prepare:
        prepare(args.prepare)
        return 0
    failed = False
    for path in PAGES:
        errors = check(path, (args.rendered / path).read_bytes())
        print(path, ', '.join(errors) if errors else 'OK')
        failed |= bool(errors)
    return int(failed)


if __name__ == '__main__':
    sys.exit(main())
