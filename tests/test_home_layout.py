"""Offline regression checks for homepage CSS and its readable contrast."""
import re
import unittest
from html.parser import HTMLParser
from pathlib import Path


class InlineStyles(HTMLParser):
    def __init__(self, filename):
        super().__init__()
        self.in_style = False
        self.styles = []
        self.feed(filename.read_text(encoding="utf-8"))

    def handle_starttag(self, tag, attrs):
        if tag == "style":
            self.in_style = True

    def handle_endtag(self, tag):
        if tag == "style":
            self.in_style = False

    def handle_data(self, data):
        if self.in_style:
            self.styles.append(data)


def rules_for(css, selector):
    # Focused check of simple selectors in this hand-written inline stylesheet.
    # Later rules can override a declaration, e.g. the two original nav-a rules.
    properties = {}
    for body in re.findall(r"(?:^|[}])\s*" + re.escape(selector) + r"\s*\{([^{}]*)\}", css):
        for decl in body.split(";"):
            name, sep, value = decl.partition(":")
            if sep:
                properties[name.strip()] = value.strip()
    return properties


def relative_luminance(color):
    value = color.lstrip("#")
    if len(value) == 3:
        value = "".join(ch * 2 for ch in value)
    srgb = [int(value[i:i+2], 16) / 255 for i in range(0, 6, 2)]
    linear = [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055)**2.4
              for x in srgb]
    return sum(x * weight for x, weight in zip(linear, (0.2126, 0.7152, 0.0722)))


def contrast_ratio(foreground, background):
    low, high = sorted((relative_luminance(foreground), relative_luminance(background)))
    return (high + 0.05) / (low + 0.05)


class HomeLayoutTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        page = Path(__file__).resolve().parents[1] / "home.html"
        cls.css = re.sub(r"/\*.*?\*/", "", "\n".join(InlineStyles(page).styles), flags=re.S)
        cls.css = cls.css.replace("color: white", "color: #fff").replace("color: black", "color: #000")

    def test_outer_container_padding_is_included_in_width(self):
        self.assertEqual(rules_for(self.css, "body").get("margin"), "0")
        self.assertEqual(rules_for(self.css, ".container").get("box-sizing"), "border-box")

    def test_images_shrink_to_parent_and_preserve_aspect_ratio(self):
        images = rules_for(self.css, "img")
        self.assertEqual(images.get("max-width"), "100%")
        self.assertEqual(images.get("height"), "auto")
        # The campus image shadow must remain a separate, valid declaration.
        self.assertIn("box-shadow", rules_for(self.css, "#photos img"))

    def test_readable_header_navigation_and_footer(self):
        header = rules_for(self.css, "header")
        nav = rules_for(self.css, "nav")
        link = rules_for(self.css, "nav a")
        footer = rules_for(self.css, "footer")
        container = rules_for(self.css, ".container")
        pairs = (
            ("header", header["color"], header["background-color"]),
            ("navigation", link["color"], nav["background-color"]),
            ("footer", footer["color"], footer.get("background-color", container["background-color"])),
        )
        for name, foreground, background in pairs:
            with self.subTest(region=name):
                self.assertGreaterEqual(contrast_ratio(foreground, background), 4.5)


if __name__ == "__main__":
    unittest.main()
