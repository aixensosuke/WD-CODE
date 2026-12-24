"""Offline checks for the college website preview's main navigation and landmarks."""
from html.parser import HTMLParser
from pathlib import Path
import unittest
from urllib.parse import urlsplit


ROOT = Path(__file__).resolve().parents[1]
PAGES = (
    "home.html",
    "about.html",
    "academics.html",
    "placements.html",
    "clubs.html",
    "login.html",
    "contact.html",
)


class Page(HTMLParser):
    VOID = set("area base br col embed hr img input link meta param source track wbr".split())

    def __init__(self, path):
        super().__init__()
        self.declarations = []
        self.tags = []
        self.main_depth = 0
        self.main_headings = []
        self.anchors = []
        self.open_tags = []
        self.nesting_errors = []
        self.footer_in_main = False
        self.feed(path.read_text(encoding="utf-8"))

    def handle_decl(self, decl):
        self.declarations.append((decl.lower(), len(self.tags)))

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        self.tags.append((tag, attrs))
        if tag not in self.VOID:
            self.open_tags.append(tag)
        if tag == "footer" and self.main_depth:
            self.footer_in_main = True
        if tag == "main":
            self.main_depth += 1
        elif self.main_depth and tag in ("h1", "h2"):
            self.main_headings.append(tag)
        if tag == "a" and "href" in attrs:
            self.anchors.append(attrs["href"])

    def handle_endtag(self, tag):
        if tag not in self.VOID:
            if not self.open_tags or self.open_tags[-1] != tag:
                self.nesting_errors.append((self.getpos()[0], tag))
            else:
                self.open_tags.pop()
        if tag == "main":
            self.main_depth -= 1


class MainPageTests(unittest.TestCase):
    def test_document_starts_with_doctype_and_language(self):
        for filename in PAGES:
            with self.subTest(page=filename):
                page = Page(ROOT / filename)
                self.assertEqual(page.declarations, [("doctype html", 0)])
                self.assertEqual(page.tags[0][0], "html")
                self.assertEqual(page.tags[0][1].get("lang"), "en")

    def test_explicit_tags_are_properly_nested(self):
        # These hand-authored pages use explicit closing tags, apart from void elements.
        for filename in PAGES:
            with self.subTest(page=filename):
                page = Page(ROOT / filename)
                self.assertEqual(page.nesting_errors, [])
                self.assertEqual(page.open_tags, [])

    def test_each_page_has_one_main_landmark_with_a_heading(self):
        for filename in PAGES:
            with self.subTest(page=filename):
                page = Page(ROOT / filename)
                self.assertEqual(sum(tag == "main" for tag, _ in page.tags), 1)
                self.assertEqual(page.main_depth, 0)
                self.assertTrue(page.main_headings, "Main landmark has no heading")
                self.assertFalse(page.footer_in_main, "Site footer belongs outside main")

    def test_home_navigation_and_return_links(self):
        home = Page(ROOT / "home.html")
        linked = set(home.anchors)
        for filename in PAGES[1:-1]:
            with self.subTest(page=filename):
                self.assertIn(filename, linked)
                self.assertTrue((ROOT / filename).is_file())
                self.assertIn("home.html", Page(ROOT / filename).anchors)

    def test_local_fragment_links_on_home_have_targets(self):
        home = Page(ROOT / "home.html")
        ids = {attrs.get("id") for _, attrs in home.tags}
        for href in home.anchors:
            url = urlsplit(href)
            if not url.scheme and not url.netloc and not url.path and url.fragment:
                with self.subTest(href=href):
                    self.assertIn(url.fragment, ids)


if __name__ == "__main__":
    unittest.main()
