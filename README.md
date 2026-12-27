# Portfolio

Saikiran Chepuri's portfolio. A plain static site (no build step) that GitHub Pages can host for free.

## See it on your Mac

```sh
cd ~/Projects/Portfolio
python3 -m http.server 8095
```

Open http://localhost:8095. Opening `index.html` by double-clicking won't work, because the page loads `content/site.json`.

## How it is organised

```
index.html            the page (projects, 3D bottle, all work, case study, Customize panel)
assets/site.css       styles; every colour, font and size is a token
assets/site.js        builds the page from site.json
content/site.json     ALL text, theme, categories, projects and case studies
media/<project>/      images, videos and GIFs for each project
```

## Add a project

1. Make a folder `media/<project-id>/` and drop the files in (JPG/PNG/GIF/WebP/MP4).
   Keep images under about 1600 px wide and videos under about 20 MB.
2. Add an entry to `projects` in `content/site.json`:

```json
{
  "id": "my-project",
  "title": "My Project",
  "year": 2026,
  "cats": ["3D & Motion"],
  "one": "One sentence about it.",
  "role": "Design",
  "tools": "Blender",
  "tiles":  [ { "type": "image", "src": "media/my-project/a.jpg", "w": 1600, "h": 900, "caption": "Hero" } ],
  "blocks": [ { "type": "text", "title": "Why", "body": "..." } ]
}
```

3. Put its id in `best` if it should appear in Best work, or in `tools` for the Tools I built list.
4. For Best work, add a `cover`: one object on one flat colour.
   `"cover": { "src": "media/my-project/object.webp", "bg": "#D69A45", "fg": "#121315", "fit": "object" }`
   `fit` is `object` (default), `bottom` or `fill`. Use `text` and `font` instead of `src` for a word.

`w` and `h` only set the shape (ratio), so `16` and `9` work as well as pixel sizes.

### Tile types (on the wall)
`image`, `video` (plays muted while on screen), `text` (live type that cycles through `fonts`).

### Block types (in the case study)
`text`, `quote`, `image`, `video`, `gallery`, `compare` (before/after slider), `switcher` (pick a variant),
`stats` (numbers count up), `grid` (mosaic, `span` out of 6), `swatches` (full-width colour panels),
`bars` (small bar chart), `versus` (before/after table), `tester` (type tester), `figma` (embed a Figma prototype by share link),
`flow` (full-width pictures under each other, never cropped), `anatomy` (a 3D pack you take apart, needs a .glb model).

`text` takes `"big": true` for story headings, and `image` takes `"bleed": true` for full width.

Add `"hidden": true` to a project to keep it off the site without deleting it.

### Per-project style
Add `"style": { "display": "Instrument Serif", "weight": 400, "bg": "#ECECEC", "fg": "#1E0E3E", "accent": "#433270" }`
and that project's case study uses its own fonts and colours.

## Customize panel

Changes save in your browser only. Click **Copy settings** and paste over `site` and `theme`
in `content/site.json` to make them live for everyone.

## The front page and the magazines

There are two views of each project. The front page is a shop: photo, name, one line and a button.
The button opens `magazine/?p=<project>`, where the project's magazine is a 3D object with pages that bend and turn.

**Put your own magazine in:** design it at 225 x 297 mm with 8, 12, 16, 20 or 24 pages, export a PDF, name it after the
project (`ruby.pdf`), drop it in `My magazines/` and double-click `Add my magazines.command`. It makes
`media/magazines/<project>/01.jpg, 02.jpg ...` and updates the page count. `My magazines/` is not published.

In `content/site.json`:

- `issues`: the products on the front page, in order. `pages` is the number of pages, `ext` the picture type,
  `photo` the product photo, `bg` the colour behind it, `fit` is `object` (whole object on colour) or `bottom`.
  The same photo is used in "Next project".
- Clicking a card opens the project. The small magazine on the photo and the **Open the magazine** button open the magazine.
- At the end of a project, scrolling on opens the next one. The order is the order of `issues`, then the other projects;
  photo sets follow each other separately.
- `stage`: the 3D bottle that turns as you scroll. `model` is a .glb file with one mesh for each part.

- `site.hero`: the two objects beside the headline, `back` (the lota) and `front` (the bottle).

Files: `magazine/reader.js` is the 3D magazine, `assets/stage.js` the bottle, `assets/vendor/three.bundle.js` is
three.js 0.188 (MIT). To rebuild it, bundle `three.entry.js` with esbuild. `magazine/sample/` is the source of the first
Lota Spray magazine. Without 3D, the magazine shows its pages one under the other.
