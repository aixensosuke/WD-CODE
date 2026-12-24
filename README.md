# WD-CODE

A student-made static website prototype for exploring a college site's layout. It is not an official VIT Pune service.

## Preview locally

From the repository root, run:

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Open [http://127.0.0.1:8000/home.html](http://127.0.0.1:8000/home.html). The home page links to the About, Academics, Placements, Clubs, and sign-in mockup screens. The mockup cannot sign anyone in and the clubs page does not collect credentials. Use fictional entries when exploring the prototype. Some original media references point to local files or third-party sites and may not display.

## Run offline checks

```sh
python3 -m unittest discover -s tests -v
```

The tests cover HTML document structure, main-content landmarks, and local navigation on the seven preview pages. They do not fetch third-party media or replace visual browser testing.
