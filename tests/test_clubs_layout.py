"""Offline guards for the Clubs page's responsive controls and user text."""
import re
import unittest
from pathlib import Path

from test_home_layout import InlineStyles, rules_for


class ClubsLayoutTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        page = Path(__file__).resolve().parents[1] / "clubs.html"
        cls.css = re.sub(r"/\*.*?\*/", "", "\n".join(InlineStyles(page).styles), flags=re.S)

    def test_flex_navigation_headers_and_actions_can_wrap(self):
        # A narrow page cannot always fit the heading and two action buttons
        # on a single flex row. Allow them to move below the heading.
        for selector in ("nav", "nav > div", ".section-header", ".committee-member", ".action-buttons"):
            with self.subTest(selector=selector):
                properties = rules_for(self.css, selector)
                self.assertEqual(properties.get("display"), "flex")
                self.assertEqual(properties.get("flex-wrap"), "wrap")

    def test_cards_do_not_force_a_minimum_viewport_or_unbroken_text_width(self):
        self.assertEqual(rules_for(self.css, ".club-stats").get("grid-template-columns"),
                         "repeat(auto-fit, minmax(min(100%, 200px), 1fr))")
        for selector in (".committee-member > div:first-child", ".success-story"):
            with self.subTest(selector=selector):
                properties = rules_for(self.css, selector)
                self.assertEqual(properties.get("min-width"), "0")
                self.assertEqual(properties.get("overflow-wrap"), "anywhere")


if __name__ == "__main__":
    unittest.main()
