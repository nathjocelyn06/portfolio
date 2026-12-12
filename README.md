# Design Kit

**Nathania · Yonsei University, Underwood International College**
Intro to AI Tools, Week 14. Built over Weeks 12–14.

A small command-line tool that makes seven different design pieces from one set
of design decisions, and refuses the content that breaks its own rules.

The point is not the pieces. It is that every colour, size and limit lives in a
single style file, nothing is hard-coded in the generators, and a rule that
fails stops the build instead of quietly producing something wrong.

## What to look at first

The finished work is in `out/`, one folder per style:

```
out/default/        Pressed Paper
out/gradient-ui/    Gradient Interface
```

Each holds the same seven pieces, as HTML and as PDF:

| File | What it is |
| --- | --- |
| `Design Sample_Poster.pdf` | poster, drawn at 1240 × 1754 and printed to A4 |
| `Design Sample_Cover.pdf` | portfolio cover with one floating element |
| `Design Sample_Slides.pdf` | a three-slide deck |
| `Design Sample_Contact.pdf` | contact sheet of the five adjusted images |
| `Design Sample_Moodboard.pdf` | mood board with references and palette |
| `Design Sample_Palette.pdf` | swatch sheet with measured contrast ratios |
| `Design Sample_Style.pdf` | the style guide |

The PDFs are printed at true paper sizes, so the poster is a real 8.26 × 11.69in
A4 page rather than something that happens to fit when scaled.

## Running it

Node 18 or newer. No dependencies to install.

```
node kit.js <step> [style in words]
```

With no style named it uses `styles/default.json`. The words after the step are
matched against the style's handle, its name and its aliases, so `gradient`,
`gradient-ui` and `the glassy one` all land in the same place. A word that
matches nothing is an error, never a silent fallback to the default.

| Step | Makes |
| --- | --- |
| `styles` | lists the styles there are |
| `adjust` | crops and resizes the source images |
| `palette` | the swatch sheet |
| `moodboard` | the mood board |
| `style` | the style guide |
| `contact` | the contact sheet |
| `poster` | the poster |
| `cover` | the cover |
| `slides` | the deck |
| `pdf` | prints every page already built |

Every step is also an npm script — `npm run poster`, or
`npm run poster -- gradient` to name a style. `npm test` runs the rules.

Two steps need something beyond Node. `pdf` drives headless Chrome to print.
`adjust` shells out to `src/adjust.py` and needs Python with OpenCV; the
adjusted images are already in `content/images/adjusted/`, so it only has to be
run again if the source images change.

## The rules

Nine rules, each one a function that takes plain data and returns a list of
complaints. No threshold is written in the rules themselves — every one is read
from the style file, so changing a limit is a design decision made in the
design file, not a code edit.

| | Checks | Limit |
| --- | --- | --- |
| R1 | image smaller than the minimum | `min_image_pixels` |
| R2 | palette larger than the limit | `max_palette_colors` |
| R3 | colour under the minimum contrast | `min_contrast_ratio` |
| R4 | mood board with too many images | `max_moodboard_images` |
| R5 | project with no adjusted image | `require_adjusted_image` |
| R6 | poster headline, quote or paragraph too long | `max_poster_*_words` |
| R8 | slide carrying more than one idea | `max_slide_bullets`, `max_slide_bullet_words` |
| R9 | adjusted image not at the style's crop | `require_crop_ratio`, `crop_ratio_tolerance` |
| R10 | cover title or subtitle too long | `max_cover_*_words` |

R9 is mine, written from the first of the three judgments recorded in
`content/judgments.json`.

There is no R7. It belonged to a title-card step that was dropped once the cover
replaced it, and the numbers were not shuffled up, so the gap is the record of
something removed rather than renamed.

R3 is the one worth opening. The sheet background is a mesh of translucent
washes, so a wash is not its own hex once it is laid over the paper. R3
composites each one at its stated opacity and measures the text against the
result, which means a wash can only go as deep as the text can take.

The rules are also what keeps the content honest. The gradient style's cover
subtitle in `content/gradient-ui/cover.json` is the default sentence cut from 13
words to 10, because the style allows 10 and the kit refused to build until it
fit. The limit was not widened to let the sentence through.

## How the folder is put together

| | |
| --- | --- |
| `kit.js` | the steps. Each resolves its style once, reads its content, checks the rules, writes into `out/<style>/` |
| `styles/*.json` | the decisions — colours, faces, every pixel size, and the limits the rules read. The filename is the handle |
| `src/rules.js` | R1–R10, as plain functions |
| `src/styles.js` | the only place that knows how a style is chosen |
| `src/test.js` | 61 cases |
| `content/` | the words and the images |
| `fonts/` | the two typefaces, served by `@font-face` |
| `out/<style>/` | the built pages and PDFs |

`content/<style>/<file>.json` is laid over `content/<file>.json` key by key, so a
style can override only the words it needs and inherit the rest.

## Type and colour

Alte Haas Grotesk sets the headings, Manrope the body, in both styles. Both are
served from `fonts/` by `@font-face`, so a page renders the same on a machine
that has neither installed. Manrope is under the SIL Open Font License
(`fonts/manrope/OFL.txt`); the Alte Haas Grotesk licence is in
`fonts/alte-haas/`.

Both styles share the same background — five translucent washes over white. What
separates them is scale and limits: Gradient Interface is the tighter of the
two, and caps the poster paragraph at 70 words against Pressed Paper's 130,
which is why the same piece of writing appears at two lengths.

## Testing

```
npm test
```

61 cases. The rules are exercised as data, and each generator is also run for
real to check the file lands in the right folder and carries the right content
and the right style. It also asserts that the poster text as shipped clears the
limits of both styles that read it.

## Content

The poster text is about the 18th Unlimited Edition Seoul Art Book Fair. The
five pieces in the contact sheet and mood board are listed in
`content/works.json` and adjusted to a common crop by `src/adjust.py`.
