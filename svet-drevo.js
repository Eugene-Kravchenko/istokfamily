/* Живое древо демо-кабинета: двигать, приближать, искать, дополнять, звать родных, скачать картинкой.
   Рисуется на холсте размером с экран, раскладка считается сама, поэтому людей можно добавлять куда угодно.
   Дополнения живут в браузере посетителя (localStorage) и в ссылке для родных (после #). На сервер ничего не уходит. */
(function () {
  'use strict';
  var d = document, W = window, R = W.ROD, K = '/istokfamily/img/kabinet/', LS = 'istok-demo-rod';
  var root = d.getElementById('drevo');
  if (!root || !R) return;
  var M = R.M, E = R.E, cv = root.querySelector('canvas'), c = cv.getContext('2d'), box = $('#who'), glow = root.querySelector('.dr-glow');
  var calm = W.matchMedia('(prefers-reduced-motion: reduce)'), touch = W.matchMedia('(pointer: coarse)');
  var P, F, par, fams, N = {}, seq = [], stage = 6, sel = '', view = 'vy', role = 'own', linked = false, open = {}, ops = [], acc = { mama: 'add', bab: 'look' };
  var cam = { x: 0, y: 0, s: .8, o: 0 }, VW = 0, VH = 0, dpr = 1, dirty = true, anim = null, light = null, hot = '', era = '', eraAt = '', started = false, way = {};
  var only = null, out = false, turn = {}, lane = {}, GAP = 28;   /* only: кого рисуем в картинке; out: рисуем картинку; turn и lane: с какой стороны жена и где стоит прямая линия */
  /* два вида: при лампе и при дневном свете; краски холста, остальное в стилях (.is-light) */
  var TONE = {
    dark: { card: '#f4ead3', rim: '', shade: 'rgba(0,0,0,.3)', name: '#261b12', sub: '#4c3a29', yr: '#574431', wire: '#cbb48a', wa: .55, main: '#f2b45e', sel: '#ffd796', fold: ['#241b13', 'rgba(239,227,200,.4)', '#efe3c8'], live: ['#2b2017', '#d48f3d', '#f6edd9', '#d8c7a6'], bg: '#1a140f', head: '#f6edd9', note: '#bba98b' },
    light: { card: '#fffaec', rim: 'rgba(87,68,49,.3)', shade: 'rgba(87,60,30,.2)', name: '#261b12', sub: '#4c3a29', yr: '#574431', wire: '#7d6547', wa: .75, main: '#bf7418', sel: '#9a2c17', fold: ['#eadbb9', 'rgba(87,68,49,.5)', '#3a2a1c'], live: ['#f1e2bf', '#bf7418', '#261b12', '#574431'], bg: '#efe3c8', head: '#261b12', note: '#574431' }
  };
  TONE.white = Object.assign({}, TONE.light, { card: '#ffffff', bg: '#ffffff', shade: 'rgba(0,0,0,0)', rim: 'rgba(87,68,49,.45)' });
  var T = TONE.dark, LIGHT = LS + '-svet';
  var SERIF = '"Brygada 1918", Georgia, serif', SANS = '"Golos Text", "Segoe UI", sans-serif';

  function $(s, r) { return (r || d).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); }
  function esc(s) { var e = d.createElement('i'); e.textContent = s == null ? '' : s; return e.innerHTML.replace(/"/g, '&quot;'); }
  function nb(s) { return esc(s).replace(/(^|[\s(«])([А-Яа-яё]{1,2}) /g, '$1$2 ').replace(/ —/g, ' —').replace(/(\d) (года?|лет)/g, '$1 $2').replace(/(\d)-([а-я])/g, '$1\u2060-\u2060$2'); }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function ic(n) { return '<svg class="ico" aria-hidden="true"><use href="#' + n + '"/></svg>'; }
  function has(a, x) { return a.indexOf(x) >= 0; }

  /* ---------- память: дополнения посетителя ---------- */
  var LEVEL = { look: 'Только смотрит', add: 'Дополняет древо', own: 'Ведёт вместе с вами' };
  var MAY = { look: 'Открывает древо, отчёты и документы, но ничего не меняет.', add: 'Добавляет людей и фотографии, записывает, что помнит.', own: 'Может всё то же, что и вы, и приглашает родных.' };
  /* из чужой ссылки берём только то, что умеем показать, и только простой текст */
  function clean(a) {
    var id = /^[a-z0-9]{1,24}$/i;
    return (Array.isArray(a) ? a : []).slice(0, 400).filter(function (o) { return o && /^(add|set|mem)$/.test(o.op) && id.test(o.id) && (o.op !== 'add' || (id.test(o.to) && /^(par|mate|kid|sib)$/.test(o.rel))); }).map(function (o) {
      var r = { op: o.op, id: o.id, to: o.to, rel: o.rel, x: o.x === 'm' ? 'm' : 'f' };
      ['n', 'o', 'y', 't'].forEach(function (k) { if (o[k] != null) r[k] = String(o[k]).slice(0, 600); });
      return r;
    });
  }
  function load() {
    try { var s = JSON.parse(localStorage.getItem(LS) || '{}'); ops = s.o || []; acc = s.a || acc; } catch (e) { ops = []; }
    var m = location.hash.match(/^#dlya=(.+)$/);
    if (m) try {
      var g = JSON.parse(decodeURIComponent(escape(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')))));
      ops = clean(g.o); view = /^[a-z0-9+]+$/i.test(g.v) ? g.v : 'vy'; role = LEVEL[g.r] ? g.r : 'look'; linked = true;
    } catch (e) { view = 'vy'; role = 'own'; }
  }
  function save() {
    if (linked) { history.replaceState(history.state, '', url(view, role)); return true; }
    try { localStorage.setItem(LS, JSON.stringify({ o: ops, a: acc })); return true; } catch (e) { return false; }
  }
  function build() {
    P = {}; Object.keys(R.P).forEach(function (k) { P[k] = Object.assign({}, R.P[k]); });
    F = R.F.map(function (f) { return Object.assign({}, f, { p: f.p.slice(), k: f.k.slice() }); });
    index(); ops.forEach(function (o) { run(o); index(); });
    if (!P[view]) view = 'vy';
  }
  function index() {
    par = {}; fams = {};
    F.forEach(function (f) {
      f.k.concat(f.more || []).forEach(function (k) { par[k] = f; });
      f.p.forEach(function (p) { (fams[p] = fams[p] || []).push(f); });
      if (f.more) P['+' + f.id] = { fold: f.id, n: 'ещё ' + f.more.length, f: f.f };
    });
  }
  function run(o) {
    var f;
    if (o.op === 'set' && P[o.id]) { ['n', 'o', 'y', 't', 'img'].forEach(function (k) { if (o[k] != null) P[o.id][k] = o[k]; }); return; }
    if (o.op === 'mem' && P[o.id]) { (P[o.id].mem = P[o.id].mem || []).push(o); return; }
    if (o.op !== 'add' || !P[o.to]) return;
    P[o.id] = { n: o.n, o: o.o, y: o.y, t: o.t, img: o.img, x: o.x, mine: 1, f: P[o.to].f };
    if (o.rel === 'par') {
      f = par[o.to]; if (f) f.p.push(o.id); else F.push({ id: 'f' + o.id, p: [o.id], k: [o.to] });
    } else if (o.rel === 'mate') {
      f = (fams[o.to] || []).filter(function (x) { return x.p.length === 1; })[0];
      if (f) f.p.push(o.id); else F.push({ id: 'f' + o.id, p: [o.to, o.id], k: [] });
    } else if (o.rel === 'kid') {
      f = (fams[o.to] || []).filter(function (x) { return x.k.length; })[0] || (fams[o.to] || [])[0];
      if (f) f.k.push(o.id); else F.push({ id: 'f' + o.id, p: [o.to], k: [o.id] });
    } else if (par[o.to]) par[o.to].k.push(o.id);
  }

  /* ---------- кто кому кем приходится ---------- */
  function pra(n, s) { return n < 5 ? new Array(n + 1).join('пра') + s : s + ', ' + n + ' раз «пра»'; }
  function anc(n, x) { return n === 1 ? (x === 'm' ? 'папа' : 'мама') : pra(n - 2, x === 'm' ? 'дед' : 'бабушка'); }
  function desc(n, x) {
    if (n === 1) return x === 'm' ? 'сын' : x === 'f' ? 'дочь' : 'ребёнок';
    var a = pra(n - 2, 'внук'), b = pra(n - 2, 'внучка');
    return x === 'm' ? a : x === 'f' ? b : a + ' или ' + b;
  }
  function gen(s) {
    var w = s.split(' ')[0].replace(/,$/, ''), t = s.slice(w.length);
    var m = { 'папа': 'папы', 'мама': 'мамы', 'сын': 'сына', 'дочь': 'дочери', 'брат': 'брата', 'вы': 'ваш', 'ребёнок': 'ребёнка', 'муж': 'мужа', 'жена': 'жены' }[w];
    return (m || (/(дед|внук|племянник)$/.test(w) ? w + 'а' : w.replace(/ка$/, 'ки').replace(/ца$/, 'цы').replace(/ра$/, 'ры'))) + t;
  }
  function ups(id) {
    var o = {}, q = [id], i, f; o[id] = { n: 0 };
    for (i = 0; i < q.length; i++) { f = par[q[i]]; if (f) f.p.forEach(function (p) { if (!o[p]) { o[p] = { n: o[q[i]].n + 1, c: q[i] }; q.push(p); } }); }
    return o;
  }
  function blood(x, r) {
    if (x === r) return 'вы';
    var A = ups(r), B = ups(x), s = P[x].x, best = null, k, a, b, y;
    if (A[x]) return anc(A[x].n, s);
    if (B[r]) return desc(B[r].n, s);
    for (k in A) if (B[k] && (!best || A[k].n + B[k].n < A[best].n + B[best].n)) best = k;
    if (!best) return '';
    a = A[best].n; b = B[best].n; y = A[best].c;
    if (a === 1) return b === 1 ? (s === 'm' ? 'брат' : 'сестра') : b === 2 ? (s === 'm' ? 'племянник' : 'племянница') : 'родня по брату или сестре';
    if (a === 2 && b === 1) return s === 'm' ? 'дядя' : 'тётя';
    if (a === 2 && b === 2) return s === 'm' ? 'двоюродный брат' : 'двоюродная сестра';
    y = gen(anc(a - 1, P[y].x));
    return b === 1 ? (s === 'm' ? 'брат ' : 'сестра ') + y : b === 2 ? (s === 'm' ? 'племянник ' : 'племянница ') + y : 'дальняя родня';
  }
  function kin(x, r) {
    r = r || view;
    var p = P[x], k, i, j, q, f = fams[x] || [];
    if (p.q) return 'возможный предок';
    k = blood(x, r); if (k) return k;
    for (i = 0; i < f.length; i++) for (j = 0; j < f[i].p.length; j++) {
      q = f[i].p[j]; if (q === x) continue;
      k = blood(q, r); if (k) return (p.x === 'm' ? 'муж' : 'жена') + (k === 'вы' ? '' : ' ' + gen(k));
    }
    for (i = 0; i < f.length; i++) for (j = 0; j < f[i].k.length; j++) {
      q = f[i].k[j]; k = blood(q, r); if (k) return (p.x === 'm' ? 'отец ' : 'мать ') + gen(k);
      if ((k = kin(q, r))) return (p.x === 'm' ? 'отец ' : 'мать ') + gen(k);
    }
    return 'родня';
  }
  function early(p) { return p.ask3 && stage < 3; }
  function first(id) { var p = P[id]; return early(p) ? p.ask3[0] : p.n || cap(id === view ? 'вы' : kin(id)); }
  function name(id) { var p = P[id]; return first(id) + (p.o && !early(p) ? (p.o === 'младший' ? '-' : /^[а-я]/.test(p.o) ? ', ' : ' ') + p.o : ''); }
  function alive(id) { var p = P[id]; return p.live || (p.mine && !/\d{4}.*\d{4}/.test(p.y || '') && !/ум/.test(p.y || '')); }

  /* ---------- раскладка: прямая линия стоит на одной вертикали, остальные пристраиваются по бокам ---------- */
  function vis(id) { return P[id] && (P[id].f || 1) <= stage && (!only || only[id]); }
  function maid(p) { return p.b && stage >= (p.bf || 1) ? 'урожд. ' + p.b : ''; }
  function size(id) {
    var p = P[id];
    if (p.fold) return [98, 40, 'fold'];
    var m = maid(p) ? 18 : 0;
    if (p.img || (p.k && !early(p))) return [164, 232 + m, 'photo'];
    if (p.ask || early(p)) return [164, 78, 'ask'];
    if (p.live) return [164, 78, 'live'];
    if (p.h) return has(M, id) || p.o ? [164, 132 + m, 'hand'] : [142, 112, 'hand'];
    if (has(M, id) || p.o) return [148, 78 + m, 'card'];
    return [128, 60, 'card'];
  }
  function kidsOf(f) {
    var k = f.k.slice(), m = [];
    if (f.more && (f.f || 1) <= stage) m = open[f.id] ? f.more : ['+' + f.id];
    return (f.mr ? k.concat(m) : m.concat(k)).filter(vis);
  }
  function isMain(f) { return f.p.filter(function (p) { var i = M.indexOf(p); return i >= 0 && has(f.k, M[i + 1]); })[0]; }
  /* прямая линия спускается из середины пары: жена стоит то справа, то слева, поэтому нить остаётся прямой */
  function lanes() {
    var x = 0; turn = {}; lane = {};
    M.filter(vis).forEach(function (id) {
      var f = (fams[id] || []).filter(function (a) { return isMain(a) === id && a.p.filter(vis).length > 1; })[0];
      lane[id] = x; turn[id] = x > 20 ? -1 : 1;
      if (f) x += turn[id] * (size(id)[0] + GAP) / 2;
    });
  }
  function layout() { plan(); trace(); nav(); kick(); }
  function plan() {
    var g = {}, q = [], i, done = {}, rows = {}, of = {}, units = [], H = {}, Y = {}, old = N, top, ks;
    lanes();
    function put(id, n) { if (g[id] == null) { g[id] = n; q.push(id); } }
    M.forEach(function (id, n) { put(id, n); });
    for (i = 0; i < q.length; i++) {
      var id = q[i], n = g[id];
      (fams[id] || []).forEach(function (f) { f.p.forEach(function (p) { put(p, n); }); f.k.concat(f.more || [], f.more ? ['+' + f.id] : []).forEach(function (k) { put(k, n + 1); }); });
      if (par[id]) { par[id].p.forEach(function (p) { put(p, n - 1); }); }
    }
    function unit(id) {
      var ps = [], mi = M.indexOf(id), L, Rr, x = 0, u, left = turn[id] < 0;
      (fams[id] || []).forEach(function (f) { f.p.forEach(function (p) { if (p !== id && vis(p) && !done[p]) ps.push({ p: p, f: f }); }); });
      Rr = ps.filter(function (a) { return mi >= 0 && has(a.f.k, M[mi + 1]); }).slice(0, 1);
      if (!Rr.length) Rr = ps.slice(0, 1);
      L = ps.filter(function (a) { return a !== Rr[0]; });
      u = { g: g[id], m: [], main: mi >= 0 ? id : '', x: 0, fam: (left ? Rr : L).map(function (a) { return a.f; }) };
      (left ? Rr : L).map(function (a) { return a.p; }).concat(id, (left ? L : Rr).map(function (a) { return a.p; })).forEach(function (p, n) {
        var s = size(p); if (n) x += GAP; u.m.push({ id: p, dx: x + s[0] / 2 }); x += s[0]; done[p] = 1; of[p] = u;
      });
      u.w = x; u.m.forEach(function (m) { m.dx -= x / 2; });
      (fams[id] || []).forEach(function (f) { if (!has(u.fam, f)) u.fam.push(f); });
      (rows[u.g] = rows[u.g] || []).push(u); units.push(u);
      return u;
    }
    function visit(id) {
      if (done[id]) return;
      var u = unit(id);
      var mine = u.m.map(function (m) { return m.id; }).indexOf(id);
      u.m.forEach(function (m, n) { if (m.id !== id) up(m.id, n < mine && par[id] ? of[par[id].p[0]] : null); });
      u.fam.forEach(function (f) { kidsOf(f).forEach(visit); });
    }
    /* родители жены, стоящей слева, встают левее родителей мужа */
    function up(id, before) {
      var f = par[id], a = f && f.p.filter(vis)[0], row, at;
      if (!a || done[a]) return;
      var u = unit(a); row = rows[u.g];
      if (before && (at = row.indexOf(before)) >= 0) { row.pop(); row.splice(at, 0, u); }
      u.m.forEach(function (m) { up(m.id); });
      u.fam.forEach(function (x) { kidsOf(x).forEach(visit); });
    }
    top = M.filter(vis)[0]; visit(top); up(top);

    function at(id) { var u = of[id], k = u.m.filter(function (m) { return m.id === id; })[0]; return u.x + k.dx; }
    function joint(f) {
      var p = f.p.filter(function (x) { return of[x]; });
      if (p.length < 2) return at(p[0]);
      var a = p[0], b = p[1], t; if (at(a) > at(b)) { t = a; a = b; b = t; }
      return (at(a) + size(a)[0] / 2 + at(b) - size(b)[0] / 2) / 2;
    }
    function aim(u) {
      if (u.main) { u.t = u.x - at(u.main) + lane[u.main]; u.q = 1e6; return; }
      var s = 0, w = 0;
      u.m.forEach(function (m) { var f = par[m.id]; if (f && f.p.some(function (p) { return of[p]; })) { s += joint(f) - m.dx; w++; } });
      u.fam.forEach(function (f) {
        var k = kidsOf(f).filter(function (x) { return of[x]; });
        if (k.length) { s += (k.reduce(function (a, x) { return a + at(x); }, 0) / k.length - (joint(f) - u.x)) * .7; w += .7; }
      });
      u.t = w ? s / w : 0; u.q = 1;
    }
    function pack(row) {
      var off = 0, b = [];
      row.forEach(function (u, n) {
        if (n) { var v = row[n - 1], same = par[u.m[0].id] && par[u.m[0].id] === par[v.m[0].id]; off += (v.w + u.w) / 2 + (same ? 18 : 44); }
        u.off = off; b.push({ s: (u.t - off) * u.q, w: u.q, n: 1 });
        while (b.length > 1 && b[b.length - 2].s / b[b.length - 2].w > b[b.length - 1].s / b[b.length - 1].w) { var z = b.pop(), y = b[b.length - 1]; y.s += z.s; y.w += z.w; y.n += z.n; }
      });
      var j = 0; b.forEach(function (z) { for (var e = 0; e < z.n; e++, j++) row[j].x = row[j].off + z.s / z.w; });
    }
    ks = Object.keys(rows).map(Number).sort(function (a, b) { return a - b; });
    for (i = 0; i < 40; i++) (i % 2 ? ks.slice().reverse() : ks).forEach(function (k) { rows[k].forEach(aim); pack(rows[k]); });

    units.forEach(function (u) { u.m.forEach(function (m) { H[u.g] = Math.max(H[u.g] || 0, size(m.id)[1]); }); });
    var y = 0; ks.slice().reverse().forEach(function (k) { y -= H[k] + 92; Y[k] = y; });
    N = {}; seq = [];
    units.forEach(function (u) {
      u.m.forEach(function (m) {
        var s = size(m.id), o = old[m.id], n = { id: m.id, w: s[0], h: s[1], kind: s[2], tx: u.x + m.dx, ty: Y[u.g], g: u.g, rh: H[u.g], a: o ? o.a : 0, d: 0 };
        n.x = o ? o.x : n.tx; n.y = o ? o.y : n.ty; N[m.id] = n; seq.push(n);
      });
    });
    var fresh = seq.filter(function (n) { return !n.a; }).sort(function (a, b) { return b.ty - a.ty || Math.abs(a.tx) - Math.abs(b.tx); });
    fresh.forEach(function (n, i) { n.d = started && !calm.matches ? Math.min(i * 45, 900) : 0; if (!started || calm.matches) n.a = 1; });
  }

  /* путь от выбранного человека до вас */
  function trace() {
    way = {}; if (!sel || !N[sel] || !N[view]) return;
    var q = [sel], from = {}, i; from[sel] = null;
    function go(a, b) { if (N[b] && !(b in from)) { from[b] = a; q.push(b); } }
    for (i = 0; i < q.length && !(view in from); i++) {
      var a = q[i]; (fams[a] || []).forEach(function (f) { f.k.forEach(function (k) { go(a, k); }); });
      if (par[a]) par[a].p.forEach(function (p) { go(a, p); });
      (fams[a] || []).forEach(function (f) { f.p.forEach(function (p) { go(a, p); }); });
    }
    for (i = view; i; i = from[i]) way[i] = 1;
  }

  /* ---------- рисунок ---------- */
  var pics = {}, fits = {};
  function pic(src) {
    if (!pics[src]) { var i = new Image(); i.onload = kick; i.src = /^data:/.test(src) ? src : K + src + '.webp'; pics[src] = i; }
    var p = pics[src], t, k; if (!p.complete || !p.naturalWidth) return null;
    if (cam.s * dpr > .6) return p;
    if (!p.small) {   /* издалека хватает маленькой копии, с ней древо движется плавно */
      k = 110 / Math.min(p.naturalWidth, p.naturalHeight); t = p.small = d.createElement('canvas');
      t.naturalWidth = t.width = Math.round(p.naturalWidth * k); t.naturalHeight = t.height = Math.round(p.naturalHeight * k);
      t.getContext('2d').drawImage(p, 0, 0, t.width, t.height);
    }
    return p.small;
  }
  /* имя чернилами: одна и та же вырезка красится в нужный цвет */
  function ink(src, col, x, y, w, h) {
    var p = pics[src]; if (!p) { pic(src); return; } if (!p.complete || !p.naturalWidth) return;
    var far = cam.s * dpr < .5, k = col + far, t = (p.ink = p.ink || {})[k], z = far ? .3 : 1, g;
    if (!t) {
      t = p.ink[k] = d.createElement('canvas'); t.width = Math.ceil(p.naturalWidth * z); t.height = Math.ceil(p.naturalHeight * z); g = t.getContext('2d');
      g.drawImage(p, 0, 0, t.width, t.height); g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, t.width, t.height);
    }
    z = Math.min(w / t.width, h / t.height); c.drawImage(t, x + (w - t.width * z) / 2, y + (h - t.height * z) / 2, t.width * z, t.height * z);
  }
  function rr(x, y, w, h, r) { c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); }
  function text(s, x, y, px, max, font, col) {
    var k = s + px + max, z = fits[k];
    if (!z) { c.font = font.replace('%', px); z = fits[k] = Math.min(px, px * max / Math.max(1, c.measureText(s).width)); }
    c.font = font.replace('%', z.toFixed(2)); c.fillStyle = col; c.fillText(s, x, y);
  }
  var BOLD = '600 %px ' + SERIF, PLAIN = '400 %px ' + SANS, ITAL = 'italic 400 %px ' + SERIF;
  function card(n) {
    var p = P[n.id], x = n.x - n.w / 2, y = n.y, w = n.w, h = n.h, cx = n.x, far = cam.s < .42, b, im, iw, ask = n.kind === 'ask';
    if (n.a <= 0) return;
    c.globalAlpha = n.a;
    if (n.kind === 'fold') {
      rr(x, y, w, h, 20); c.fillStyle = T.fold[0]; c.fill(); c.lineWidth = 1.4; c.strokeStyle = hot === n.id ? T.sel : T.fold[1]; c.stroke();
      text(p.n, cx, y + 26, 15.5, w - 16, PLAIN, T.fold[2]); c.globalAlpha = 1; return;
    }
    if (n.kind === 'live' || ask) {
      var me = n.id === view;
      rr(x, y, w, h, 8); c.fillStyle = me ? '#f2b45e' : T.live[0]; c.fill();
      if (ask) c.setLineDash([6, 5]);
      c.lineWidth = 1.6; c.strokeStyle = me ? '#f2b45e' : T.live[1]; c.stroke(); c.setLineDash([]);
      text(first(n.id), cx, y + 35, 23, w - 20, BOLD, me ? '#120e0a' : T.live[2]);
      text(early(p) ? p.ask3[1] : ask ? p.o : p.n && n.id !== view ? kin(n.id) : me && !p.n && !out ? 'впишите своё имя' : me ? 'это вы' : out ? 'наши дни' : 'видите только вы', cx, y + 58, 14, w - 18, PLAIN, me ? '#33271c' : T.live[3]);
    } else {
      if (!far) { c.fillStyle = T.shade; rr(x + 3, y + 8, w - 6, h, 9); c.fill(); }
      rr(x, y, w, h, 6); c.fillStyle = T.card; c.fill();
      if (T.rim) { c.lineWidth = 1.2; c.strokeStyle = T.rim; c.stroke(); }
      if (p.mine) { c.setLineDash([6, 5]); c.lineWidth = 2; c.strokeStyle = '#d48f3d'; c.stroke(); c.setLineDash([]); }
      b = y;
      if (n.kind === 'photo') {
        im = pic(p.img || p.k); b = y + w - 8;
        if (im) { iw = im.naturalWidth; var ih = im.naturalHeight, z = Math.min(iw, ih); c.drawImage(im, (iw - z) / 2, (ih - z) * .3, z, z, x + 7, y + 7, w - 14, w - 14); }
        else { c.fillStyle = '#dcccaa'; c.fillRect(x + 7, y + 7, w - 14, w - 14); }
        if (p.s && !p.img) {   /* старые снимки подписаны почерком из документа */
          iw = c.createLinearGradient(0, b - 70, 0, b + 1); iw.addColorStop(0, 'rgba(20,12,6,0)'); iw.addColorStop(1, 'rgba(20,12,6,.82)');
          c.fillStyle = iw; c.fillRect(x + 7, b - 70, w - 14, 71); ink(p.s, '#fff1d0', x + 22, b - 44, w - 44, 38);
        }
      } else if (n.kind === 'hand') {
        b = y + (p.o ? 56 : 50); ink(p.h, T.name, x + 11, y + 10, w - 22, p.o ? 44 : 40);
      } else b = y + (h < 70 ? 2 : 5);
      text(p.n, cx, b + 27, far ? 34 : h < 70 || (p.h && !p.o) ? 18 : 21.5, w - 14, BOLD, T.name);
      if (!far) {
        iw = b + 45; im = maid(p);
        if (p.o) { text(p.o, cx, iw, 14, w - 16, PLAIN, T.sub); iw += 18; }
        if (im) { text(im, cx, iw, 14, w - 16, PLAIN, T.sub); iw += 18; }
        if (p.y) text(p.y, cx, iw, 13.5, w - 16, PLAIN, T.yr);
      }
    }
    if (sel === n.id || hot === n.id) {
      rr(x - 5, y - 5, w + 10, h + 10, 10); c.lineWidth = sel === n.id ? 3.5 : 2; c.globalAlpha = sel === n.id ? 1 : .6; c.strokeStyle = T.sel; c.stroke();
    }
    c.globalAlpha = 1;
  }
  function line(a, col, w, al) {
    c.beginPath(); a.forEach(function (p, i) {
      if (!i) c.moveTo(p[0], p[1]); else if (i < a.length - 1) c.arcTo(p[0], p[1], a[i + 1][0], a[i + 1][1], Math.min(12, Math.abs(p[0] - a[i - 1][0] || 12) / 2, Math.abs(a[i + 1][0] - p[0] || 12) / 2)); else c.lineTo(p[0], p[1]);
    });
    c.globalAlpha = al; c.lineWidth = w; c.strokeStyle = col; c.stroke(); c.globalAlpha = 1;
  }
  function wires() {
    var bright = [];
    F.forEach(function (f, fi) {
      var p = f.p.filter(function (x) { return N[x]; }), k = kidsOf(f).filter(function (x) { return N[x]; }), m = isMain(f), a, b, sx, sy, bus;
      if (!p.length) return;
      a = N[p[0]]; b = p[1] && N[p[1]];
      if (b) {
        if (a.x > b.x) { var t = a; a = b; b = t; }
        var yy = a.y + 32, on = way[a.id] && way[b.id];
        line([[a.x + a.w / 2, yy], [b.x - b.w / 2, yy]], on || m ? T.main : T.wire, m ? 4.5 : on ? 3 : 2, Math.min(a.a, b.a) * (on || m ? 1 : T.wa + .1));
      }
      if (!k.length) return;
      if (b) { sx = (a.x + a.w / 2 + b.x - b.w / 2) / 2; sy = a.y + 32; bus = a.y + a.rh + (m ? 48 : 26); }
      else { sx = a.x; sy = a.y + a.h; bus = a.y + a.rh + (has(M, a.id) ? 48 : 66); }
      k.forEach(function (id) {
        var n = N[id], al = Math.min(n.a, (N[p[0]] || n).a), thick = has(M, id) && m, on = way[id] && p.some(function (x) { return way[x]; });
        var pts = Math.abs(n.x - sx) < 2 ? [[sx, sy], [n.x, n.y]] : [[sx, sy], [sx, bus], [n.x, bus], [n.x, n.y]];
        if (thick || on) bright.push([pts, al, thick]); else line(pts, T.wire, 2, al * T.wa);
      });
    });
    bright.forEach(function (b) {
      if (b[2] && T === TONE.dark) line(b[0], T.main, 14, b[1] * .13);
      line(b[0], T.main, b[2] ? 4.5 : 3, b[1]);
    });
  }
  function handles() {
    var n = N[sel], o = []; if (!n || role === 'look' || P[sel].fold || P[sel].q) return o;
    var f = par[sel];
    if (!f || f.p.length < 2) o.push(['par', n.x, n.y - 20]);
    o.push(['kid', n.x, n.y + n.h + 20]);
    return o;
  }
  function draw() {
    var s = cam.s, i, n, x0, x1, y0, y1;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, VW, VH);
    glow.style.transform = 'translate(' + Math.round(light ? light[0] : VW / 2 + cam.o) + 'px,' + Math.round(light ? light[1] : VH * .46) + 'px)';
    c.translate(VW / 2 + cam.o, VH / 2); c.scale(s, s); c.translate(-cam.x, -cam.y);
    c.textAlign = 'center'; c.lineCap = 'round'; c.lineJoin = 'round';
    x0 = cam.x - (VW / 2 + cam.o) / s; x1 = x0 + VW / s; y0 = cam.y - VH / 2 / s; y1 = y0 + VH / s;
    wires();
    for (i = 0; i < seq.length; i++) { n = seq[i]; if (n.x + n.w > x0 && n.x - n.w < x1 && n.y + n.h + 20 > y0 && n.y - 20 < y1) card(n); }
    handles().forEach(function (h) {
      c.beginPath(); c.arc(h[1], h[2], 15, 0, 7); c.fillStyle = '#f2b45e'; c.fill(); c.lineWidth = 3; c.strokeStyle = T.bg; c.stroke();
      c.beginPath(); c.moveTo(h[1] - 6, h[2]); c.lineTo(h[1] + 6, h[2]); c.moveTo(h[1], h[2] - 6); c.lineTo(h[1], h[2] + 6); c.lineWidth = 2.4; c.strokeStyle = '#120e0a'; c.stroke();
    });
    mark();
  }
  var last = 0, raf = 0;
  function kick() { dirty = true; if (!raf) { last = 0; raf = requestAnimationFrame(tick); } }
  function ease(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function tick(now) {
    var dt = last ? Math.min(50, now - last) : 16, live = false, k; last = now; raf = 0;
    if (!VW) return;
    if (anim) {
      anim.t = anim.t || now; k = Math.min(1, (now - anim.t) / anim.ms);
      anim.step(anim.lin ? k : ease(k)); live = true; if (k >= 1) { var e = anim.end; anim = null; if (e) e(); }
    }
    seq.forEach(function (n) {
      if (n.d > 0) { n.d -= dt; live = true; return; }
      if (n.a < 1) { n.a = Math.min(1, n.a + dt / 420); live = true; }
      var f = calm.matches ? 1 : 1 - Math.pow(.004, dt / 420), dx = n.tx - n.x, dy = n.ty - n.y;
      if (Math.abs(dx) + Math.abs(dy) > .4) { n.x += dx * f; n.y += dy * f; live = true; } else { n.x = n.tx; n.y = n.ty; }
    });
    draw(); dirty = false;
    if (live && !raf) raf = requestAnimationFrame(tick);
  }

  /* год и событие того поколения, что сейчас перед глазами */
  function mark() {
    var best = '', m = 1e9; M.forEach(function (id) { var n = N[id]; if (n) { var q = Math.abs(n.y + n.h / 2 - cam.y); if (q < m) { m = q; best = id; } } });
    if (best + stage === eraAt) return; era = best; eraAt = best + stage;
    var e = R.E0[best]; e = e && stage < e[0] ? e.slice(1) : E[best];
    $('.dr-era b', root).textContent = e[0]; $('.dr-era span', root).textContent = e[1];
    $$('.dr-nav button', root).forEach(function (b) { b.setAttribute('aria-current', b.getAttribute('data-go') === best ? 'true' : 'false'); });
  }
  function nav() {
    $('.dr-nav', root).innerHTML = M.filter(function (id) { return N[id]; }).map(function (id) {
      return '<li><button type="button" data-go="' + id + '" aria-current="' + (id === era) + '"><i></i><span>' + esc(first(id)) + '</span></button></li>';
    }).join('');
  }

  /* ---------- камера ---------- */
  function base() { return Math.max(.78, Math.min(1, VW / 1180)); }
  function side() { return VW <= 760 ? 0 : (VW > 900 ? 70 : 0) - (root.classList.contains('has-who') ? (box.offsetWidth || 340) / 2 : 0); }
  function fly(to, ms, end) {
    root.classList.remove('is-fly');
    var a = { x: cam.x, y: cam.y, s: cam.s, o: cam.o }; to = Object.assign({ x: a.x, y: a.y, s: a.s, o: side() }, to);
    if (calm.matches || ms === 0) { Object.assign(cam, to); anim = null; kick(); if (end) end(); return; }
    anim = { ms: ms || 800, step: function (k) { ['x', 'y', 's', 'o'].forEach(function (i) { cam[i] = a[i] + (to[i] - a[i]) * k; }); }, end: end }; kick();
  }
  function home(ms) {
    var n = N.sem || N.anna; if (!n) return;
    fly({ x: n.tx, y: n.ty + n.h / 2, s: base() * .92, o: side() }, ms);
  }
  function see(id, ms) {
    var n = N[id]; if (!n) return;
    var low = sel && VW <= 760, s = Math.max(cam.s, base() * .9);
    fly({ x: n.tx, y: n.ty + n.h / 2 + (low ? VH * .24 / s : 0), s: s, o: side() }, ms || 750);
  }
  function fit() {
    var a = seq.filter(function (n) { return !P[n.id].fold; }), x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    a.forEach(function (n) { x0 = Math.min(x0, n.tx - n.w / 2); x1 = Math.max(x1, n.tx + n.w / 2); y0 = Math.min(y0, n.ty); y1 = Math.max(y1, n.ty + n.h); });
    var w = VW - (VW > 900 ? 180 : 0) - (root.classList.contains('has-who') ? box.offsetWidth : 0), up = VW > 900 ? 20 : 64, dn = VW > 900 ? 20 : 120, s = Math.min(w / (x1 - x0 + 80), (VH - up - dn) / (y1 - y0));
    s = Math.max(.1, Math.min(s, base())); fly({ x: (x0 + x1) / 2, y: (y0 + y1) / 2 + (dn - up) / 2 / s, s: s }, 1100);
  }
  function zoom(k, px, py) {
    var s = Math.max(.1, Math.min(2.6, cam.s * k)), x = px == null ? VW / 2 + cam.o : px, y = py == null ? VH / 2 : py;
    cam.x += (x - VW / 2 - cam.o) * (1 / cam.s - 1 / s); cam.y += (y - VH / 2) * (1 / cam.s - 1 / s); cam.s = s; stop(); kick();
  }
  /* пролёт от первого служилого до вашей прабабушки */
  function flight() {
    var top = N[M.filter(vis)[0]], end = N.sem; if (!top || !end) return;
    if (calm.matches) { see(top.id); return; }
    pick(''); var a = top.ty + top.h / 2, b = end.ty + end.h / 2, s = base();
    cam.x = (GAP + 164) / 4; cam.o = VW > 900 ? Math.min(170, VW * .13) : 0; cam.y = a; cam.s = s * 1.12; root.classList.add('is-fly');
    anim = { ms: 1000 * Math.max(4, M.indexOf('sem') - M.indexOf(top.id)) * 1.15, lin: 1, step: function (k) {
      var e = k < .08 ? k * k / .16 * 1 : k > .9 ? 1 - Math.pow(1 - k, 2) / .2 * .96 : k; e = Math.max(0, Math.min(1, e));
      cam.y = a + (b - a) * e; cam.s = s * (1.12 - .2 * k);
    }, end: land };
    kick();
  }
  function land() { root.classList.remove('is-fly'); if (VW > 760 && !sel) pick('sem'); else home(700); }
  function stop() { if (anim) anim = null; root.classList.remove('is-fly'); }

  /* ---------- мышь и пальцы ---------- */
  var pts = {}, drag = null;
  function pos(e) { var r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  function world(p) { return [cam.x + (p[0] - VW / 2 - cam.o) / cam.s, cam.y + (p[1] - VH / 2) / cam.s]; }
  function hit(p) {
    var w = world(p), i, n, h = handles();
    for (i = 0; i < h.length; i++) if (Math.hypot(w[0] - h[i][1], w[1] - h[i][2]) < Math.max(17, 20 / cam.s)) return '*' + h[i][0];
    for (i = seq.length - 1; i >= 0; i--) { n = seq[i]; if (n.a > .5 && Math.abs(w[0] - n.x) < n.w / 2 + 4 && w[1] > n.y - 4 && w[1] < n.y + n.h + 4) return n.id; }
    return '';
  }
  var pushed = false;   /* кнопка «Назад» на телефоне сворачивает древо, а не уводит со страницы */
  W.addEventListener('popstate', function () { if ($('dialog[open]')) return; pushed = false; setFull(false); });
  W.addEventListener('hashchange', function () { if (/^#dlya=/.test(location.hash)) location.reload(); });
  function full() { return root.classList.contains('is-full'); }
  function setFull(on) {
    if (on === full()) return;
    if (on && !pushed) { history.pushState({ dr: 1 }, ''); pushed = true; }
    root.classList.toggle('is-full', on); d.documentElement.classList.toggle('dr-lock', on);
    var b = $('[data-dr="full"]', root); b.setAttribute('aria-pressed', on); $('span', b).textContent = on ? 'Свернуть' : 'На весь экран';
    resize(); if (!on && VW <= 760) pick(''); else if (sel) see(sel, 300); else kick();
  }
  cv.addEventListener('pointerdown', function (e) {
    if (e.button) return;
    if (e.pointerType !== 'touch' || full()) stop();   /* страницу листают пальцем поверх древа: пролёт не сбиваем */
    pts[e.pointerId] = pos(e); drag = { m: 0, p: pos(e), v: [0, 0] };
    if (e.pointerType !== 'touch' || full()) cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener('pointermove', function (e) {
    var p = pos(e), o = pts[e.pointerId], k = Object.keys(pts);
    if (!o) { if (e.pointerType === 'mouse') { light = p; var h = hit(p); hot = h.charAt(0) === '*' ? '' : h; cv.style.cursor = h ? 'pointer' : 'grab'; kick(); } return; }
    if (k.length === 2) {
      var q = pts[k[0] == e.pointerId ? k[1] : k[0]], a = Math.hypot(o[0] - q[0], o[1] - q[1]), b = Math.hypot(p[0] - q[0], p[1] - q[1]);
      zoom(b / Math.max(1, a), (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
    }
    var dx = (p[0] - o[0]) / k.length, dy = (p[1] - o[1]) / k.length;
    if (e.pointerType === 'touch' && !full()) dy = 0;
    drag.m += Math.abs(dx) + Math.abs(dy); drag.v = [dx, dy]; drag.at = e.timeStamp;
    if (drag.m > 4) { stop(); cam.x -= dx / cam.s; cam.y -= dy / cam.s; cv.style.cursor = 'grabbing'; light = e.pointerType === 'mouse' ? p : null; kick(); }
    pts[e.pointerId] = p;
  });
  function upp(e) {
    if (!pts[e.pointerId]) return;
    delete pts[e.pointerId];
    if (Object.keys(pts).length || !drag) return;
    if (e.type === 'pointerup' && drag.m < 7) tap(hit(pos(e)), e);
    else if (e.type === 'pointerup' && e.timeStamp - drag.at < 60 && !calm.matches) {
      var v = drag.v, x = cam.x, y = cam.y; anim = { ms: 620, lin: 1, step: function (k) { var t = (1 - Math.pow(1 - k, 3)) * 11; cam.x = x - v[0] * t / cam.s; cam.y = y - v[1] * t / cam.s; } }; kick();
    }
    drag = null; cv.style.cursor = 'grab';
  }
  cv.addEventListener('pointerup', upp); cv.addEventListener('pointercancel', upp);
  cv.addEventListener('pointerleave', function () { light = null; hot = ''; kick(); });
  function tap(id, e) {
    if (!id) { if (sel) pick(''); return; }
    if (id.charAt(0) === '*') { panel('add', id.slice(1)); return; }
    if (P[id].fold) { open[P[id].fold] = 1; layout(); return; }
    if (e.pointerType === 'touch' && !full()) setFull(true);
    pick(id);
  }
  cv.addEventListener('dblclick', function (e) { var p = pos(e); if (!hit(p)) zoom(1.5, p[0], p[1]); });
  var tipT;
  cv.addEventListener('wheel', function (e) {
    if (full() || e.ctrlKey || e.metaKey) { e.preventDefault(); var p = pos(e); stop(); zoom(Math.exp(-e.deltaY * (e.ctrlKey ? .008 : .0016)), p[0], p[1]); return; }
    root.classList.add('is-tip'); clearTimeout(tipT); tipT = setTimeout(function () { root.classList.remove('is-tip'); }, 1400);
  }, { passive: false });
  cv.addEventListener('keydown', function (e) {
    var k = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (k) { e.preventDefault(); stop(); fly({ x: cam.x + k[0] * 190 / cam.s, y: cam.y + k[1] * 190 / cam.s, o: cam.o }, 240); }
    if (e.key === '+' || e.key === '=') zoom(1.25); if (e.key === '-') zoom(.8);
  });
  d.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('dialog[open]')) { if (sel || mode) pick(''); else if (full()) setFull(false); } });

  /* ---------- карточка человека ---------- */
  var mode = '', pre = '';
  function docOpen(k) { return W.kab ? W.kab.doc(k) : null; }
  function photo(cls, full, src, capt) {
    var u = /^data:/.test(full) ? full : K + full + '.webp', s = /^data:/.test(src) ? src : K + src + '.webp';
    return '<a class="' + cls + '" href="' + u + '" data-view data-cap="' + esc(capt) + '" data-ref="Из семейного архива."><img src="' + s + '" alt="' + esc(capt) + '"></a>';
  }
  function pick(id) { sel = id; mode = id ? 'who' : ''; root.classList.toggle('has-who', !!id); trace(); if (id) { panel('who'); see(id); } else { box.innerHTML = ''; fly({}, 350); } }
  function link(id) { return '<button type="button" class="lnk" data-go="' + id + '">' + esc(first(id)) + '</button>'; }
  function kinRow(t, a) { return a.length ? '<p><span>' + t + '</span> ' + a.map(link).join(', ') + '</p>' : ''; }
  function rels(id) {
    var ps = par[id] ? par[id].p.filter(vis) : [], m = [], k = [];
    (fams[id] || []).forEach(function (f) { f.p.forEach(function (p) { if (p !== id && vis(p) && !has(m, p)) m.push(p); }); kidsOf(f).forEach(function (x) { if (!P[x].fold) k.push(x); }); });
    return '<div class="who-kin">' + kinRow('Родители:', ps) + kinRow(P[id].x === 'm' ? 'Жена:' : P[id].x === 'f' ? 'Муж:' : 'Супруг:', m).replace('Жена:', m.length > 1 ? 'Жёны:' : 'Жена:') + kinRow('Дети:', k) + '</div>';
  }
  var ADD = { m: ['Отца', 'par', 'm'], f: ['Мать', 'par', 'f'], h: ['Мужа', 'mate', 'm'], w: ['Жену', 'mate', 'f'], s: ['Сына', 'kid', 'm'], d: ['Дочь', 'kid', 'f'], b: ['Брата', 'sib', 'm'], z: ['Сестру', 'sib', 'f'] };
  function canAdd(id) {
    var p = P[id], f = par[id], o = [];
    if (!f || f.p.length < 2) { if (!f || !f.p.some(function (x) { return P[x].x === 'm'; })) o.push('m'); if (!f || !f.p.some(function (x) { return P[x].x === 'f'; })) o.push('f'); }
    if (p.x !== 'm') o.push('h'); if (p.x !== 'f') o.push('w');
    o.push('s', 'd'); if (f) o.push('b', 'z');
    return o;
  }
  function chips(id, only) {
    return '<div class="chips">' + canAdd(id).filter(function (k) { return !only || ADD[k][1] === only; }).map(function (k) { return '<button type="button" data-add="' + k + '">' + ADD[k][0] + '</button>'; }).join('') + '</div>';
  }
  function form(t, o) {
    return '<form class="who-f" data-form="' + o.k + '"><h3>' + t + '</h3>' +
      (o.name === false ? '' : '<label>Имя и отчество<input name="n" required maxlength="60" autocomplete="off" placeholder="Например, Мария Егоровна" value="' + esc(o.n) + '"></label><label>Годы жизни<input name="y" maxlength="30" autocomplete="off" inputmode="text" placeholder="1921–1998" value="' + esc(o.y) + '"></label>') +
      '<label>' + (o.name === false ? 'Что вы помните' : 'Что о человеке помнят') + '<textarea name="t" rows="3" maxlength="600"' + (o.name === false ? ' required' : '') + ' placeholder="Кем работал, где жил, что рассказывали">' + esc(o.t) + '</textarea></label>' +
      '<label class="who-file">' + ic('i-plus') + '<span>Приложить фото</span><input type="file" name="img" accept="image/*"></label>' +
      '<div class="who-b"><button class="btn btn-ink" type="submit">Сохранить</button><button type="button" class="ask" data-back>Отмена</button></div></form>';
  }
  function panel(m, arg) {
    mode = m; var p = P[sel], h = '<button type="button" class="who-x" data-close-who aria-label="Закрыть карточку">' + ic('i-x') + '</button>', t, k, docs;
    root.classList.add('has-who');
    if (m === 'find') {
      box.innerHTML = h + '<h3>Найти в древе</h3><label class="vh" for="whoQ">Имя</label><input id="whoQ" type="search" placeholder="Имя или год" autocomplete="off"><ul class="who-l" id="whoL"></ul>';
      list(''); $('#whoQ').focus({ preventScroll: true }); return;
    }
    if (m === 'add' && !ADD[arg]) { box.innerHTML = h + '<h3>Кого добавить?</h3><p class="rel">' + esc(name(sel)) + '</p>' + chips(sel, arg === 'all' ? '' : arg); return; }
    if (m === 'add') { pre = arg; box.innerHTML = h + form('Добавить ' + ADD[arg][0].toLowerCase(), { k: 'add' }) + '<p class="who-n">' + nb('Для кого: ' + (sel === view ? 'для вас' : name(sel)) + '. В демо всё остаётся в вашем браузере.') + '</p>'; $('input[name="n"]', box).focus({ preventScroll: true }); return; }
    if (m === 'set') { box.innerHTML = h + form(sel === view && !p.n ? 'Впишите себя в древо' : 'Исправить', { k: 'set', n: (p.n || '') + (p.o ? ' ' + p.o : ''), y: p.y, t: p.t }); $('input[name="n"]', box).focus({ preventScroll: true }); return; }
    if (m === 'mem') { box.innerHTML = h + form('Дополнить: ' + esc(first(sel)), { k: 'mem', name: false }); $('textarea', box).focus({ preventScroll: true }); return; }
    t = early(p) ? p.ask3[2] : p.t || ''; for (k = 1; k < 7; k++) if (p['t' + k] && (k === 1 ? stage < 3 : stage >= k)) t = p['t' + k];
    docs = (early(p) ? [] : p.docs || []).filter(docOpen).map(function (x) { return '<li><button type="button" class="lnk" data-doc="' + x + '">' + $('#d-' + x + ' b').innerHTML + '</button></li>'; }).join('');
    if (!t && p.live) t = sel === view ? (p.n ? 'Теперь добавьте тех, кого знаете: отца, братьев, сестёр, детей.' : 'Впишите имя, и древо дотянется до вас.') : 'Живых родных видят только те, кому вы открыли доступ.';
    if (!t) t = p.mine ? '' : 'Пока знаем только имя и годы. Помните что-нибудь ещё? Допишите.';
    box.innerHTML = h + (p.img ? photo('who-ph', p.img, p.img, name(sel)) : p.ph ? photo('who-ph', p.ph[2] || p.ph[0], p.ph[0], p.ph[1]) : p.h && !early(p) ? '<img class="who-hand" src="' + K + p.h + '.webp" alt="Имя в подлинном документе: ' + esc(name(sel)) + '">' : '') +
      '<h3>' + esc(name(sel)) + '</h3><p class="rel">' + nb((sel === view && p.n ? 'это вы' : p.ask || early(p) ? 'имя ещё ищем' : p.live && !p.n ? (sel === view ? 'начало вашей ветви' : 'видите только вы') : kin(sel)) + (p.y ? ', ' + p.y : '') + (maid(p) ? ', ' + maid(p) : '')) + '</p>' +
      (t ? '<p class="txt-p">' + nb(t) + '</p>' : '') +
      (p.more ? '<div class="who-more">' + p.more.map(function (m) { return photo('', 'p-' + m[0], 't-' + m[0], m[1]); }).join('') + '</div>' : '') +
      (p.mem || []).map(function (o) { return '<blockquote class="who-mem">' + (o.img ? photo('', o.img, o.img, name(sel)) : '') + '<p>' + nb(o.t) + '</p><span>добавили вы</span></blockquote>'; }).join('') +
      (docs ? '<ul class="who-docs">' + docs + '</ul>' : '') +
      (p.ch != null && W.kab && W.kab.chapter(p.ch) ? '<button type="button" class="ask" data-ch="' + p.ch + '">Глава в книге рода</button>' : '') + rels(sel) +
      (role === 'look' || p.q ? '' : '<div class="who-add"><b>Добавить</b>' + chips(sel) + '<div class="who-b">' +
        (p.live || p.mine ? '<button type="button" class="ask" data-mode="set">' + (sel === view && !p.n ? 'Вписать себя' : 'Исправить') + '</button>' : '<button type="button" class="ask" data-mode="mem">Дописать, что помните</button>') +
        (p.mine ? '<button type="button" class="ask" data-ask="Проверьте, пожалуйста, по архивам: ' + esc(name(sel)) + (p.y ? ', ' + esc(p.y) : '') + '.">Проверить в архивах</button><button type="button" class="lnk" data-del>Удалить</button>' : '') + '</div></div>');
    box.scrollTop = 0;
  }
  function list(q) {
    q = q.trim().toLowerCase().replace(/ё/g, 'е');
    var ids = []; seq.forEach(function (n) { if (!P[n.id].fold) ids.push(n.id); });
    F.forEach(function (f) { if (f.more && (f.f || 1) <= stage && !open[f.id]) ids = ids.concat(f.more); });
    ids = ids.filter(function (id) { return !q || (name(id) + ' ' + (P[id].y || '')).toLowerCase().replace(/ё/g, 'е').indexOf(q) >= 0; });
    $('#whoL').innerHTML = ids.map(function (id) { return '<li><button type="button" data-go="' + id + '"><b>' + esc(name(id)) + '</b><span>' + esc((P[id].y ? P[id].y + ', ' : '') + kin(id)) + '</span></button></li>'; }).join('') || '<li class="who-0">Такого имени в древе нет. Откройте карточку родственника и добавьте.</li>';
  }
  function go(id) { if (!N[id] && par[id] && par[id].more) { open[par[id].id] = 1; layout(); } var b = box.contains(d.activeElement); pick(id); if (b) box.focus({ preventScroll: true }); }
  function shrink(file, done) {
    if (!file || !/^image\//.test(file.type)) { done(''); return; }
    var i = new Image(), u = URL.createObjectURL(file);
    i.onload = function () {
      var k = Math.min(1, 560 / Math.max(i.width, i.height)), v = d.createElement('canvas'); v.width = i.width * k; v.height = i.height * k;
      v.getContext('2d').drawImage(i, 0, 0, v.width, v.height); URL.revokeObjectURL(u); done(v.toDataURL('image/jpeg', .82));
    };
    i.onerror = function () { done(''); }; i.src = u;
  }
  function said(t, undo) {
    var s = $('.dr-said', root); s.innerHTML = '<span>' + esc(t) + '</span>' + (undo ? '<button type="button" data-undo>Отменить</button>' : ''); s.hidden = false;
    clearTimeout(said.t); said.t = setTimeout(function () { s.hidden = true; }, 7000);
  }
  function redo(show) { fits = {}; build(); layout(); if (show && P[show]) pick(show); else pick(''); people(); }
  box.addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target, k = f.getAttribute('data-form'), v = function (n) { return f.elements[n] ? f.elements[n].value.trim() : ''; }, n = v('n').split(/\s+/);
    shrink(f.elements.img.files[0], function (img) {
      var o = { op: k, id: sel, t: v('t') };
      if (k !== 'mem') { o.n = n[0]; o.o = n.slice(1).join(' '); o.y = v('y'); }
      if (img) o.img = img;
      if (k === 'add') { o.id = 'u' + Date.now().toString(36); o.to = sel; o.rel = ADD[pre][1]; o.x = ADD[pre][2]; }
      ops.push(o); var kept = save(); redo(o.id);
      said(kept ? (k === 'add' ? n[0] + ' теперь в древе' : 'Сохранено') : 'Добавлено, но память браузера полна: после закрытия страницы пропадёт', true);
    });
  });
  box.addEventListener('input', function (e) { if (e.target.id === 'whoQ') list(e.target.value); });
  box.addEventListener('change', function (e) { if (e.target.name === 'img' && e.target.files[0]) $('.who-file span', box).textContent = 'Фото выбрано: ' + e.target.files[0].name; });

  root.addEventListener('click', function (e) {
    var b = e.target.closest('button'), a; if (!b) return;
    if ((a = b.getAttribute('data-go'))) { stop(); if (b.closest('.dr-nav')) { if (sel) pick(a); else see(a, 900); } else go(a); }
    if ((a = b.getAttribute('data-add'))) panel('add', a);
    if ((a = b.getAttribute('data-mode'))) panel(a);
    if (b.hasAttribute('data-back')) panel('who');
    if (b.hasAttribute('data-close-who')) pick('');
    if (b.hasAttribute('data-undo')) { ops.pop(); save(); redo(''); $('.dr-said', root).hidden = true; }
    if (b.hasAttribute('data-del')) { var id = sel; ops = ops.filter(function (o) { return o.id !== id && o.to !== id; }); save(); redo(''); said('Удалено', false); }
    if (b.hasAttribute('data-me')) { view = 'vy'; role = 'own'; if (linked) { linked = false; history.replaceState(null, '', location.pathname); load(); } as(); redo(''); home(500); }
    a = b.getAttribute('data-dr');
    if (a === 'find') { sel = sel || ''; panel('find'); }
    if (a === 'fly') flight();
    if (a === 'in') zoom(1.35); if (a === 'out') zoom(.74); if (a === 'fit') fit();
    if (a === 'full') setFull(!full());
    if (a === 'light') { tone(T === TONE.dark); try { localStorage.setItem(LIGHT, T === TONE.dark ? '' : '1'); } catch (x) {} }
    if (a === 'save') saver();
    if (a === 'me') plus(sel && !P[sel].q ? sel : view);
  });

  function plus(id) { if (root.offsetWidth <= 760) setFull(true); pick(id); if (role !== 'look') panel(id === view && !P[id].n ? 'set' : 'add', 'all'); }
  d.addEventListener('click', function (e) { if (e.target.closest('[data-tree-add]')) { W.kab.open('tree'); resize(); plus(view); } });

  /* ---------- светлый и тёмный вид ---------- */
  function tone(light) {
    var b = $('[data-dr="light"]', root);
    T = light ? TONE.light : TONE.dark; root.classList.toggle('is-light', light);
    b.setAttribute('aria-pressed', light); $('use', b).setAttribute('href', light ? '#k-moon' : '#k-sun'); $('span', b).textContent = light ? 'Тёмное' : 'Светлое';
    kick();
  }

  /* ---------- картинка древа: рисуем его целиком на отдельном холсте ---------- */
  var saveBox = d.getElementById('save'), ready = false;
  function shot(look, line, max) {
    var was = [N, seq, open, sel, hot, way, c, T, cam, started, fits, only, turn, lane], x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, v = d.createElement('canvas'), pad = 90, top = 210, low = 90, k, w, h;
    open = {}; F.forEach(function (f) { if (f.more) open[f.id] = 1; });
    sel = hot = ''; way = {}; N = {}; started = false; fits = {}; out = true; T = TONE[look];
    if (line) { only = {}; Object.keys(ups(view)).forEach(function (id) { only[id] = 1; }); }
    plan();
    seq.forEach(function (n) { x0 = Math.min(x0, n.x - n.w / 2); x1 = Math.max(x1, n.x + n.w / 2); y0 = Math.min(y0, n.y); y1 = Math.max(y1, n.y + n.h); });
    k = (x0 + x1) / 2; if (x1 - x0 < 760) { x0 = k - 380; x1 = k + 380; }
    w = x1 - x0 + 2 * pad; h = y1 - y0 + top + low; k = Math.min(2, max / Math.max(w, h), Math.sqrt(16e6 / (w * h)));
    v.width = Math.round(w * k); v.height = Math.round(h * k); c = v.getContext('2d'); cam = { s: Math.max(k, .7) };
    c.fillStyle = T.bg; c.fillRect(0, 0, v.width, v.height); c.setTransform(k, 0, 0, k, (pad - x0) * k, (top - y0) * k);
    c.textAlign = 'center'; c.lineCap = 'round'; c.lineJoin = 'round';
    k = (x0 + x1) / 2; text('Тупиковы', k, y0 - 112, 76, 900, '400 %px ' + SERIF, T.head); text('из Тюмени в Большие Ярки', k, y0 - 64, 30, 900, ITAL, T.note);
    wires(); seq.forEach(card);
    text('Исток, родословное бюро', k, y1 + 56, 22, 600, PLAIN, T.note);
    N = was[0]; seq = was[1]; open = was[2]; sel = was[3]; hot = was[4]; way = was[5]; c = was[6]; T = was[7]; cam = was[8]; started = was[9]; fits = was[10]; only = was[11]; turn = was[12]; lane = was[13]; out = false;
    return v;
  }
  function asked() { var f = $('form', saveBox).elements; return [f.fon.value, f.kto.value === 'line']; }
  function peek() {
    var a = asked(), v = shot(a[0], a[1], 1400), i = $('.save-i', saveBox);
    v.setAttribute('role', 'img'); v.setAttribute('aria-label', a[1] ? 'Древо: только прямые предки' : 'Древо целиком'); i.replaceChildren(v);
  }
  function saver() {
    if (!saveBox.showModal) return;
    saveBox.showModal(); peek();
    if (ready) return;
    /* портреты и почерк подгружаются по мере надобности, поэтому дождёмся их и нарисуем ещё раз */
    Promise.all(Object.keys(P).reduce(function (a, id) { return a.concat([P[id].img || P[id].k, P[id].h, P[id].s].filter(Boolean)); }, []).map(function (s) {
      pic(s); var i = pics[s]; return i.complete ? 0 : new Promise(function (go) { i.addEventListener('load', go); i.addEventListener('error', go); });
    })).then(function () { ready = true; if (saveBox.open) peek(); });
  }
  if (saveBox) {
    saveBox.addEventListener('change', peek);
    saveBox.addEventListener('click', function (e) { if (e.target === saveBox || e.target.closest('[data-x]')) saveBox.close(); });
    $('form', saveBox).addEventListener('submit', function (e) {
      e.preventDefault(); var a = asked(), note = $('[role="status"]', saveBox);
      note.textContent = 'Готовим картинку…';
      setTimeout(function () {
        shot(a[0], a[1], touch.matches ? 4000 : 7000).toBlob(function (b) {
          var title = a[1] ? 'Тупиковы, прямая линия.jpg' : 'Тупиковы, древо.jpg', file, l;
          if (!b) { note.textContent = 'Не получилось: браузеру не хватило памяти. Попробуйте только прямых предков.'; return; }
          note.textContent = '';
          try { file = new File([b], title, { type: 'image/jpeg' }); } catch (x) {}
          if (touch.matches && file && navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file] }).catch(function () {}); return; }
          l = d.createElement('a'); l.href = URL.createObjectURL(b); l.download = title; l.click(); setTimeout(function () { URL.revokeObjectURL(l.href); }, 6e4);
          note.textContent = 'Картинка сохранена в загрузки.';
        }, 'image/jpeg', .92);
      }, 30);
    });
  }

  /* ---------- доступ для родных ---------- */
  var rod = $('#rodnye');
  function who(id) { return P[id].n ? name(id) : cap(kin(id, 'vy')); }
  function people() {
    if (!rod) return;
    var v = view; view = 'vy';
    var ids = Object.keys(P).filter(function (id) { return id !== 'vy' && !P[id].fold && alive(id); });
    rod.innerHTML = ids.map(function (id) {
      var r = acc[id] || 'look';
      return '<li data-id="' + id + '"><div><b>' + esc(who(id)) + '</b><span>' + (P[id].n ? esc(kin(id, 'vy')) : 'в древе без имени') + '</span></div>' +
        '<div class="lvl"><button type="button" class="lvl-b" data-lvl aria-haspopup="menu" aria-expanded="false" aria-label="Что можно: ' + LEVEL[r].toLowerCase() + '"><span>' + LEVEL[r] + '</span>' + ic('k-down') + '</button><div class="lvl-m" role="menu" hidden>' + Object.keys(LEVEL).map(function (k) {
          return '<button type="button" role="menuitemradio" tabindex="-1" aria-checked="' + (k === r) + '" data-may="' + k + '">' + ic('k-ok') + '<span><b>' + LEVEL[k] + '</b>' + nb(MAY[k]) + '</span></button>';
        }).join('') + '</div></div>' +
        '<button type="button" class="ask" data-eye>Войти как ' + esc(P[id].n || who(id).toLowerCase()) + '</button><button type="button" class="btn btn-ink" data-link>Ссылка</button></li>';
    }).join('');
    view = v;
  }
  function url(id, r) {
    var o = ops.map(function (x) { var y = Object.assign({}, x); delete y.img; return y; });
    return location.origin + location.pathname + '#dlya=' + btoa(unescape(encodeURIComponent(JSON.stringify({ v: id, r: r || acc[id] || 'look', o: o })))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function as() {
    var g = view !== 'vy' || linked, p = $('.dr-as', root);
    d.documentElement.classList.toggle('as-guest', g); p.hidden = !g;
    if (g) { var v = view; view = 'vy'; var w = who(v); view = v; $('span', p).textContent = (linked ? 'Вы вошли как ' : 'Так древо видит ') + (P[v].n ? w : w.toLowerCase()) + '. ' + { look: 'Только просмотр.', add: 'Можно добавлять людей и фотографии.', own: 'Можно менять всё.' }[role]; }
    root.classList.toggle('is-look', role === 'look');
  }
  if (rod) {
    var menu = null, shut = function (back) {
      if (!menu) return; var m = menu; menu = null; m.lastChild.hidden = true; m.firstChild.setAttribute('aria-expanded', 'false'); if (back) m.firstChild.focus();
    };
    d.addEventListener('pointerdown', function (e) { if (menu && !menu.contains(e.target)) shut(); });
    rod.addEventListener('focusout', function (e) { if (menu && e.relatedTarget && !menu.contains(e.relatedTarget)) shut(); });
    rod.addEventListener('keydown', function (e) {
      if (!menu) return;
      var a = $$('[data-may]', menu), i = a.indexOf(d.activeElement), n = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: a.length - 1 }[e.key];
      if (n != null) { e.preventDefault(); a[(n + a.length) % a.length].focus(); }
      if (e.key === 'Escape') { e.stopPropagation(); shut(true); }
    });
    rod.addEventListener('click', function (e) {
      var b = e.target.closest('button'), id, m; if (!b) return; id = b.closest('li').getAttribute('data-id');
      if (b.hasAttribute('data-lvl')) {
        m = b.parentNode; if (menu === m) { shut(); return; }
        shut(); menu = m; m.lastChild.hidden = false; b.setAttribute('aria-expanded', 'true'); $('[aria-checked="true"]', m).focus({ preventScroll: true }); m.lastChild.scrollIntoView({ block: 'nearest' });
      }
      if (b.hasAttribute('data-may')) { menu = null; acc[id] = b.getAttribute('data-may'); save(); people(); $('li[data-id="' + id + '"] [data-lvl]', rod).focus({ preventScroll: true }); }
      if (b.hasAttribute('data-eye')) { view = id; role = acc[id] || 'look'; fits = {}; as(); layout(); if (W.kab) W.kab.open('tree'); pick('anna'); }
      if (b.hasAttribute('data-link')) {
        var u = url(id), f = $('#rodLink'), i = $('input', f); f.hidden = false; i.value = u; i.select();
        $('b', f).textContent = who(id) + ': ссылка готова';
        if (navigator.clipboard) navigator.clipboard.writeText(u).then(function () { $('b', f).textContent = who(id) + ': ссылка скопирована'; }, function () {});
        $('a', f).href = 'https://t.me/share/url?url=' + encodeURIComponent(u) + '&text=' + encodeURIComponent('Наше родословное древо');
        f.scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' });
      }
    });
  }

  /* ---------- запуск ---------- */
  function resize() {
    var r = cv.getBoundingClientRect(); if (!r.width) return;
    VW = r.width; VH = r.height; dpr = Math.min(2, W.devicePixelRatio || 1); cv.width = Math.round(VW * dpr); cv.height = Math.round(VH * dpr);
    if (!started) {
      started = true; home(0); seq.forEach(function (n) { n.a = 1; });
      var seen; try { seen = sessionStorage.getItem(LS); sessionStorage.setItem(LS, '1'); } catch (e) {}
      if (linked) pick('anna'); else if (seen || calm.matches) { if (VW > 760) pick('sem'); } else flight();
    }
    if (raf) { cancelAnimationFrame(raf); raf = 0; } tick(performance.now());
  }
  load(); build(); layout(); as(); people();
  try { if (localStorage.getItem(LIGHT)) tone(true); } catch (e) {}
  if (d.fonts && d.fonts.load) Promise.all([d.fonts.load('600 20px "Brygada 1918"', 'Фё'), d.fonts.load('400 14px "Golos Text"', 'Фё')]).then(function () { fits = {}; kick(); }, function () {});
  if (W.ResizeObserver) new ResizeObserver(resize).observe(cv); else { W.addEventListener('resize', resize); resize(); }
  W.Drevo = {
    stage: function (n) { if (n === stage) return; stage = n; fits = {}; layout(); if (sel && !N[sel]) pick(''); else if (sel) panel('who'); if (started && !sel) home(700); },
    full: setFull, resize: resize, debug: { cam: cam, go: go, hit: hit, nodes: function () { return N; }, kin: function (a, b) { return kin(a, b); } }
  };
})();
