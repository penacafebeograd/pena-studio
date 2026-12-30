(function () {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var COLORS = [
    'pink', 'blue', 'paper', 'green', 'orange', 'paper',
    'pink', 'green', 'blue', 'orange', 'pink', 'paper', 'blue'
  ];
  var INTRO_MARKS = ['P', '✳', 'E', 'N', 'A', '01', '+', '02', 'S', '03', '•', '×', '!'];
  var COL_GROUPS = [
    [0, 1],
    [2, 3, 4],
    [5, 6],
    [7, 8, 9],
    [10, 11, 12]
  ];
  var AREAS = [
    'name', 'face', 'craft', 'tape', 'wave', 'work',
    'skate', 'stack', 'notes', 'git', 'years', 'off', 'hello'
  ];
  var PORTRAIT_MQ = window.matchMedia('(max-aspect-ratio: 11/10)');
  var REDUCED_MQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  var COL_GAP = 32;

  var data = window.PORTFOLIO_DATA;
  var wallEl;
  var spreadEl;
  var homeTiles = [];

  /* Spread state */
  var selectedIndex = null;
  var currentTopic = null;
  var isTransitioning = false;
  var currentLayoutMode = null;
  var pageIndex = 0;
  var pageCount = 1;

  /* Intro cover state */
  var introCleanup = null;

  function prefersReducedMotion() {
    return REDUCED_MQ.matches;
  }

  function isPortrait() {
    return PORTRAIT_MQ.matches;
  }

  function configuredEmail() {
    return (data && data.profile && data.profile.contactEmail || '').trim();
  }

  function getStory(topicKey) {
    return data.stories[topicKey] || data.stories.intro;
  }

  /* ---- Decorative rhythmic SVG graphic ---- */
  function drawWaveform(svg, f) {
    svg.setAttribute('viewBox', '0 0 240 78');
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    var frag = document.createDocumentFragment();
    for (var i = 0; i < 48; i++) {
      var u = i / 47;
      var h = 8 + 64 * Math.abs(Math.sin(u * f * Math.PI) * Math.cos(u * Math.PI * 1.25));
      var x = 5.0 * i;
      var y = 39 - h / 2;
      var rect = document.createElementNS(SVG_NS, 'rect');
      rect.setAttribute('x', x.toFixed(2));
      rect.setAttribute('y', y.toFixed(2));
      rect.setAttribute('width', '3');
      rect.setAttribute('height', h.toFixed(2));
      rect.setAttribute('fill', 'currentColor');
      frag.appendChild(rect);
    }
    svg.appendChild(frag);
  }

  /* ---- Live Belgrade clock ---- */
  function startClock() {
    var clockEl = document.getElementById('studio-clock');
    if (!clockEl) return;
    var tz = (data && data.profile && data.profile.timeZone) || 'Europe/Belgrade';
    var fmt;
    try {
      fmt = new Intl.DateTimeFormat('en-GB', {
        timeZone: tz,
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      });
    } catch (e) {
      fmt = new Intl.DateTimeFormat('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      });
    }
    function tick() {
      var str = fmt.format(new Date());
      clockEl.textContent = str;
      clockEl.setAttribute('datetime', str);
    }
    tick();
    window.setInterval(tick, 10000);
  }

  /* ---- Sync editable profile fields to home intro tile ---- */
  function syncProfileToHome() {
    if (!data || !data.profile) return;
    var introTile = homeTiles[0];
    if (!introTile) return;
    var locSpan = introTile.querySelector('.meta > span');
    if (locSpan && data.profile.location) {
      locSpan.textContent = data.profile.location;
    }
    var bigEl = introTile.querySelector('.intro-big');
    if (bigEl && data.profile.firstName && data.profile.lastName) {
      bigEl.textContent = '';
      bigEl.appendChild(document.createTextNode(data.profile.firstName));
      bigEl.appendChild(document.createElement('br'));
      bigEl.appendChild(document.createTextNode(data.profile.lastName));
      var burst = document.createElement('span');
      burst.className = 'burst';
      burst.setAttribute('aria-hidden', 'true');
      bigEl.appendChild(burst);
    }
  }

  /* ---- Intro cascade ---- */
  function runIntroIfFresh() {
    if (prefersReducedMotion()) return;
    var seen = false;
    try {
      seen = window.sessionStorage.getItem('penaPrinted') === '1';
      window.sessionStorage.setItem('penaPrinted', '1');
    } catch (e) {
      seen = false;
    }
    if (seen) return;

    var cover = document.createElement('div');
    cover.className = 'intro-cover grid-layer';
    cover.setAttribute('aria-hidden', 'true');

    var maskEls = new Array(13);
    COL_GROUPS.forEach(function (indices, cIdx) {
      var col = document.createElement('div');
      col.className = 'col col-' + (cIdx + 1);
      indices.forEach(function (i) {
        var mask = document.createElement('div');
        var color = COLORS[(3 * i + 4) % 13];
        mask.className = 'mask tile--' + color;
        mask.setAttribute('data-area', AREAS[i]);
        var mark = document.createElement('span');
        mark.className = 'mask-mark';
        mark.textContent = INTRO_MARKS[i];
        mask.appendChild(mark);
        col.appendChild(mask);
        maskEls[i] = mask;
      });
      cover.appendChild(col);
    });

    document.body.insertBefore(cover, document.querySelector('.grain'));

    var vw = window.innerWidth || 1;
    var vh = window.innerHeight || 1;
    var order = homeTiles.map(function (el, i) {
      var r = el.getBoundingClientRect();
      return { i: i, score: r.left / vw + 0.65 * (r.top / vh) };
    });
    order.sort(function (a, b) {
      return a.score - b.score || a.i - b.i;
    });

    var anims = [];
    order.forEach(function (entry, j) {
      var i = entry.i;
      var delay = 120 + 62 * j;
      var axis = i % 2 === 0 ? 'Y' : 'X';
      var a1 = maskEls[i].animate(
        [
          { transform: 'perspective(1100px) rotate' + axis + '(0deg)' },
          { transform: 'perspective(1100px) rotate' + axis + '(90deg)' }
        ],
        { delay: delay, duration: 190, easing: 'ease-in', fill: 'both' }
      );
      var a2 = homeTiles[i].animate(
        [
          { transform: 'perspective(1100px) rotate' + axis + '(-90deg)' },
          { transform: 'perspective(1100px) rotate' + axis + '(0deg)' }
        ],
        {
          delay: delay + 190,
          duration: 340,
          easing: 'cubic-bezier(0.14, 0.82, 0.25, 1)',
          fill: 'backwards'
        }
      );
      anims.push(a1, a2);
    });

    var cleaned = false;
    function finishIntro() {
      if (cleaned) return;
      cleaned = true;
      window.removeEventListener('keydown', onInterrupt, true);
      window.removeEventListener('pointerdown', onInterrupt, true);
      window.removeEventListener('resize', onInterrupt, true);
      anims.forEach(function (a) {
        try { a.cancel(); } catch (e) {}
      });
      homeTiles.forEach(function (t) {
        t.style.transform = '';
      });
      if (cover.parentNode) cover.parentNode.removeChild(cover);
      introCleanup = null;
    }

    function onInterrupt() {
      finishIntro();
    }

    introCleanup = finishIntro;
    window.addEventListener('keydown', onInterrupt, true);
    window.addEventListener('pointerdown', onInterrupt, true);
    window.addEventListener('resize', onInterrupt, true);

    Promise.all(
      anims.map(function (a) {
        return a.finished.catch(function () {});
      })
    ).then(finishIntro);
  }

  /* ---- Layout placement calculation ---- */
  function getPlacement(s, portrait) {
    var cols = s <= 1 ? '2-3' : s <= 4 ? '4-5' : '1-2';
    var sheet;
    var reserved;
    if (portrait) {
      if (s === 7) {
        sheet = 'top3';
        reserved = [0, 1, 9, 10];
      } else if (s === 3 || s === 4 || s === 6 || s === 8 || s === 11 || s === 12) {
        sheet = 'top4';
        reserved = [0, 1, 2, 5, 9, 10];
      } else {
        sheet = 'bot3';
        reserved = [3, 4, 6, 8, 11, 12];
      }
    } else {
      sheet = s === 7 ? 'top3' : (s === 3 || s === 4 || s === 6 || s === 8 || s === 11 || s === 12) ? 'top4' : 'bot3';
      if (s <= 1) {
        reserved = [2, 3, 4, 5, 6];
      } else if (s <= 4) {
        reserved = [7, 8, 9, 10, 11, 12];
      } else {
        reserved = [0, 1, 2, 3, 4];
      }
    }
    return { cols: cols, sheet: sheet, reserved: new Set(reserved) };
  }

  /* ---- Build a single supporting block inside a back cell ---- */
  function renderBlock(cell, block, ctxRefs) {
    if (!block) return;

    if (block.type === 'title') {
      var h2 = document.createElement('h2');
      h2.className = 'back-title fit-text';
      h2.textContent = block.text;
      cell.appendChild(h2);
      return;
    }

    if (block.type === 'fact') {
      var p = document.createElement('div');
      p.className = 'back-fact fit-text';
      p.textContent = block.text;
      cell.appendChild(p);
      return;
    }

    if (block.type === 'photo') {
      var img = document.createElement('img');
      img.src = block.src;
      img.alt = block.alt || '';
      img.referrerPolicy = 'no-referrer';
      cell.appendChild(img);
      return;
    }

    if (block.type === 'topic') {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pill';
      btn.textContent = block.label;
      btn.addEventListener('click', function () {
        switchTopic(block.to);
      });
      cell.appendChild(btn);
      return;
    }

    if (block.type === 'external') {
      var a = document.createElement('a');
      a.className = 'ext';
      a.href = block.href;
      if (/^https?:/.test(block.href)) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
      a.textContent = block.label;
      cell.appendChild(a);
      return;
    }

    if (block.type === 'wave') {
      var svg = document.createElementNS(SVG_NS, 'svg');
      svg.setAttribute('class', 'back-svg');
      svg.setAttribute('aria-hidden', 'true');
      drawWaveform(svg, block.f || 4);
      cell.appendChild(svg);
      return;
    }

    if (block.type === 'meter') {
      var m = document.createElement('div');
      m.className = 'meter';
      var num = document.createElement('div');
      num.className = 'meter-num';
      num.textContent = block.value + '%';
      var lbl = document.createElement('div');
      lbl.className = 'meter-label';
      lbl.textContent = block.label;
      var track = document.createElement('div');
      track.className = 'meter-track';
      var fill = document.createElement('div');
      fill.className = 'meter-fill';
      fill.style.width = block.value + '%';
      track.appendChild(fill);
      m.appendChild(num);
      m.appendChild(lbl);
      m.appendChild(track);
      cell.appendChild(m);
      return;
    }

  }

  function buildSpreadDOM(s, topicKey, openedByKey) {
    var portrait = isPortrait();
    currentLayoutMode = portrait ? 'portrait' : 'wide';
    var placement = getPlacement(s, portrait);
    var story = getStory(topicKey);
    var titleBlock = story.blocks[0];
    var titleText = titleBlock && titleBlock.text ? titleBlock.text : topicKey;

    spreadEl.innerHTML = '';
    spreadEl.setAttribute('data-cols', placement.cols);
    spreadEl.setAttribute('data-sheet', placement.sheet);
    spreadEl.setAttribute('aria-label', titleText);

    var ctxRefs = {};

    var backCells = new Array(13);
    var closeBtn = null;
    var blockCursor = 0;

    COL_GROUPS.forEach(function (indices, cIdx) {
      var col = document.createElement('div');
      col.className = 'col col-' + (cIdx + 1);
      indices.forEach(function (j) {
        var cell = document.createElement('div');
        cell.setAttribute('data-i', String(j));
        cell.setAttribute('data-area', AREAS[j]);

        if (j === s) {
          cell.className = 'back back--selected';
          closeBtn = document.createElement('button');
          closeBtn.type = 'button';
          closeBtn.className = 'pill' + (openedByKey ? ' is-key-focus' : '');
          closeBtn.setAttribute('aria-label', 'Close and return to portfolio');
          var xSpan = document.createElement('span');
          xSpan.className = 'close-x';
          xSpan.setAttribute('aria-hidden', 'true');
          xSpan.textContent = '×';
          closeBtn.appendChild(xSpan);
          closeBtn.appendChild(document.createTextNode('Close'));
          closeBtn.addEventListener('blur', function () {
            closeBtn.classList.remove('is-key-focus');
          });
          closeBtn.addEventListener('click', closeSpread);
          cell.appendChild(closeBtn);
        } else if (placement.reserved.has(j)) {
          cell.className = 'back back--blank';
          cell.setAttribute('aria-hidden', 'true');
        } else {
          var color = COLORS[(j + 2 * s) % 13];
          cell.className = 'back back--' + color;
          var block = story.blocks[blockCursor];
          blockCursor += 1;
          renderBlock(cell, block, ctxRefs);
        }

        col.appendChild(cell);
        backCells[j] = cell;
      });
      spreadEl.appendChild(col);
    });

    /* Reading sheet */
    var sheet = document.createElement('article');
    sheet.className = 'sheet';
    sheet.setAttribute('aria-label', titleText);

    var inner = document.createElement('div');
    inner.className = 'sheet-inner';

    var prose = document.createElement('div');
    prose.className = 'prose';
    story.article.forEach(function (para) {
      var p = document.createElement('p');
      var pipeIdx = para.indexOf('|');
      if (pipeIdx !== -1) {
        var strong = document.createElement('strong');
        strong.className = 'subhead';
        strong.textContent = para.slice(0, pipeIdx);
        p.appendChild(strong);
        p.appendChild(document.createTextNode(para.slice(pipeIdx + 1)));
      } else {
        p.textContent = para;
      }
      prose.appendChild(p);
    });

    prose.addEventListener(
      'wheel',
      function (e) {
        e.preventDefault();
      },
      { passive: false }
    );
    prose.addEventListener('scroll', function () {
      var expected = pageIndex * (prose.clientWidth + COL_GAP);
      if (Math.abs(prose.scrollLeft - expected) > 1) {
        prose.scrollLeft = expected;
      }
    });

    var pager = document.createElement('div');
    pager.className = 'pager';
    pager.hidden = true;

    var backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.className = 'pager-btn';
    backBtn.textContent = 'Back';

    var countEl = document.createElement('span');
    countEl.className = 'pager-count';
    countEl.setAttribute('aria-live', 'polite');
    countEl.textContent = '1 / 1';

    var nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'pager-btn';
    nextBtn.textContent = 'Next';

    backBtn.addEventListener('click', function () {
      goPage(pageIndex - 1, backBtn, nextBtn);
    });
    nextBtn.addEventListener('click', function () {
      goPage(pageIndex + 1, nextBtn, backBtn);
    });

    pager.appendChild(backBtn);
    pager.appendChild(countEl);
    pager.appendChild(nextBtn);

    inner.appendChild(prose);
    inner.appendChild(pager);
    if (story.actions && story.actions.length) {
      var actions = document.createElement('nav');
      actions.className = 'story-actions' + (story.actions.length > 3 ? ' story-actions--grid' : '');
      actions.setAttribute('aria-label', 'Project links');
      story.actions.forEach(function (item) {
        var link = document.createElement('a');
        link.href = item.href; link.textContent = item.label;
        link.className = 'story-action';
        actions.appendChild(link);
      });
      inner.appendChild(actions);
    }
    sheet.appendChild(inner);
    spreadEl.appendChild(sheet);

    return {
      backCells: backCells,
      sheet: sheet,
      closeBtn: closeBtn,
      prose: prose,
      pager: pager,
      backBtn: backBtn,
      nextBtn: nextBtn,
      countEl: countEl
    };
  }

  /* ---- Binary-search text fitting for titles & short fact cells ---- */
  function fitShortLabels() {
    var nodes = Array.prototype.slice.call(spreadEl.querySelectorAll('.fit-text'));
    if (!nodes.length) return;

    var items = [];
    for (var idx = 0; idx < nodes.length; idx++) {
      var el = nodes[idx];
      var parent = el.parentElement;
      if (!parent || parent.clientHeight === 0 || parent.clientWidth === 0) continue;
      items.push({
        el: el,
        lo: 6,
        hi: Math.min(148, parent.clientHeight * 0.72),
        maxH: parent.clientHeight * 0.92
      });
    }
    if (!items.length) return;

    for (var step = 0; step < 9; step++) {
      for (var w = 0; w < items.length; w++) {
        var mid = (items[w].lo + items[w].hi) / 2;
        items[w].mid = mid;
        items[w].el.style.fontSize = mid + 'px';
      }
      for (var r = 0; r < items.length; r++) {
        var it = items[r];
        var fits =
          it.el.scrollWidth <= it.el.clientWidth &&
          it.el.scrollHeight <= it.maxH;
        if (fits) {
          it.lo = it.mid;
        } else {
          it.hi = it.mid;
        }
      }
    }

    for (var f = 0; f < items.length; f++) {
      var finalSize = Math.floor(items[f].lo * 0.98 * 10) / 10;
      items[f].el.style.fontSize = finalSize + 'px';
    }
  }

  /* ---- Pagination measurement ---- */
  function paginateArticle() {
    var prose = spreadEl.querySelector('.prose');
    var pager = spreadEl.querySelector('.pager');
    if (!prose || !pager) return;
    var backBtn = pager.children[0];
    var countEl = pager.children[1];
    var nextBtn = pager.children[2];

    pager.hidden = true;
    prose.scrollLeft = 0;

    if (prose.scrollWidth > prose.clientWidth + 2) {
      pager.hidden = false;
    }

    var cw = prose.clientWidth;
    var sw = prose.scrollWidth;
    if (cw > 0) {
      pageCount = Math.max(1, Math.round((sw + COL_GAP) / (cw + COL_GAP)));
    } else {
      pageCount = 1;
    }

    if (pageCount <= 1) {
      pager.hidden = true;
      pageIndex = 0;
      prose.scrollLeft = 0;
      return;
    }

    pager.hidden = false;
    pageIndex = Math.max(0, Math.min(pageIndex, pageCount - 1));
    prose.scrollLeft = pageIndex * (prose.clientWidth + COL_GAP);
    countEl.textContent = (pageIndex + 1) + ' / ' + pageCount;
    backBtn.disabled = pageIndex === 0;
    nextBtn.disabled = pageIndex >= pageCount - 1;
  }

  function goPage(nextIdx, pressedBtn, otherBtn) {
    var prose = spreadEl.querySelector('.prose');
    var pager = spreadEl.querySelector('.pager');
    if (!prose || !pager || pager.hidden) return;
    var clamped = Math.max(0, Math.min(nextIdx, pageCount - 1));
    if (clamped === pageIndex) return;
    pageIndex = clamped;
    prose.scrollLeft = pageIndex * (prose.clientWidth + COL_GAP);
    var backBtn = pager.children[0];
    var countEl = pager.children[1];
    var nextBtn = pager.children[2];
    countEl.textContent = (pageIndex + 1) + ' / ' + pageCount;
    backBtn.disabled = pageIndex === 0;
    nextBtn.disabled = pageIndex >= pageCount - 1;
    if (pressedBtn && pressedBtn.disabled && otherBtn) {
      otherBtn.focus({ preventScroll: true });
    }
  }

  /* ---- Open spread from home ---- */
  function openSpread(s, topicKey, openedByKey) {
    if (isTransitioning || selectedIndex !== null) return;
    if (introCleanup) introCleanup();

    selectedIndex = s;
    currentTopic = topicKey;
    pageIndex = 0;

    var vw = window.innerWidth || 1;
    var vh = window.innerHeight || 1;
    var rects = homeTiles.map(function (t) {
      return t.getBoundingClientRect();
    });

    wallEl.inert = true;
    wallEl.setAttribute('aria-hidden', 'true');

    var built = buildSpreadDOM(s, topicKey, openedByKey);
    spreadEl.hidden = false;

    fitShortLabels();
    paginateArticle();

    if (built.closeBtn) {
      built.closeBtn.focus({ preventScroll: true });
    }

    if (prefersReducedMotion()) {
      wallEl.classList.add('wall--covered');
      return;
    }

    isTransitioning = true;
    var xs = rects[s].left;
    var ys = rects[s].top;
    var anims = [];

    for (var i = 0; i < 13; i++) {
      var delay = 290 * Math.hypot((rects[i].left - xs) / vw, (rects[i].top - ys) / vh);
      var dir = i < s ? -1 : 1;
      var outAnim = homeTiles[i].animate(
        [
          { transform: 'perspective(1100px) rotateY(0deg)' },
          { transform: 'perspective(1100px) rotateY(' + (dir * 90) + 'deg)' }
        ],
        { delay: delay, duration: 185, easing: 'ease-in', fill: 'both' }
      );
      var inAnim = built.backCells[i].animate(
        [
          { transform: 'perspective(1100px) rotateY(' + (-dir * 90) + 'deg)' },
          { transform: 'perspective(1100px) rotateY(0deg)' }
        ],
        {
          delay: delay + 185,
          duration: 270,
          easing: 'cubic-bezier(0.16, 0.72, 0.32, 1)',
          fill: 'backwards'
        }
      );
      anims.push(outAnim, inAnim);
    }

    var sheetAnim = built.sheet.animate(
      [{ opacity: 0 }, { opacity: 1 }],
      { delay: 380, duration: 270, easing: 'ease-out', fill: 'backwards' }
    );
    anims.push(sheetAnim);

    Promise.all(
      anims.map(function (a) {
        return a.finished.catch(function () {});
      })
    ).then(function () {
      wallEl.classList.add('wall--covered');
      anims.forEach(function (a) {
        try { a.cancel(); } catch (e) {}
      });
      isTransitioning = false;
    });
  }

  /* ---- Switch topic inside open spread ---- */
  function switchTopic(nextTopic) {
    if (isTransitioning || selectedIndex === null) return;
    currentTopic = nextTopic;
    pageIndex = 0;

    var built = buildSpreadDOM(selectedIndex, nextTopic, false);
    fitShortLabels();
    paginateArticle();

    if (built.closeBtn) {
      built.closeBtn.focus({ preventScroll: true });
    }

    if (prefersReducedMotion()) return;

    isTransitioning = true;
    var anims = [];
    anims.push(
      built.sheet.animate(
        [{ opacity: 0 }, { opacity: 1 }],
        { duration: 300, easing: 'ease-out', fill: 'backwards' }
      )
    );

    var staggerIdx = 0;
    for (var i = 0; i < 13; i++) {
      if (i === selectedIndex) continue;
      anims.push(
        built.backCells[i].animate(
          [
            { transform: 'perspective(1000px) rotateX(85deg)' },
            { transform: 'perspective(1000px) rotateX(0deg)' }
          ],
          {
            delay: staggerIdx * 12,
            duration: 340,
            easing: 'ease-out',
            fill: 'backwards'
          }
        )
      );
      staggerIdx += 1;
    }

    Promise.all(
      anims.map(function (a) {
        return a.finished.catch(function () {});
      })
    ).then(function () {
      anims.forEach(function (a) {
        try { a.cancel(); } catch (e) {}
      });
      isTransitioning = false;
    });
  }

  /* ---- Close spread back to home poster ---- */
  function closeSpread() {
    if (isTransitioning || selectedIndex === null) return;

    var s = selectedIndex;
    wallEl.classList.remove('wall--covered');

    function finishClose() {
      spreadEl.hidden = true;
      spreadEl.innerHTML = '';
      spreadEl.removeAttribute('data-cols');
      spreadEl.removeAttribute('data-sheet');
      spreadEl.removeAttribute('aria-label');
      homeTiles.forEach(function (t) {
        t.style.transform = '';
      });
      wallEl.inert = false;
      wallEl.removeAttribute('aria-hidden');
      selectedIndex = null;
      currentTopic = null;
      currentLayoutMode = null;
      isTransitioning = false;
      if (homeTiles[s]) {
        homeTiles[s].focus({ preventScroll: true });
      }
    }

    if (prefersReducedMotion()) {
      finishClose();
      return;
    }

    isTransitioning = true;
    var vw = window.innerWidth || 1;
    var vh = window.innerHeight || 1;
    var rects = homeTiles.map(function (t) {
      return t.getBoundingClientRect();
    });
    var xs = rects[s].left;
    var ys = rects[s].top;

    var backCells = new Array(13);
    spreadEl.querySelectorAll('.back').forEach(function (el) {
      var idx = parseInt(el.getAttribute('data-i'), 10);
      backCells[idx] = el;
    });
    var sheet = spreadEl.querySelector('.sheet');
    var anims = [];

    if (sheet) {
      anims.push(
        sheet.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: 115,
          easing: 'ease-out',
          fill: 'forwards'
        })
      );
    }

    for (var i = 0; i < 13; i++) {
      var delay = 290 * Math.hypot((rects[i].left - xs) / vw, (rects[i].top - ys) / vh);
      var dir = i < s ? 1 : -1;
      if (backCells[i]) {
        anims.push(
          backCells[i].animate(
            [
              { transform: 'perspective(1100px) rotateY(0deg)' },
              { transform: 'perspective(1100px) rotateY(' + (dir * 90) + 'deg)' }
            ],
            { delay: delay, duration: 185, easing: 'ease-in', fill: 'both' }
          )
        );
      }
      anims.push(
        homeTiles[i].animate(
          [
            { transform: 'perspective(1100px) rotateY(' + (-dir * 90) + 'deg)' },
            { transform: 'perspective(1100px) rotateY(0deg)' }
          ],
          {
            delay: delay + 185,
            duration: 270,
            easing: 'cubic-bezier(0.16, 0.72, 0.32, 1)',
            fill: 'backwards'
          }
        )
      );
    }

    Promise.all(
      anims.map(function (a) {
        return a.finished.catch(function () {});
      })
    ).then(function () {
      anims.forEach(function (a) {
        try { a.cancel(); } catch (e) {}
      });
      finishClose();
    });
  }

  /* ---- Resize & orientation handling ---- */
  var resizeRaf = null;
  function handleResize() {
    if (selectedIndex === null) return;
    if (resizeRaf !== null) window.cancelAnimationFrame(resizeRaf);
    resizeRaf = window.requestAnimationFrame(function () {
      resizeRaf = null;
      if (selectedIndex === null) return;
      var nextMode = isPortrait() ? 'portrait' : 'wide';
      if (nextMode !== currentLayoutMode) {
        var wasFocusedField = null;
        if (document.activeElement && document.activeElement.name) {
          wasFocusedField = document.activeElement.name;
        }
        buildSpreadDOM(selectedIndex, currentTopic, false);
        if (wasFocusedField) {
          var fieldEl = spreadEl.querySelector('[name="' + wasFocusedField + '"]');
          if (fieldEl) fieldEl.focus({ preventScroll: true });
        }
      }
      fitShortLabels();
      paginateArticle();
    });
  }

  /* ---- Keyboard navigation inside open spread ---- */
  function handleKeydown(e) {
    if (selectedIndex === null || isTransitioning) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      closeSpread();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    var active = document.activeElement;
    if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) return;

    if (e.key === 'ArrowRight') {
      e.preventDefault();
      goPage(pageIndex + 1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goPage(pageIndex - 1);
    }
  }

  /* ---- Init ---- */
  function init() {
    wallEl = document.getElementById('wall');
    spreadEl = document.getElementById('spread');
    if (!wallEl || !spreadEl || !data) return;

    homeTiles = Array.prototype.slice.call(wallEl.querySelectorAll('.tile'));
    homeTiles.sort(function (a, b) {
      return parseInt(a.getAttribute('data-i'), 10) - parseInt(b.getAttribute('data-i'), 10);
    });

    syncProfileToHome();

    var homeWave = document.getElementById('home-waveform');
    if (homeWave) {
      drawWaveform(homeWave, 3.5);
    }

    startClock();

    homeTiles.forEach(function (tile) {
      tile.addEventListener('click', function (e) {
        var idx = parseInt(tile.getAttribute('data-i'), 10);
        var topic = tile.getAttribute('data-topic');
        var openedByKey = e.detail === 0;
        openSpread(idx, topic, openedByKey);
      });
    });

    window.addEventListener('resize', handleResize);
    window.addEventListener('keydown', handleKeydown);

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        if (selectedIndex !== null) {
          fitShortLabels();
          paginateArticle();
        }
      });
    }

    runIntroIfFresh();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
