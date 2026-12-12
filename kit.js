// Kit entry point. Steps are run as: node kit.js <step>
//
// adjust   Adjusts every image named in content/works.json.
//          The image work is done by src/adjust.py (OpenCV); this file only
//          finds a Python with OpenCV, runs it, and reports what it did.
//          Settings live in style.json, not here.
//
// palette  Reads content/palette.json and writes out/palette.html: one swatch
//          per colour with its hex and its WCAG contrast ratio against the
//          background and text colours in style.json. How many colours are
//          shown comes from style.json too (palette_colors).

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';
import {
  limitsOf,
  contrast,
  checkImageSizes,
  checkPaletteCount,
  checkContrast,
  checkMoodboardCount,
  checkWorksAdjusted,
  checkPoster,
  checkSlides,
  checkCrop,
  checkCover,
  report,
} from './src/rules.js';
import { listStyles, resolveStyle } from './src/styles.js';

const root = dirname(fileURLToPath(import.meta.url));

// The style every step works in. Resolved once, from the words that follow
// the step name: `node kit.js moodboard gradient`, `node kit.js moodboard the
// glassy one`. Nothing after the step name means styles/default.json.
// Steps never load a style file themselves; they call styleOf().
let active = null;
const activeStyle = () => (active ??= resolveStyle(root, process.argv.slice(3)));
const styleOf = () => activeStyle().style;
const styleFile = () => activeStyle().file;

// Each style writes into its own folder, so two styles of the same thing can
// sit side by side instead of overwriting each other.
const outDir = () => {
  const dir = join(root, 'out', activeStyle().handle);
  mkdirSync(dir, { recursive: true });
  return dir;
};

const outPath = (file) => `out/${activeStyle().handle}/${file}`;

// What a built page is called. The step name is the handle inside the kit;
// the file that lands in the folder is named for whoever opens it.
const sheetFile = (name, ext) =>
  `Design Sample_${name.charAt(0).toUpperCase()}${name.slice(1)}.${ext}`;

// The area around the sheet, and the one place a style's surround is read.
// A style sets either a flat surround_color or a gradient_from/gradient_to
// ramp; no page decides this for itself.
function surroundCss(style) {
  const grad = style.gradient_from && style.gradient_to;
  return grad
    ? `linear-gradient(160deg, ${escapeHtml(style.gradient_from)} 0%, ${escapeHtml(style.gradient_to)} 100%)`
    : escapeHtml(style.surround_color ?? '#0d0a0d');
}

// The style's devices, as one block of CSS appended to every page.
//
// A style turns these on in its "chrome" block; a style without one gets
// nothing and renders exactly as it did before. This is the only place the
// devices are written, so the four page templates stay single copies and a
// style changes the furniture by changing its file, not this function.
//
//   labels            "pill" puts small labels in tracked uppercase chips
//   title_band        paints the h1 as a band in the style's surround
//   title_tracking_em negative tracking for display-sized headings
//   watermark         a letterform set huge behind the sheet
function chrome(style) {
  const c = style.chrome;
  if (!c) return '  /* chrome: this style sets none */';

  const wraps = '.wrap, .board, .page, .sheet';
  const out = [];

  if (c.title_tracking_em != null) {
    out.push(`  h1 { letter-spacing: ${Number(c.title_tracking_em)}em; line-height: 0.92; }`);
  }

  if (c.title_band) {
    out.push(`  h1 { background: ${surroundCss(style)}; color: #fff; border-radius: 16px;
       padding: 0.3em 0.34em 0.36em; margin-bottom: 32px;
       print-color-adjust: exact; -webkit-print-color-adjust: exact; }`);
  }

  if (c.labels === 'pill') {
    out.push(`  .label, .feeling, .tag { display: inline-block; margin: 0 0 14px;
       padding: 5px 13px 6px; border-radius: 999px; opacity: 1;
       font-size: ${Number(style.moodboard_label_size_pixels ?? 10)}px;
       letter-spacing: 0.14em; text-transform: uppercase;
       background: color-mix(in srgb, var(--accent) 9%, transparent);
       border: 1px solid color-mix(in srgb, var(--accent) 24%, transparent);
       print-color-adjust: exact; -webkit-print-color-adjust: exact; }
  .sub { display: inline-block; padding: 5px 13px 6px; border-radius: 999px; opacity: 1;
       background: color-mix(in srgb, var(--accent) 9%, transparent);
       border: 1px solid color-mix(in srgb, var(--accent) 24%, transparent);
       print-color-adjust: exact; -webkit-print-color-adjust: exact; }`);
  }

  if (c.watermark) {
    out.push(`  ${wraps} { position: relative; overflow: hidden; }
  ${wraps} { isolation: auto; }
  .wrap::before, .board::before, .page::before, .sheet::before {
       content: "${escapeHtml(c.watermark)}"; position: absolute; z-index: -1;
       right: -0.06em; top: 0.02em; pointer-events: none;
       font-family: "${escapeHtml(style.heading_font)}", system-ui, sans-serif;
       font-weight: ${Number(style.heading_font_weight) || 700};
       font-size: ${Number(c.watermark_size_pixels ?? 420)}px; line-height: 0.8;
       color: color-mix(in srgb, var(--accent) 13%, transparent);
       print-color-adjust: exact; -webkit-print-color-adjust: exact; }`);
  }

  return out.length ? out.join("\n") : '  /* chrome: nothing switched on */';
}

function findPython() {
  const candidates = [
    process.env.KIT_PYTHON,
    join(homedir(), 'imaging', 'Scripts', 'python.exe'),
    join(homedir(), 'imaging', 'bin', 'python'),
  ].filter(Boolean);
  for (const p of candidates) if (existsSync(p)) return p;
  return 'python';
}

function adjust() {
  const script = join(root, 'src', 'adjust.py');
  const python = findPython();
  const run = spawnSync(python, ['-I', script, root], { encoding: 'utf8' });

  if (run.error) {
    console.error(`could not run ${python}: ${run.error.message}`);
    process.exit(1);
  }
  if (run.stderr?.trim()) console.error(run.stderr.trim());

  const records = run.stdout
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => JSON.parse(line));

  if (records.length === 0) {
    console.log('No images named in content/works.json.');
  }

  let adjusted = 0;
  for (const r of records) {
    if (r.status === 'ok') {
      adjusted += 1;
      const kb = (r.bytes / 1024).toFixed(0);
      console.log(`${r.name}: ${r.before} -> ${r.after} (${r.ratio}) -> adjusted/${r.out}, ${kb} KB`);
    } else if (r.status === 'missing') {
      console.log(`${r.name}: not found in content/images`);
    } else if (r.status === 'too-small') {
      console.log(`${r.name}: ${r.before} is under the ${r.minSize} px minimum, skipped`);
    } else if (r.status === 'unreadable') {
      console.log(`${r.name}: could not be read as an image`);
    } else {
      console.log(`${r.name}: ${r.status}`);
    }
  }

  if (records.length) {
    console.log(`${adjusted} of ${records.length} adjusted. Originals untouched.`);
  }

  // Rules R1 and R5.
  const limits = limitsOf(styleOf());
  const sized = records
    .filter((r) => r.before)
    .map((r) => ({
      name: r.name,
      longestSide: Math.max(...r.before.split('x').map(Number)),
    }));
  const violations = [
    ...checkImageSizes(sized, limits),
    ...checkWorksAdjusted(readContent('works.json'), limits, hasAdjusted),
  ];
  const clean = report(violations, 'adjust');
  process.exit(run.status === 0 && clean ? 0 : 1);
}

// --- palette ---------------------------------------------------------------

function readJson(...parts) {
  return JSON.parse(readFileSync(join(root, ...parts), 'utf8'));
}

// Content, with a per-style override. content/<style>/<file> is laid over
// content/<file>, so a style that needs its own words keeps them beside the
// default ones rather than replacing them, and an override names only the
// keys it changes. A list (palette.json, works.json) replaces outright.
// Every step reads content through here, so there is one lookup, not one
// per style.
function readContent(file) {
  const base = readJson('content', file);
  const own = join(root, 'content', activeStyle().handle, file);
  if (!existsSync(own)) return base;
  const over = JSON.parse(readFileSync(own, 'utf8'));
  const mergeable = base && typeof base === 'object' && !Array.isArray(base) && !Array.isArray(over);
  return mergeable ? { ...base, ...over } : over;
}

// Fonts. style.json's font_source decides where they come from: "google"
// emits the stylesheet link, "local" expects them installed on the machine.
function fontLinks(style) {
  // "files" serves the faces the kit carries in fonts/, so a page needs
  // nothing installed and nothing fetched. The url is relative to the page,
  // which sits two levels down in out/<style>/.
  if (style.font_source === 'files') {
    const faces = (style.font_files ?? []).map(
      (f) => `  @font-face { font-family: "${escapeHtml(f.family)}";
    src: url("../../${f.file.split('/').map(encodeURI).join('/')}") format("${escapeHtml(f.format ?? 'truetype')}");
    font-weight: ${escapeHtml(String(f.weight ?? 400))}; font-style: normal; font-display: block; }`,
    );
    return `<style>\n${faces.join('\n')}\n</style>`;
  }
  if (style.font_source !== 'google') return '<!-- fonts: local install -->';
  const param = (f, w) => `family=${encodeURIComponent(f)}:wght@${w}`;
  return `<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?${param(style.heading_font, style.heading_font_weight)}&${param(style.body_font, style.body_font_weight)}&display=swap" rel="stylesheet">`;
}

const adjustedName = (name) => `${name.replace(/\.[^.]+$/, '')}.jpg`;

// R9's measurement. A JPEG carries its size in the header, so the crop can be
// checked in Node without reopening the image in Python.
function jpegSize(file) {
  const b = readFileSync(file);
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) {
      i += 1;
      continue;
    }
    const marker = b[i + 1];
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      i += 2;
      continue;
    }
    const isSOF = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
    if (isSOF) return { height: b.readUInt16BE(i + 5), width: b.readUInt16BE(i + 7) };
    i += 2 + b.readUInt16BE(i + 2);
  }
  return null;
}

// The adjusted files behind a list of content image names, measured.
function adjustedSizes(names) {
  return names
    .map((name) => {
      const file = join(root, 'content', 'images', 'adjusted', adjustedName(String(name)));
      if (!existsSync(file)) return null;
      const size = jpegSize(file);
      return size ? { name: adjustedName(String(name)), ...size } : null;
    })
    .filter(Boolean);
}

// The sheet's own fill. A style that names sheet_gradient_to ramps from its
// background colour to that; a style that does not keeps the flat colour.
function sheetCss(style) {
  const mesh = Array.isArray(style.sheet_mesh) ? style.sheet_mesh : [];
  if (!mesh.length) return 'var(--bg)';
  const washes = mesh.map(
    (w) =>
      `radial-gradient(${escapeHtml(w.shape ?? 'circle')} at ${escapeHtml(w.at)}, ` +
      `color-mix(in srgb, ${escapeHtml(w.color)} ${Math.round(Number(w.opacity) * 100)}%, transparent) 0%, ` +
      `transparent ${escapeHtml(w.radius)})`,
  );
  return `${washes.join(', ')}, ${escapeHtml(style.background_color)}`;
}

// Where a page links an image. Pages sit in out/<style>/, two levels under
// the kit, so the depth is written once here, not in every template.
const ASSETS = '../../content/images';

// The printed page. The sheet keeps its designed pixel size and the paper
// grows by the margin on each side, so adding a margin never reflows a layout.
function pageRule(style, wPx, hPx) {
  const m = Number(style.pdf_margin_pixels);
  const dpi = Number(style.pdf_dpi) || 96;
  const inches = (px) => ((px + m * 2) / dpi).toFixed(4);
  return `@page { size: ${inches(wPx)}in ${inches(hPx)}in; margin: ${(m / dpi).toFixed(4)}in; }
  @media print { .sheet { zoom: ${(96 / dpi).toFixed(6)}; } }`;
}

// An image counts as adjusted when the step has written its JPEG.
function hasAdjusted(name) {
  const stem = name.replace(/\.[^.]+$/, '');
  return existsSync(join(root, 'content', 'images', 'adjusted', `${stem}.jpg`));
}

const escapeHtml = (s) =>
  String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// WCAG: 4.5 passes AA for body text, 3.0 for large text.
function rating(ratio) {
  if (ratio >= 7) return 'AAA';
  if (ratio >= 4.5) return 'AA';
  if (ratio >= 3) return 'AA large';
  return 'fail';
}

function palette() {
  const style = styleOf();
  const missing = ['background_color', 'text_color', 'palette_colors'].filter((k) => !(k in style));
  if (missing.length) {
    console.error(`${styleFile()} is missing: ${missing.join(', ')}`);
    process.exit(1);
  }

  const bg = style.background_color;
  const fg = style.text_color;
  const all = readContent('palette.json');
  const count = Number(style.palette_colors);
  const colors = all.slice(0, count);

  if (all.length < count) {
    console.log(`${styleFile()} asks for ${count} colours, palette.json has ${all.length}.`);
  }

  const rows = colors.map((c) => {
    const vsBg = contrast(c.hex, bg);
    const vsFg = contrast(c.hex, fg);
    console.log(
      `${c.hex}  vs background ${vsBg.toFixed(2)}:1 (${rating(vsBg)})  vs text ${vsFg.toFixed(2)}:1 (${rating(vsFg)})`,
    );
    return { ...c, vsBg, vsFg };
  });

  const cards = rows
    .map(
      (c) => `    <article class="swatch">
      <div class="chip" style="background:${escapeHtml(c.hex)}"></div>
      <h2>${escapeHtml(c.name || 'Unnamed')}</h2>
      <p class="hex">${escapeHtml(c.hex.toUpperCase())}</p>
      <p class="role">${escapeHtml(c.role || 'role not set')}</p>
      <dl>
        <dt>vs background</dt>
        <dd>${c.vsBg.toFixed(2)}:1 <span class="tag">${rating(c.vsBg)}</span></dd>
        <dt>vs text</dt>
        <dd>${c.vsFg.toFixed(2)}:1 <span class="tag">${rating(c.vsFg)}</span></dd>
      </dl>
    </article>`,
    )
    .join('\n');

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(style.name || 'Palette')} palette</title>
${fontLinks(style)}
<style>
  :root { --bg: ${escapeHtml(bg)}; --fg: ${escapeHtml(fg)}; }
  * { box-sizing: border-box; }
  body { margin: 0; background: ${surroundCss(style)}; }
  .wrap { width: ${Number(style.palette_width_pixels)}px; min-height: ${Number(style.palette_page_height_pixels)}px;
          margin: 0 auto; padding: 56px; background: var(--bg); color: var(--fg);
          font-family: "${escapeHtml(style.body_font)}", system-ui, sans-serif;
          font-weight: ${Number(style.body_font_weight)}; font-size: 16px; line-height: 1.5; }
  header { margin-bottom: 40px; }
  h1 { margin: 0 0 8px; font-size: 28px; letter-spacing: -0.01em;
       font-family: "${escapeHtml(style.heading_font)}", system-ui, sans-serif;
       font-weight: ${Number(style.heading_font_weight)}; }
  header p { margin: 0; opacity: 0.7; font-size: 14px; }
  header code { font-size: 13px; }
  .grid { display: grid; gap: 24px; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); }
  .swatch { border: 1px solid color-mix(in srgb, var(--fg) 18%, transparent); border-radius: 10px;
            padding: 16px; }
  .chip { height: 108px; border-radius: 6px;
          border: 1px solid color-mix(in srgb, var(--fg) 14%, transparent); }
  h2 { margin: 16px 0 2px; font-size: 15px; font-weight: 600; }
  .hex { margin: 0; font-family: ui-monospace, "Cascadia Code", monospace; font-size: 13px; }
  .role { margin: 6px 0 14px; font-size: 13px; opacity: 0.65; }
  dl { display: grid; grid-template-columns: auto auto; gap: 4px 12px; margin: 0;
       font-size: 13px; }
  dt { opacity: 0.65; }
  dd { margin: 0; text-align: right; font-variant-numeric: tabular-nums; }
  .tag { font-size: 11px; opacity: 0.7; }
  ${pageRule(style, Number(style.palette_width_pixels), Number(style.palette_page_height_pixels))}
  @media print { body { background: ${sheetCss(style)}; } .wrap { width: 100%; }
    /* A card is one thought. It goes over to the next page whole or not at all. */
    .swatch { break-inside: avoid; }
    header, h1 { break-after: avoid; } }
${chrome(style)}
</style>
</head>
<body>
  <div class="wrap">
  <header>
    <h1>${escapeHtml(style.name || 'Palette')} palette</h1>
    <p>${rows.length} colour${rows.length === 1 ? '' : 's'} from <code>content/palette.json</code>.
       Background <code>${escapeHtml(bg.toUpperCase())}</code>,
       text <code>${escapeHtml(fg.toUpperCase())}</code>, from <code>${styleFile()}</code>.
       Contrast is the WCAG 2.1 ratio; 4.5:1 passes AA for body text.</p>
  </header>
  <div class="grid">
${cards}
  </div>
  </div>
</body>
</html>
`;

  outDir();
  const dest = join(outDir(), sheetFile('palette', 'html'));
  writeFileSync(dest, html, 'utf8');
  console.log(`${rows.length} of ${all.length} colours -> ${outPath(sheetFile('palette', 'html'))}`);

  // Rules R2 and R3.
  const limits = limitsOf(style);
  const clean = report(
    [...checkPaletteCount(all, limits), ...checkContrast(style, limits)],
    'palette',
  );
  if (!clean) process.exit(1);
}

// --- moodboard -------------------------------------------------------------

function requireKeys(style, keys) {
  const missing = keys.filter((k) => !(k in style));
  if (missing.length) {
    console.error(`${styleFile()} is missing: ${missing.join(', ')}`);
    process.exit(1);
  }
}

function moodboard() {
  const style = styleOf();
  requireKeys(style, [
    'background_color',
    'text_color',
    'palette_colors',
    'heading_font',
    'heading_font_weight',
    'body_font',
    'body_font_weight',
    'moodboard_width_pixels',
    'moodboard_height_pixels',
    'moodboard_padding_pixels',
    'moodboard_gap_pixels',
    'moodboard_image_columns',
    'moodboard_swatch_size_pixels',
    'moodboard_title_size_pixels',
    'moodboard_body_size_pixels',
    'moodboard_label_size_pixels',
  ]);

  const board = readContent('moodboard.json');
  const colors = readContent('palette.json').slice(0, Number(style.palette_colors));
  const images = board.images ?? [];
  const references = board.references ?? [];

  for (const [dir, list] of [
    ['adjusted', images],
    ['references', references],
  ]) {
    for (const name of list) {
      if (!existsSync(join(root, 'content', 'images', dir, name))) {
        console.log(`missing: content/images/${dir}/${name}`);
      }
    }
  }

  const tile = (dir, name) =>
    `      <figure class="tile"><img src="${ASSETS}/${encodeURI(dir)}/${encodeURI(name)}" alt="${escapeHtml(name)}"></figure>`;

  const swatches = colors
    .map(
      (c) => `      <div class="swatch">
        <div class="chip" style="background:${escapeHtml(c.hex)}"></div>
        <span>${escapeHtml(c.hex.toUpperCase())}</span>
      </div>`,
    )
    .join('\n');

  const feeling = (board.feeling ?? []).join(' · ');

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${escapeHtml(board.title ?? 'Mood board')}</title>
${fontLinks(style)}
<style>
  :root {
    --bg: ${escapeHtml(style.background_color)};
    --fg: ${escapeHtml(style.text_color)};
    --pad: ${Number(style.moodboard_padding_pixels)}px;
    --gap: ${Number(style.moodboard_gap_pixels)}px;
    --cols: ${Number(style.moodboard_image_columns)};
    --chip: ${Number(style.moodboard_swatch_size_pixels)}px;
  }
  * { box-sizing: border-box; }
  body { margin: 0; background: ${surroundCss(style)}; }
  .board {
    width: ${Number(style.moodboard_width_pixels)}px;
    min-height: ${Number(style.moodboard_height_pixels)}px;
    margin: 0 auto; padding: var(--pad);
    background: var(--bg); color: var(--fg);
    font-family: "${escapeHtml(style.body_font)}", system-ui, sans-serif;
    font-weight: ${Number(style.body_font_weight)};
    font-size: ${Number(style.moodboard_body_size_pixels)}px;
    display: flex; flex-direction: column; gap: calc(var(--gap) * 2);
  }
  h1 {
    margin: 0;
    font-family: "${escapeHtml(style.heading_font)}", system-ui, sans-serif;
    font-weight: ${Number(style.heading_font_weight)};
    font-size: ${Number(style.moodboard_title_size_pixels)}px;
    line-height: 1.05; letter-spacing: -0.02em;
  }
  .feeling { margin: 10px 0 0; opacity: 0.75; letter-spacing: 0.08em; text-transform: lowercase; }
  .label {
    font-size: ${Number(style.moodboard_label_size_pixels)}px;
    letter-spacing: 0.16em; text-transform: uppercase; opacity: 0.5;
    margin: 0 0 calc(var(--gap) / 2);
  }
  .grid { display: grid; gap: var(--gap); grid-template-columns: repeat(var(--cols), 1fr); }
  .refs { display: grid; gap: var(--gap); grid-template-columns: repeat(2, 1fr); }
  .tile { margin: 0; overflow: hidden; border-radius: 8px;
          border: 1px solid color-mix(in srgb, var(--fg) 15%, transparent); }
  .tile img { display: block; width: 100%; height: 100%; object-fit: cover; }
  .grid .tile { aspect-ratio: 4 / 5; }
  .refs .tile { aspect-ratio: 16 / 10; }
  .palette { display: flex; gap: var(--gap); flex-wrap: wrap; }
  .swatch { display: flex; flex-direction: column; gap: 8px; }
  .chip { width: var(--chip); height: var(--chip); border-radius: 6px;
          border: 1px solid color-mix(in srgb, var(--fg) 15%, transparent); }
  .swatch span { font-size: ${Number(style.moodboard_label_size_pixels)}px;
                 font-family: ui-monospace, monospace; opacity: 0.7; }
  ${pageRule(style, Number(style.moodboard_width_pixels), Number(style.moodboard_height_pixels))}
  @media print {
    body { background: var(--bg); }
    .board { width: 100%; min-height: 100vh; }
    .tile, .swatch { break-inside: avoid; }
    .label, h1 { break-after: avoid; }
  }
${chrome(style)}
</style>
</head>
<body>
  <div class="board">
    <header>
      <h1>${escapeHtml(board.title ?? 'Mood board')}</h1>
      <p class="feeling">${escapeHtml(feeling)}</p>
    </header>

    <section>
      <p class="label">Work</p>
      <div class="grid">
${images.map((n) => tile('adjusted', n)).join('\n')}
      </div>
    </section>

    <section>
      <p class="label">Palette</p>
      <div class="palette">
${swatches}
      </div>
    </section>

    <section>
      <p class="label">Reference</p>
      <div class="refs">
${references.map((n) => tile('references', n)).join('\n')}
      </div>
    </section>
  </div>
</body>
</html>
`;

  outDir();
  writeFileSync(join(outDir(), sheetFile('moodboard', 'html')), html, 'utf8');
  console.log(
    `${images.length} images, ${colors.length} colours, ${references.length} references -> ${outPath(sheetFile('moodboard', 'html'))}`,
  );

  // Rules R2, R3, R4 and R9.
  const limits = limitsOf(style);
  const clean = report(
    [
      ...checkMoodboardCount(images, limits),
      ...checkPaletteCount(readContent('palette.json'), limits),
      ...checkContrast(style, limits),
      ...checkCrop(adjustedSizes(images), limits, style.adjust?.aspectRatio),
    ],
    'moodboard',
  );
  if (!clean) process.exit(1);
}

// --- style guide -----------------------------------------------------------

function styleguide() {
  const style = styleOf();
  const limits = limitsOf(style);
  const colors = readContent('palette.json').slice(0, Number(style.palette_colors));
  const { judgments = [], style_statement: statement = '' } = readContent('judgments.json');

  const roles = [
    ['background', style.background_color],
    ['text', style.text_color],
    ['accent', style.accent_color],
  ];

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${escapeHtml(style.name)} style</title>
${fontLinks(style)}
<style>
  :root { --bg: ${escapeHtml(style.background_color)}; --fg: ${escapeHtml(style.text_color)};
          --accent: ${escapeHtml(style.accent_color)}; }
  * { box-sizing: border-box; }
  body { margin: 0; background: ${surroundCss(style)}; }
  .page { width: ${Number(style.styleguide_width_pixels)}px; margin: 0 auto;
          padding: ${Number(style.styleguide_padding_pixels)}px;
          background: var(--bg); color: var(--fg);
          font-family: "${escapeHtml(style.body_font)}", system-ui, sans-serif;
          font-weight: ${Number(style.body_font_weight)}; font-size: 15px; line-height: 1.6; }
  h1 { font-family: "${escapeHtml(style.heading_font)}", system-ui, sans-serif;
       font-weight: ${Number(style.heading_font_weight)}; font-size: 48px; margin: 0 0 4px;
       letter-spacing: -0.02em; }
  h2 { font-family: "${escapeHtml(style.heading_font)}", system-ui, sans-serif;
       font-weight: ${Number(style.heading_font_weight)}; font-size: 13px;
       letter-spacing: 0.18em; text-transform: uppercase; opacity: 0.5;
       margin: 48px 0 16px; }
  .sub { opacity: 0.7; margin: 0 0 8px; }
  .roles { display: flex; gap: 16px; flex-wrap: wrap; }
  .role { flex: 1 1 180px; border: 1px solid color-mix(in srgb, var(--fg) 15%, transparent);
          border-radius: 8px; padding: 14px; }
  .role .chip { height: 64px; border-radius: 5px; margin-bottom: 10px;
                border: 1px solid color-mix(in srgb, var(--fg) 15%, transparent); }
  .mono { font-family: ui-monospace, monospace; font-size: 12px; opacity: 0.75; }
  .specimen { border-top: 1px solid color-mix(in srgb, var(--fg) 15%, transparent);
              padding: 18px 0; }
  .specimen .big { font-size: 34px; margin: 0 0 6px; }
  .heading-face { font-family: "${escapeHtml(style.heading_font)}", system-ui, sans-serif;
                  font-weight: ${Number(style.heading_font_weight)}; }
  .body-face { font-family: "${escapeHtml(style.body_font)}", system-ui, sans-serif;
               font-weight: ${Number(style.body_font_weight)}; }
  table { border-collapse: collapse; width: 100%; font-size: 14px; }
  td, th { text-align: left; padding: 8px 10px;
           border-bottom: 1px solid color-mix(in srgb, var(--fg) 12%, transparent); }
  th { font-weight: 600; opacity: 0.6; font-size: 12px; letter-spacing: 0.1em;
       text-transform: uppercase; }
  .judgment { border-left: 2px solid var(--accent); padding: 2px 0 2px 16px; margin: 0 0 20px; }
  .judgment h3 { margin: 0 0 4px; font-size: 16px; }
  .judgment p { margin: 0; opacity: 0.8; }
  .judgment .measured { font-size: 12px; opacity: 0.55; margin-top: 6px; }
  .statement { margin: 0; max-width: 72ch; font-size: 16px; }
  .purpose { margin: 8px 0 0; font-size: 13px; opacity: 0.65; max-width: 72ch; }
  ${pageRule(style, Number(style.styleguide_width_pixels), 1400)}
  @media print { body { background: ${sheetCss(style)}; } .page { width: 100%; }
    .role, .judgment, .statement, tr { break-inside: avoid; }
    h1, h2 { break-after: avoid; } }
${chrome(style)}
</style>
</head>
<body>
  <div class="page">
    <h1>${escapeHtml(style.name)}</h1>
    <p class="sub">The values every output reads from <span class="mono">${styleFile()}</span>.</p>

    <h2>The style</h2>
    <p class="statement">${escapeHtml(statement)}</p>

    <h2>Colour roles</h2>
    <div class="roles">
${roles
  .map(
    ([role, hex]) => `      <div class="role">
        <div class="chip" style="background:${escapeHtml(hex)}"></div>
        <div>${escapeHtml(role)}</div>
        <div class="mono">${escapeHtml(hex.toUpperCase())}${
          role === 'background'
            ? ''
            : ` &middot; ${contrast(hex, style.background_color).toFixed(2)}:1`
        }</div>
      </div>`,
  )
  .join('\n')}
    </div>

    <h2>Palette</h2>
    <div class="roles">
${colors
  .map(
    (c) => `      <div class="role">
        <div class="chip" style="background:${escapeHtml(c.hex)}"></div>
        <div>${escapeHtml(c.name || 'unnamed')}</div>
        <div class="mono">${escapeHtml(c.hex.toUpperCase())}</div>
      </div>`,
  )
  .join('\n')}
    </div>

    <h2>Type</h2>
    <div class="specimen">
      <p class="big heading-face">${escapeHtml(style.heading_font)}</p>
      <p class="heading-face">Heading face &middot; weight ${Number(style.heading_font_weight)} &middot; ABCDEFGHIJKLM abcdefghijklm 0123456789</p>
      <p class="purpose">${escapeHtml(style.heading_font_purpose ?? '')}</p>
    </div>
    <div class="specimen">
      <p class="big body-face">${escapeHtml(style.body_font)}</p>
      <p class="body-face">Body face &middot; weight ${Number(style.body_font_weight)} &middot; ABCDEFGHIJKLM abcdefghijklm 0123456789</p>
      <p class="purpose">${escapeHtml(style.body_font_purpose ?? '')}</p>
    </div>
    <p class="mono">${escapeHtml(style.font_note ?? '')}</p>

    <h2>Limits</h2>
    <table>
      <tr><th>Rule</th><th>Limit</th></tr>
      <tr><td>R1 minimum image size</td><td>${Number(limits.min_image_pixels)} px</td></tr>
      <tr><td>R2 maximum palette colours</td><td>${Number(limits.max_palette_colors)}</td></tr>
      <tr><td>R3 minimum contrast ratio</td><td>${Number(limits.min_contrast_ratio)}:1</td></tr>
      <tr><td>R4 maximum mood board images</td><td>${Number(limits.max_moodboard_images)}</td></tr>
      <tr><td>R5 adjusted image required</td><td>${limits.require_adjusted_image ? 'yes' : 'no'}</td></tr>
    </table>

    <h2>Judged by eye</h2>
${judgments
  .map(
    (j) => `    <div class="judgment">
      <h3>${escapeHtml(j.call)}</h3>
      <p>${escapeHtml(j.why)}</p>
      <p class="measured">Measured: ${escapeHtml(j.measured)}</p>
    </div>`,
  )
  .join('\n')}
  </div>
</body>
</html>
`;

  outDir();
  writeFileSync(join(outDir(), sheetFile('style', 'html')), html, 'utf8');
  console.log(
    `${roles.length} roles, ${colors.length} colours, 2 faces, ${judgments.length} judgments -> ${outPath(sheetFile('style', 'html'))}`,
  );
  const clean = report([...checkPaletteCount(colors, limits), ...checkContrast(style, limits)], 'style');
  if (!clean) process.exit(1);
}

// --- contact sheet ---------------------------------------------------------

function contact() {
  const style = styleOf();
  const limits = limitsOf(style);
  const works = readContent('works.json').filter((w) => (w.image || '').trim());
  const { before_after: beforeAfter } = readContent('judgments.json');

  const cells = works
    .map((w) => {
      const file = adjustedName(w.image);
      return `      <figure class="cell">
        <div class="frame"><img src="${ASSETS}/adjusted/${encodeURI(file)}" alt="${escapeHtml(w.title)}"></div>
        <figcaption><strong>${escapeHtml(w.title)}</strong><br>${escapeHtml(w.year)} &middot; ${escapeHtml(file)}</figcaption>
      </figure>`;
    })
    .join('\n');

  const pair = beforeAfter
    ? `    <h2>Before and after adjustment</h2>
    <div class="pair">
      <figure class="cell">
        <div class="frame loose"><img src="${ASSETS}/${encodeURI(beforeAfter)}" alt="before"></div>
        <figcaption><strong>before</strong><br>${escapeHtml(beforeAfter)}, as shot</figcaption>
      </figure>
      <figure class="cell">
        <div class="frame loose"><img src="${ASSETS}/adjusted/${encodeURI(adjustedName(beforeAfter))}" alt="after"></div>
        <figcaption><strong>after</strong><br>cropped to ${escapeHtml(style.adjust.aspectRatio)}, JPEG q${Number(style.adjust.jpegQuality)}</figcaption>
      </figure>
    </div>`
    : '';

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${escapeHtml(style.name)} contact sheet</title>
${fontLinks(style)}
<style>
  :root { --bg: ${escapeHtml(style.background_color)}; --fg: ${escapeHtml(style.text_color)};
          --gap: ${Number(style.contact_gap_pixels)}px; }
  * { box-sizing: border-box; }
  body { margin: 0; background: ${surroundCss(style)}; }
  .sheet { width: ${Number(style.contact_width_pixels)}px; margin: 0 auto;
           padding: ${Number(style.contact_padding_pixels)}px;
           background: var(--bg); color: var(--fg);
           font-family: "${escapeHtml(style.body_font)}", system-ui, sans-serif;
           font-weight: ${Number(style.body_font_weight)}; }
  h1 { font-family: "${escapeHtml(style.heading_font)}", system-ui, sans-serif;
       font-weight: ${Number(style.heading_font_weight)}; font-size: 40px; margin: 0 0 4px;
       letter-spacing: -0.02em; }
  .sub { opacity: 0.65; margin: 0 0 36px;
         font-size: ${Number(style.contact_caption_size_pixels) + 2}px; }
  h2 { font-family: "${escapeHtml(style.heading_font)}", system-ui, sans-serif;
       font-weight: ${Number(style.heading_font_weight)}; font-size: 12px;
       letter-spacing: 0.18em; text-transform: uppercase; opacity: 0.5; margin: 40px 0 16px; }
  .grid { display: grid; gap: var(--gap);
          grid-template-columns: repeat(${Number(style.contact_columns)}, 1fr); }
  .pair { display: grid; gap: var(--gap); grid-template-columns: repeat(2, 1fr); }
  .cell { margin: 0; }
  .frame { aspect-ratio: 4 / 5; overflow: hidden; border-radius: 6px;
           border: 1px solid color-mix(in srgb, var(--fg) 15%, transparent); }
  .frame.loose { aspect-ratio: auto; display: flex; align-items: center; justify-content: center;
                 background: color-mix(in srgb, var(--fg) 6%, transparent); min-height: 320px; }
  .frame img { display: block; width: 100%; height: 100%; object-fit: cover; }
  .frame.loose img { width: auto; height: auto; max-width: 100%; max-height: 420px;
                     object-fit: contain; }
  figcaption { margin-top: 8px; font-size: ${Number(style.contact_caption_size_pixels)}px;
               line-height: 1.5; opacity: 0.7; }
  figcaption strong { opacity: 1; font-weight: 600; }
  ${pageRule(style, Number(style.contact_width_pixels), Number(style.contact_page_height_pixels))}
  @media print {
    body { background: var(--bg); }
    .sheet { width: 100%; }
    .cell, .pair { break-inside: avoid; }
    h1, h2 { break-after: avoid; }
  }
${chrome(style)}
</style>
</head>
<body>
  <div class="sheet">
    <h1>Contact sheet</h1>
    <p class="sub">${works.length} pieces, adjusted to ${escapeHtml(style.adjust.aspectRatio)} at ${Number(style.adjust.longestSide)}px.</p>
    <div class="grid">
${cells}
    </div>
${pair}
  </div>
</body>
</html>
`;

  outDir();
  writeFileSync(join(outDir(), sheetFile('contact', 'html')), html, 'utf8');
  console.log(`${works.length} pieces + 1 before/after pair -> ${outPath(sheetFile('contact', 'html'))}`);
  const clean = report(
    [
      ...checkWorksAdjusted(readContent('works.json'), limits, hasAdjusted),
      ...checkCrop(
        adjustedSizes(works.map((w) => w.image)),
        limits,
        style.adjust?.aspectRatio,
      ),
    ],
    'contact',
  );
  if (!clean) process.exit(1);
}

// --- pdf -------------------------------------------------------------------

function findBrowser() {
  const pf = process.env.ProgramFiles || 'C:/Program Files';
  const pf86 = process.env['ProgramFiles(x86)'] || 'C:/Program Files (x86)';
  return [
    join(pf, 'Google/Chrome/Application/chrome.exe'),
    join(pf86, 'Google/Chrome/Application/chrome.exe'),
    join(pf, 'Microsoft/Edge/Application/msedge.exe'),
    join(pf86, 'Microsoft/Edge/Application/msedge.exe'),
  ].find((p) => existsSync(p));
}

function pdf() {
  const style = styleOf();
  const dpi = Number(style.pdf_dpi);
  const browser = findBrowser();
  if (!browser) {
    console.error('no Chrome or Edge found to print with');
    process.exit(1);
  }

  // What the PDF actually came out as, read back from the file rather than
  // assumed from style.json.
  const measure = (file) => {
    const bytes = readFileSync(file, 'latin1');
    const box = /\/MediaBox\s*\[([^\]]+)\]/.exec(bytes);
    const count = (bytes.match(/\/Type\s*\/Page[^s]/g) ?? []).length;
    if (!box) return { pages: count, size: 'unknown' };
    const [, , w, h] = box[1].trim().split(/\s+/).map(Number);
    return { pages: count, size: `${(w / 72).toFixed(2)} x ${(h / 72).toFixed(2)} in` };
  };

  const pages = [
    ['moodboard', Number(style.moodboard_width_pixels), Number(style.moodboard_height_pixels)],
    ['contact', Number(style.contact_width_pixels), Number(style.contact_page_height_pixels)],
    ['palette', Number(style.palette_width_pixels), Number(style.palette_page_height_pixels)],
    ['style', Number(style.styleguide_width_pixels), 1400],
    ['poster', Number(style.poster?.width_pixels), Number(style.poster?.height_pixels)],
    ['cover', Number(style.cover?.width_pixels), Number(style.cover?.height_pixels)],
    ['slides', Number(style.slide?.width_pixels), Number(style.slide?.height_pixels)],
  ];

  for (const [name, wPx, hPx] of pages) {
    const src = join(outDir(), sheetFile(name, 'html'));
    if (!existsSync(src)) {
      console.log(`${outPath(sheetFile(name, 'html'))} not built yet, skipped`);
      continue;
    }
    const dest = join(outDir(), sheetFile(name, 'pdf'));
    const args = [
      '--headless',
      '--disable-gpu',
      '--no-pdf-header-footer',
      `--print-to-pdf=${dest}`,
      `--virtual-time-budget=4000`,
      `file:///${src.replace(/\\/g, '/')}`,
    ];
    const run = spawnSync(browser, args, { encoding: 'utf8' });
    if (run.status !== 0 || !existsSync(dest)) {
      console.error(`${name}: print failed${run.stderr ? ` — ${run.stderr.trim().split('\n')[0]}` : ''}`);
      process.exit(1);
    }
    const m = Number(style.pdf_margin_pixels);
    const wantW = (wPx + m * 2) / dpi;
    const wantH = (hPx + m * 2) / dpi;
    const want = `${wantW.toFixed(2)} x ${wantH.toFixed(2)} in`;
    const got = measure(dest);
    const [gotW, gotH] = got.size.split(' x ').map(parseFloat);
    // A point is 1/72in and the page is rounded to whole points, so allow
    // a hundredth of an inch before calling a page the wrong size.
    const ok =
      Math.abs(gotW - wantW) <= 0.015 && Math.abs(gotH - wantH) <= 0.015
        ? 'ok'
        : `WRONG, wanted ${want}`;
    console.log(
      `${outPath(sheetFile(name, 'pdf'))} — ${got.size}, ${got.pages} page${got.pages === 1 ? '' : 's'}, ${(statSync(dest).size / 1024).toFixed(0)} KB — ${ok}`,
    );
  }
}

// --- poster, cover, slides ------------------------------------------------
//
// Added the way the portfolio pages were: read one file from content/ through
// readContent, so a style can lay its own words over it; take every size and
// every limit from the style file; check the rules and stop if they fail;
// write one sheet into out/<style>/. What is new is shell(), the document
// these three share, so the head, the fonts, the chrome and the print rule
// are written once rather than three times.

function shell({ style, title, wPx, hPx, padPx, css = '', body = '', sheets }) {
  const sections = (sheets ?? [body])
    .map((b) => `  <section class="sheet">\n${b}\n  </section>`)
    .join('\n');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${escapeHtml(title)}</title>
${fontLinks(style)}
<style>
  :root { --bg: ${escapeHtml(style.background_color)}; --fg: ${escapeHtml(style.text_color)};
          --accent: ${escapeHtml(style.accent_color)}; }
  * { box-sizing: border-box; }
  body { margin: 0; background: ${surroundCss(style)}; color: var(--fg);
         font-family: "${escapeHtml(style.body_font)}", system-ui, sans-serif;
         font-weight: ${Number(style.body_font_weight) || 400};
         -webkit-font-smoothing: antialiased; }
  .sheet { width: ${wPx}px; min-height: ${hPx}px; margin: 0 auto; padding: ${padPx}px;
           background: ${sheetCss(style)}; display: flex; flex-direction: column;
           print-color-adjust: exact; -webkit-print-color-adjust: exact; }
  .sheet + .sheet { margin-top: 24px; page-break-before: always; }
  h1, h2 { margin: 0; font-family: "${escapeHtml(style.heading_font)}", system-ui, sans-serif;
           font-weight: ${Number(style.heading_font_weight) || 700};
           /* A flex item will not shrink under its own content, so display type
              runs off the sheet instead of wrapping. These let it wrap. */
           min-width: 0; overflow-wrap: break-word; }
  .label { font-size: ${Number(style.moodboard_label_size_pixels ?? 11)}px;
           letter-spacing: 0.14em; text-transform: uppercase; opacity: 0.7; margin: 0; }
  .accent { color: var(--accent); }
  .spacer { flex: 1 1 auto; }
${css}
  ${pageRule(style, wPx, hPx)}
  /* One painter per page. On screen the sheet carries the mesh; in print the
     body does, and the sheet stops painting, because the two boxes are not the
     same size and where they met there was a seam. */
  @media print { body { background: var(--bg); }
    /* Every sheet is a page of its own, stretched to the paper so its mesh
       reaches all four edges and has none of its own to show as a seam. Two
       pixels short, so rounding in the zoom cannot open a blank page after it.
       page-break-before on .sheet + .sheet is the only break there is: add a
       second one and a deck of three sheets prints as five pages. */
    .sheet { width: 100%; height: ${hPx - 2}px; min-height: 0;
             break-inside: avoid; }
    /* The gap between sheets on screen. It has to be cleared by a selector at
       least as specific as the one that set it, or a full-height sheet plus
       24px spills onto a page of its own and a deck of three prints as five. */
    .sheet + .sheet { margin-top: 0; } }
${chrome(style)}
</style>
</head>
<body>
${sections}
</body>
</html>
`;
}

// One image, linked from a page that sits in out/<style>/.
const contentImage = (rel) => `${ASSETS}/${String(rel).split('/').map(encodeURI).join('/')}`;

function poster() {
  const style = styleOf();
  const limits = limitsOf(style);
  const p = style.poster ?? {};
  const c = readContent('poster.json');

  const violations = checkPoster(c, limits);
  if (violations.length) {
    report(violations, 'poster');
    process.exit(1);
  }

  const word = String(c.accent_word ?? '').trim();
  const headline = word
    ? escapeHtml(c.headline).replace(escapeHtml(word), `<span class="accent">${escapeHtml(word)}</span>`)
    : escapeHtml(c.headline);
  const image = String(c.image ?? '').trim();

  const css = `
  h1 { font-size: ${Number(p.headline_size_pixels)}px; line-height: 0.94; margin: 20px 0 26px; }
  .kicker { font-size: ${Number(p.kicker_size_pixels)}px; }
  .standfirst { font-size: ${Number(p.standfirst_size_pixels)}px; line-height: 1.45;
                max-width: 46ch; margin: 0; }
  .para { font-size: ${Number(p.paragraph_size_pixels)}px; line-height: 1.6;
          max-width: 62ch; margin: 24px 0 0; opacity: 0.86; }
  /* A poster with no image is mostly air, and all of it used to fall below the
     type, leaving the foot of the sheet empty. The kicker stays at the top and
     the footer at the foot; the air is split above and below the block of type
     instead, so the page reads as composed. lead_air is the share that goes
     above it, under 1 so the block settles a little above centre. */
  .spacer.lead { flex-grow: ${Number(p.lead_air ?? 0.85)}; }
  .figure { margin: 30px 0 0; flex: 1 1 auto; overflow: hidden; border-radius: 10px;
            display: flex; align-items: flex-end; }
  .figure img { width: 100%; height: 100%; object-fit: cover; display: block; }
  footer { display: flex; justify-content: space-between; gap: 24px; margin-top: 28px;
           padding-top: 12px;
           border-top: 1px solid color-mix(in srgb, var(--fg) 20%, transparent); }`;

  const para = String(c.paragraph ?? '').trim();
  const paragraph = para ? `    <p class="para">${escapeHtml(para)}</p>` : '';

  const figure = image
    ? `    <figure class="figure"><img src="${contentImage(image)}" alt=""></figure>`
    : '    <div class="spacer"></div>';

  // Only a poster carrying no image has air to divide: with one, the figure
  // takes the space and the type stays at the top where it belongs.
  const lead = image ? '' : '    <div class="spacer lead"></div>\n';

  const body = `    <p class="label kicker">${escapeHtml(c.kicker ?? '')}</p>
${lead}    <h1>${headline}</h1>
    <p class="standfirst">${escapeHtml(c.standfirst ?? '')}</p>
${paragraph}
${figure}
    <footer>
      <span class="label">${escapeHtml(c.footer_left ?? '')}</span>
      <span class="label">${escapeHtml(c.footer_right ?? '')}</span>
    </footer>`;

  const html = shell({
    style,
    title: `${style.name} poster`,
    wPx: Number(p.width_pixels),
    hPx: Number(p.height_pixels),
    padPx: Number(p.padding_pixels),
    css,
    body,
  });
  writeFileSync(join(outDir(), sheetFile('poster', 'html')), html, 'utf8');
  console.log(`1 poster -> ${outPath(sheetFile('poster', 'html'))}`);
  report([], 'poster');
}

function slides() {
  const style = styleOf();
  const limits = limitsOf(style);
  const s = style.slide ?? {};
  const deck = readContent('slides.json');
  const list = Array.isArray(deck?.slides) ? deck.slides : [];

  const violations = checkSlides(list, limits);
  if (violations.length) {
    report(violations, 'slides');
    process.exit(1);
  }

  const css = `
  .deck { margin: 0; }
  h2 { font-size: ${Number(s.title_size_pixels)}px; line-height: 1.04; margin: 26px 0 30px;
       max-width: 22ch; }
  ul { margin: 0; padding: 0; list-style: none; max-width: 40ch; }
  li { font-size: ${Number(s.bullet_size_pixels)}px; line-height: 1.4; margin: 0 0 16px;
       padding-left: 26px; position: relative; }
  li::before { content: ""; position: absolute; left: 0; top: 0.62em; width: 12px; height: 2px;
               background: var(--accent);
               print-color-adjust: exact; -webkit-print-color-adjust: exact; }
  .note { font-size: ${Number(s.note_size_pixels ?? 13)}px; opacity: 0.6; margin: 0;
          padding-top: 14px;
          border-top: 1px solid color-mix(in srgb, var(--fg) 18%, transparent); }`;

  const sheets = list.map((slide, i) => {
    const bullets = (Array.isArray(slide.bullets) ? slide.bullets : [])
      .map((b) => `        <li>${escapeHtml(b)}</li>`)
      .join('\n');
    return `    <p class="label deck">${escapeHtml(deck.deck ?? '')} &middot; ${i + 1} of ${list.length}</p>
    <h2>${escapeHtml(slide.title)}</h2>
    <ul>
${bullets}
    </ul>
    <div class="spacer"></div>
    <p class="note">${escapeHtml(slide.note ?? '')}</p>`;
  });

  const html = shell({
    style,
    title: `${style.name} slides`,
    wPx: Number(s.width_pixels),
    hPx: Number(s.height_pixels),
    padPx: Number(s.padding_pixels),
    css,
    sheets,
  });
  writeFileSync(join(outDir(), sheetFile('slides', 'html')), html, 'utf8');
  console.log(`${list.length} slides -> ${outPath(sheetFile('slides', 'html'))}`);
  report([], 'slides');
}


function cover() {
  const style = styleOf();
  const limits = limitsOf(style);
  const v = style.cover ?? {};
  const c = readContent('cover.json');

  const violations = checkCover(c, limits);
  if (violations.length) {
    report(violations, 'cover');
    process.exit(1);
  }

  const element = String(c.element ?? '').trim();

  const css = `
  .sheet { position: relative; justify-content: flex-end; }
  h1 { font-size: ${Number(v.title_size_pixels)}px; line-height: 0.92; margin: 0 0 20px;
       max-width: 14ch; }
  .subtitle { font-size: ${Number(v.subtitle_size_pixels)}px; margin: 0; max-width: 34ch;
              line-height: 1.4; opacity: 0.85; }
  .meta { margin-top: 40px; }
  .top { position: absolute; top: ${Number(v.padding_pixels)}px; left: ${Number(v.padding_pixels)}px;
         right: ${Number(v.padding_pixels)}px; display: flex; justify-content: space-between; }
  .element { position: absolute; left: 50%; transform: translateX(-50%);
             top: ${Number(v.element_top_pixels ?? 360)}px;
             width: ${Number(v.element_width_pixels ?? 520)}px; pointer-events: none; }
  .element img { width: 100%; display: block;
                 filter: drop-shadow(0 30px 60px color-mix(in srgb, var(--fg) 22%, transparent)); }`;

  const body = `    <div class="top">
      <span class="label">${escapeHtml(c.kicker ?? '')}</span>
      <span class="label">${escapeHtml(c.year ?? '')}</span>
    </div>
${element ? `    <div class="element"><img src="${contentImage(element)}" alt=""></div>` : ''}
    <h1>${escapeHtml(c.title)}</h1>
    <p class="subtitle">${escapeHtml(c.subtitle ?? '')}</p>
    <p class="label meta">${escapeHtml(c.meta ?? '')}</p>`;

  const html = shell({
    style,
    title: `${style.name} cover`,
    wPx: Number(v.width_pixels),
    hPx: Number(v.height_pixels),
    padPx: Number(v.padding_pixels),
    css,
    body,
  });
  writeFileSync(join(outDir(), sheetFile('cover', 'html')), html, 'utf8');
  console.log(`1 cover -> ${outPath(sheetFile('cover', 'html'))}`);
  report([], 'cover');
}

const step = process.argv[2];

// `node kit.js styles` lists what there is to choose from.
if (step === 'styles') {
  for (const s of listStyles(root)) {
    console.log(`${s.handle === 'default' ? '*' : ' '} ${s.file.padEnd(28)} ${s.style.name}`);
  }
  process.exit(0);
}

const steps = {
  adjust, palette, moodboard, style: styleguide, contact,
  poster, cover, slides, pdf,
};
if (!steps[step]) {
  console.error(`usage: node kit.js <${Object.keys(steps).join('|')}|styles> [style]`);
  console.error('       the style can be named in words; leave it out for the default one.');
  process.exit(1);
}

try {
  console.log(`style: ${styleOf().name} (${styleFile()})`);
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
steps[step]();
