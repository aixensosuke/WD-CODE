# WD-CODE

A student-made static website prototype for exploring a college site's layout. It is not an official VIT Pune service.

## Preview locally

From the repository root, run:

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Open [http://127.0.0.1:8000/home.html](http://127.0.0.1:8000/home.html). The home page links to the About, Academics, Placements, Clubs, and sign-in mockup screens. The mockup cannot sign anyone in and the clubs demo works without external scripts, using only fictional in-memory sample entries (reloading resets them). It does not collect credentials or send emails. Use fictional entries when exploring the prototype. Some original media references point to local files or third-party sites and may not display.

## Run offline checks

```sh
python3 -m unittest discover -s tests -v
```

The tests cover HTML document structure, main-content landmarks, and local navigation on the seven preview pages, plus homepage CSS rules for responsive images, container sizing and header, navigation and footer contrast. The information pages (About, Academics and Placements) also share a responsive layout stylesheet; regression checks verify its local loading, image sizing and narrow-screen gutters. The Clubs layout checks also guard wrapping action controls and narrow columns with long fictional text. They do not fetch third-party media or replace visual browser testing.

## Club functionality checks

With Node.js installed, run:

```sh
node --test tests/test_clubs.cjs
```

These checks exercise the actual Clubs script with DOM test doubles, using fictional sample data. For manual browser checks, open the Clubs page via the home page, add/edit/delete a fictional entry, use Escape or Close to dismiss a dialog, check that editing returns focus to the revised entry and deleting moves focus to a nearby entry (or Add when empty), use the Undo button to restore the most recent deletion (the next deletion replaces its history), try the email-status preview, and reload to reset the tab-only data and discard undo history. Rendering, native keyboard focus, and responsive layout require a browser check.
