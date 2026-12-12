// The kit's rules. Every limit lives in style.json under "limits";
// nothing here hard-codes a threshold.
//
//   R1  an image smaller than the minimum size
//   R2  a palette with more colours than the limit
//   R3  a text or accent colour that misses the minimum contrast on the background
//   R4  a mood board with more images than the limit
//   R5  a project in works.json with no adjusted image
//   R6  a poster headline or standfirst over its word limit
//   R8  a slide carrying more than one idea, by bullet count or bullet length
//   R9  an adjusted image that is not at the crop the style keeps
//  R10  a cover title or subtitle over its word limit
//
// Each check takes plain data and returns an array of violation strings, so
// the steps and the test exercise exactly the same code.

export const RULES = {
  R1: 'image smaller than the minimum size',
  R2: 'palette larger than the limit',
  R3: 'colour below the minimum contrast ratio',
  R4: 'mood board larger than the limit',
  R5: 'project with no adjusted image',
  R6: 'poster headline or supporting text over the limit',
  R8: 'slide with too many bullets, or a bullet too long',
  R9: 'adjusted image not at the crop this style keeps',
  R10: 'cover title or subtitle over the limit',
};

export function limitsOf(style) {
  const l = style.limits;
  if (!l) throw new Error('the style file has no "limits" block');
  return l;
}

// --- colour ---------------------------------------------------------------

export function luminance(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex).trim());
  if (!m) throw new Error(`not a 6-digit hex colour: ${hex}`);
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(m[1].slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// A wash laid over the paper at some opacity is not its own hex any more.
// This is what the eye actually gets, and what the contrast is measured on.
export function flatten(hex, over, opacity) {
  const parse = (h) => {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(h).trim());
    if (!m) throw new Error(`not a 6-digit hex colour: ${h}`);
    return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16));
  };
  const [a, b] = [parse(hex), parse(over)];
  const t = Math.min(Math.max(Number(opacity), 0), 1);
  return (
    '#' +
    a
      .map((v, i) => Math.round(v * t + b[i] * (1 - t)).toString(16).padStart(2, '0'))
      .join('')
  );
}

export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// --- rules ----------------------------------------------------------------

// R1. images: [{ name, longestSide }]
export function checkImageSizes(images, limits) {
  const min = Number(limits.min_image_pixels);
  return images
    .filter((i) => Number(i.longestSide) < min)
    .map((i) => `R1 ${i.name}: longest side ${i.longestSide}px is under the ${min}px minimum`);
}

// R2. colors: the array from palette.json
export function checkPaletteCount(colors, limits) {
  const max = Number(limits.max_palette_colors);
  return colors.length > max
    ? [`R2 palette has ${colors.length} colours, the limit is ${max}`]
    : [];
}

// R3. style must carry background_color, text_color and accent_color
export function checkContrast(style, limits) {
  const min = Number(limits.min_contrast_ratio);
  // A sheet that ramps has two backgrounds, not one, and text has to clear
  // the minimum at both ends of it.
  const mesh = Array.isArray(style.sheet_mesh) ? style.sheet_mesh : [];
  const grounds = [
    style.background_color,
    ...mesh.map((w) => flatten(w.color, style.background_color, w.opacity)),
  ].filter(Boolean);
  const roles = [
    ['text', style.text_color],
    ['accent', style.accent_color],
  ].filter(([, hex]) => hex);

  return grounds
    .flatMap((bg) => roles.map(([role, hex]) => [role, hex, bg, contrast(hex, bg)]))
    .filter(([, , , ratio]) => ratio < min)
    .map(
      ([role, hex, bg, ratio]) =>
        `R3 ${role} ${hex} on background ${bg} is ${ratio.toFixed(2)}:1, under the ${min}:1 minimum`,
    );
}

// R4. images: the moodboard.json images array
export function checkMoodboardCount(images, limits) {
  const max = Number(limits.max_moodboard_images);
  return images.length > max
    ? [`R4 mood board has ${images.length} images, the limit is ${max}`]
    : [];
}

// R5. works: works.json. hasAdjusted(name) -> boolean
export function checkWorksAdjusted(works, limits, hasAdjusted) {
  if (!limits.require_adjusted_image) return [];
  return works
    .filter((w) => (w.title || '').trim() || (w.image || '').trim())
    .filter((w) => !(w.image || '').trim() || !hasAdjusted(w.image))
    .map((w) => `R5 ${w.title || 'untitled'}: no adjusted image for ${w.image || '(none named)'}`);
}

export function report(violations, label) {
  if (violations.length === 0) {
    console.log(`${label}: all rules pass`);
    return true;
  }
  for (const v of violations) console.log(v);
  console.log(`${label}: ${violations.length} rule violation${violations.length === 1 ? '' : 's'}`);
  return false;
}

// --- word rules -----------------------------------------------------------
//
// R6, R8 and R10 all count words, because the thing each one protects is the
// same: a layout sized for a short line stops working when the line grows.
// An empty required field counts as a violation too, so a half-written
// content file is caught here rather than rendering as a blank sheet.

const wordsIn = (s) => String(s ?? '').trim().split(/\s+/).filter(Boolean).length;

// R6. poster: content/poster.json
export function checkPoster(poster, limits) {
  const out = [];
  const maxHead = Number(limits.max_poster_headline_words);
  const maxBody = Number(limits.max_poster_body_words);
  const head = wordsIn(poster?.headline);
  if (head === 0) out.push('R6 poster has no headline');
  else if (head > maxHead) out.push(`R6 poster headline is ${head} words, the limit is ${maxHead}`);
  const body = wordsIn(poster?.standfirst);
  if (body > maxBody) out.push(`R6 poster supporting text is ${body} words, the limit is ${maxBody}`);
  const maxPara = Number(limits.max_poster_paragraph_words);
  const para = wordsIn(poster?.paragraph);
  if (para > maxPara) out.push(`R6 poster paragraph is ${para} words, the limit is ${maxPara}`);
  return out;
}

// A title and a subtitle, counted. Written for R7 and R10 together; the
// title card has since been dropped, so R10 is the only caller left.
function checkHeadingPair(rule, what, content, maxTitle, maxSub) {
  const out = [];
  const title = wordsIn(content?.title);
  if (title === 0) out.push(`${rule} ${what} has no title`);
  else if (title > maxTitle) out.push(`${rule} ${what} title is ${title} words, the limit is ${maxTitle}`);
  const sub = wordsIn(content?.subtitle);
  if (sub > maxSub) out.push(`${rule} ${what} subtitle is ${sub} words, the limit is ${maxSub}`);
  return out;
}

// R10. portfolio cover: content/cover.json
export function checkCover(cover, limits) {
  return checkHeadingPair('R10', 'cover', cover,
    Number(limits.max_cover_title_words), Number(limits.max_cover_subtitle_words));
}

// R8. slides: the slides array from content/slides.json
export function checkSlides(slides, limits) {
  const maxBullets = Number(limits.max_slide_bullets);
  const maxWords = Number(limits.max_slide_bullet_words);
  if (!Array.isArray(slides) || slides.length === 0) return ['R8 slides.json has no slides'];
  const out = [];
  slides.forEach((slide, i) => {
    const where = `slide ${i + 1}`;
    if (!String(slide?.title ?? '').trim()) out.push(`R8 ${where} has no title`);
    const bullets = Array.isArray(slide?.bullets) ? slide.bullets : [];
    if (bullets.length > maxBullets) {
      out.push(`R8 ${where} has ${bullets.length} bullets, the limit is ${maxBullets}`);
    }
    bullets.forEach((text, j) => {
      const w = wordsIn(text);
      if (w > maxWords) out.push(`R8 ${where} bullet ${j + 1} is ${w} words, the limit is ${maxWords}`);
    });
  });
  return out;
}

// R9. My own rule, from the first of the three judgments in judgments.json:
// "kept the 4:5 crop". That judgment was made by eye and recorded as
// measured: no. This is it measured. The ratio itself is not repeated here —
// it is the aspectRatio the style already hands to the adjust step, so the
// rule and the crop can never drift apart.
//
// images: [{ name, width, height }], ratio: "4:5" from style.adjust
export function checkCrop(images, limits, ratio) {
  if (!limits.require_crop_ratio) return [];
  const [w, h] = String(ratio ?? '').split(':').map(Number);
  if (!w || !h) return ['R9 the style keeps a crop but names no adjust.aspectRatio'];
  const want = w / h;
  const tolerance = Number(limits.crop_ratio_tolerance ?? 0.02);
  return images
    .map((i) => [i, i.width / i.height])
    .filter(([, got]) => Math.abs(got - want) > tolerance)
    .map(
      ([i, got]) =>
        `R9 ${i.name} is ${i.width}x${i.height}, a ${got.toFixed(3)} crop, not the ${ratio} this style keeps`,
    );
}
