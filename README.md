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

## Layout rules

1. **One page width.** Everything uses `--page` in `assets/site.css`: the space at both sides is 4% of the screen
   (14 to 96 px), and the page is never wider than 1800 px. Bars, text, pictures and coloured blocks all share the same two edges.
2. **Nothing runs to the screen edge, and nothing sits at half width by itself.** A tall picture gets a partner beside it.
3. **Sizes follow the page width, not the screen height,** so a picture keeps its shape on every screen.
4. **Phones (760 px and less) use two columns.** A picture takes both, or it comes in a pair.
5. **Tiles are packed tight** (gap about 1% of the page width). Space goes between sections, not between tiles.
6. **Pictures are never stretched.** They are cropped (`cover`) or shown whole (`contain`).
7. **Body text is 16 px or bigger.**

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
   Add `"pair": "media/my-project/second.webp"` to stand a second object beside the first one.

`w` and `h` only set the shape (ratio), so `16` and `9` work as well as pixel sizes.

### Tile types (on the wall)
`image`, `video` (plays muted while on screen), `text` (live type that cycles through `fonts`).

### Block types (in the case study)
A `text` with `"at": "posters"` can be opened by a link: `/?to=posters#synesthesia`.

`text`, `quote`, `image`, `video`, `gallery`, `compare` (before/after slider), `switcher` (pick a variant),
`stats` (numbers count up), `grid` (mosaic, `span` out of 6), `swatches` (full-width colour panels),
`bars` (small bar chart), `versus` (before/after table), `tester` (type tester), `figma` (embed a Figma prototype by share link),
`flow` (full-width pictures under each other, never cropped), `anatomy` (a 3D pack you take apart, needs a .glb model),
`bento` (rounded tiles packed tight, see below), `say` (one big sentence), `wall` (loose pictures, `span` out of 12, `bg` puts them on paper),
`lineup` (models side by side), `tally` (10 of 11, as dots), `heat` (one square per person, like a GitHub graph),
`rings` (round sizes at one scale), `voices` (short quotes), `sheets` (printed boards that open a PDF).

A `bento` has 24 columns. `rows` are row heights as a part of the page width (`0.36` = 36%). Each tile has:
`"at": [column, row, columns wide, rows tall]` for a computer, and `"m": [1 or 2 columns, "4 / 5"]` for a phone.
Use `src`, `w`, `h`, `alt` for a picture (`"fit": "contain"` shows it whole on `bg`), or `big` and `label` for a number or colour.

### Something to play with
`play` puts a small page of its own inside the story (Synesthesia: the T-shirts with stickers, `stickers/index.html`, the ID cards, `idcards/index.html`, and the paper posters, `posters/index.html`).
`src` is its folder, `still` the picture shown first, `w` and `h` its shape, `phone` the still and shape for phones, `go` the words on the button.
It starts by itself, long before it is reached, so there is no button to press. Sections start one after the other and wait while the opening film plays. The still stays until the live page moves, then the two change over softly.
Only with "reduce motion" or "save data" on does a button show (`go`).
The page is opened with `?embed=1`. It says `play-ready` when it can be shown, rests while it is out of view, and leaves up-and-down scrolling to the site.
All three share one 3D engine (`assets/vendor/three.bundle.js`) and one font, so a visitor loads them once. The source of each is in its `source` folder. After a change run `node assets/vendor/build.mjs`: it builds the engine and the three pages, and gives the engine a new address when it changed.
`stickers/shirt.bin.gz` is the T-shirt, packed. The stickers and the print are separate pictures beside it.
The T-shirts are all black or all white and never carry a real name, only a role and the words YOUR NAME. A visitor can type a name for each T-shirt; it is drawn from the letter pictures in `stickers/name.webp` (`stickers/source/names.js`) and never leaves the browser. `stickers/print.webp` is the print without a role, `stickers/roles.webp` holds the eleven roles (drawn by `stickers/source/roles.py`, listed in `stickers/source/roles.json`).
One T-shirt hangs in the middle and its two neighbours look in from the sides. `"steps": 12` on the `play` block keeps the section in the window while the page scrolls through them: first the front, then the back of every role, and at the last stop all of them together. Stickers go on any T-shirt that can be seen. Every T-shirt keeps its own stickers.
The T-shirt model and the pictures are kept small so the section starts fast: `stickers/source/lighter.mjs` makes the cloth lighter and `stickers/source/smaller.py` makes the pictures the size they are shown at. The T-shirts and the ID cards start in small steps (`breathe()` in their `main.js`), so the page never stands still while they load.

A sticker that goes on the T-shirt leaves room for its next variation. The variations are in `stickers/more/`, drawn from the fourteen stickers by `stickers/source/more.py` and listed in `stickers/source/more.json`.
`"clear": true` lets the page behind show through (the ID cards hang over the grid). The still then needs a see-through background too. `"wide": true` lets it reach both edges of the window.
`idcards/` holds the eight blank cards, the strap tiles and the wordmark as pictures. Its source is in `idcards/source`.
`posters/` takes its pictures from `media/synesthesia/posters`. The `-foil` files say which parts shine: white is foil, black is plain print. Its source is in `posters/source`. Never put real names on them: people type their own.
An open poster shows the exact print colours, without foil or light. Take the stills again if the first view changes, so the picture and the live page still match.

### A page on a grid (Synesthesia)
Add `"grid"` to `film` and the page draws the lines, grain and light, behind the film and all the way down. The film itself holds only the letters on pure black, no lines: `site.js` takes the black out while it plays. `lit` is the second when the light comes on.
The page is 21 squares wide. Every block starts on a line by itself, so add blocks as usual. Give a height in squares where a block asks for one.
- `overview` on the project puts a centred text after the film: `title`, `sub` and `body`. `**Two stars**` make words bold.
- `stats` can explain each number with `pic` (icons you can count) and `text`.
- `wordmark`: the wordmark as an SVG with its layers. Move over it and the part under the light turns to outlines with its anchor points.
- `team`: the people. Each one has a `name`, a `flower` (an SVG) and, if you have it, a cut-out photo `src` (11 wide, 10 high, cut straight at the bottom). `role` is optional. Without a photo the flower stands alone. Only add people who said yes. `color` is the colour of their name in the overview: write a name there as `[[Name]]` and the person appears beside the text when somebody points at it.
- `rows`: pictures side by side, never cropped. `h` is the height of the row in squares, with its captions. Choose pictures whose shapes together fill a whole number of squares.
- `boxes`: a bento grid that takes the shape of its pictures (`assets/boxes.js`). Every box is exactly as big as its picture, so nothing is cut and nothing stays empty; the gap is the same everywhere and the total height never changes. `works` are the kinds of work, each with its `items` (`src`, `w`, `h`, `c` = the colour while it loads, `name`, `kind`). `start` says which ones are on the grid first, `n` how many boxes, `h` the height in squares (`wide` and `phone`). Sideways brings another kind of work, up and down another version, a click makes a picture big. A change is one quick slide (`TIME`, 0.55 s) that starts and ends softly: the old picture slides out, the next one slides in, and the other boxes slide to their new places. Every picture keeps its shape all the way. Scrolling on the pictures moves the pictures, scrolling next to them moves the page.

### A short film with sound
`film` on a project puts a video at the top of its page in place of the cover (Synesthesia: the slot-machine logo). The cover is still used on the cards.
A block of type `film` puts one inside the story (Synesthesia: the seven flowers).
`src` is the video, `start` and `end` its first and last picture (see-through on a page with a grid), `again` the words on the replay button. A block also takes `w`, `h`, `labels` with `cols`, and `phone` with its own video, pictures and shape.
It plays once when it is reached and stays on its last picture. With "reduce motion" on, it shows the last picture and waits for a tap.
The sound is on when the page is opened with a click. If someone comes straight from a link, browsers block sound, so it plays quietly and shows "Turn on sound". "Mute" is remembered.

### Keep it quick to load
Save pictures as webp. A tile can name a lighter picture with `small`; it is used on the front page only. A 3D model can have a packed copy (`packed`, a `.glb.gz`), which is about a third of the size; the plain file stays as the fallback.
Films and 3D below the first screen wait until they are near.

### A page that opens in 3D
Add `show` to a project (see Salt & Pepper and Lota Spray). `scene` names the file that builds it:

- `packs` (`assets/packs.js`): the title, all characters, the comic sides, both packs, then the pack comes apart.
- `bottle` (`assets/bottle.js`): the bottle between the two words of its title, the neck, the spray, then the head bursts open and every piece carries its label. The words and the bottle change sides. The page is light, then black from the spray on (`"dark": true` on a step or part gives it light words).

`assets/scroll3d.js` does the scrolling for both. A scene marked `free` (Lota Spray) follows the scroll without ever waiting.
With `"full": true` in `show` (and in the scene) there is no tile: the object fills the screen and the page colour changes with the scroll. With `"beside": true` as well, the title stands left and right of the object and the words stand beside it.
On Lota Spray the ring rides down the whole bottle while the bottle moves up: `marks` in `show` hold the rings (`mm`, `side`, and `along`: the word under the size, and from which part of the ride). A scene can name `swap: [from, to]`: the old object leaves upwards, the page changes colour, and only the new object comes in from the left. A step with `"side": "r"` puts its words on the right.
The cap is polished gold (`assets/gold.js`, shared with the front page). It reflects its own small room of light and dark panels: move those to change the stripes.
In Salt & Pepper, scrolling on the picture goes one small step at a time (one face) and waits at each. Scrolling on the words or the page colour goes to the next part. On a phone, one swipe is one step.
Clicking the bottle at the top (`site.hero.open` names the project), the big turning bottle, or a card moves that picture to its place on
the project page while the tile grows around it. Going back plays it the other way. `box` says where the objects stand in the still picture:
`desk` and `phone` are the space the scene shows, `x y w h` the still's place in that space, `objects` each object inside the still (0 to 1). `phoneY` is `y` on a phone, if it differs.
If the first view of a scene changes, make a new still and measure `box` again.
`tone` sets the tile colour, `steps` are the words, `parts` are the labels, and `"live": true` marks the step that names the current face.
With "reduce motion" on, it shows one picture and the words.

### A product page
`"look": "product"` on a project runs its story down the page in full-width bands of white and light grey (Lota Spray). Each block says its band: `"band": "white"`, `"grey"` or `"shot"` (one picture, edge to edge). Blocks that follow each other with the same band share it.
Greys: `show.tone.tile` is the ground behind the 3D bottle; `.band.white` and `.band.grey` in `site.css` are the two section greys, `--card` is the darker grey of the cards and `--chip` the light one of the small buttons.

**Heading rule:** a main heading is one line across the page with its words beside it on the right, and heading plus picture fit on one screen. Headings are black and turn gold under the mouse; on black they are gold.

Blocks made for it:
- `split`: a heading on one line and its words on the right.
- `highlights`: big pictures in a row that slides sideways. `closer`: a list of names that change the picture, with colour dots.
- `row`: pictures side by side (`cols`, and `phone`: columns on a phone, 0 = swipe). `full`: one picture edge to edge.
- `press` on an `image`: a button inside the picture. `hit` is the area to press, `down` the pressed part of the picture, `mist` the spray that comes out (`x`, `y`, `w`, `h` in pixels of the picture).
- `reach`: the X-ray hand, with one turn of the bottle drawn along it. `fit`: four hands at one scale with the bottle in every palm and a slider. A line runs through every joint and steps up from hand to hand; the joints are pixel rows of `xray.webp`, listed in `site.js`.
- `image` takes an optional `note` (`text`, `from`, `at`): one word with a thin line to a spot in the picture, in the picture's own pixels. `tally` items take a `pic`.
- A heading inside a band gets the same space above it as a new band. Items in a row have equal gaps and the last one ends on the right margin.
- `origin`: one very big object cut off by the left and bottom edges, heading and words on the right (the lota). A thin line runs from each row to its part; hovering a row shows that part and what it `became`. `big`: large numbers. `go`: buttons.

`text` takes `"big": true` for story headings, and pictures always fill the page width.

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

**Embed:** the Embed button in a magazine gives the code for other websites. `&embed=1` is the clean view without the links above; `#10` opens it at page 10.

**Download PDF:** every magazine has a PDF, `media/magazines/<project>/<project>.pdf`. `pdf` in `issues` is its size in MB; without it the button is not shown.
On these PDFs two pages lie side by side, like the open magazine, so no picture is cut at the fold. `magazine/make/make-magazines.py` makes them
(`pip install pymupdf pillow fonttools`, then `python magazine/make/make-magazines.py ruby`). It also draws the pages of five magazines
(RUBY, Réal, Synesthesia, Pramaan, DielineForge), so the PDF and the 3D magazine always match. One push on a trackpad turns one page.

**Put your own magazine in:** design it at 225 x 297 mm with 8, 12, 16, 20 or 24 pages, export a PDF, name it after the
project (`ruby.pdf`), drop it in `My magazines/` and double-click `Add my magazines.command`. It makes
`media/magazines/<project>/01.jpg, 02.jpg ...`, updates the page count, and your PDF becomes the one people download. `My magazines/` is not published.

In `content/site.json`:

- `issues`: the products on the front page, in order. `pages` is the number of pages, `ext` the picture type,
  `photo` the product photo, `bg` the colour behind it, `fit` is `object` (whole object on colour) or `bottom`.
  The same photo is used in "Next project". `size` is the page size in mm if it is not 225 x 297 (Euro Feast is `[297, 420]`).
  Leave `pages` out for a project without a magazine (Zova). `spine` is the colour of the back of the 3D magazine; without it, it is taken from the cover.
  `fold` adds a fold-out in the middle of a magazine (Euro Feast): `at` is its left page (an even number), `flap` the width of one flap in mm,
  `back` the colour of the outside of the flaps. The two centre pages are normal pages; the flaps are `fold-left` and `fold-right` in the same folder.
- Clicking a card opens the project. The small magazine on the photo and the **Open the magazine** button open the magazine.
- At the end of a project, scrolling on opens the next one. The order is the order of `issues`, then the other projects;
  photo sets follow each other separately.
- `stage`: the 3D bottle that turns as you scroll. `model` is a .glb file with one mesh for each part.

- `site.hero`: the object beside the headline (`front`). Add `back` to stand a second one behind it. Both stand big on the right and are cut off exactly at the Projects line (`.pair` in `site.css`, sizes as shares of `--u`; `--sill` is measured by `site.js`). The soft shadow on the back object is part of its picture, so remake `front-lota.webp` if the sizes change.

Files: `magazine/reader.js` is the 3D magazine, `assets/stage.js` the bottle, `assets/vendor/three.bundle.js` is
three.js 0.188 (MIT). To rebuild it, see "Something to play with". `magazine/sample/` is the source of the
Lota Spray magazine (20 pages, one `.page` each; its pictures are saved as `media/magazines/lota-spray/01.webp` to `20.webp`, 1400 x 1848). Without 3D, the magazine shows its pages one under the other.
