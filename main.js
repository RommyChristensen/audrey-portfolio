// ---- tuning (design units: the page is 1366 wide) ----
var PULL_DRAWING = 12;      // hero: how far the drawing follows the cursor
var PULL_WORDS = 18;       // hero: how far the two red words follow
var PULL_EASE = 0.06;      // hero: share of the way covered per frame, lower = looser string
var HOLD = 1;              // cards: scroll length the section stays pinned (share of window height)
var HOLD_REST = 0.15;      // cards: last share of the hold, all cards rest in place
var PIN_AT = 140;          // cards: pinned with this much of the block above the window top (adapts to the height)
var ROLL_OVERLAP = 0.8;     // cards: 0 = one after the other, near 1 = almost together
var ROLL_SMOOTH = 70;       // cards and phones: ms of smoothing behind the scroll, lower = tighter
var ROLL_FROM = -75;        // cards: start angle on the wheel, degrees from the top
var ROLL_FADE = 0.25;       // cards: share of the way over which a card fades in
var WHEEL_X = 682;          // cards: wheel centre inside the block
var WHEEL_Y = 1353;
var PHONE_HOLD = 0.5;       // phones: scroll length the section stays pinned (share of window height)
var PHONE_HOLD_REST = 0.15; // phones: last share of the hold, all phones rest in place
var PHONE_OVERLAP = 0.3;    // phones: 0 = one after the other, near 1 = almost together
var BOOK_FLY = 650;         // booklet: ms from its place to the middle of the window (and back)
var BOOK_TURN = 700;        // booklet: ms for one leaf
var BOOK_CLOSE_TURN = 350;  // booklet: ms to shut it from any spread
var BOOK_STAGGER = 0.2;     // booklet: share of a turn before the next leaf may follow
var BOOK_DIM = 0.85;        // booklet: how dark the page behind gets
var BOOK_HIGH = 0.84;       // booklet: share of the window height the open book may take
var BOOK_WIDE = 0.9;        // booklet: share of the window width
var BOOK_PERSPECTIVE = 4;   // booklet: viewing distance of a turning leaf, in page widths
var IG_FLY = 650;           // phone: ms from its place to the middle of the window (and back)
var IG_HIGH = 0.88;         // phone: share of the window height the open phone takes
var IG_WIDE = 0.9;          // phone: share of the window width, at most
var IG_WAIT = 150;          // phone: ms it rests on slide 3 after landing
var IG_GLIDE = 900;         // phone: ms of the glide back to slide 1
var IG_SLIDE = 300;         // phone: ms from one slide to the next, and to snap
var IG_BACK = 350;          // phone: ms back to slide 3 when closing
var IG_FLICK = 0.4;         // phone: drag speed (px per ms) that moves on to the next slide
var IG_RESIST = 0.3;        // phone: share of the drag that shows beyond the first and last slide
var IG_WHEEL = 30;          // phone: sideways trackpad travel (px) that counts as a swipe
var IG_BEZEL = 15;          // phone: frame and black edge around the 393x852 screen
var IG_SCREEN = [[1191.7, 417.1], [2041, 542.8], [1258.6, 2427.3], [397.9, 2263]];   // screen corners on the mockup, 2313x2780 units (build.py reads this)
var WY_FLY = 650;           // laptop: ms from its place to the middle of the window (and back)
var WY_HIGH = 0.9;          // laptop: share of the window height the open laptop (screen and keyboard) may take
var WY_WIDE = 0.94;         // laptop: share of the window width, at most
var WY_MAX = 900;           // laptop: widest the screen gets, px (the page pictures are 800 px wide, so it stays sharp)
var WY_DEPTH = 0.3;         // laptop: depth of the keyboard part as a share of the screen width
var WY_FLARE = 0.03;        // laptop: how much wider the front edge of the keyboard part is, each side, share of the width
var WY_GLIDE = 650;         // laptop: ms for a glide of one page (shorter for less, 250 at least, WY_GLIDE_MAX at most)
var WY_GLIDE_MAX = 1100;
var WY_BACK = 350;          // laptop: ms back to page 1 when closing
var WY_STEP = 0.2;          // laptop: share of a page that an arrow key scrolls

// Hero: drawing and red words follow the mouse a little, as if on a loose string.
(function () {
  var hero = document.getElementById('home');
  var drawing = hero.querySelectorAll('.pull-drawing');
  var words = hero.querySelectorAll('.pull-words');
  var still = window.matchMedia('(prefers-reduced-motion: reduce)');
  var goalX = 0, goalY = 0, x = 0, y = 0, frame = 0, last = 0;   // direction, length 0..1

  function move(parts, amount) {
    parts.forEach(function (g) {
      if (x || y) g.setAttribute('transform', 'translate(' + x * amount + ' ' + y * amount + ')');
      else g.removeAttribute('transform');   // at rest: exactly the design
    });
  }

  function step(now) {
    var k = 1 - Math.pow(1 - PULL_EASE, last ? (now - last) / 16.7 : 1);   // same speed on any screen rate
    last = now;
    x += (goalX - x) * k;
    y += (goalY - y) * k;
    var arrived = Math.abs(goalX - x) < 0.003 && Math.abs(goalY - y) < 0.003;
    if (arrived) { x = goalX; y = goalY; }
    move(drawing, PULL_DRAWING);
    move(words, PULL_WORDS);
    frame = arrived ? 0 : requestAnimationFrame(step);
  }

  function pull(toX, toY) {
    goalX = toX;
    goalY = toY;
    if (!frame) { last = 0; frame = requestAnimationFrame(step); }
  }

  hero.addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse' || still.matches) return;
    var box = hero.getBoundingClientRect();
    var dx = (e.clientX - box.left) / box.width * 2 - 1;
    var dy = (e.clientY - box.top) / box.height * 2 - 1;
    var far = Math.max(1, Math.hypot(dx, dy));
    pull(dx / far, dy / far);
  });
  hero.addEventListener('pointerleave', function () { pull(0, 0); });
  window.addEventListener('blur', function () { pull(0, 0); });
  still.addEventListener('change', function () { pull(0, 0); });
})();

// Pin a section (CSS sticky inside its holder) and drive it with the scroll.
// part: holder, hold (css variable), share, rest, pinAt(window height) in design units, measured(u), render(0..1)
function pinScroll(part) {
  var holder = part.holder, block = holder.querySelector('section'), canvas = holder.closest('.canvas');
  var start, end, shown, target, last, frame = 0, loaded = document.readyState === 'complete';
  var api = { full: false, jump: jump };   // full: show the end state, whatever the scroll
  canvas.classList.add('held');

  function measure() {
    var u = block.clientWidth / 1366;
    var hold = Math.round(part.share * window.innerHeight);
    var pin = Math.round(part.pinAt(window.innerHeight / u) * u);
    canvas.style.setProperty(part.hold, hold + 'px');
    holder.style.setProperty('--pin', pin + 'px');
    start = holder.getBoundingClientRect().top + window.scrollY + pin;
    end = start + hold * (1 - part.rest);
    if (part.measured) part.measured(u);
  }

  function progress() {
    return api.full ? 1 : Math.max(0, Math.min(1, (window.scrollY - start) / (end - start)));
  }

  function step(now) {
    shown += (target - shown) * (1 - Math.exp(-Math.max(0, now - last) / ROLL_SMOOTH));
    last = now;
    if (Math.abs(target - shown) < 0.002) shown = target;
    part.render(shown);
    frame = shown === target ? 0 : requestAnimationFrame(step);
  }

  function jump() {   // right state at once: opening, reloading, resizing
    cancelAnimationFrame(frame);
    frame = 0;
    measure();
    shown = target = progress();
    part.render(shown);
  }

  window.addEventListener('scroll', function () {
    if (!loaded) return jump();   // the browser restoring the scroll position
    target = progress();
    if (!frame && target !== shown) { last = performance.now(); frame = requestAnimationFrame(step); }
  }, { passive: true });
  window.addEventListener('load', function () { jump(); setTimeout(function () { loaded = true; }, 100); });
  window.addEventListener('pageshow', jump);
  window.addEventListener('resize', jump);
  jump();
  return api;
}

// Five cards: the section pins, the cards roll in from the left along a wheel with the scroll (and back out), then lift on hover.
(function () {
  var block = document.getElementById('projects-cards');
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var fans = Array.from(block.querySelectorAll('.fan')).sort(function (a, b) { return a.dataset.x - b.dataset.x; });
  // left to right; each card = link (hit area), its label and its drawing
  var cards = Array.from(block.querySelectorAll('.card')).sort(function (a, b) { return a.offsetLeft - b.offsetLeft; })
    .map(function (link, i) { return { link: link, label: link.querySelector('.t'), fan: fans[i], t: 1 }; });
  var u, scroll;

  function pinAt(h) {   // h = window height in design units
    // block y: cards 355..821, title ends 835, menu 60 high, block 988
    var pin = Math.min(PIN_AT, Math.max(0, 988 - h));            // tall window: no empty strip below the block
    pin = Math.min(280, Math.max(pin, 845 - h));                 // low window: title in view, cards under the menu
    return pin;
  }

  function measured(unit) {
    u = unit;
    cards.forEach(function (c) {   // scale around the card's centre
      var x = c.link.offsetWidth / 2, h2 = c.link.offsetHeight / 2;
      c.x = (c.link.offsetLeft + x) / u;
      c.y = (c.link.offsetTop + h2) / u;
      c.fan.style.transformOrigin = c.x * u + 'px ' + c.y * u + 'px';
      c.label.style.transformOrigin = x - c.label.offsetLeft + 'px ' + (h2 - c.label.offsetTop) + 'px';
    });
  }

  function lift(c) {   // only a landed card reacts to the mouse or keyboard
    var on = c.t === 1 && !!(c.over || c.focus);   // toggle(…, undefined) would flip
    c.label.classList.toggle('lift', on);
    c.fan.classList.toggle('lift', on);
  }

  // one card at t (0 = not there yet, 1 = as designed)
  function place(c, t) {
    var transform = '', opacity = '';
    if (t < 1) {
      var e = t + (t * t * (3 - 2 * t) - t) / 2;    // gentle ease, always moving with the scroll
      var rest = Math.atan2(c.x - WHEEL_X, WHEEL_Y - c.y) * 180 / Math.PI;
      var turn = (ROLL_FROM - rest) * (1 - e);       // still to go around the wheel
      var tilt = (rest + turn) * (1 - e * e * e);    // tilted with the wheel, straight at the end
      var x = (WHEEL_X - c.x) * u, y = (WHEEL_Y - c.y) * u;
      transform = 'translate(' + x + 'px,' + y + 'px) rotate(' + turn + 'deg) translate(' + -x + 'px,' + -y + 'px) rotate(' + (tilt - turn) + 'deg)';
      opacity = Math.min(1, e / ROLL_FADE);
    }
    c.t = t;
    [c.link, c.fan].forEach(function (el) { el.style.transform = transform; el.style.opacity = opacity; });
    c.link.style.pointerEvents = t > 0 ? '' : 'none';
    lift(c);
  }

  // p = progress of the whole roll; rightmost card first
  function render(p) {
    var own = 1 / (1 + (cards.length - 1) * (1 - ROLL_OVERLAP));
    cards.forEach(function (c, i) {
      var from = (cards.length - 1 - i) * own * (1 - ROLL_OVERLAP);
      var t = (p - from) / own;
      place(c, t > 0.999 ? 1 : Math.max(0, t));
    });
  }

  cards.forEach(function (c) {
    c.link.addEventListener('pointerenter', function (e) { c.over = e.pointerType !== 'touch'; lift(c); });
    c.link.addEventListener('pointerleave', function () { c.over = false; lift(c); });
    c.link.addEventListener('focus', function () {
      c.focus = c.link.matches(':focus-visible');
      if (c.focus && c.t < 1) { scroll.full = true; scroll.jump(); }   // keyboard: all in place while focus stays on the cards
      lift(c);
    });
    c.link.addEventListener('blur', function (e) {
      c.focus = false;
      if (!cards.some(function (o) { return o.link === e.relatedTarget; })) scroll.full = false;
      lift(c);
    });
  });
  scroll = pinScroll({ holder: block.parentElement, hold: '--hold', share: HOLD, rest: HOLD_REST,
    pinAt: pinAt, measured: measured, render: render });
})();

// FiNFRIENDS: phone 1 stays, 2 slides out from behind it, 3 rides behind 2 and then out from there.
(function () {
  var holder = document.getElementById('graphic-design');
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var PX = 720, PY = 870;   // the same spot of the phone in all three pictures
  var phones = [1, 2, 3].map(function (n) {
    var el = holder.querySelector('image[href*="finfriends-phone-0' + n + '"]');
    var design = el.getAttribute('transform'), m = design.match(/-?[\d.]+/g).map(Number);
    return { el: el, design: design, pose: { turn: Math.atan2(m[1], m[0]), size: Math.hypot(m[0], m[1]),
      x: m[0] * PX + m[2] * PY + m[4], y: m[1] * PX + m[3] * PY + m[5] } };
  });

  function mix(a, b, t) {
    var e = t + (t * t * (3 - 2 * t) - t) / 2, pose = {};   // the cards' gentle ease
    for (var k in a) pose[k] = a[k] + (b[k] - a[k]) * e;
    return pose;
  }

  // t: 0 = hidden behind the phone before it, 1 = exactly the design
  function place(phone, pose, t) {
    var c = pose.size * Math.cos(pose.turn), s = pose.size * Math.sin(pose.turn);
    phone.el.setAttribute('transform', t < 1 ? 'matrix(' + [c, s, -s, c, pose.x - c * PX + s * PY, pose.y - s * PX - c * PY].join(' ') + ')' : phone.design);
    if (t > 0) phone.el.removeAttribute('opacity');
    else phone.el.setAttribute('opacity', 0);   // no doubled edge behind phone 1
  }

  function render(p) {
    var own = 1 / (2 - PHONE_OVERLAP);
    var t = [p / own, (p - own * (1 - PHONE_OVERLAP)) / own].map(function (v) { return v > 0.999 ? 1 : Math.max(0, v); });
    var second = mix(phones[0].pose, phones[1].pose, t[0]);
    place(phones[1], second, t[0]);
    place(phones[2], mix(second, phones[2].pose, t[1]), t[1]);
  }

  pinScroll({ holder: holder, hold: '--hold2', share: PHONE_HOLD, rest: PHONE_HOLD_REST, render: render,
    // block end at the window bottom; phones (block y 417) stay under the 60 high menu
    pinAt: function (h) { return Math.max(0, Math.min(1050 - h, 417 - 60)); } });
})();

function smooth(v) { return v * v * (3 - 2 * v); }
function clamp(v) { return Math.max(0, Math.min(1, v)); }
var calm = window.matchMedia('(prefers-reduced-motion: reduce)');

function make(tag, cls, parent, label) {
  var e = parent.appendChild(document.createElement(tag));
  e.className = cls;
  if (label) { e.type = 'button'; e.setAttribute('aria-label', label); }
  return e;
}

// CSS matrix3d that puts the four points src onto dst
function warp(src, dst) {
  var m = [];
  src.forEach(function (s, i) {
    var u = dst[i][0], v = dst[i][1];
    m.push([s[0], s[1], 1, 0, 0, 0, -u * s[0], -u * s[1], u], [0, 0, 0, s[0], s[1], 1, -v * s[0], -v * s[1], v]);
  });
  for (var c = 0; c < 8; c++) {
    var best = c;
    for (var r = c + 1; r < 8; r++) if (Math.abs(m[r][c]) > Math.abs(m[best][c])) best = r;
    var row = m[best]; m[best] = m[c]; m[c] = row;
    for (r = 0; r < 8; r++) {
      if (r === c) continue;
      var f = m[r][c] / row[c];
      for (var k = c; k < 9; k++) m[r][k] -= f * row[k];
    }
  }
  var h = m.map(function (row, i) { return row[8] / row[i]; });
  return 'matrix3d(' + [h[0], h[3], 0, h[6], h[1], h[4], 0, h[7], 0, 0, 1, 0, h[2], h[5], 0, 1].join(',') + ')';
}

// A picture in the page flies to the middle of the window in a dialog, and back (booklet and phone).
// item: hit, label, openLabel, closeLabel, cls, points, ms, load, decoded, reset, fit, render(e),
// move(dt, closing) -> busy, holds() (closing waits), shut(), focus(byKey), inside(el), click(button), key(e), end()
function flyer(item) {
  var hit = item.hit, wrap = hit.closest('.fly-item'), pictures = wrap.querySelectorAll('image'), picture = pictures[pictures.length - 1];
  var view = make('dialog', 'fly-view ' + item.cls, document.body);
  view.tabIndex = -1;
  view.setAttribute('aria-label', item.label);
  var dim = make('div', 'fly-dim', view), x;
  var state = 'shut';   // shut, loading, open, closing
  var frame = 0, last = 0, keyOpened = false, keyClosed = false, pressed = null;
  var fly = { view: view, picture: picture, t: 0, from: null, run: run,
    isOpen: function () { return state === 'open'; },
    closing: function () { return state === 'closing'; },
    addClose: function () { x = make('button', 'fly-x', view, item.closeLabel); },   // after the item's own parts
    between: function (to, e) {   // corners on the way from the page to the middle
      return fly.from.map(function (c, i) { return [c[0] + (to[i][0] - c[0]) * e, c[1] + (to[i][1] - c[1]) * e]; });
    } };

  function corners() {   // the picture where the page shows it now
    var m = picture.getScreenCTM();
    return item.points.map(function (c) { return [m.a * c[0] + m.c * c[1] + m.e, m.b * c[0] + m.d * c[1] + m.f]; });
  }

  function render() {
    var e = smooth(fly.t);
    dim.style.opacity = BOOK_DIM * e;
    x.style.opacity = e;
    item.render(e);
  }

  function step(now) {
    var dt = Math.max(0, Math.min(50, now - last)), closing = state === 'closing', busy = true, d = calm.matches ? 1 : dt / item.ms;
    last = now;
    if (!closing && fly.t < 1) fly.t = Math.min(1, fly.t + d);
    else {
      var hold = closing && item.holds();
      busy = item.move(dt, closing);
      if (closing && !hold && fly.t > 0) { fly.t = Math.max(0, fly.t - d); busy = true; }
    }
    render();
    if (closing && fly.t === 0 && !item.holds() && item.shut()) { frame = 0; return finish(); }
    frame = busy ? requestAnimationFrame(step) : 0;
  }

  function run() {
    if (!frame) { last = performance.now(); frame = requestAnimationFrame(step); }
  }

  function open(byKey) {
    if (state !== 'shut') return;
    state = 'loading';
    keyOpened = byKey;
    item.load();
    item.decoded().catch(function () {}).then(function () {
      fly.from = corners();   // lifted, if the mouse is on it
      document.documentElement.classList.add('fly-open');
      view.showModal();
      state = 'open';
      fly.t = calm.matches ? 1 : 0;
      item.reset();
      item.fit();
      render();
      wrap.classList.remove('quiet');
      wrap.classList.add('gone');
      item.focus(keyOpened).focus({ preventScroll: true });
      run();
    });
  }

  function close(byKey) {
    if (state !== 'open') return;
    state = 'closing';
    keyClosed = byKey;
    fly.from = corners();   // at rest
    item.close();
    view.focus({ preventScroll: true });
    run();
  }

  function finish() {
    wrap.classList.remove('gone');
    item.end();
    requestAnimationFrame(function () {   // the page's picture is painted before the flying one goes
      shutDown();
      view.close();
    });
  }

  function shutDown() {
    if (state === 'shut') return;
    cancelAnimationFrame(frame);
    frame = 0;
    state = 'shut';
    item.end();
    wrap.classList.remove('gone');
    wrap.classList.toggle('quiet', !keyOpened && !keyClosed);
    document.documentElement.classList.remove('fly-open');
    setTimeout(function () { hit.focus({ preventScroll: true }); });
  }

  hit.setAttribute('tabindex', 0);
  hit.setAttribute('role', 'button');
  hit.setAttribute('aria-label', item.openLabel);
  hit.addEventListener('pointerenter', item.load);
  hit.addEventListener('focus', item.load);
  hit.addEventListener('blur', function () { if (state === 'shut') wrap.classList.remove('quiet'); });
  hit.addEventListener('click', function () { open(false); });
  hit.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    if (!e.repeat) open(true);
  });

  view.addEventListener('pointerdown', function (e) { pressed = e.target; });
  view.addEventListener('click', function (e) {
    var button = e.target.closest('button');
    if (button === x) close(e.detail === 0);
    else if (button && item.click(button)) return;
    // outside: not the second half of a double click, and not the end of a drag that began inside
    else if (e.detail < 2 && !item.inside(e.target) && !item.inside(pressed)) close(false);
  });
  view.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { e.preventDefault(); close(true); }
    else if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault();
    else item.key(e, x);
  });
  view.addEventListener('cancel', function (e) { e.preventDefault(); close(true); });
  view.addEventListener('close', shutDown);   // closed by the browser itself
  window.addEventListener('resize', function () {
    if (state !== 'open' && state !== 'closing') return;
    item.fit();
    fly.from = corners();
    render();
  });
  return fly;
}

// Booklet "Menjaga Nafas Biru": the cover flies to the middle of the window, opens and turns page by page.
(function () {
  var hit = document.querySelector('.book .fly-hit');
  if (!hit) return;
  var PAGE_W = 875, PAGE_H = 1241, LEAVES = 8;   // 16 pages
  // where the flat cover's corners sit on the mockup, clockwise from top left (picture units, 1700x1263),
  // fitted on the lettering and fish, so the two pictures lie on top of each other
  var COVER = [[64, 329], [847, 1], [1706, 731], [875, 1137]];

  var item = { hit: hit, cls: 'book-view', label: 'Menjaga Nafas Biru booklet', openLabel: 'Open the booklet Menjaga Nafas Biru',
    closeLabel: 'Close booklet', points: COVER, ms: BOOK_FLY };
  var fly = flyer(item), view = fly.view, picture = fly.picture;
  var mock = make('img', 'fly-mock', view), flat = make('img', 'fly-mock', view);
  var pages = make('div', 'book-pages', view), cast = make('div', 'cast', pages);
  var leaves = [], images = [];
  for (var i = 0; i < LEAVES; i++) {
    var el = make('div', 'leaf', pages);
    ['front', 'back'].forEach(function (side, j) {
      var page = i * 2 + j;
      var img = make('img', '', make('div', 'face ' + side + (page > 0 && page < 15 ? ' inner' : ''), el));
      img.alt = 'Booklet page ' + (page + 1);
      images.push(img);
    });
    leaves.push({ el: el, p: 0, loaded: 0 });   // p: 0 = lies right, 1 = lies left
  }
  var prev = make('button', 'book-turn', view, 'Previous page'), next = make('button', 'book-turn', view, 'Next page');
  fly.addClose();
  var count = make('p', 'book-count', view);
  count.setAttribute('aria-live', 'polite');
  mock.alt = flat.alt = '';

  var n = 0, W = 0, H = 0, asked = false;

  function load() {   // pictures come only when the book is wanted
    if (asked) return;
    asked = true;
    mock.src = picture.getAttribute('href');
    flat.src = 'book/page-01.jpg';
    images.forEach(function (img, page) {
      var leaf = leaves[page >> 1];
      function done() { leaf.loaded++; }   // a broken picture must not block the turning
      img.src = 'book/page-' + (page < 9 ? '0' : '') + (page + 1) + '.jpg';
      img.decode().then(done, done);
    });
  }
  function ready(i) {   // the leaf and what it uncovers are decoded
    return [i - 1, i, i + 1].every(function (k) { return !leaves[k] || leaves[k].loaded === 2; });
  }

  function fit() {
    H = Math.floor(Math.min(view.clientHeight * BOOK_HIGH, view.clientWidth * BOOK_WIDE / 2 * PAGE_H / PAGE_W));
    W = Math.round(H * PAGE_W / PAGE_H);
    view.style.setProperty('--w', W + 'px');
    view.style.setProperty('--h', H + 'px');
    mock.style.width = '1700px';
    mock.style.height = '1263px';
    flat.style.width = W + 'px';
    flat.style.height = H + 'px';
  }

  function box(el, left, top) {
    el.style.left = left + 'px';
    el.style.top = top + 'px';
  }

  function render(e) {
    var cx = Math.round(view.clientWidth / 2), top = Math.round((view.clientHeight - H) / 2);
    var half = Math.round(W / 2), flying = fly.t < 1;
    mock.style.display = flat.style.display = flying ? '' : 'none';
    pages.style.visibility = flying ? 'hidden' : '';
    if (flying) {   // both pictures bent onto the same four corners, so they stay on top of each other
      var to = [[cx - half, top], [cx - half + W, top], [cx - half + W, top + H], [cx - half, top + H]];
      var now = fly.between(to, e);
      mock.style.transform = warp(COVER, now);
      flat.style.transform = warp([[0, 0], [W, 0], [W, H], [0, H]], now);
      flat.style.opacity = clamp(e / 0.5);              // flat cover in first,
      mock.style.opacity = 1 - clamp((e - 0.5) / 0.35); // then the mockup out
    }

    // closed it sits in the middle; the spine moves over as the covers turn
    var shift = -W / 2 * (1 - smooth(leaves[0].p)) + W / 2 * smooth(leaves[LEAVES - 1].p);
    box(pages, cx + Math.round(shift), top);
    var lifted = null, height = 0;
    leaves.forEach(function (leaf, i) {
      var p = leaf.p, moving = p > 0 && p < 1, s = leaf.el.style, a = smooth(p) * Math.PI;
      leaf.el.classList.toggle('moving', moving);
      leaf.el.classList.toggle('turned', p === 1);
      s.left = p === 1 ? -W + 'px' : '0';   // at rest no transform: the text stays sharp
      s.transform = moving ? 'perspective(' + W * BOOK_PERSPECTIVE + 'px) rotateY(' + -a * 180 / Math.PI + 'deg)' : '';
      s.zIndex = moving ? (p < 0.5 ? 40 - i : 40 + i) : (p ? 10 + i : 10 - i);
      s.setProperty('--turn', Math.sin(a));
      if (moving && Math.sin(a) > height) { height = Math.sin(a); lifted = a; }
    });
    cast.style.display = lifted === null ? 'none' : '';
    if (lifted !== null) {   // soft shadow just beyond the free edge of the turning leaf
      var edge = W * Math.cos(lifted), wide = W * 0.2 * height, right = edge > 0;
      cast.style.left = (right ? edge : edge - wide) + 'px';
      cast.style.width = wide + 'px';
      cast.style.background = 'linear-gradient(' + (right ? 90 : 270) + 'deg, rgba(0,0,0,' + getComputedStyle(view).getPropertyValue('--book-cast') + '), transparent)';
    }

    // page areas and indicator follow where the book is going
    var spine = cx + (n === 0 ? -half : n === LEAVES ? half : 0);
    [[prev, spine - W, n > 0], [next, spine, n < LEAVES]].forEach(function (b) {
      box(b[0], b[1], top);
      b[0].style.width = W + 'px';
      b[0].style.height = H + 'px';
      b[0].hidden = !b[2] || fly.closing();
    });
    // the numbers printed on the pages; none on the two covers
    var text = n === 0 || n === LEAVES ? '' : (n * 2 - 1) + '-' + n * 2 + ' / 14';
    if (count.textContent !== text) count.textContent = text;
    count.style.top = top + H + Math.min(16, Math.max(0, top - 20)) + 'px';
    count.style.opacity = fly.closing() ? 0 : e;
  }

  // the leaves turn towards spread n, once the book has landed or before it flies back
  function move(dt, closing) {
    var busy = false, before = leaves.map(function (leaf) { return leaf.p; });
    function toward(v, goal, ms) {
      var d = calm.matches ? 1 : dt / ms;
      return goal > v ? Math.min(goal, v + d) : Math.max(goal, v - d);
    }
    leaves.forEach(function (leaf, i) {
      var goal = i < n ? 1 : 0;
      if (leaf.p === goal) return;
      busy = true;
      if (!closing) {   // a resting leaf waits for its pictures and for the one before it
        if (goal && leaf.p === 0 && (!ready(i) || (i > 0 && before[i - 1] < BOOK_STAGGER))) return;
        if (!goal && leaf.p === 1 && (!ready(i) || (i < LEAVES - 1 && before[i + 1] > 1 - BOOK_STAGGER))) return;
      }
      leaf.p = toward(leaf.p, goal, closing ? BOOK_CLOSE_TURN : BOOK_TURN);
    });
    return busy;
  }
  function shut() { return leaves.every(function (leaf) { return leaf.p === 0; }); }

  function turn(by) {
    if (!fly.isOpen()) return;
    var had = document.activeElement;
    n = Math.max(0, Math.min(LEAVES, n + by));
    render(smooth(fly.t));
    if ((had === prev || had === next) && had.hidden) (had === prev ? next : prev).focus({ preventScroll: true });
    fly.run();
  }

  item.load = load;
  item.decoded = function () { return Promise.all([mock.decode(), flat.decode()]); };
  item.reset = function () { n = 1; leaves.forEach(function (leaf) { leaf.p = 0; }); };
  item.fit = fit;
  item.render = render;
  item.move = move;
  item.holds = function () { return !shut(); };
  item.shut = shut;
  item.focus = function (byKey) { return byKey ? next : view; };
  item.close = function () { n = 0; };
  item.end = function () {};
  item.inside = function () { return false; };
  item.click = function (button) {
    if (button !== next && button !== prev) return false;
    turn(button === next ? 1 : -1);
    return true;
  };
  item.key = function (e, x) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    if (document.activeElement !== x) view.focus({ preventScroll: true });
    turn(e.key === 'ArrowRight' ? 1 : -1);
  };
})();

// Instagram phone of "Menjaga Nafas Biru": flies to the middle, turns straight; stories and the post can be swiped.
(function () {
  var hit = document.querySelector('.ig .fly-hit');
  if (!hit) return;
  var SLIDES = 7, W = 393, H = 852, FULL_W = W + 2 * IG_BEZEL, FULL_H = H + 2 * IG_BEZEL;
  var item = { hit: hit, cls: 'ig-view', label: 'Menjaga Nafas Biru Instagram post', openLabel: 'Open the Instagram post Menjaga Nafas Biru',
    closeLabel: 'Close phone', points: IG_SCREEN, ms: IG_FLY };
  var fly = flyer(item), view = fly.view;

  function svg(cls, w, h, body) {
    return '<svg class="' + cls + '" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" aria-hidden="true">' + body + '</svg>';
  }
  var heart = '<path d="M12 21C6.5 16.8 2 13.3 2 8.5C2 5.4 4.3 3 7.2 3C9.3 3 11.1 4.2 12 6C12.9 4.2 14.7 3 16.8 3C19.7 3 22 5.4 22 8.5C22 13.3 17.5 16.8 12 21Z"/>';
  var send = '<path d="M2 3H22L12.500 21L10.500 11.500ZM10.500 11.500L22 3"/>';
  var stories = ['Your Story', 'karennne', 'zackjohn', 'kieron_d', 'craig_love'].map(function (name, i) {
    return '<li style="left:' + (41.7 + i * 86.5 - 40) + 'px"><i><img alt="" data-src="phone/story-' + (i + 1) + '.png"></i>' +
      (i === 1 ? '<em>LIVE</em>' : '') + '<span>' + name + '</span></li>';
  }).join('');
  var slides = '', dots = '';
  for (var i = 0; i < SLIDES; i++) {
    slides += '<img style="left:' + i * 100 + '%" alt="Menjaga Nafas Biru carousel slide ' + (i + 1) + '" data-src="phone/slide-0' + (i + 1) + '.jpg">';
    dots += '<button type="button" class="ig-dot" style="left:' + (161.5 + i * 10) + 'px" aria-label="Go to slide ' + (i + 1) + '" data-slide="' + i + '"></button>';
  }

  var mock = make('img', 'fly-mock', view);
  mock.alt = '';
  mock.style.width = '2313px';   // the units of IG_SCREEN
  mock.style.height = '2780px';
  var pos = make('div', 'ig-pos', view);
  pos.innerHTML = '<div class="ig-phone"><i class="ig-key k1"></i><i class="ig-key k2"></i><i class="ig-key k3"></i><i class="ig-key k4"></i><i class="ig-key k5"></i>' +
    '<div class="ig-screen">' +
    '<span class="ig-time">9:41</span><i class="ig-island"></i>' +
    svg('ig-status', 70, 12, '<path class="fill" d="M0 8h3v3H0zM4.500 6h3v5h-3zM9 3.500h3V11H9zM13.500 1h3v10h-3zM32.500 11.500l-3-3.300a4.500 4.500 0 0 1 6 0zM27 5.800a8 8 0 0 1 11 0l-1.600 1.700a5.700 5.700 0 0 0-7.800 0zM24.300 2.900a12 12 0 0 1 16.400 0l-1.600 1.700a9.600 9.600 0 0 0-13.200 0z"/><rect class="fill" x="47" y="1.500" width="19" height="9" rx="2"/><rect x="45.500" y="0.500" width="22" height="11" rx="3" style="stroke-width:1;opacity:.4"/><path class="fill" d="M68.500 4v4q1.500-.500 1.500-2t-1.500-2z" style="opacity:.4"/>') +
    svg('ig-camera', 26, 24, '<path d="M2 7.500Q2 5.500 4 5.500H7L9 2H17L19 5.500H22Q24 5.500 24 7.500V20Q24 22 22 22H4Q2 22 2 20Z"/><circle cx="13" cy="13.500" r="4.800"/>') +
    '<img class="ig-word" alt="Instagram" data-src="phone/wordmark.png">' +
    svg('ig-tv', 28, 28, '<path d="M9 2L12.500 6L16 2M6 6H19Q22.500 6 22.500 10V20Q22.500 24 19 24H6Q2.500 24 2.500 20V10Q2.500 6 6 6ZM7.500 17L11 14L14 16L18 13"/><circle cx="22" cy="6" r="4.300" style="fill:#ed4956;stroke:none"/>') +
    svg('ig-send', 24, 24, send) +
    '<div class="ig-stories"><ul aria-label="Stories">' + stories + '</ul></div>' +
    '<div class="ig-head"><i class="ig-avatar"></i><b>finfriends</b>' +
    svg('ig-check', 12, 12, '<circle class="blue" cx="6" cy="6" r="5.500"/><path d="M3.500 6.200L5.300 7.800L8.500 4.500" style="stroke:#fff;stroke-width:1.500"/>') +
    '<span>Jakarta, Indonesia</span><p>...</p></div>' +
    '<div class="ig-post"><div class="ig-track">' + slides + '</div>' +
    '<button type="button" class="ig-arrow prev" aria-label="Previous slide" data-by="-1">' + svg('', 12, 12, '<path d="M7.500 2.500L4 6L7.500 9.500"/>') + '</button>' +
    '<button type="button" class="ig-arrow next" aria-label="Next slide" data-by="1">' + svg('', 12, 12, '<path d="M4.500 2.500L8 6L4.500 9.500"/>') + '</button></div>' +
    svg('ig-like', 28, 28, '<g transform="translate(2 2)">' + heart + '</g>') +
    svg('ig-comment', 28, 28, '<path d="M14 3A11 11 0 1 0 14 25Q16.500 25 19 23.800L25 25.500L23.500 19.800Q25 17.200 25 14A11 11 0 0 0 14 3Z"/>') +
    svg('ig-share', 24, 24, send) + dots +
    svg('ig-save', 24, 26, '<path d="M2.500 2H21.500V24L12 16L2.500 24Z"/>') +
    '<img class="ig-liked" alt="" data-src="phone/liked.png"><p class="ig-likes">Liked by <b>craig_love</b> and <b>44,686 others</b></p>' +
    '<p class="ig-caption"><b>finfriends</b> Menjaga Nafas Biru is our mini post to spread<br>awareness about diving and its impact on the sea...</p>' +
    '<i class="ig-rule"></i>' +
    svg('ig-nav n1', 26, 26, '<path class="fill" d="M2 11L13 1.500L24 11V24.500H16.500V17Q16.500 14.500 13 14.500T9.500 17V24.500H2Z"/>') +
    svg('ig-nav n2', 26, 26, '<circle cx="11.500" cy="11.500" r="9"/><path d="M18 18L24.500 24.500"/>') +
    svg('ig-nav n3', 26, 26, '<rect x="1.500" y="1.500" width="23" height="23" rx="6"/><path d="M13 7.500V18.500M7.500 13H18.500"/>') +
    svg('ig-nav n4', 26, 26, '<g transform="translate(1 1)">' + heart + '</g>') +
    '<img class="ig-me" alt="" data-src="phone/story-1.png"><i class="ig-home"></i>' +
    '</div></div>';
  fly.addClose();

  var phone = pos.firstChild, screen = pos.querySelector('.ig-screen');
  var post = pos.querySelector('.ig-post'), track = pos.querySelector('.ig-track'), row = pos.querySelector('.ig-stories ul');
  var arrows = pos.querySelectorAll('.ig-arrow'), dotList = pos.querySelectorAll('.ig-dot');
  var ROW_MAX = 36.5;   // stories: how far the row goes, the 5th then ends like the 1st begins
  var scale = 1, at = 2, side = 0, goal = 2, tween = null, drag = null, glide = false, swipe = 0, quiet = 0, asked = false, pictures = [];

  function load() {   // pictures come only when the phone is wanted
    if (asked) return;
    asked = true;
    mock.src = fly.picture.getAttribute('href');
    pictures = [mock].concat(Array.from(pos.querySelectorAll('img[data-src]')));
    pictures.forEach(function (img) { if (img !== mock) img.src = img.dataset.src; });
  }

  // at = slide shown (0..6, between two while moving), side = scroll of the stories
  function paint() {
    var now = Math.max(0, Math.min(SLIDES - 1, Math.round(at)));
    track.style.left = -at * 100 + '%';
    Array.from(track.children, function (img, i) { img.style.visibility = Math.abs(i - at) < 1 ? '' : 'hidden'; });   // no edge of a neighbour at rest
    row.style.left = -side + 'px';
    dotList.forEach(function (d, i) { d.setAttribute('aria-current', i === now); });
    arrows[0].hidden = goal === 0;
    arrows[1].hidden = goal === SLIDES - 1;
  }

  // glide to slide `to` (and stories to `rowTo`) in ms, after `wait`
  function slide(to, ms, wait, rowTo) {
    goal = to;
    tween = { from: at, to: to, side: side, sideTo: rowTo === undefined ? side : rowTo, ms: calm.matches ? 0 : ms, time: -(wait || 0) };
    paint();
    fly.run();
  }

  function stop() {   // any input ends the glide, before or during it
    glide = false;
    tween = null;
    goal = Math.round(at);
  }

  function go(to) {
    var from = tween ? goal : Math.round(at);
    stop();
    slide(Math.max(0, Math.min(SLIDES - 1, to === undefined ? from : to)), IG_SLIDE);
  }
  function by(n) { glide = false; go((tween ? goal : Math.round(at)) + n); }

  function move(dt) {
    if (glide && !fly.closing()) { glide = false; slide(0, IG_GLIDE, IG_WAIT); }
    if (!tween) return false;
    tween.time += dt;
    var p = tween.ms ? clamp(tween.time / tween.ms) : 1, e = smooth(p);
    at = tween.from + (tween.to - tween.from) * e;
    side = tween.side + (tween.sideTo - tween.side) * e;
    if (p === 1) tween = null;
    paint();
    return true;
  }

  function fit() {
    scale = Math.min(view.clientHeight * IG_HIGH / FULL_H, view.clientWidth * IG_WIDE / FULL_W);
    phone.style.zoom = scale;
    pos.style.width = FULL_W * scale + 'px';
    pos.style.height = FULL_H * scale + 'px';
  }

  function quad(left, top, w, h) { return [[left, top], [left + w, top], [left + w, top + h], [left, top + h]]; }

  function render(e) {
    var flying = fly.t < 1;
    var left = Math.round((view.clientWidth - FULL_W * scale) / 2), top = Math.round((view.clientHeight - FULL_H * scale) / 2);
    var b = IG_BEZEL * scale;
    mock.style.display = flying ? '' : 'none';
    pos.classList.toggle('flying', flying);
    pos.style.left = flying ? '0' : left + 'px';
    pos.style.top = flying ? '0' : top + 'px';
    pos.style.transform = '';   // at rest: sharp
    pos.style.opacity = '';
    if (!flying) return;
    var now = fly.between(quad(left + b, top + b, W * scale, H * scale), e);   // the screen's corners
    pos.style.transform = warp(quad(b, b, W * scale, H * scale), now);
    mock.style.transform = warp(IG_SCREEN, now);
    pos.style.opacity = clamp(e / 0.35);                // straight phone in first,
    mock.style.opacity = 1 - clamp((e - 0.35) / 0.25);  // then the mockup out
  }

  // drag the post or the stories, mouse and touch alike
  screen.addEventListener('pointerdown', function (e) {
    if (!fly.isOpen() || e.button || drag) return;
    var stories = !!e.target.closest('.ig-stories');
    var held = tween && !stories;
    glide = false;
    if (!stories) tween = null;
    if (e.target.closest('button')) return;
    if (!stories && !e.target.closest('.ig-post')) { if (held) go(Math.round(at)); return; }
    e.preventDefault();
    screen.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, stories: stories, x: e.clientX, from: stories ? side : at, start: Math.round(at), lastX: e.clientX, lastT: e.timeStamp, speed: 0 };
  });
  screen.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    var moved = (e.clientX - drag.x) / scale;
    if (e.timeStamp > drag.lastT) drag.speed = (e.clientX - drag.lastX) / (e.timeStamp - drag.lastT);
    drag.lastX = e.clientX;
    drag.lastT = e.timeStamp;
    if (drag.stories) side = Math.max(0, Math.min(ROW_MAX, drag.from - moved));
    else {
      var want = drag.from - moved / W, inside = Math.max(0, Math.min(SLIDES - 1, want));
      at = inside + (want - inside) * IG_RESIST;
      goal = Math.round(inside);
    }
    paint();
  });
  function release(e) {
    if (!drag || e.pointerId !== drag.id) return;
    var d = drag;
    drag = null;
    if (d.stories) return;
    var flick = e.timeStamp - d.lastT < 80 && Math.abs(d.speed) > IG_FLICK;
    var to = !flick ? Math.round(at) : d.speed < 0 ? Math.floor(at) + 1 : Math.ceil(at) - 1;
    go(Math.max(d.start - 1, Math.min(d.start + 1, to)));   // one slide per drag
  }
  screen.addEventListener('pointerup', release);
  screen.addEventListener('pointercancel', release);
  screen.addEventListener('lostpointercapture', release);
  view.addEventListener('dragstart', function (e) { e.preventDefault(); });

  // trackpad: the stories scroll freely, anywhere else one swipe = one slide. Nothing reaches the page.
  view.addEventListener('wheel', function (e) {
    e.preventDefault();
    if (!fly.isOpen() || drag || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    var dx = e.deltaX * (e.deltaMode ? 16 : 1);
    glide = false;
    if (e.target.closest('.ig-stories')) {
      side = Math.max(0, Math.min(ROW_MAX, side + dx / scale));
      paint();
      return;
    }
    clearTimeout(quiet);
    quiet = setTimeout(function () { swipe = 0; }, 200);   // the gesture (and its run-out) has ended
    if (swipe === null) return;
    swipe += dx;
    if (Math.abs(swipe) < IG_WHEEL) return;
    by(swipe > 0 ? 1 : -1);
    swipe = null;
  }, { passive: false });

  item.load = load;
  item.decoded = function () { return Promise.all(pictures.map(function (img) { return img.decode().catch(function () {}); })); };
  item.reset = function () {
    at = goal = calm.matches ? 0 : 2;
    side = swipe = 0;
    tween = drag = null;
    glide = !calm.matches;
    paint();
  };
  item.fit = fit;
  item.render = render;
  item.move = move;
  item.holds = function () { return false; };   // flies back while the post turns back
  item.shut = function () { return !tween; };
  item.focus = function () { return view; };
  item.close = function () { glide = false; drag = null; slide(2, IG_BACK, 0, 0); };   // as on the mockup again
  item.end = function () {};
  item.inside = function (el) { return !!el && pos.contains(el); };
  item.click = function (button) {
    if (!pos.contains(button)) return false;
    if (fly.isOpen()) {
      if (button.dataset.by) by(+button.dataset.by);
      else { glide = false; go(+button.dataset.slide); }
      if (button.hidden) view.focus({ preventScroll: true });
    }
    return true;
  };
  item.key = function (e) {
    if (!fly.isOpen()) return;
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') { if (e.key !== 'Tab') { var was = !!tween; glide = false; if (was) go(Math.round(at)); } return; }
    e.preventDefault();
    by(e.key === 'ArrowRight' ? 1 : -1);
  };
})();

// Wayang laptop: flies to the middle; the lid and the base are straightened (the screen faces you, the keyboard stays below it).
// The screen is a small website: six pages under each other that scroll, and its menu glides to a page.
(function () {
  var hit = document.querySelector('.wy .fly-hit');
  if (!hit) return;
  var PAGES = 6, PW = 619, PH = 348, PIC_W = 1398, PIC_H = 1362;   // pages are 16:9; PIC = the laptop photo
  // on the photo (picture units): the lit screen, and the top of the base, both clockwise from the top left (the base: hinge first)
  var SCREEN = [[102, 379], [903, 64], [880, 561], [116, 908]];
  var BASE = [[112, 984], [886, 626], [1394, 886], [596, 1304]];
  var LID = [[78, 352], [82, 334], [92, 320], [110, 309], [135, 302], [895, 9], [912, 13], [920, 27], [921, 45], [900, 470], [893, 610], [886, 628], [112, 984], [100, 978], [88, 955], [80, 930]];
  // the menu drawn in every page picture (800x450 units): label, left, right, page it leads to (0 to 5)
  var MENU = [['Profil', 316, 376, 0], ['Tentang Kami', 380, 484, 1], ['Koleksi', 490, 558, 3], ['Event', 566, 626, 4], ['Kontak Kami', 632, 730, 5]];
  var MENU_Y = 25 / 450, MENU_H = 36 / 450;   // its height in the page
  var LIT = [0, 1, 1, 2, 3, 3];                // the item each page picture draws highlighted

  var item = { hit: hit, cls: 'wy-view', label: 'Museum Wayang website on a laptop', openLabel: 'Open the Museum Wayang website on a laptop',
    closeLabel: 'Close laptop', points: SCREEN.concat(BASE), ms: WY_FLY };
  var fly = flyer(item), view = fly.view;

  function poly(points) {
    return 'polygon(' + points.map(function (p) { return p[0] + 'px ' + p[1] + 'px'; }).join(',') + ')';
  }
  function pic(clip) {
    var img = make('img', 'fly-mock', view);
    img.alt = '';
    img.draggable = false;
    img.style.width = PIC_W + 'px';
    img.style.height = PIC_H + 'px';
    if (clip) img.style.clipPath = poly(clip);
    return img;
  }
  var full = pic(), base = pic([[108, 982], [886, 622], [1260, 806], [1300, 826], [1340, 846], [1380, 870], [1394, 886], [596, 1304]]), lid = pic(LID);
  var body = make('div', 'wy-body', view);
  var screen = make('div', 'wy-screen', view);
  screen.setAttribute('role', 'group');
  screen.setAttribute('aria-label', 'Museum Wayang website');
  var scroller = make('div', 'wy-scroll', screen), images = [];
  scroller.tabIndex = -1;   // the keys are handled on the dialog; Tab goes to the menu
  for (var i = 0; i < PAGES; i++) {
    var img = make('img', '', scroller);
    img.alt = 'Museum Wayang website page ' + (i + 1);
    img.draggable = false;
    images.push(img);
  }
  var buttons = MENU.map(function (m) {
    var b = make('button', 'wy-menu', screen, m[0]);
    b.dataset.page = m[3];
    return b;
  });
  fly.addClose();

  var Sw = 0, Sh = 0, left = 0, top = 0, corners = [], area = [], tween = null, asked = false;

  // a point through a matrix3d made by warp()
  function project(m, p) {
    var v = m.slice(9, -1).split(',').map(Number), d = v[3] * p[0] + v[7] * p[1] + 1;
    return [(v[0] * p[0] + v[4] * p[1] + v[12]) / d, (v[1] * p[0] + v[5] * p[1] + v[13]) / d];
  }
  function quad(x, y, w, h) { return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]; }

  function load() {   // pictures come only when the laptop is wanted
    if (asked) return;
    asked = true;
    var href = fly.picture.getAttribute('href');
    [full, base, lid].forEach(function (img) { img.src = href; });
    images.forEach(function (img, k) { img.src = 'wayang/page-0' + (k + 1) + '.jpg'; });
  }

  function place() {   // the five buttons sit on the menu of the page picture that shows its menu now
    var st = scroller.scrollTop, half = Sh * MENU_H / 2, y = ((Sh * MENU_Y - st) % Sh + Sh) % Sh;
    var lit = LIT[Math.max(0, Math.min(PAGES - 1, Math.round(st / Sh)))];
    if (y >= Sh - half) y -= Sh;
    buttons.forEach(function (b, k) {
      b.style.transform = 'translateY(' + (y - half) + 'px)';
      if (k === lit) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
    });
  }

  function fit() {
    // at the size of one page picture (619x348): the screen, the keyboard part under it and the whole thing
    var m = warp(SCREEN, quad(0, 0, PW, PH)), hl = project(m, BASE[0]), hr = project(m, BASE[1]);
    var y = (hl[1] + hr[1]) / 2, f = (hr[0] - hl[0]) * WY_FLARE, deep = (hr[0] - hl[0]) * WY_DEPTH;
    var keys = [[hl[0], y], [hr[0], y], [hr[0] + f, y + deep], [hl[0] - f, y + deep]];
    var all = LID.map(function (p) { return project(m, p); }).concat(keys);
    var x0 = Math.min.apply(0, all.map(function (p) { return p[0]; })), x1 = Math.max.apply(0, all.map(function (p) { return p[0]; }));
    var y0 = Math.min.apply(0, all.map(function (p) { return p[1]; })), y1 = Math.max.apply(0, all.map(function (p) { return p[1]; }));
    var cw = view.clientWidth, ch = view.clientHeight, old = Sh, st = scroller.scrollTop;
    var s = Math.min(cw * WY_WIDE / (x1 - x0), ch * WY_HIGH / (y1 - y0), WY_MAX / PW);
    Sh = Math.max(40, Math.floor(PH * s));   // whole pixels, so a page is exactly one screen
    s = Sh / PH;
    Sw = PW * s;
    left = Math.round(cw / 2 - s * (x0 + x1) / 2);
    top = Math.round(ch / 2 - s * (y0 + y1) / 2);
    var at = function (p) { return [left + p[0] * s, top + p[1] * s]; };
    corners = quad(left, top, Sw, Sh).concat(keys.map(at));
    area = [at([x0, y0]), at([x1, y1])];
    screen.style.width = Sw + 'px';
    screen.style.height = Sh + 'px';
    images.forEach(function (img) { img.style.height = Sh + 'px'; });
    MENU.forEach(function (m, k) {
      var b = buttons[k].style;
      b.left = m[1] / 800 * Sw + 'px';
      b.width = (m[2] - m[1]) / 800 * Sw + 'px';
      b.height = Sh * MENU_H + 'px';
    });
    if (old && old !== Sh) {   // same place in the pages after a resize
      var k = Sh / old;
      scroller.scrollTop = st * k;
      if (tween) { tween.from *= k; tween.to *= k; }
    }
    body.style.left = area[0][0] + 'px';
    body.style.top = area[0][1] + 'px';
    body.style.width = area[1][0] - area[0][0] + 'px';
    body.style.height = area[1][1] - area[0][1] + 'px';
    place();
  }

  function render(e) {
    var flying = fly.t < 1, now = fly.between(corners, e), m = warp(SCREEN, now.slice(0, 4));
    lid.style.transform = full.style.transform = m;
    base.style.transform = warp(BASE, now.slice(4));
    full.style.display = e < 0.3 ? '' : 'none';   // the photo with its shadow goes while the two parts straighten
    full.style.opacity = 1 - clamp(e / 0.3);
    screen.classList.toggle('flying', flying);
    screen.style.left = flying ? '0' : left + 'px';
    screen.style.top = flying ? '0' : top + 'px';
    screen.style.transform = flying ? warp(quad(0, 0, Sw, Sh), now.slice(0, 4)) : '';   // at rest: sharp
    screen.style.opacity = flying ? clamp((e - 0.25) / 0.4) : '';   // straight website in, over the photo's screen
  }

  // glide to a scroll position (px); a new glide, a wheel turn or a touch ends the one before
  function glideTo(to, ms) {
    var max = scroller.scrollHeight - Sh, from = scroller.scrollTop;
    to = Math.max(0, Math.min(max, to));
    if (tween && tween.to === to) return;
    tween = null;
    if (Math.abs(to - from) < 1 || calm.matches) { scroller.scrollTop = to; place(); return; }
    tween = { from: from, to: to, time: 0, ms: ms || Math.min(WY_GLIDE_MAX, 250 + (WY_GLIDE - 250) * Math.abs(to - from) / Sh) };
    fly.run();
  }
  function stop() { tween = null; }

  function move(dt) {
    if (!tween) return false;
    tween.time += dt;
    var p = clamp(tween.time / tween.ms);
    scroller.scrollTop = p === 1 ? tween.to : tween.from + (tween.to - tween.from) * smooth(p);
    if (p === 1) tween = null;
    place();
    return !!tween;
  }

  scroller.addEventListener('scroll', place, { passive: true });
  scroller.addEventListener('wheel', stop, { passive: true });
  scroller.addEventListener('pointerdown', stop);
  view.addEventListener('dragstart', function (e) { e.preventDefault(); });

  item.load = load;
  item.decoded = function () {
    return Promise.all([full, base, lid].concat(images).map(function (img) { return img.decode().catch(function () {}); }));
  };
  item.reset = function () {   // always page 1 when it opens
    tween = null;
    scroller.style.overflowY = '';
    scroller.scrollTop = 0;
  };
  item.fit = fit;
  item.render = render;
  item.move = move;
  item.holds = function () { return false; };   // flies back while the website scrolls back to page 1
  item.shut = function () { return !tween; };
  item.focus = function () { return view; };
  item.close = function () {
    scroller.style.overflowY = 'hidden';   // no more scrolling, also none still running on after a flick
    glideTo(0, WY_BACK);
  };
  item.end = function () { scroller.style.overflowY = ''; };
  item.inside = function (el) { return !!el && (screen.contains(el) || el === body); };
  item.click = function (button) {
    if (!screen.contains(button)) return false;
    if (fly.isOpen() && !fly.closing()) glideTo(button.dataset.page * Sh);
    return true;
  };
  item.key = function (e) {
    if (!fly.isOpen() || fly.closing() || e.altKey || e.ctrlKey || e.metaKey) return;
    var now = tween ? tween.to : scroller.scrollTop, on = e.target.closest && e.target.closest('button'), to;
    if (e.key === 'ArrowDown') to = now + Sh * WY_STEP;
    else if (e.key === 'ArrowUp') to = now - Sh * WY_STEP;
    else if (e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey && !on)) to = now + Sh;
    else if (e.key === 'PageUp' || (e.key === ' ' && e.shiftKey && !on)) to = now - Sh;
    else if (e.key === 'Home') to = 0;
    else if (e.key === 'End') to = scroller.scrollHeight;
    else return;
    e.preventDefault();
    glideTo(to);
  };
})();

// Menu highlight follows the section on screen.
(function () {
  var sections = document.querySelectorAll('section');
  var links = document.querySelectorAll('nav a');

  function update() {
    var line = window.innerHeight * 0.4;   // the section crossing this height is "on screen"
    var current = 'home';
    sections.forEach(function (s) {
      if (s.getBoundingClientRect().top <= line) current = s.dataset.menu;
    });
    // at the very bottom the last section is current even if it sits low
    if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) current = 'contact';
    links.forEach(function (a) {
      if (a.dataset.menu === current) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
  }

  ['scroll', 'resize', 'load', 'pageshow', 'hashchange'].forEach(function (e) {
    window.addEventListener(e, update, { passive: true });
  });
  update();
})();
