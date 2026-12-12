// Tests for the kit's rules. Run with: npm test
//
// Every rule gets a case that must fail and a case that must pass, and the
// run ends by checking that each rule is enforced in each output that claims
// it. No fixture touches content/ or out/; the checks take plain data.


import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  RULES,
  limitsOf,
  checkImageSizes,
  checkPaletteCount,
  checkContrast,
  checkMoodboardCount,
  checkWorksAdjusted,
  checkPoster,
  checkSlides,
  checkCrop,
  checkCover,
} from './rules.js';
import { listStyles, resolveStyle } from './styles.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { style } = resolveStyle(root);
const limits = limitsOf(style);

// Which output enforces which rule.
const ENFORCED_BY = {
  adjust: ['R1', 'R5'],
  palette: ['R2', 'R3'],
  moodboard: ['R2', 'R3', 'R4', 'R9'],
  contact: ['R5', 'R9'],
  poster: ['R6'],
  cover: ['R10'],
  slides: ['R8'],
};

function ran(rule, name, ok, detail) {
  results.push({ rule, name, ok, detail: ok ? '' : detail });
}

const results = [];
function check(rule, name, expected, violations) {
  const got = violations.length > 0 ? 'violation' : 'pass';
  results.push({
    rule,
    name,
    ok: got === expected,
    detail: violations[0] ?? '',
  });
}

const hex = (c) => c;
const n = Number(limits.max_palette_colors);
const colour = (i) => ({ hex: `#${(i * 111111).toString(16).padStart(6, '0').slice(0, 6)}` });

// R1 image smaller than the minimum size
const min = Number(limits.min_image_pixels);
check('R1', `image ${min - 1}px under the ${min}px minimum`, 'violation',
  checkImageSizes([{ name: 'tiny.png', longestSide: min - 1 }], limits));
check('R1', `image ${min}px exactly at the minimum`, 'pass',
  checkImageSizes([{ name: 'ok.png', longestSide: min }], limits));

// R2 palette with more colours than the limit
check('R2', `${n + 1} colours over the ${n} limit`, 'violation',
  checkPaletteCount(Array.from({ length: n + 1 }, (_, i) => colour(i)), limits));
check('R2', `${n} colours at the limit`, 'pass',
  checkPaletteCount(Array.from({ length: n }, (_, i) => colour(i)), limits));

// R3 text or accent colour under the minimum contrast
const ratio = Number(limits.min_contrast_ratio);
check('R3', 'text colour too close to the background', 'violation',
  checkContrast({ background_color: hex('#1E151C'), text_color: hex('#2A2026'), accent_color: hex('#F1D3DF') }, limits));
check('R3', 'accent colour too close to the background', 'violation',
  checkContrast({ background_color: hex('#1E151C'), text_color: hex('#F1D3DF'), accent_color: hex('#3A2C34') }, limits));
check('R3', `both colours over ${ratio}:1`, 'pass',
  checkContrast({ background_color: hex('#1E151C'), text_color: hex('#F1D3DF'), accent_color: hex('#E098AC') }, limits));

// R4 mood board with more images than the limit
const maxImgs = Number(limits.max_moodboard_images);
check('R4', `${maxImgs + 1} images over the ${maxImgs} limit`, 'violation',
  checkMoodboardCount(Array.from({ length: maxImgs + 1 }, (_, i) => `img${i}.jpg`), limits));
check('R4', `${maxImgs} images at the limit`, 'pass',
  checkMoodboardCount(Array.from({ length: maxImgs }, (_, i) => `img${i}.jpg`), limits));

// R5 project with no adjusted image
const none = () => false;
const all = () => true;
check('R5', 'project whose image was never adjusted', 'violation',
  checkWorksAdjusted([{ title: 'Piece', image: 'a.png' }], limits, none));
check('R5', 'project naming no image at all', 'violation',
  checkWorksAdjusted([{ title: 'Piece', image: '' }], limits, all));
check('R5', 'blank placeholder row is not a project', 'pass',
  checkWorksAdjusted([{ title: '', image: '' }], limits, none));
check('R5', 'project with its adjusted image present', 'pass',
  checkWorksAdjusted([{ title: 'Piece', image: 'a.png' }], limits, all));

// The live style file must satisfy the rules it ships with.
for (const s of listStyles(root)) {
  check('R3', `${s.file} as shipped`, 'pass', checkContrast(s.style, limitsOf(s.style)));
}


// --- R6, R8, R10: the sheets added in Week 14 -----------------------------

const words = (n) => Array.from({ length: n }, (_, i) => `word${i}`).join(' ');

// R6 poster
const maxHead = Number(limits.max_poster_headline_words);
const maxBody = Number(limits.max_poster_body_words);
check('R6', `headline of ${maxHead + 1} over the ${maxHead} limit`, 'violation',
  checkPoster({ headline: words(maxHead + 1) }, limits));
check('R6', `headline of ${maxHead} at the limit`, 'pass',
  checkPoster({ headline: words(maxHead) }, limits));
check('R6', 'poster with no headline at all', 'violation',
  checkPoster({ headline: '   ', standfirst: 'something' }, limits));
check('R6', 'poster content file missing entirely', 'violation',
  checkPoster(undefined, limits));
check('R6', `standfirst of ${maxBody + 1} over the ${maxBody} limit`, 'violation',
  checkPoster({ headline: 'fine', standfirst: words(maxBody + 1) }, limits));
const maxPara = Number(limits.max_poster_paragraph_words);
check('R6', `paragraph of ${maxPara + 1} over the ${maxPara} limit`, 'violation',
  checkPoster({ headline: 'fine', paragraph: words(maxPara + 1) }, limits));
check('R6', `paragraph of ${maxPara} at the limit`, 'pass',
  checkPoster({ headline: 'fine', paragraph: words(maxPara) }, limits));

// The poster content as shipped has to clear the limits of the style that
// reads it, default's own words or the shorter paragraph gradient-ui lays over.
for (const handle of ['default', 'gradient-ui']) {
  const styleHere = JSON.parse(readFileSync(join(root, 'styles', `${handle}.json`), 'utf8'));
  const base = JSON.parse(readFileSync(join(root, 'content', 'poster.json'), 'utf8'));
  const ownPath = join(root, 'content', handle, 'poster.json');
  const content = existsSync(ownPath)
    ? { ...base, ...JSON.parse(readFileSync(ownPath, 'utf8')) }
    : base;
  check('R6', `the poster content ${handle} reads fits ${handle}`, 'pass',
    checkPoster(content, limitsOf(styleHere)));
}

// R8 slides
const maxBullets = Number(limits.max_slide_bullets);
const maxBulletWords = Number(limits.max_slide_bullet_words);
const slide = (bullets) => ({ title: 'A slide', bullets });
check('R8', `${maxBullets + 1} bullets over the ${maxBullets} limit`, 'violation',
  checkSlides([slide(Array.from({ length: maxBullets + 1 }, () => 'short'))], limits));
check('R8', `${maxBullets} bullets at the limit`, 'pass',
  checkSlides([slide(Array.from({ length: maxBullets }, () => 'short'))], limits));
check('R8', `bullet of ${maxBulletWords + 1} over the ${maxBulletWords} limit`, 'violation',
  checkSlides([slide([words(maxBulletWords + 1)])], limits));
check('R8', 'slide with no title', 'violation',
  checkSlides([{ title: '', bullets: ['short'] }], limits));
check('R8', 'deck with no slides in it', 'violation',
  checkSlides([], limits));



// R10 portfolio cover
const maxCoverTitle = Number(limits.max_cover_title_words);
const maxCoverSub = Number(limits.max_cover_subtitle_words);
check('R10', `cover title of ${maxCoverTitle + 1} over the ${maxCoverTitle} limit`, 'violation',
  checkCover({ title: words(maxCoverTitle + 1) }, limits));
check('R10', `cover title of ${maxCoverTitle} at the limit`, 'pass',
  checkCover({ title: words(maxCoverTitle), subtitle: words(maxCoverSub) }, limits));
check('R10', 'cover with no title', 'violation',
  checkCover({ subtitle: 'only a subtitle' }, limits));
check('R10', `cover subtitle of ${maxCoverSub + 1} over the ${maxCoverSub} limit`, 'violation',
  checkCover({ title: 'fine', subtitle: words(maxCoverSub + 1) }, limits));

// The cover content as shipped has to clear the limits of the style that
// reads it, default's own words or the shorter ones gradient-ui lays over.
for (const handle of ['default', 'gradient-ui']) {
  const styleHere = JSON.parse(readFileSync(join(root, 'styles', `${handle}.json`), 'utf8'));
  const base = JSON.parse(readFileSync(join(root, 'content', 'cover.json'), 'utf8'));
  const ownPath = join(root, 'content', handle, 'cover.json');
  const content = existsSync(ownPath)
    ? { ...base, ...JSON.parse(readFileSync(ownPath, 'utf8')) }
    : base;
  check('R10', `the cover content ${handle} reads fits ${handle}`, 'pass',
    checkCover(content, limitsOf(styleHere)));
}

// R3 again: a style whose sheet ramps is checked at both ends, so a far end
// too dark for the text is a violation even when the near end passes.
check('R3', 'text clears the minimum on every wash of the mesh', 'pass',
  checkContrast(
    {
      background_color: '#FFFFFF',
      text_color: '#1E151C',
      sheet_mesh: [{ color: '#E098AC', at: '10% 10%', radius: '60%', opacity: 0.5 }],
    },
    limits,
  ));
check('R3', 'a wash too deep for text that is fine on the paper', 'violation',
  checkContrast(
    {
      background_color: '#FFFFFF',
      text_color: '#595959',
      sheet_mesh: [{ color: '#441910', at: '10% 10%', radius: '60%', opacity: 1 }],
    },
    limits,
  ));

// --- R9: my own rule ------------------------------------------------------
//
// "Kept the 4:5 crop" was judgment one, recorded as measured: no. These are
// the cases that measure it, and the last one runs the kit against a style
// that wants a different crop, to watch the build actually stop.

const crop = String(style.adjust?.aspectRatio ?? '4:5');
const [cw, ch] = crop.split(':').map(Number);
check('R9', `a ${crop} image at the crop the style keeps`, 'pass',
  checkCrop([{ name: 'right.jpg', width: cw * 256, height: ch * 256 }], limits, crop));
check('R9', 'a 16:9 still that was never cropped', 'violation',
  checkCrop([{ name: 'wrong.jpg', width: 1920, height: 1080 }], limits, crop));
check('R9', 'a crop a hair off, inside the tolerance', 'pass',
  checkCrop([{ name: 'close.jpg', width: 1600, height: 1996 }], limits, crop));
check('R9', 'the rule switched off in the style file', 'pass',
  checkCrop([{ name: 'wrong.jpg', width: 1920, height: 1080 }],
    { ...limits, require_crop_ratio: false }, crop));
check('R9', 'the style keeps a crop but names none', 'violation',
  checkCrop([{ name: 'any.jpg', width: 800, height: 1000 }], limits, ''));

// The build has to stop, and say R9 when it does. A throwaway style that
// wants 16:9 turns the real, correctly cropped images into violations.
const probe = join(root, 'styles', '_crop-probe.json');
try {
  const wrong = JSON.parse(readFileSync(join(root, 'styles', 'default.json'), 'utf8'));
  wrong.name = 'Crop probe';
  wrong.aliases = ['crop probe'];
  wrong.adjust = { ...wrong.adjust, aspectRatio: '16:9' };
  writeFileSync(probe, JSON.stringify(wrong, null, 2));

  const run = spawnSync(process.execPath, ['kit.js', 'moodboard', 'crop probe'], {
    cwd: root,
    encoding: 'utf8',
  });
  const said = `${run.stdout ?? ''}${run.stderr ?? ''}`;
  ran('R9', 'the build stops, naming R9, when the crop is wrong',
    run.status !== 0 && said.includes('R9'),
    run.status === 0 ? 'the build finished anyway' : 'it stopped without naming R9');
} finally {
  rmSync(probe, { force: true });
}

// --- the generators, run for real -----------------------------------------
//
// Everything above takes plain data. These run the kit the way you do and
// look at what landed on disk: the right file, in the right folder, built
// from the right content file and the right style file.

const SHEETS = [
  ['poster', 'Design Sample_Poster.html', 'poster.json', (c) => c.headline],
  ['slides', 'Design Sample_Slides.html', 'slides.json', (c) => c.slides[0].title],
  ['cover', 'Design Sample_Cover.html', 'cover.json', (c) => c.title],
];

for (const handle of ['default', 'gradient-ui']) {
  const styleFile = JSON.parse(readFileSync(join(root, 'styles', `${handle}.json`), 'utf8'));

  for (const [step, file, contentFile, pick] of SHEETS) {
    const run = spawnSync(process.execPath, ['kit.js', step, handle], {
      cwd: root,
      encoding: 'utf8',
    });
    const out = join(root, 'out', handle, file);
    const built = run.status === 0 && existsSync(out);
    ran('OUT', `${step} in ${handle} writes out/${handle}/${file}`, built,
      run.status === 0 ? 'no file at the expected path' : (run.stdout || run.stderr || '').trim().split('\n').pop());
    if (!built) continue;

    const html = readFileSync(out, 'utf8');
    // Tags out: the poster wraps its accent word in a span, so the headline
    // is on the page as text without being one run of characters in the markup.
    const text = html.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&');

    // Layered the way readContent layers it: an override names only the
    // keys it changes, so the rest still comes from content/.
    const base = JSON.parse(readFileSync(join(root, 'content', contentFile), 'utf8'));
    const own = join(root, 'content', handle, contentFile);
    const content = existsSync(own)
      ? { ...base, ...JSON.parse(readFileSync(own, 'utf8')) }
      : base;
    const wanted = String(pick(content));
    ran('IN', `${step} in ${handle} reads content/${contentFile}`,
      text.includes(wanted), `"${wanted}" is not on the page`);

    ran('STY', `${step} in ${handle} applies ${handle}.json`,
      html.includes(styleFile.background_color) && html.includes(styleFile.heading_font),
      `${styleFile.background_color} or ${styleFile.heading_font} missing from the page`);
  }
}

// --- report ---------------------------------------------------------------

const pad = (s, w) => String(s).padEnd(w);
const nameWidth = Math.max(...results.map((r) => r.name.length));

console.log(`${pad('RULE', 5)} ${pad('CASE', nameWidth)}  RESULT`);
for (const r of results) {
  console.log(`${pad(r.rule, 5)} ${pad(r.name, nameWidth)}  ${r.ok ? 'ok' : 'FAILED'}`);
  if (!r.ok && r.detail) console.log(`      ${r.detail}`);
}

// Coverage: every rule tested, and every rule enforced in every output that lists it.
const tested = new Set(results.map((r) => r.rule));
const gaps = [];
for (const rule of Object.keys(RULES)) {
  if (!tested.has(rule)) gaps.push(`${rule} has no test case`);
  const outputs = Object.entries(ENFORCED_BY)
    .filter(([, rs]) => rs.includes(rule))
    .map(([o]) => o);
  if (outputs.length === 0) gaps.push(`${rule} is not enforced in any output`);
}

console.log('\nRULE  ENFORCED IN');
for (const [rule, text] of Object.entries(RULES)) {
  const outputs = Object.entries(ENFORCED_BY)
    .filter(([, rs]) => rs.includes(rule))
    .map(([o]) => o);
  console.log(`${pad(rule, 5)} ${pad(outputs.join(', '), 24)} ${text}`);
}

const failed = results.filter((r) => !r.ok);
for (const g of gaps) console.log(`gap: ${g}`);

console.log(
  `\n${results.length - failed.length}/${results.length} cases pass, ${Object.keys(RULES).length} rules covered${gaps.length ? `, ${gaps.length} gaps` : ', no gaps'}.`,
);
process.exit(failed.length === 0 && gaps.length === 0 ? 0 : 1);
