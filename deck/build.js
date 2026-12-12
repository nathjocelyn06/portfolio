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

/* ---- 1. cover ---------------------------------------------------- */
add('s-cover', `
  <p class="eyebrow">Nathania Jocelyn Lie</p>
  <h1 class="big">Portfolio</h1>
  <div class="cover-row">
    <p class="lede">Information &amp; Interaction Design<br>Yonsei University, Underwood International College</p>
    <p class="meta">2026 · Seoul</p>
  </div>`);

/* ---- 2. about ---------------------------------------------------- */
add('s-about', `
  <figure class="portrait">${pic('media/portrait.jpg')}</figure>
  <div class="about-text">
    <p class="eyebrow">About</p>
    <h2>Hello, I&rsquo;m Nathania Jocelyn.</h2>
    <p>An undergraduate at Yonsei University majoring in Information and Interaction
      Design. I work across graphic design, interaction design and visual storytelling &mdash;
      from still work to interactive tools that turn ideas into cohesive visual systems.</p>
    <p>I enjoy exploring creative possibilities, experimenting with different techniques,
      and bringing ideas to life through design.</p>
    <ul class="tags"><li>Graphic design</li><li>Interaction design</li><li>Visual storytelling</li></ul>
  </div>`);

/* ---- 3. approach ------------------------------------------------- */
const toolTiles = KIT.KIT.TOOLS.map(t => {
  const mark = t.glyph
    ? `<span class="tm glyph" style="--g:url(${S}${t.glyph.replace('../', '')});--b:${t.color}"></span>`
    : t.icon ? `<img class="tm" src="${S}${t.icon}" alt="">`
      : `<span class="tm letter">${esc(t.mark)}</span>`;
  return `<li>${mark}<span>${esc(t.name)}</span></li>`;
}).join('');
add('s-approach', `
  <p class="eyebrow">Approach</p>
  <h2 class="lead">A design is a system, not a picture.</h2>
  <div class="two">
    <p>Each piece starts from one set of decisions &mdash; palette, type, proportion &mdash; and
      every output is made from those same rules rather than redrawn by hand.</p>
    <p>I work with AI-assisted tools throughout: generation and editing in ComfyUI,
      3D in Blender and editing in FilmCraft and EffectCraft, each driven from Claude Code
      through its MCP server so the work is written as much as drawn.</p>
  </div>
  <ul class="tools">${toolTiles}</ul>`);

/* ---- 4. the categories ------------------------------------------- */
add('s-cats', `
  <p class="eyebrow">The work</p>
  <h2 class="lead">Six categories, ten projects.</h2>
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
  </div>`;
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
  </div>`).join('')}
  <p class="process wide">${esc(by('sweet-cuts').process)}</p></div>`);

/* ---- last: the live site ----------------------------------------- */
add('s-end', `
  <div class="end-text">
    <p class="eyebrow">See it live</p>
    <h2 class="big">Thank you.</h2>
    <p class="url">${URL_LIVE}</p>
    <p class="meta">Nathania Jocelyn Lie · nathjocelyn06@gmail.com</p>
  </div>
  <figure class="qr">${fs.readFileSync(path.join(here, 'qr.svg'), 'utf8').replace(/<\?xml[^>]*\?>/, '')}</figure>`);

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<title>Portfolio — Nathania Jocelyn Lie</title>
<link rel="stylesheet" href="deck.css">
</head><body>
${slides.join('\n')}
</body></html>`;

fs.writeFileSync(path.join(here, 'deck.html'), html);
console.log('deck.html written —', slides.length, 'slides');
