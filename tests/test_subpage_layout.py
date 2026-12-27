"""Regression checks for the information pages' shared narrow-screen layout."""
import re
import unittest
from html.parser import HTMLParser
from pathlib import Path

from test_home_layout import rules_for

ROOT = Path(__file__).resolve().parents[1]
PAGES = ("about.html", "academics.html", "placements.html")
SECTIONS = (".about-section", ".academics-section", ".placement-section")


class StyleOrder(HTMLParser):
    def __init__(self, filename):
        super().__init__()
        self.styles = []
        self.feed(filename.read_text(encoding="utf-8"))

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "style":
            self.styles.append("inline")
        elif tag == "link" and attrs.get("rel") == "stylesheet":
            self.styles.append(attrs.get("href"))


class InformationPageLayoutTests(unittest.TestCase):
    def test_pages_share_a_local_layout_stylesheet_after_inline_styles(self):
        for filename in PAGES:
            with self.subTest(page=filename):
                order = StyleOrder(ROOT / filename).styles
                self.assertEqual(order[-1], "subpage-layout.css")
                self.assertIn("inline", order[:-1])
        self.assertTrue((ROOT / "subpage-layout.css").is_file())

    def test_images_scale_within_the_content_box_without_stretching(self):
        css = re.sub(r"/\*.*?\*/", "", (ROOT / "subpage-layout.css").read_text(encoding="utf-8"), flags=re.S)
        images = rules_for(css, ".container img")
        self.assertEqual(images.get("max-width"), "100%")
        self.assertEqual(images.get("height"), "auto")

    def test_narrow_viewport_gives_content_room_and_keeps_list_indents(self):
        css = re.sub(r"/\*.*?\*/", "", (ROOT / "subpage-layout.css").read_text(encoding="utf-8"), flags=re.S)
        narrow = re.search(r"@media\s*\(max-width:\s*48rem\)\s*\{(.*)\}\s*$", css, re.S)
        self.assertIsNotNone(narrow)
        rules = narrow.group(1)
        container = rules_for(rules, ".container")
        self.assertEqual(container.get("width"), "100%")
        self.assertEqual(container.get("max-width"), "100%")
        self.assertEqual(container.get("padding"), "0.75rem")
        for selector in SECTIONS:
            with self.subTest(section=selector):
                self.assertEqual(rules_for(rules, selector).get("padding"), "1rem")
                self.assertEqual(rules_for(rules, selector + " ul").get("padding-left"), "1.25rem")


if __name__ == "__main__":
    unittest.main()
