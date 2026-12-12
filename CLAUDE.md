# Design Kit

A small tool that makes several different things from one set of design
decisions, and refuses the content that breaks its own rules. Built over
Weeks 12–14 of Intro to AI Tools; this folder is the Week 14 state.

Node, no dependencies. `type: module`, so everything is ESM.

## Running it

```
node kit.js <step> [style in words]
```

Nothing after the step name means `styles/default.json`.

| Step | Makes | Reads |
| --- | --- | --- |
| `styles` | lists the styles there are | `styles/*.json` |
| `adjust` | crops and resizes the source images | `content/works.json` |
| `palette` | a swatch sheet with contrast ratios | `content/palette.json` |
| `moodboard` | the mood board | `content/moodboard.json` |
| `style` | the style guide | `content/judgments.json` |
| `contact` | the portfolio contact sheet | `content/works.json` |
| `poster` | a poster | `content/poster.json` |
| `cover` | a portfolio cover with one floating element | `content/cover.json` |
| `slides` | one sheet per slide | `content/slides.json` |
| `pdf` | prints everything already built | `out/<style>/*.html` |

Pages are drawn in design pixels and printed at `pdf_dpi`, so the poster sheet
of 1240x1754 lands on a true A4 page.

Every step is also an npm script: `npm run poster`, and
`npm run poster -- gradient` to name a style. `npm test` runs the rules.

`adjust` is the one step that needs Python with OpenCV; it shells out to
`src/adjust.py`. Everything else is Node only.

## How it is put together

- **`styles/*.json`** — the decisions. Colours, faces, every pixel size, and
  the limits the rules read. The file name is the style's handle.
- **`src/styles.js`** — the only place that knows how a style is chosen. The
  words after the step name are matched against the handle, the style's
  `name` and its `aliases`, so "the glassy one" and `gradient-ui` land in the
  same place. Unknown words are an error, never a silent fallback.
- **`src/rules.js`** — the rules, R1–R9. Each takes plain data and returns
  strings, so the steps and the test exercise the same code. No threshold is
  written here; every one comes from the style's `limits`.
- **`kit.js`** — the steps. Each one resolves the style once through
  `styleOf()`, reads its content through `readContent()`, checks the rules,
  and writes into `out/<style>/`.
- **`content/`** — the words and the images. `content/<style>/<file>.json` is
  laid over `content/<file>.json` key by key, so a style can change only the
  words it needs to.
- **`fonts/`** — the faces both styles serve by `@font-face`: Alte Haas Grotesk
  for the headings, Manrope for the body. Nothing depends on installed fonts.
- **`out/<style>/`** — the built pages and PDFs, one folder per style. The step
  name is the handle inside the kit; what lands in the folder is named for
  whoever opens it, `Design Sample_Poster.pdf` and so on. `sheetFile()` in
  `kit.js` is the only place that decides it.

## The rules

| | Checks | Limit in the style file |
| --- | --- | --- |
| R1 | image smaller than the minimum | `min_image_pixels` |
| R2 | palette larger than the limit | `max_palette_colors` |
| R3 | colour under the minimum contrast | `min_contrast_ratio` |
| R4 | mood board with too many images | `max_moodboard_images` |
| R5 | project with no adjusted image | `require_adjusted_image` |
| R6 | poster headline, standfirst or paragraph too long | `max_poster_headline_words`, `max_poster_body_words`, `max_poster_paragraph_words` |
| R8 | slide carrying more than one idea | `max_slide_bullets`, `max_slide_bullet_words` |
| R9 | adjusted image not at the style's crop | `require_crop_ratio`, `crop_ratio_tolerance` |
| R10 | cover title or subtitle too long | `max_cover_title_words`, `max_cover_subtitle_words` |

R9 is mine, from the first of the three judgments in
`content/judgments.json`. A failing rule names itself and stops the build.

There is no R7: it belonged to a title-card step that was dropped once the
cover replaced it. The numbers are not renumbered, so the gap is the record.

## Working on it

- Add a style by adding a file to `styles/`. Do not add a branch for it
  anywhere; if something cannot be expressed in the style file, the style
  file is missing a key.
- Add an output the way `poster`, `cover` and `slides` were added: a
  content file, sizes and limits in **both** style files, a function in
  `kit.js` using `shell()`, an entry in `steps`, a rule in `src/rules.js`,
  and cases in `src/test.js`.
- Changing a limit is a design decision, not a fix. If content fails a rule,
  the first question is whether the content is wrong.
- Run `npm test` before and after. It covers the rules as data and also runs
  each generator for real, checking the file lands in the right folder and
  carries the right content and style.
