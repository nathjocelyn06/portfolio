/* Builds deck.html from the site's own content, so the deck can never drift
   from the portfolio. Run: node deck/build.js  (then print it to PDF).
   Slides are drawn at 1600x900 design pixels and printed at that ratio. */
/* the kit is type: module, so this is ESM like everything else */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const KIT = {};
new Function('window', fs.readFileSync(path.join(root, 'site/js/data.js'), 'utf8'))(KIT);
const { PROJECTS, NOTES } = KIT.KIT;

const URL_LIVE = 'https://nathjocelyn06.github.io/portfolio/';
const S = '../site/';   /* deck.html sits in deck/, the assets live in site/ */
const by = id => PROJECTS.find(p => p.id === id);
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* a still for a project: its cover is already the poster for a film */
const shot = (p, cls) => `<img class="${cls || ''}" src="${S}${p.cover}" alt="${esc(p.title)}">`;
const pic = (src, cls) => `<img class="${cls || ''}" src="${S}${src}" alt="">`;

const slides = [];
const add = (cls, inner) => slides.push(`<section class="slide ${cls}">${inner}</section>`);

/* the marks of the tools she works in. The official glyphs are INLINED here
   rather than used as a CSS mask: a mask that points at another file is
   blocked under file://, which is where this is printed from. */
const toolTiles = KIT.KIT.TOOLS.map(t => {
  let mark;
  if (t.glyph) {
    const svg = fs.readFileSync(path.join(root, 'site', t.glyph.replace('../', '')), 'utf8')
      .replace(/<\?xml[^>]*\?>/, '');
    mark = `<span class="tm" style="color:${t.color}">${svg}</span>`;
  } else if (t.icon) {
    mark = `<img class="tm" src="${S}${t.icon}" alt="">`;
  } else {
    mark = `<span class="tm letter">${esc(t.mark)}</span>`;
  }
  return `<li>${mark}<span>${esc(t.name)}</span></li>`;
}).join('');

const QR = fs.readFileSync(path.join(here, 'qr.svg'), 'utf8').replace(/<\?xml[^>]*\?>/, '');

/* ---- 1. cover: the site's address is here, so the last slide is free --- */
add('s-cover', `
  <div class="cover-text">
    <p class="eyebrow">Nathania Jocelyn Lie</p>
    <h1 class="big">Portfolio</h1>
    <p class="lede">Information &amp; Interaction Design<br>Yonsei University, Underwood International College</p>
    <p class="meta">2026 · Seoul</p>
  </div>
  <div class="cover-card">
    <figure class="qr">${QR}</figure>
    <p class="url">${URL_LIVE.replace(/^https:\/\//, '')}</p>
    <p class="meta">Scan to open the live site</p>
  </div>`);

/* ---- 2. about, with the tools she works in ----------------------- */
add('s-about', `
  <figure class="portrait">${pic('media/portrait.jpg')}</figure>
  <div class="about-text">
    <p class="eyebrow">About</p>
    <h2>Hello, I&rsquo;m Nathania Jocelyn.</h2>
    <p>An undergraduate at Yonsei University majoring in Information and Interaction
      Design. I work across graphic design, interaction design and visual storytelling &mdash;
      from still work to interactive tools that turn ideas into cohesive visual systems.</p>
    <p>I work with AI-assisted tools throughout, each one driven from Claude Code through
      its MCP server, so the work is written as much as drawn.</p>
    <ul class="tags"><li>Graphic design</li><li>Interaction design</li><li>Visual storytelling</li></ul>
    <ul class="tools">${toolTiles}</ul>
  </div>`);

/* ---- 4. the categories ------------------------------------------- */
add('s-cats', `
  <h2 class="lead">Projects</h2>
  <ul class="cats">${NOTES.map(n => {
    const count = PROJECTS.filter(p => p.bucket === n.id).length;
    return `<li style="--paper:${n.paper}">
      ${n.icon ? `<img src="${S}${n.icon.src}" alt="">` : ''}
      <h3>${esc(n.label)}</h3><p>${count} project${count > 1 ? 's' : ''}</p></li>`;
  }).join('')}</ul>`);

/* ---- project slides ---------------------------------------------- */
function head(p) {
  return `<div class="p-head">
    <p class="eyebrow">${esc(p.category)}</p>
    <h2>${esc(p.title)}</h2>
    <p class="blurb">${esc(p.blurb)}</p>
    <ul class="chips">${p.tools.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
    ${watch(p)}
  </div>`;
}

/* A slide cannot play a film, so a project that has one carries a link to it
   on the live site. The href is the file as GitHub Pages serves it. */
function watch(p) {
  if (!p.video) return '';
  return `<a class="watch" href="${URL_LIVE}site/${p.video.src}">
    <span class="play"></span>Watch now</a>`;
}

/* a before / after pair */
function compareSlide(p) {
  add('s-compare', `${head(p)}
    <div class="compare">
      <figure>${pic(p.compare.before.src)}<figcaption>${esc(p.compare.before.label)}</figcaption></figure>
      <figure>${pic(p.compare.after.src)}<figcaption>${esc(p.compare.after.label)}</figcaption></figure>
    </div>
    <p class="process">${esc(p.process)}</p>`);
}

/* one outcome, with the strip it was built from under it */
function workSlide(p) {
  const strip = (p.frames || p.clips || []).slice(0, 4);
  add('s-work', `${head(p)}
    <div class="work">
      <figure class="main">${shot(p)}</figure>
      ${strip.length ? `<div class="strip" style="--n:${strip.length}">
        <p class="strip-title">${esc(p.framesTitle || p.clipsTitle || 'Process')}</p>
        <div class="cells">${strip.map(c => `<figure>${pic(c.poster || c.src)}</figure>`).join('')}</div>
      </div>` : ''}
    </div>
    <p class="process">${esc(p.process)}</p>`);
}

/* two small pieces side by side */
function pairSlide(label, a, b) {
  add('s-pair', `
    <p class="eyebrow">${esc(label)}</p>
    <div class="pair">${[a, b].map(p => `<div>
      <figure>${shot(p)}</figure>
      <h3>${esc(p.title)}</h3>
      <p class="blurb">${esc(p.blurb)}</p>
      <ul class="chips">${p.tools.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
      ${watch(p)}
    </div>`).join('')}</div>`);
}

compareSlide(by('angkringan'));
compareSlide(by('bazaar'));
pairSlide('Image Generation', by('good-dough'), by('endless-summer'));
workSlide(by('tiles-tales'));
workSlide(by('spaceship'));
workSlide(by('sky'));
workSlide(by('dailybite'));
workSlide(by('namnam'));
add('s-pair', `
  <p class="eyebrow">Sticker Design</p>
  <div class="pair one">${[by('sweet-cuts')].map(p => `<div>
    <figure>${shot(p)}</figure>
    <h3>${esc(p.title)}</h3>
    <p class="blurb">${esc(p.blurb)}</p>
    <ul class="chips">${p.tools.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
    ${watch(p)}
  </div>`).join('')}
  <p class="process wide">${esc(by('sweet-cuts').process)}</p></div>`);

/* ---- last: the thanks alone; the address is on the cover ---------- */
add('s-end', `<h2 class="big">Thank you.</h2>`);

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<title>Portfolio — Nathania Jocelyn Lie</title>
<link rel="stylesheet" href="deck.css">
</head><body>
${slides.join('\n')}
</body></html>`;

fs.writeFileSync(path.join(here, 'deck.html'), html);
console.log('deck.html written —', slides.length, 'slides');
