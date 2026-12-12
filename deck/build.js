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
  <a class="cover-card" href="${URL_LIVE}">
    <figure class="qr">${QR}</figure>
    <span class="url">${URL_LIVE.replace(/^https:\/\//, '')}</span>
    <span class="meta">Scan or click to open the live site</span>
  </a>`);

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

/* ---- project slides ---------------------------------------------
   One template for all of them: the title alone across the top, the work on
   the left, and the words on the right so the caption and the tools always
   sit together next to what they describe. */

/* A slide cannot play a film, so a project that has one carries a link to it
   on the live site. The href is the file as GitHub Pages serves it. */
function watch(p, small) {
  if (!p.video) return '';
  return `<a class="watch${small ? ' sm' : ''}" href="${URL_LIVE}site/${p.video.src}">
    <span class="play"></span>Watch video</a>`;
}

function words(p, opts = {}) {
  return `<div class="words">
    <p class="blurb">${esc(p.blurb)}</p>
    <p class="process">${esc(p.process)}</p>
    <ul class="chips">${p.tools.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
    ${watch(p, opts.smallWatch)}
  </div>`;
}

/* visual, words — the title sits above both */
function slide(p, visual, opts = {}) {
  add('s-split' + (opts.cls ? ' ' + opts.cls : ''), `
    <header class="p-head">
      <p class="eyebrow">${esc(p.category)}</p>
      <h2>${esc(p.title)}</h2>
    </header>
    <div class="body">
      <div class="art">${visual}</div>
      ${words(p, opts)}
    </div>`);
}

/* a single piece */
const solo = (p, opts) => slide(p, `<figure>${shot(p)}</figure>`, opts);

/* before and after, side by side */
const compare = p => slide(p, `<div class="two-up">
  <figure>${pic(p.compare.before.src)}<figcaption>${esc(p.compare.before.label)}</figcaption></figure>
  <figure>${pic(p.compare.after.src)}<figcaption>${esc(p.compare.after.label)}</figcaption></figure>
</div>`);

/* the outcome with the strip it was built from */
function withStrip(p, opts = {}) {
  const items = (p.frames || p.clips || []).slice(0, 4);
  const title = p.framesTitle || p.clipsTitle || 'Process';
  slide(p, `<div class="stack">
    <figure class="main">${shot(p)}</figure>
    ${items.length ? `<div class="strip" style="--n:${items.length}">
      <p class="strip-title">${esc(title)}</p>
      <div class="cells">${items.map(c => `<figure>${pic(c.poster || c.src)}</figure>`).join('')}</div>
    </div>` : ''}
  </div>`, opts);
}

solo(by('good-dough'));
compare(by('angkringan'));
compare(by('bazaar'));
solo(by('endless-summer'), { smallWatch: true });
withStrip(by('tiles-tales'));
withStrip(by('spaceship'));
withStrip(by('sky'));
withStrip(by('dailybite'), { cls: 'tall-strip' });   /* the phone screens want room */
withStrip(by('namnam'));
solo(by('sweet-cuts'));

/* ---- last: the thanks, and where to reach her -------------------- */
add('s-end', `
  <h2 class="big">Thank you.</h2>
  <p class="mail"><a href="mailto:nathjocelyn06@gmail.com">nathjocelyn06@gmail.com</a></p>`);

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<title>Portfolio — Nathania Jocelyn Lie</title>
<link rel="stylesheet" href="deck.css">
</head><body>
${slides.join('\n')}
</body></html>`;

fs.writeFileSync(path.join(here, 'deck.html'), html);
console.log('deck.html written —', slides.length, 'slides');
