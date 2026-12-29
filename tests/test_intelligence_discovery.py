from html.parser import HTMLParser
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]

class Head(HTMLParser):
    def __init__(self):
        super().__init__()
        self.meta = {}
        self.canonical = []
        self.anchors = []
        self.text = []
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'meta':
            key = a.get('property') or a.get('name')
            if key: self.meta.setdefault(key, []).append(a.get('content'))
        if tag == 'link' and a.get('rel') == 'canonical': self.canonical.append(a.get('href'))
        if tag == 'a': self.anchors.append(a.get('href'))
    def handle_data(self, data): self.text.append(data)

class DiscoveryTest(unittest.TestCase):
    def test_localized_social_identity_and_visible_answer(self):
        for path, url, locale, question in [
            ('intelligence.html','https://voce.life/intelligence','en_US','What is VOCE Intelligence?'),
            ('fr/intelligence.html','https://voce.life/fr/intelligence','fr_FR','Qu’est-ce que VOCE Intelligence?'),
            ('it/intelligence.html','https://voce.life/it/intelligence','it_IT','Che cos’è VOCE Intelligence?'),
        ]:
            with self.subTest(path=path):
                p = Head(); p.feed((ROOT/path).read_text(encoding='utf8'))
                self.assertEqual(p.canonical, [url])
                self.assertEqual(p.meta['og:url'], [url])
                self.assertEqual(p.meta['og:locale'], [locale])
                self.assertEqual(p.meta['twitter:card'], ['summary_large_image'])
                self.assertEqual(p.meta['og:site_name'], ['VOCE'])
                self.assertIn(question, p.text)
                self.assertIn('/mcp-connect', p.anchors)

if __name__ == '__main__': unittest.main()
