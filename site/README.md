# site — the interactive portfolio

A single-page portfolio built on the Design Kit's own decisions: the four
faces in `fonts/`, and ten projects drawn from Weeks 4 to 15. No libraries, no build step — CSS 3D transforms,
`IntersectionObserver` and `requestAnimationFrame`.

## Running it

```
node design-kit/site/serve.js
```

then open <http://localhost:5173/>. A server is needed rather than a double
click: the page reads the fonts and the project images from the folders above
it, which `file://` will not do.

## What is where

| File | Holds |
| --- | --- |
| `index.html` | the four sections: hero, about, projects, contact |
| `css/site.css` | everything visual, in twelve numbered blocks |
| `js/data.js` | the words, the file paths and the four categories |
| `js/site.js` | the note menu, filters, folders, parallax, the project sheet |
| `media/` | web-sized covers and posters, made with ffmpeg |
| `media/original/` | the finals themselves, untouched — what the sheet shows |
| `media/clips/` | the four Week 6 shots the commercial was cut from |
| `media/story/` | the six source images behind the midterm film |
| `media/render/` | the Blender stills behind the spaceship |
| `media/mockup/` | the DailyBite screens behind the product film |
| `media/game/` | the three environment shots from Jumping Game |
| `media/icons/` | the five category stickers, sliced from one sheet |
| `media/portrait.jpg` | the About photo, 1100x1650 |
| `media/tools/` | the marks in the tools row, with their sources |
| `serve.js` | a 30-line static server over the `design-kit` folder |

## The six categories

| Note | `bucket` | Icon | Projects |
| --- | --- | --- | --- |
| Image Generation | `imaging` | canvas and stylus | Good Dough, Angkringan Story, Bazaar Magazine, Endless Summer |
| Visual Storytelling | `story` | film frames and storyboard | Tiles, Tales & Traditions |
| 3D Animation | `threed` | cube and motion orbit | Spaceship Animation |
| Interactive Game | `game` | none yet | Jumping Game |
| Commercial | `film` | clapperboard and megaphone | DailyBite, NamNam Cookies |
| Sticker Design | `sticker` | die-cut sticker sheet | Sweet Cuts |

The icons are her own: `Portfolio icon.png` holds all five on one sheet, and
they are sliced out of it into `media/icons/ic-<bucket>.png`, each cropped to
its own alpha bounds at 320px on the long side. The note's `icon` field in
`js/data.js` carries the path and the file's real `w` and `h`.

## About

The portrait is her own frame: `.portrait-frame` is cut to 2:3, the photo's own
proportions, capped at 300px wide, and the image is `object-fit: contain`, so
none of it is cropped away. A photo of another shape would want that ratio changed to match it.

`TOOLS` in `js/data.js` fills the row beneath the copy. A tool carries one of
three things, and the row paints each on the same tile:

| Field | What it is | Who has one |
| --- | --- | --- |
| `glyph` | an official brand mark, one colour, painted in that brand's own `color` through a CSS mask so the file on disk is never recoloured | Claude Code, Adobe Creative Cloud, Blender |
| `icon` | the app's own icon, used as it is | FilmCraft, EffectCraft |
| `mark` | a letter, if a tool ever has no icon at all | none at the moment |

Each mark stands on its own at 42px with the name under it: no tile, no plate
behind it. The brand hexes are the ones Simple Icons records — Claude
`#D97757`, Adobe Creative Cloud `#DA1F26`, Blender `#E87D0D`.

Where each file came from, and under what licence, is written in
`media/tools/README.txt`. A `glyph` path is relative to `css/`, not to the
page: the `url()` is handed to the stylesheet in a custom property, so the
browser resolves it against the stylesheet.

## The folder palette

Every folder ramps between two stops, and all of them come from one
five-colour set:

| | |
| --- | --- |
| Warm ivory | `#FDF5EF` |
| Soft baby pink | `#FACBD2` |
| Warm beige | `#F3E3D7` |
| Dusty rose | `#D6A8B0` |
| Deep burgundy | `#4C0315` |

Four categories take a palette colour straight, running it down to deep
burgundy; Interactive Game and Sticker Design take a mix of two. The pairs live in `BUCKET_GRADIENT`
(`js/data.js`); the hero folder carries the same ramp in section 9 of
`css/site.css`.

## The hero folder

The folder in the hero is the menu, and the only one: there are no filter
chips under the heading. Six cards stand in its pocket, one per category,
each with its label and its line icon, with nothing holding them: no pins, no tape. Each is a pale tint
drawn from the folder palette above, kept light enough that deep burgundy text
clears 4.5:1 on all six. Only the upper part of each note shows; the rest is
tucked behind the front panel.

Bring the cursor near one and it is pulled out of the pocket: it rises, grows
a little, straightens up, tilts towards the pointer and drops a deeper shadow,
while its neighbours edge aside. Move away and it slides back. Click and it
comes all the way out before the page filters the projects below and takes you
there. The distance is measured every frame in `js/site.js` (section 3b), so
it starts answering before the pointer is on the paper; with reduced motion
the same lift happens on plain hover or keyboard focus. The round button on
the front panel opens all ten. Behind the notes sits a pile of plain sheets,
so the folder reads as full rather than staged.

## The project folders

Every project folder is the hero folder again, smaller: the same tab, the same
body, the same glass pocket at the same height, the same loose sheets, and the
same round mark on the front — an arrow out, since clicking opens the project.
The sheets behind the work are glass rather than paper, so the only thing with
weight in the pocket is the piece itself.
Nothing is written on the front panel; the title, category and year sit in the
caption underneath. Only the colour changes, and it comes from the project's
category — `BUCKET_GRADIENT` in `js/data.js` — so the grid reads as four colour
families rather than ten unrelated cards.

They are built in 3D (`transform-style: preserve-3d`), so the pointer tilts
the whole stack, hover lifts the work out of the pocket, and a click opens the
folder before the project sheet appears. A project with a `video` field shows a
play mark on its folder.

## The project sheet

One column, and a project only carries the parts it has:

1. the title with its category, year and medium;
2. the **stage** — one still (`full`), a before-and-after pair (`compare`),
   or a film (`video`);
3. a **strip** of what it was built from: `clips` for films (each a preview
   that plays on hover and on tap) or `frames` for stills — the midterm's
   storyboard, the spaceship renders, the DailyBite mockups;
4. **About**, then **Tools** and **Process** side by side. Tools come first
   and read as chips, so what was used is visible before the explanation.

Nothing is cropped or rescaled. Every entry in `js/data.js` carries the file's
own `w` and `h`, which go onto the element, so the browser reserves exactly the
right box and the picture is never stretched. A tall frame — a phone mockup —
is capped by height, not width, so it shrinks rather than distorts.

The sheet serves the finals at full quality: the `.png` exports as they were
made, and each film at its own resolution. The long ones are only remuxed with
`-movflags +faststart` (a stream copy, so not a frame is re-encoded) to move
the `moov` atom to the front; without it the browser has to download the whole
file before it can play. `media/` holds the lighter covers and posters.

## Type

Headings are Alte Haas Grotesk 700. Body text is Headspace Apercu, Light for
running text and Medium for the small tracked labels; both faces are copied
into `fonts/headspace/` and served by `@font-face`, so the page does not
depend on them being installed.

## Adding or changing a project

Edit `js/data.js`. Every project needs `title`, `category`, `year`, `tag`,
`blurb`, `about`, `tools`, `process`, `cover` and `bucket`, then exactly one of
`full`, `compare` or `video` — each carrying `src` plus the file's real `w` and
`h`. `frames` and `clips` are optional strips beside it, with `framesTitle` /
`clipsTitle` for the heading.

A new category needs an entry in `NOTES` and a pair of colours in
`BUCKET_GRADIENT` — keep them inside the palette so the page stays one family.
The hero folder holds six notes; below 760px each card drops its icon and its
label turns to read downwards, which is the media query at the end of section 9
in `css/site.css`. A seventh would need the pocket widening.
