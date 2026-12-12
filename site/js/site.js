/* ============================================================
   PORTFOLIO — behaviour
   No libraries: CSS 3D transforms, IntersectionObserver and rAF.
   ============================================================ */
(function () {
  'use strict';

  var K = window.KIT;
  var PROJECTS = K.PROJECTS, PALETTE = K.PALETTE, NOTES = K.NOTES;
  var GRAD = K.BUCKET_GRADIENT;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia('(pointer: fine)').matches;
  var url = function (p) { return encodeURI(p); };
  var esc = function (s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  };

  /* ---------- 1. The hero folder: a category menu ---------------- */
  /* Four paper notes sit in the pocket. Each one is a filter: it sends
     the page to the projects filed under it. */
  var heroHTML = '' +
    '<div class="hf-3d">' +
      '<span class="hf-tab"></span>' +
      '<div class="hf-body">' +
        '<div class="hf-stack" aria-hidden="true">' +
          '<span class="hf-sheet p1"></span><span class="hf-sheet p2"></span><span class="hf-sheet p3"></span>' +
        '</div>' +
        '<div class="hf-notes">' +
          NOTES.map(function (n, i) {
            return '<button class="hf-note" type="button" data-bucket="' + n.id + '"' +
              ' style="--paper:' + n.paper + ';--tilt:' + n.tilt + 'deg;--i:' + i + '">' +
              '<span class="hf-paper">' +
                '<span class="hf-note-label">' + esc(n.label) + '</span>' +
                /* a note without a sticker yet carries the label alone */
                (n.icon ? '<span class="hf-note-icon">' +
                  '<img src="' + url(n.icon.src) + '" width="' + n.icon.w + '" height="' + n.icon.h +
                  '" alt="" aria-hidden="true" decoding="async">' +
                '</span>' : '') +
              '</span>' +
            '</button>';
          }).join('') +
        '</div>' +
        '<div class="hf-front">' +
          '<button class="hf-go" type="button" aria-label="Go to the projects">' +
            '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v13M6 13l6 6 6-6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
          '</button>' +
        '</div>' +
      '</div>' +
    '</div>';

  var heroFolder = document.createElement('div');
  heroFolder.className = 'hero-folder';
  heroFolder.innerHTML = heroHTML;
  document.getElementById('heroStage').appendChild(heroFolder);

  /* ---------- 2. Project folders --------------------------------- */
  function folderHTML(p) {
    var g = GRAD[p.bucket];
    return '' +
      '<div class="folder-3d" style="--g1:' + g[0] + ';--g2:' + g[1] + '">' +
        '<span class="fd-tab"></span>' +
        '<div class="fd-body">' +
          '<div class="fd-papers">' +
            '<span class="fd-sheet s1" aria-hidden="true"></span>' +
            '<span class="fd-sheet s2" aria-hidden="true"></span>' +
            '<figure class="fd-shot">' +
              '<img src="' + url(p.cover) + '" alt="' + esc(p.title) + '" loading="lazy" decoding="async">' +
              (p.video ? '<span class="fd-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg></span>' : '') +
            '</figure>' +
          '</div>' +
          '<div class="fd-front">' +
            '<span class="fd-go" aria-hidden="true">' +
              '<svg viewBox="0 0 24 24"><path d="M8 16L16 8M9 8h7v7" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
            '</span>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="folder-meta">' +
        '<div><h3>' + esc(p.title) + '</h3><p>' + esc(p.category) + '</p></div>' +
        '<span class="fm-year">' + esc(p.year) + '</span>' +
      '</div>';
  }

  var grid = document.getElementById('folderGrid');
  PROJECTS.forEach(function (p, i) {
    var card = document.createElement('article');
    card.className = 'folder-card reveal';
    card.dataset.index = i;
    card.dataset.bucket = p.bucket;
    card.tabIndex = 0;
    card.setAttribute('role', 'button');
    card.setAttribute('aria-label', 'Open project: ' + p.title);
    card.style.transitionDelay = (i % 3) * 0.09 + 's';
    card.innerHTML = folderHTML(p);
    grid.appendChild(card);
  });

  /* three shapes of mark: an official glyph tinted by CSS, an app icon that
     is its own tile, or a letter where no icon exists. */
  document.getElementById('toolRow').innerHTML = K.TOOLS.map(function (t) {
    var mark;
    if (t.glyph) mark = '<span class="tool-mark is-glyph" aria-hidden="true"' +
      ' style="--glyph:url(' + url(t.glyph) + ');--brand:' + t.color + '"></span>';
    else if (t.icon) mark = '<img class="tool-mark is-icon" src="' + url(t.icon) +
      '" width="96" height="96" alt="" aria-hidden="true">';
    else mark = '<span class="tool-mark" aria-hidden="true">' + esc(t.mark) + '</span>';
    return '<li>' + mark + '<span class="tool-name">' + esc(t.name) + '</span></li>';
  }).join('');

  /* ---------- 3. Filtering ---------------------------------------- */
  /* There are no chips: the notes in the hero folder are the filter. */
  var emptyNote = document.getElementById('emptyNote');

  function applyFilter(bucket) {
    var shown = 0;
    document.querySelectorAll('.folder-grid .folder-card').forEach(function (c) {
      var on = bucket === 'all' || c.dataset.bucket === bucket;
      c.classList.toggle('is-filtered', !on);
      if (on) shown++;
    });
    emptyNote.hidden = shown > 0;
  }

  function goToWorks(bucket) {
    applyFilter(bucket);
    document.getElementById('works').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  }

  applyFilter('all');
  heroFolder.addEventListener('click', function (e) {
    var note = e.target.closest('.hf-note');
    if (note) {
      if (reduce) { goToWorks(note.dataset.bucket); return; }
      note.classList.add('is-out');
      setTimeout(function () { goToWorks(note.dataset.bucket); }, 360);
      setTimeout(function () { note.classList.remove('is-out'); }, 1000);
      return;
    }
    if (e.target.closest('.hf-go')) goToWorks('all');
  });

  /* ---------- 3b. Pulling a note out of the pocket ---------------- */
  /* Each note is driven by how near the cursor is to it, so a note starts
     rising before the pointer is on it, and the others edge aside. */
  var noteEls = [].slice.call(heroFolder.querySelectorAll('.hf-note'));
  var noteState = noteEls.map(function () { return { lift: 0, shift: 0, tx: 0, ty: 0, want: 0, wx: 0, wy: 0, ws: 0 }; });
  var MAX_LIFT = 0.46;      /* of the note's own height */

  function clearNotes() {
    noteState.forEach(function (st) { st.want = 0; st.ws = 0; st.wx = 0; st.wy = 0; });
  }

  if (!reduce) {
    heroFolder.addEventListener('pointermove', function (ev) {
      var near = -1, bestD = 1e9;
      noteEls.forEach(function (el, i) {
        var r = el.getBoundingClientRect();
        var cx = r.left + r.width / 2;
        var d = Math.abs(ev.clientX - cx) / r.width;          /* in note widths */
        var vertical = ev.clientY > r.top - r.height * 0.7 && ev.clientY < r.bottom + r.height * 0.9;
        if (!vertical) d += 2;
        if (d < bestD) { bestD = d; near = i; }
      });

      noteState.forEach(function (st, i) {
        if (i === near && bestD < 1.15) {
          var p = 1 - bestD / 1.15;                            /* 0 .. 1 */
          st.want = p;
          var r = noteEls[i].getBoundingClientRect();
          st.wx = ((ev.clientX - (r.left + r.width / 2)) / r.width) * 9 * p;
          st.wy = ((ev.clientY - (r.top + r.height / 2)) / r.height) * -7 * p;
          st.ws = 0;
        } else {
          st.want = 0; st.wx = 0; st.wy = 0;
          st.ws = near < 0 ? 0 : (i < near ? -1 : 1) * Math.max(0, 1 - bestD) * 13;
        }
      });
    });
    heroFolder.addEventListener('pointerleave', clearNotes);

    noteEls.forEach(function (el, i) {
      el.addEventListener('focus', function () { clearNotes(); noteState[i].want = 1; });
      el.addEventListener('blur', clearNotes);
    });

    (function pull() {
      for (var i = 0; i < noteEls.length; i++) {
        var st = noteState[i], el = noteEls[i];
        st.lift += (st.want - st.lift) * 0.14;
        st.shift += (st.ws - st.shift) * 0.14;
        st.tx += (st.wx - st.tx) * 0.16;
        st.ty += (st.wy - st.ty) * 0.16;
        if (st.lift > 0.002 || st.shift !== 0) {
          el.style.setProperty('--pull', (st.lift * MAX_LIFT * 100).toFixed(2) + '%');
          el.style.setProperty('--shift', st.shift.toFixed(2) + 'px');
          el.style.setProperty('--sc', (1 + st.lift * 0.09).toFixed(3));
          el.style.setProperty('--rot', (1 - st.lift * 0.82).toFixed(3));
          el.style.setProperty('--ry', st.tx.toFixed(2) + 'deg');
          el.style.setProperty('--rx', st.ty.toFixed(2) + 'deg');
          el.style.setProperty('--shade', st.lift.toFixed(3));
        }
      }
      requestAnimationFrame(pull);
    })();
  }

  /* ---------- 4. Reveals ----------------------------------------- */
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.classList.add('is-in');
      if (e.target.classList.contains('folder-card') && !reduce) e.target.classList.add('is-float');
      io.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });
  document.querySelectorAll('.reveal').forEach(function (el) { io.observe(el); });

  /* ---------- 5. Pointer parallax -------------------------------- */
  var tilts = [];
  function registerTilt(card, inner, strength) {
    var state = { inner: inner, tx: 0, ty: 0, cx: 0, cy: 0, s: strength };
    tilts.push(state);
    card.addEventListener('pointermove', function (ev) {
      var r = card.getBoundingClientRect();
      state.tx = ((ev.clientX - r.left) / r.width - 0.5) * 2;
      state.ty = ((ev.clientY - r.top) / r.height - 0.5) * 2;
    });
    card.addEventListener('pointerleave', function () { state.tx = 0; state.ty = 0; });
  }
  if (fine && !reduce) {
    document.querySelectorAll('.folder-grid .folder-card').forEach(function (c) {
      registerTilt(c, c.querySelector('.folder-3d'), 9);
    });
    var hero = document.getElementById('hero');
    registerTilt(hero, heroFolder.querySelector('.hf-3d'), 7);

    (function loop() {
      for (var i = 0; i < tilts.length; i++) {
        var t = tilts[i];
        t.cx += (t.tx - t.cx) * 0.085;
        t.cy += (t.ty - t.cy) * 0.085;
        t.inner.style.setProperty('--ry', (t.cx * t.s).toFixed(2) + 'deg');
        t.inner.style.setProperty('--rx', (-t.cy * t.s * 0.7).toFixed(2) + 'deg');
      }
      requestAnimationFrame(loop);
    })();
  }

  /* ---------- 6. Cursor ------------------------------------------ */
  if (fine && !reduce) {
    var cur = document.querySelector('.cursor');
    var px = window.innerWidth / 2, py = window.innerHeight / 2, mx = px, my = py;
    document.addEventListener('pointermove', function (e) {
      mx = e.clientX; my = e.clientY; cur.classList.add('is-on');
    });
    (function ride() {
      px += (mx - px) * 0.18; py += (my - py) * 0.18;
      cur.style.transform = 'translate(' + px.toFixed(1) + 'px,' + py.toFixed(1) + 'px)';
      requestAnimationFrame(ride);
    })();
    document.addEventListener('pointerover', function (e) {
      var hit = e.target.closest('.folder-grid .folder-card, a, button, .chip');
      cur.classList.toggle('is-big', !!hit);
    });
  }

  /* ---------- 7. Nav state --------------------------------------- */
  var nav = document.querySelector('.nav');
  var onScroll = function () { nav.classList.toggle('is-stuck', window.scrollY > 40); };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- 8. The project sheet ------------------------------- */
  var sheet = document.getElementById('sheet');
  var panel = document.getElementById('sheetPanel');
  var count = document.getElementById('sheetCount');
  var current = -1, lastFocus = null;

  /* Every piece of media carries its own width and height, so the browser
     reserves the right box and nothing is ever stretched to fit. */
  function shot(m, alt) {
    return '<img src="' + url(m.src) + '" width="' + m.w + '" height="' + m.h + '"' +
      ' alt="' + esc(alt) + '" loading="lazy" decoding="async">';
  }
  /* The main film carries its own controls. A process clip is a preview:
     too small for a control bar, so it runs on hover and on tap instead. */
  function film(m, asPreview) {
    return '<video playsinline preload="metadata"' +
      (asPreview ? ' muted loop' : ' controls') +
      ' width="' + m.w + '" height="' + m.h + '" poster="' + url(m.poster) + '">' +
      '<source src="' + url(m.src) + '" type="video/mp4"></video>';
  }

  function stageHTML(p) {
    if (p.compare) {
      var c = p.compare;
      return '<div class="sp-compare" style="--ar:' + (c.before.w / c.before.h).toFixed(4) + '">' +
        ['before', 'after'].map(function (k) {
          return '<figure class="sp-side is-' + k + '">' +
            shot(c[k], p.title + ' \u2014 ' + c[k].label) +
            '<figcaption><span class="sp-step">' + (k === 'before' ? '01' : '02') + '</span>' +
            esc(c[k].label) + '</figcaption></figure>';
        }).join('') +
      '</div>';
    }
    if (p.video) return '<div class="sp-film">' + film(p.video) + '</div>';
    return '<div class="sp-still">' + shot(p.full, p.title) + '</div>';
  }

  function stripHTML(title, note, items, body) {
    return '<section class="sp-strip-block">' +
      '<h5>' + esc(title) + '</h5>' +
      (note ? '<p class="sp-strip-note">' + esc(note) + '</p>' : '') +
      '<div class="sp-strip" style="--n:' + items.length + '">' +
        items.map(function (c, n) {
          return '<figure class="sp-cell">' + body(c) +
            '<figcaption><span class="sp-step">' + ('0' + (n + 1)).slice(-2) + '</span>' +
            esc(c.label) + '</figcaption></figure>';
        }).join('') +
      '</div>' +
    '</section>';
  }

  function extrasHTML(p) {
    var out = '';
    if (p.clips) out += stripHTML(p.clipsTitle || 'Process', p.clipsNote, p.clips,
      function (c) { return '<span class="sp-clip">' + film(c, true) + '</span>'; });
    if (p.frames) out += stripHTML(p.framesTitle || 'Process', p.framesNote, p.frames,
      function (c) { return shot(c, c.label); });
    return out;
  }

  function toolsHTML(p) {
    return '<ul class="sp-tools">' + p.tools.map(function (t) {
      return '<li>' + esc(t) + '</li>';
    }).join('') + '</ul>';
  }

  function render(i) {
    var p = PROJECTS[i];
    panel.innerHTML = '' +
      '<header class="sp-hero">' +
        '<div class="sp-kicker"><span>' + esc(p.category) + '</span><span>' + esc(p.year) + '</span><span>' + esc(p.tag) + '</span></div>' +
        '<h2 class="sp-title">' + esc(p.title) + '</h2>' +
        '<p class="sp-blurb">' + esc(p.blurb) + '</p>' +
      '</header>' +
      '<div class="sp-stage">' + stageHTML(p) + '</div>' +
      extrasHTML(p) +
      '<div class="sp-notes">' +
        '<section class="sp-wide"><h5>About</h5><p>' + esc(p.about) + '</p></section>' +
        '<section><h5>Tools</h5>' + toolsHTML(p) + '</section>' +
        '<section><h5>Process</h5><p>' + esc(p.process) + '</p></section>' +
      '</div>';
    panel.scrollTop = 0;
    count.textContent = (i + 1) + ' / ' + PROJECTS.length;
    current = i;
  }

  function open(i, card) {
    lastFocus = card || document.activeElement;
    var go = function () {
      render(i);
      sheet.classList.add('is-open');
      sheet.setAttribute('aria-hidden', 'false');
      document.body.classList.add('is-locked');
      document.getElementById('sheetClose').focus();
    };
    if (card && !reduce) {
      card.classList.add('is-opening');           /* the folder opens first */
      setTimeout(function () { card.classList.remove('is-opening'); }, 1100);
      setTimeout(go, 430);
    } else { go(); }
  }

  function close() {
    panel.querySelectorAll('video').forEach(function (v) { v.pause(); });
    sheet.classList.remove('is-open');
    sheet.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('is-locked');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function step(d) {
    var next = (current + d + PROJECTS.length) % PROJECTS.length;
    panel.style.opacity = '0';
    setTimeout(function () { render(next); panel.style.opacity = ''; }, reduce ? 0 : 220);
  }

  grid.addEventListener('click', function (e) {
    var card = e.target.closest('.folder-card');
    if (card) open(+card.dataset.index, card);
  });
  grid.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    var card = e.target.closest('.folder-card');
    if (card) { e.preventDefault(); open(+card.dataset.index, card); }
  });

  document.getElementById('sheetClose').addEventListener('click', close);
  sheet.querySelector('.sheet-scrim').addEventListener('click', close);
  document.getElementById('sheetPrev').addEventListener('click', function () { step(-1); });
  document.getElementById('sheetNext').addEventListener('click', function () { step(1); });
  document.addEventListener('keydown', function (e) {
    if (!sheet.classList.contains('is-open')) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowRight') step(1);
    else if (e.key === 'ArrowLeft') step(-1);
  });

})();
