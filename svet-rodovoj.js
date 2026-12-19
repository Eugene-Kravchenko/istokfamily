/* Родовой кабинет: настоящее древо из базы кабинета.
   Вход по личной ссылке (#k=…): ключ остаётся в этом браузере, из адреса стирается. Данные приходят с сервера только после проверки ключа,
   в коде страницы и в git их нет. Виды: древо «песочные часы» вокруг выбранного человека, круг рода (потомки или предки),
   список с поиском и сортировкой, родство двух любых людей с путём по древу, карточка человека. */
(function () {
  'use strict';
  var CFG = {
    url: 'https://fqaesccccjyubeimurrh.supabase.co',
    pub: 'sb_publishable_ZqE6ylmGPqtk9J8N93f9Yg_sdGAIMT1',
    key: 'istok-rod-k', light: 'istok-rod-svet'
  };
  var d = document, W = window;
  var app = $('#app'), main = $('#main'), card = $('#card');
  var calm = W.matchMedia('(prefers-reduced-motion: reduce)');

  function $(s, r) { return (r || d).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function norm(s) { return String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]+/g, ' ').trim(); }
  function num(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
  function ic(n) { return '<svg class="ico" aria-hidden="true"><use href="#' + n + '"/></svg>'; }
  function plural(n, a, b, c) { var m = n % 10, h = n % 100; return m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 12 || h > 14) ? b : c; }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* приватный режим */ } }

  /* ---------- данные ---------- */
  var ME = null, KEY = '', P = {}, PA = {}, KI = {}, SP = {}, MAR = {}, EV = {}, PL = {}, DOCS = {}, DOCBY = {}, URLS = {}, DI = {}, COMP = {}, IDS = [];
  var CLAN = null, KOL = {}, BLOOD = {};   /* кабинет рода: родоначальник, колено от него, кровные потомки */
  var STEP = {};   /* неродные связи: STEP[ребёнок][родитель] = { k: 'step', note: пояснение } — пасынок и отчим, падчерица и мачеха */

  /* роды с открытой страницей заявки: адрес istokfamily.com/rod/<slug> (копии страницы кладёт sborka/sobrat.js), номер рода в базе
     и схема древа для страницы заявки. Новый род: строка здесь, адрес в sobrat.js, картинка в img/rod/ */
  var CLANS = {
    barabanshchikovy: { id: 1, pic: '/img/rod/rod-drevo-barabanshchikovy.webp' },
    polovodovy: { id: 2, pic: '/img/rod/rod-drevo-polovodovy.webp' }
  };
  function slugOf(id) { for (var s in CLANS) if (CLANS[s].id === id) return s; return null; }
  var HASHKEY = false;   /* ключ пришёл в самой ссылке (#k=…): открываем его, какой бы род ни был в адресе */
  function getKey() {
    var m = location.hash.match(/(?:^#|&)k=([A-Za-z0-9_-]{20,})/);
    if (m) { HASHKEY = true; lsSet(CFG.key, m[1]); history.replaceState(null, '', location.pathname + location.search); return m[1]; }
    return lsGet(CFG.key);
  }
  /* ms — сколько ждать ответа: при плохой связи запрос не должен висеть бесконечно */
  /* все кабинеты, в которые входили в этом браузере: заявка или вторая ссылка не должны «выкидывать» из прежнего кабинета */
  var KS = 'istok-rod-keys';
  function keysGet() { try { var a = JSON.parse(lsGet(KS) || '[]'); return Array.isArray(a) ? a.filter(function (x) { return x && x.k; }) : []; } catch (e) { return []; } }
  /* s — адрес рода (slug): по нему страница рода сама находит свой ключ, если в браузере их несколько */
  function keysPut(k, t, s) {
    if (!k) return;
    var all = keysGet(), old = all.filter(function (x) { return x.k === k; })[0], a = all.filter(function (x) { return x.k !== k; });
    a.unshift({ k: k, t: t || 'Родовой кабинет', s: s || (old && old.s) || null }); lsSet(KS, JSON.stringify(a.slice(0, 6)));
  }
  /* открыли страницу рода (istokfamily.com/rod/polovodovy): свой ключ этого рода, если он есть в браузере;
     ключ другого рода не открываем — покажем заявку этого рода, а прежний кабинет будет кнопкой «Вы уже входили» */
  function pickKey(k) {
    if (!ASKR || HASHKEY) return k;
    var a = keysGet(), mine = a.filter(function (x) { return x.s === ASKR; })[0], cur = a.filter(function (x) { return x.k === k; })[0];
    if (mine) { if (mine.k !== k) lsSet(CFG.key, mine.k); return mine.k; }
    return k && cur && cur.s && cur.s !== ASKR ? '' : k;
  }
  function keysDrop(k) { lsSet(KS, JSON.stringify(keysGet().filter(function (x) { return x.k !== k; }))); }
  function savedBlock() {
    var box = $('#gate-saved'), a = keysGet().filter(function (x) { return x.k !== KEY; });
    if (!a.length) { box.innerHTML = ''; return; }
    box.innerHTML = '<div class="rk-saved"><p>В этом браузере вы уже входили:</p>' + a.map(function (x) { return '<button type="button" class="rk-btn is-line" data-k="' + esc(x.k) + '">' + esc(x.t) + '</button>'; }).join('') + '</div>';
  }
  function api(path, body, ms) {
    var ctl = W.AbortController ? new AbortController() : null, tm = ctl ? setTimeout(function () { ctl.abort(); }, ms || 30000) : 0;
    return fetch(CFG.url + path, { method: 'POST', headers: { apikey: CFG.pub, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl ? ctl.signal : undefined })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          clearTimeout(tm);
          if (!r.ok) { var e = new Error(j.message || j.error || ('HTTP ' + r.status)); e.code = j.code; e.status = r.status; throw e; }
          return j;
        });
      }, function (e) { clearTimeout(tm); throw e; });
  }

  function build(j) {
    ME = j.me;
    (j.pl || []).forEach(function (r) { PL[r[0]] = { p: r[1], n: r[2] }; });
    (j.p || []).forEach(function (r) { P[r[0]] = prow(r); IDS.push(r[0]); });
    (j.e || []).forEach(function (r) {
      var e = { id: r[0], t: r[1], d: r[2], m: r[3], y: r[4], d2: r[5], m2: r[6], y2: r[7], q: r[8] || 0, pl: r[9], note: r[10] || '', cause: r[11] || '', occ: r[12] || '', who: r[13] || [] };
      EV[e.id] = e;
      var who = e.who.filter(function (w) { return P[w[0]]; });
      who.forEach(function (w) { P[w[0]].ev.push(e); });
      var role = function (n) { return who.filter(function (w) { return w[1] === n; }).map(function (w) { return w[0]; }); };
      if (e.t === 'BIRT') {
        var f = role(2)[0] || 0, m = role(3)[0] || 0;
        role(1).forEach(function (c) { P[c].birth = P[c].birth || e; if ((f || m) && !PA[c]) PA[c] = { f: f, m: m }; });
      } else if (e.t === 'DEAT') {
        role(4).forEach(function (c) { P[c].death = P[c].death || e; });
      } else if (e.t === 'CHR' || e.t === 'BAPM') {
        role(30).concat(role(1)).forEach(function (c) { P[c].chr = P[c].chr || e; });
      } else if (e.t === 'BURI') {
        role(36).forEach(function (c) { P[c].buri = P[c].buri || e; });
      } else if (e.t === 'MARR' || e.t === 'Marriage' || e.t === 'MYHERITAGE:REL_PARTNERS') {
        var h = role(5).concat(role(26)), w2 = role(6);
        if (!w2.length && h.length > 1) w2 = h.splice(1);
        h.forEach(function (a) { w2.forEach(function (b) { mate(a, b, e); }); });
      }
    });
    Object.keys(PA).forEach(function (c) {
      var a = PA[c]; c = +c;
      [a.f, a.m].forEach(function (p) { if (p) (KI[p] = KI[p] || []).push(c); });
      if (a.f && a.m) mate(a.f, a.m, null);
    });
    Object.keys(KI).forEach(function (p) { KI[p].sort(function (a, b) { return (by(P[a]) || P[a].ey || 9999) - (by(P[b]) || P[b].ey || 9999); }); });
    Object.keys(SP).forEach(function (p) {
      SP[p].sort(function (a, b) { var x = MAR[pair(p, a)], y = MAR[pair(p, b)]; return ((x && x.y) || 9999) - ((y && y.y) || 9999); });
    });
    (j.dc || []).forEach(function (r) {
      DOCS[r[0]] = { id: r[0], w: r[1], h: r[2], who: (r[3] || []).map(function (w) { return w[0]; }) };
      DOCS[r[0]].who.forEach(function (p) { (DOCBY[p] = DOCBY[p] || []).push(r[0]); });
    });
    (j.st || []).forEach(function (r) { if (P[r[0]] && P[r[1]]) (STEP[r[0]] = STEP[r[0]] || {})[r[1]] = { k: r[2], note: r[3] || '' }; });
    IDS.forEach(function (id) { var p = P[id]; p.tok = norm([p.s, p.b, p.n, p.o].join(' ')).split(' ').filter(Boolean); if (p.ph && !DOCS[p.ph]) p.ph = null; });
    /* расстояние от меня по древу (родители, дети, супруги) и связность */
    var me = ME.person;
    if (me && P[me]) {
      var q = [me]; DI[me] = 0;
      for (var i = 0; i < q.length; i++) { var x = q[i]; near(x).forEach(function (y) { if (DI[y] == null) { DI[y] = DI[x] + 1; q.push(y); } }); }
    }
    COMP = DI;
    CLAN = ME.clan && P[ME.clan.root] ? ME.clan : null;
    if (CLAN) {
      var g = [CLAN.root]; KOL[CLAN.root] = 1; BLOOD[CLAN.root] = 1;
      for (var j = 0; j < g.length; j++) (KI[g[j]] || []).forEach(function (k) { if (KOL[k] == null) { KOL[k] = KOL[g[j]] + 1; BLOOD[k] = 1; g.push(k); } });
      IDS.forEach(function (id) {
        if (KOL[id] != null) return;
        var o = (SP[id] || []).concat((KI[id] || []).map(function (k) { var a = PA[k]; return a.f === id ? a.m : a.f; })).filter(function (m) { return BLOOD[m]; })[0];
        if (o) KOL[id] = KOL[o];
      });
    }
  }
  /* строка человека из базы; o — уже существующий объект (после правки обновляем его, а не заменяем) */
  function prow(r, o) {
    o = o || { id: r[0], ev: [] };
    o.x = r[1] || ''; o.s = r[2] || ''; o.b = r[3] || ''; o.n = r[4] || ''; o.o = r[5] || ''; o.t = r[6] || ''; o.ex = r[7] || ''; o.occ = r[8] || ''; o.note = r[9] || '';
    o.res = r[10]; o.ph = r[11]; o.live = !!r[12]; o.ey = r[13]; o.hid = !!r[14]; o.ab = r[15] || '';
    if (o.x === 'f') { o.s = fem(o.s); o.b = fem(o.b); }
    return o;
  }
  function pair(a, b) { return a < b ? a + '-' + b : b + '-' + a; }
  function mate(a, b, e) {
    if (!a || !b || a === b || !P[a] || !P[b]) return;
    var k = pair(a, b);
    if (e && !MAR[k]) MAR[k] = e;
    (SP[a] = SP[a] || []).indexOf(b) < 0 && SP[a].push(b);
    (SP[b] = SP[b] || []).indexOf(a) < 0 && SP[b].push(a);
  }
  function parentsOf(id) { var a = PA[id]; return a ? [a.f, a.m].filter(function (p) { return p && P[p]; }) : []; }
  function near(id) { return parentsOf(id).concat(KI[id] || [], SP[id] || []); }
  function isStep(ch, p) { return !!(STEP[ch] && STEP[ch][p]); }
  function bloodPa(id) { return parentsOf(id).filter(function (p) { return !isStep(id, p); }); }
  function stepWord(ch, p) { return { kid: P[ch].x === 'f' ? 'падчерица' : 'пасынок', par: P[p].x === 'f' ? 'мачеха' : 'отчим' }; }
  function otherPa(id, p) { var a = PA[id] || {}, o = a.f === p ? a.m : a.f; return !o || !P[o] ? 0 : isStep(id, o) ? -id : o; }
  /* потомки; blood — только кровные (без пасынков и падчериц) */
  function descOf(id, blood) {
    var out = [], seen = {}, q = [id]; seen[id] = 1;
    for (var i = 0; i < q.length; i++) (KI[q[i]] || []).forEach(function (k) { if (!seen[k] && !(blood && isStep(k, q[i]))) { seen[k] = 1; q.push(k); out.push(k); } });
    return out;
  }

  /* ---------- имена и даты ---------- */
  var MON = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  var MONN = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
  /* женская форма фамилии, если в древе записана мужская: Барабанщиков → Барабанщикова (только на экране) */
  function fem(v) {
    if (!v || / /.test(v)) return v;
    var up = v === v.toUpperCase() && v !== v.toLowerCase();
    if (/(ов|ев|ёв|ин|ын)$/i.test(v)) return v + (up ? 'А' : 'а');
    if (/(ский|цкий)$/i.test(v)) return v.slice(0, -2) + (up ? 'АЯ' : 'ая');
    return v;
  }
  function ini(s) { return (String(s || '').replace(/^[^A-Za-zА-ЯЁа-яё]+/, '').charAt(0) || '?').toUpperCase(); }
  function given(p) { return [p.n, p.o].filter(Boolean).join(' ') || 'Имя неизвестно'; }
  function surname(p) { return p.s || p.b || ''; }
  function full(p) { return [p.n || (p.o ? '' : 'Имя неизвестно'), p.o, surname(p)].filter(Boolean).join(' '); }
  function listName(p) { return [surname(p), p.n, p.o].filter(Boolean).join(' ') || 'Имя неизвестно'; }
  function maiden(p) { return p.b && p.b !== p.s ? p.b : ''; }
  function surLine(p) { var b = maiden(p); return p.s && b ? p.s + ', урожд. ' + b : b ? 'урожд. ' + b : p.s; }
  function dpart(dd, m, y) { return [dd || '', m ? (dd ? MON[m - 1] : MONN[m - 1]) : '', y || ''].filter(Boolean).join(' '); }
  function fdate(e) {
    if (!e) return '';
    var a = dpart(e.d, e.m, e.y), b = dpart(e.d2, e.m2, e.y2);
    switch (e.q) {
      case 1: return a ? 'около ' + a : '';
      case 2: return a ? 'до ' + a : '';
      case 3: return a ? 'после ' + a : '';
      case 4: return 'между ' + a + ' и ' + b;
      case 8: return a ? 'с ' + a : '';
      case 10: return 'с ' + a + (b ? ' по ' + b : '');
      case 7: return a ? a + ' (?)' : '';
    }
    return a || b;
  }
  function yr(e) { return e ? e.y || e.y2 || null : null; }
  function ytxt(e) { var y = yr(e); if (!y) return ''; return { 1: '~', 4: '~', 7: '~', 2: 'до ', 3: 'после ' }[e.q] ? { 1: '~', 4: '~', 7: '~', 2: 'до ', 3: 'после ' }[e.q] + y : String(y); }
  function by(p) { return yr(p.birth) || yr(p.chr); }
  function life(p) {
    var b = yr(p.birth) ? ytxt(p.birth) : yr(p.chr) ? ytxt(p.chr) : '';
    if (p.death) return b || yr(p.death) ? (b || '?') + ' – ' + (yr(p.death) ? ytxt(p.death) : '?') : '';
    if (b) return p.live ? 'род. ' + b : b + ' – ?';
    return p.live ? '' : '';
  }
  function place(id, long) {
    var p = PL[id]; if (!p) return '';
    var up = long && p.p && PL[p.p] ? ', ' + PL[p.p].n : '';
    return p.n + up;
  }
  function bplace(p) { return place(p.birth && p.birth.pl) || place(p.chr && p.chr.pl); }

  /* ---------- родство ---------- */
  var DEG = ['', 'двоюродн', 'троюродн', 'четвероюродн', 'пятиюродн', 'шестиюродн', 'семиюродн', 'восьмиюродн', 'девятиюродн', 'десятиюродн'];
  function deg(k, f) { if (!k) return ''; return (DEG[k] || (k + 1) + '-юродн') + (f ? 'ая ' : 'ый '); }
  function pra(n) { return new Array(n + 1).join('пра'); }
  function pk(x, m, f) { return x === 'f' ? f : x === 'm' ? m : m + ' или ' + f; }
  function old(g, x) { return g - 2 <= 4 ? pk(x, pra(g - 2) + 'дед', pra(g - 2) + 'бабушка') : pk(x, 'дед', 'бабушка') + ' (' + (g - 2) + ' раз «пра»)'; }
  function term(u, dn, x, half) {
    var f = x === 'f';
    if (!u && !dn) return 'это вы';
    if (!dn) return u === 1 ? pk(x, 'отец', 'мать') : old(u, x);
    if (!u) return dn === 1 ? pk(x, 'сын', 'дочь') : dn <= 6 ? pk(x, pra(dn - 2) + 'внук', pra(dn - 2) + 'внучка') : pk(x, 'внук', 'внучка') + ' (' + (dn - 2) + ' раз «пра»)';
    var g = u - dn;
    if (!g) return u === 1 ? (half ? half + (f ? 'ая ' : 'ый ') : '') + pk(x, 'брат', 'сестра') : deg(u - 1, f) + pk(x, 'брат', 'сестра');
    if (g === 1) return deg(dn - 1, f) + pk(x, 'дядя', 'тётя');
    if (g > 1) return deg(dn, f) + old(g, x);
    var h = -g;
    if (h === 1) return deg(u - 1, f) + pk(x, 'племянник', 'племянница');
    return deg(u - 1, f) + (h - 2 <= 3 ? pra(h - 2) : '') + pk(x, 'внучатый племянник', 'внучатая племянница') + (h - 2 > 3 ? ' (' + (h - 2) + ' раз «пра»)' : '');
  }
  var GEN = { 'отец': 'отца', 'мать': 'матери', 'сын': 'сына', 'дочь': 'дочери', 'брат': 'брата', 'сестра': 'сестры', 'дядя': 'дяди', 'тётя': 'тёти', 'муж': 'мужа', 'жена': 'жены', 'предок': 'предка', 'потомок': 'потомка', 'или': 'или', 'в': 'в' };
  function gen(s) {
    return s.split(' ').map(function (w) {
      if (GEN[w]) return GEN[w];
      if (/(дед|внук|племянник)$/.test(w)) return w + 'а';
      if (/ый$/.test(w)) return w.replace(/ый$/, 'ого');
      if (/ая$/.test(w)) return w.replace(/ая$/, 'ой');
      if (/(бабушка|внучка)$/.test(w)) return w.replace(/а$/, 'и');
      if (/ница$/.test(w)) return w.replace(/а$/, 'ы');
      return w;
    }).join(' ');
  }
  var UPS = {}, UPA = {};
  function ups(id, all) {   /* предки по крови; all — и через отчима или мачеху */
    var C = all ? UPA : UPS;
    if (C[id]) return C[id];
    var o = {}, q = [id], pf = all ? parentsOf : bloodPa; o[id] = { n: 0, c: 0 };
    for (var i = 0; i < q.length; i++) pf(q[i]).forEach(function (p) { if (!o[p]) { o[p] = { n: o[q[i]].n + 1, c: q[i] }; q.push(p); } });
    if (Object.keys(C).length > 3000) { C = {}; if (all) UPA = C; else UPS = C; }
    return (C[id] = o);
  }
  function chain(o, top) { var a = [top], x = top; while (o[x].c) { x = o[x].c; a.push(x); } return a; }   /* от общего предка вниз */
  function blood(a, b, all) {
    var A = ups(a, all), B = ups(b, all), best = 0, bs = 1e9, k, s;
    for (k in A) if (B[k]) { s = A[k].n + B[k].n; if (s < bs) { bs = s; best = +k; } }
    if (!best) return null;
    var u = A[best].n, dn = B[best].n, half = '';
    var tops = [best].concat((all ? parentsOf : bloodPa)(A[best].c).filter(function (p) { return p !== best && B[p] && A[p].n === u; }));
    if (u === 1 && dn === 1 && tops.length === 1) {   /* общий только один родитель: единокровные или единоутробные */
      var oa = otherPa(a, best), ob = otherPa(b, best);
      if (oa && ob && oa !== ob) half = P[best].x === 'f' ? 'единоутробн' : 'единокровн';
    }
    return { u: u, d: dn, top: best, tops: tops, path: chain(A, best).reverse().concat(chain(B, best).slice(1)), half: half };
  }
  var KC = {};
  function rel(a, b) {
    if (!a || !b || !P[a] || !P[b]) return null;
    var key = a + '>' + b;
    if (KC[key] !== undefined) return KC[key];
    var r = calc(a, b);
    if (Object.keys(KC).length > 20000) KC = {};
    return (KC[key] = r);
  }
  function calc(a, b) {
    var x = P[b].x, r, best = null;
    if (a === b) return { w: 'это вы', wm: 'это вы', path: [a], u: 0, d: 0 };
    r = blood(a, b);
    if (r) { var w0 = term(r.u, r.d, x, r.half); return { w: w0, wm: mine(w0, x), path: r.path, top: r.top, tops: r.tops, u: r.u, d: r.d, blood: 1 }; }
    if ((SP[a] || []).indexOf(b) >= 0) return { w: pk(x, 'муж', 'жена'), wm: pk(x, 'ваш муж', 'ваша жена'), path: [a, b], mate: 1 };
    (SP[b] || []).forEach(function (s) { var q = blood(a, s); if (q && (!best || q.u + q.d < best.q.u + best.q.d)) best = { s: s, q: q }; });
    if (best) {
      var t1 = gen(term(best.q.u, best.q.d, P[best.s].x, best.q.half));
      return { w: pk(x, 'муж', 'жена') + ' ' + t1, wm: pk(x, 'муж', 'жена') + (P[best.s].x === 'f' ? ' вашей ' : ' вашего ') + t1, path: best.q.path.concat(b), top: best.q.top, tops: best.q.tops, u: best.q.u, d: best.q.d, inlaw: 1 };
    }
    (SP[a] || []).forEach(function (s) { var q = blood(s, b); if (q && (!best || q.u + q.d < best.q.u + best.q.d)) best = { s: s, q: q }; });
    if (best) {
      var t2 = term(best.q.u, best.q.d, x, best.q.half);
      return { w: t2 + ' ' + pk(P[best.s].x, 'мужа', 'жены'), wm: t2 + (P[best.s].x === 'f' ? ' вашей жены' : ' вашего мужа'), path: [a].concat(best.q.path), top: best.q.top, tops: best.q.tops, inlaw: 1 };
    }
    var sb = blood(a, b, 1);   /* родство только через пасынка или падчерицу: по фамилии, не по крови */
    if (sb) { var w3 = term(sb.u, sb.d, x, ''); return { w: w3 + ', не по крови', wm: mine(w3, x) + ', не по крови', path: sb.path, top: sb.top, tops: sb.tops, u: sb.u, d: sb.d, step: 1 }; }
    var path = bfs(a, b);
    return path ? { w: 'родня через браки', wm: 'родня через браки', path: path, far: 1 } : null;
  }
  function bfs(a, b) {
    var from = {}, q = [a]; from[a] = -1;
    for (var i = 0; i < q.length && i < 9000; i++) {
      var x = q[i];
      if (x === b) { var p = [b]; while (from[p[0]] !== -1) p.unshift(from[p[0]]); return p; }
      near(x).forEach(function (y) { if (from[y] === undefined) { from[y] = x; q.push(y); } });
    }
    return null;
  }
  function mine(w, x) {   /* «ваш троюродный дед» */
    if (!w || w === 'это вы') return w || '';
    if (/ или /.test(w)) return w;
    var f = /^(мать|дочь|сестра|тётя|жена|.*бабушка|.*внучка|.*племянница|.*ая |.*ая$)/.test(w) || (x === 'f' && !/ или /.test(w));
    return (f ? 'ваша ' : 'ваш ') + w;
  }
  function kinMe(id) { if (!ME.person || !P[ME.person]) return ''; var r = rel(ME.person, id); return r ? r.wm : ''; }

  /* ---------- поиск ---------- */
  function find(q, lim) {
    var t = norm(q).split(' ').filter(Boolean), yrs = t.filter(function (w) { return /^\d{3,4}$/.test(w); }).map(Number), words = t.filter(function (w) { return !/^\d+$/.test(w); });
    if (!t.length) return [];
    var out = [];
    IDS.forEach(function (id) {
      var p = P[id], s = 0, ok = true;
      for (var i = 0; i < words.length && ok; i++) {
        var w = words[i], hit = 0;
        for (var j = 0; j < p.tok.length; j++) { if (p.tok[j] === w) { hit = 3; break; } if (p.tok[j].indexOf(w) === 0) hit = Math.max(hit, 2); }
        if (!hit) ok = false; else s += hit;
      }
      if (!ok) return;
      if (yrs.length) {
        var b1 = by(p), d1 = yr(p.death);
        for (var k = 0; k < yrs.length; k++) { if (yrs[k] === b1 || yrs[k] === d1) s += 3; else if ((b1 && Math.abs(yrs[k] - b1) <= 2) || (d1 && Math.abs(yrs[k] - d1) <= 2)) s += 1; else { ok = false; break; } }
        if (!ok) return;
      }
      if (DI[id] != null) s += 2 - Math.min(2, DI[id] / 10);
      out.push([s, id]);
    });
    out.sort(function (a, b) { return b[0] - a[0] || (by(P[a[1]]) || 9999) - (by(P[b[1]]) || 9999); });
    return out.slice(0, lim || 12).map(function (o) { return o[1]; });
  }
  function hitsBox(input, list, onPick) {
    var cur = -1, ids = [];
    function close() { list.hidden = true; input.setAttribute('aria-expanded', 'false'); cur = -1; }
    function show() {
      ids = find(input.value, 12);
      list.innerHTML = ids.length ? ids.map(function (id, i) {
        var p = P[id], k = kinMe(id);
        return '<li role="option" id="' + list.id + '-' + i + '" data-id="' + id + '" aria-selected="false"><b>' + esc(full(p)) + '</b><span>' + esc([life(p), bplace(p)].filter(Boolean).join(' · ') || ' ') + '</span>' + (k ? '<em>' + esc(k) + '</em>' : '') + '</li>';
      }).join('') : (input.value.trim() ? '<li class="rk-none">Никого не нашёл. Попробуйте часть имени или год рождения.</li>' : '');
      list.hidden = !input.value.trim(); input.setAttribute('aria-expanded', String(!list.hidden)); cur = -1;
    }
    function mark(i) {
      var li = $$('li[data-id]', list); if (!li.length) return;
      cur = (i + li.length) % li.length;
      li.forEach(function (x, n) { x.setAttribute('aria-selected', String(n === cur)); });
      input.setAttribute('aria-activedescendant', li[cur].id); li[cur].scrollIntoView({ block: 'nearest' });
    }
    input.addEventListener('input', show);
    input.addEventListener('focus', function () { if (input.value.trim()) show(); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); if (list.hidden) show(); mark(cur + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); mark(cur - 1); }
      else if (e.key === 'Enter') { var li = $$('li[data-id]', list)[cur < 0 ? 0 : cur]; if (li) { e.preventDefault(); close(); onPick(+li.getAttribute('data-id')); } }
      else if (e.key === 'Escape') { close(); }
    });
    list.addEventListener('mousedown', function (e) { e.preventDefault(); });
    list.addEventListener('click', function (e) { var li = e.target.closest('li[data-id]'); if (li) { close(); onPick(+li.getAttribute('data-id')); } });
    input.addEventListener('blur', function () { setTimeout(close, 120); });
    return { close: close };
  }

  /* ---------- фото ---------- */
  var IMG = {};
  function img(url) {
    if (!url) return null;
    var i = IMG[url];
    if (!i) { i = IMG[url] = new Image(); i.decoding = 'async'; i.onload = function () { kick(); }; i.src = url; }
    return i.complete && i.naturalWidth ? i : null;
  }
  function thumb(p) { var u = p.ph && URLS[p.ph]; return u && u.t ? img(u.t) : null; }

  /* ---------- холст: камера, рисование, пальцы ---------- */
  var cv = $('#v-cv canvas'), c = cv.getContext('2d'), glow = $('.rk-glow'), tip = $('#tip');
  var VW = 0, VH = 0, dpr = 1, cam = { x: 0, y: 0, s: 1, o: 0 }, anim = null, raf = 0, light = null, hot = null;
  /* весь кабинет одним шрифтом без засечек: Golos Text; SERIF оставлен как имя, чтобы не трогать вызовы */
  var SANS = '"Golos Text", "Segoe UI", system-ui, sans-serif', SERIF = SANS;
  var TONE = {
    dark: { card: '#eef1f4', rim: 'rgba(255,255,255,0)', shade: 'rgba(0,0,0,.35)', name: '#18212c', sub: '#4b5664', kin: '#1f5a85', wire: '#7d8896', wa: .8, hl: '#f59e0b', sel: '#9cc7ec',
      live: '#3fae73', me: ['#9cc7ec', '#0f1b26', '#dbe7f2'], bg: '#14181d', btn: ['#262d35', '#e9edf1'], hub: '#1d232a', hubt: '#e9edf1', hubs: '#a3adb8',
      map: 'rgba(29,35,42,.94)', mapl: 'rgba(255,255,255,.18)', mapn: '#7d8896', ink: ['#ffffff', '#e9edf1', '#18212c', '#3b4552'] },
    light: { card: '#ffffff', rim: 'rgba(24,33,44,.2)', shade: 'rgba(24,33,44,.07)', name: '#18212c', sub: '#556070', kin: '#1f5a85', wire: '#97a2b0', wa: .9, hl: '#e07b00', sel: '#1f5a85',
      live: '#2f8f5b', me: ['#1f5a85', '#ffffff', '#dbe7f2'], bg: '#eef1f4', btn: ['#ffffff', '#18212c'], hub: '#ffffff', hubt: '#18212c', hubs: '#556070',
      map: 'rgba(255,255,255,.95)', mapl: 'rgba(24,33,44,.2)', mapn: '#97a2b0', ink: ['#ffffff', '#e9edf1', '#18212c', '#3b4552'] }
  };
  /* варианты оформления: 11.12.2026 владелец выбрал В (тёплый серый, графит) — он по умолчанию; А (?pal=a) и Б (?pal=b) оставлены для сравнения */
  var PALS = {
    a: {},
    b: { kin: '#2f6b4f', sel: '#2f6b4f', me: ['#2f6b4f', '#ffffff', '#dcebe3'], bg: '#f4f5f3', hl: '#d9480f' },
    c: { card: '#fbfaf8', kin: '#2d3a46', sel: '#2d3a46', me: ['#2d3a46', '#ffffff', '#e2e5e9'], bg: '#f1efec', hl: '#c2410c', wire: '#a39d95' }
  };
  var PALK = (/[?&]pal=([abc])\b/.exec(location.search) || [])[1] || 'c';
  Object.assign(TONE.light, PALS[PALK]); d.body.classList.add('pal-' + PALK);
  var STEPC = '#c62828';   /* красный: не кровная связь (пасынок, отчим) */
  /* насколько близко к вам: цвет ветви по общему с вами предку, от ближних к дальним; [обводка, заливка] */
  var BANDC = [['#0f766e', '#d3ece7'], ['#4d7c0f', '#e2eccf'], ['#a16207', '#f3e5c6'], ['#b4532a', '#f5ddd0'], ['#a23b5b', '#f4d9e2'], ['#64748b', '#e4e8ee']];
  var LINEC = ['#2b5f97', '#dbe6f3'];   /* ваша прямая линия: предки и потомки */
  var BU = null;   /* для текущего вида: поколение общего предка → номер цвета */
  var T = TONE.light;
  /* карточка стоячая, как в MyHeritage: фото или инициалы в круге сверху, имя в две строки, полные даты; цвет рамки по полу */
  var CW = 164, CH = 184, GX = 18, GY = 66, RH = CH + GY;
  var SEXC = { m: ['#56718c', '#dde5ec'], f: ['#a9574f', '#f2ddd6'], u: ['#8c7a62', '#eadfcb'] };
  function sexc(p) { return SEXC[p.x === 'f' ? 'f' : p.x === 'm' ? 'm' : 'u']; }
  var MONS = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  function sdate(e) {
    if (!e) return ''; var y = e.y || e.y2; if (!y) return '';
    return ({ 1: 'около ', 4: 'около ', 7: 'около ', 2: 'до ', 3: 'после ' }[e.q] || '') + [e.d || '', e.m ? MONS[e.m - 1] : '', y].filter(Boolean).join(' ');
  }
  function surShort(p) { var b = maiden(p); return p.s && b ? p.s + ' (' + b + ')' : p.s || b || ''; }

  function resize() {
    var r = cv.getBoundingClientRect(); VW = r.width; VH = r.height; dpr = Math.min(2, W.devicePixelRatio || 1);
    cv.width = Math.max(1, Math.round(VW * dpr)); cv.height = Math.max(1, Math.round(VH * dpr)); kick();
  }
  function kick() { if (!raf) raf = requestAnimationFrame(tick); }
  function ease(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  var last = 0;
  function tick(now) {
    raf = 0; var dt = last ? Math.min(50, now - last) : 16, live = false, k; last = now;
    var vv = app.getAttribute('data-view');
    if (!VW || (vv !== 'drevo' && vv !== 'krug')) { last = 0; return; }
    if (anim) {
      anim.t = anim.t || now; k = Math.min(1, (now - anim.t) / anim.ms); anim.step(ease(k)); live = true;
      if (k >= 1) { var e = anim.end; anim = null; if (e) e(); }
    }
    if (mode !== 'krug') NODES.forEach(function (n) {
      if (n.a < 1) { n.a = Math.min(1, n.a + dt / 380); live = true; }
      var f = calm.matches ? 1 : 1 - Math.pow(.003, dt / 450), dx = n.tx - n.x, dy = n.ty - n.y;
      if (Math.abs(dx) + Math.abs(dy) > .4) { n.x += dx * f; n.y += dy * f; live = true; } else { n.x = n.tx; n.y = n.ty; }
    });
    draw();
    if (live) { kick(); } else last = 0;
  }
  function draw() {
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, VW, VH);
    if (mode === 'lenta') { lTop(); if (!(anim && anim.fly)) lClamp(cam); }
    glow.style.transform = 'translate(' + Math.round(light ? light[0] : VW / 2 + cam.o) + 'px,' + Math.round(light ? light[1] : VH * .45) + 'px)';
    c.save();
    c.translate(VW / 2 + cam.o, VH / 2); c.scale(cam.s, cam.s); c.translate(-cam.x, -cam.y);
    c.lineCap = 'round'; c.lineJoin = 'round';
    if (mode === 'krug') drawKrug(); else if (mode === 'lenta') drawLenta(); else if (mode === 'path') drawPathL(); else drawTree();
    c.restore();
    if (mode === 'lenta') drawStrip();
    drawMap();
  }
  /* карта древа: когда древо шире экрана, внизу полоска со всем древом и рамкой «где вы сейчас»; тянуть или нажать — перейти */
  var TB = null, MM = null, mmDrag = false;
  function mapRect() {
    if (mode === 'lenta') return lMapRect();
    if (mode !== 'tree' || !TB || !ALL || app.getAttribute('data-view') !== 'drevo') return null;
    var bw = TB.x1 - TB.x0, bh = TB.y1 - TB.y0;
    if (bw * cam.s < VW * 1.25 && bh * cam.s < VH * 1.25) return null;
    var mob = VW <= 760, w = Math.min(VW - (mob ? 84 : 230), 620), h = Math.max(30, Math.min(mob ? 48 : 90, w * bh / bw + 10));
    var k = Math.min((w - 10) / bw, (h - 10) / bh), x = mob ? 12 : (VW - (card.hidden ? 0 : card.offsetWidth) - w) / 2, y = VH - h - (mob ? 14 : 20);
    return { x: x, y: y, w: w, h: h, k: k, ox: x + (w - bw * k) / 2 - TB.x0 * k, oy: y + (h - bh * k) / 2 - TB.y0 * k };
  }
  function drawMap() {
    MM = mapRect(); if (!MM) return;
    var m = MM, dark = T === TONE.dark, LN = mode === 'lenta', NW = LN ? LW : CW, NH = LN ? LH : CH;
    c.save();
    rr(m.x, m.y, m.w, m.h, 8); c.fillStyle = T.map; c.fill(); c.lineWidth = 1; c.strokeStyle = T.mapl; c.stroke();
    c.save(); rr(m.x, m.y, m.w, m.h, 8); c.clip();
    var nw = Math.max(1, NW * m.k), nh = Math.max(LN ? 1 : 1.5, NH * m.k);
    NODES.forEach(function (n) {
      var me = n.id === ME.person, bd = LN ? null : band(n.id);
      c.fillStyle = me ? T.me[0] : LN ? (LINE[n.id] ? LINEC[0] : P[n.id].live ? T.live : T.mapn) : sel === n.id ? T.sel : bd ? bd[0] : T.mapn;
      c.fillRect(m.ox + (n.tx - NW / 2) * m.k, m.oy + n.ty * m.k, nw, nh);
    });
    var vx0 = cam.x - (VW / 2 + cam.o) / cam.s, vy0 = cam.y - VH / 2 / cam.s, rw = VW / cam.s * m.k, rh = VH / cam.s * m.k;
    if (LN) {
      var mn = NK[String(ME.person)] || NK[String(LHOST)];
      if (mn) { c.beginPath(); c.arc(m.ox + mn.tx * m.k, m.oy + (mn.ty + LH / 2) * m.k, 4, 0, Math.PI * 2); c.fillStyle = T.me[0]; c.fill(); c.lineWidth = 1.5; c.strokeStyle = T.card; c.stroke(); }
      var lv = lVis(), wa = world([lv.l, lv.t]), wb = world([lv.r, lv.b]);
      vx0 = wa[0]; vy0 = wa[1]; rw = Math.max(6, (wb[0] - wa[0]) * m.k); rh = Math.max(6, (wb[1] - wa[1]) * m.k);
    }
    var rx = m.ox + vx0 * m.k, ry = m.oy + vy0 * m.k;
    c.fillStyle = dark ? 'rgba(245,158,11,.14)' : 'rgba(224,123,0,.12)'; c.fillRect(rx, ry, rw, rh);
    c.lineWidth = 1.6; c.strokeStyle = T.hl; c.strokeRect(rx, ry, rw, rh);
    c.restore(); c.restore();
  }
  function inMap(p) { return MM && p[0] >= MM.x && p[0] <= MM.x + MM.w && p[1] >= MM.y && p[1] <= MM.y + MM.h; }
  function mapGo(p) {
    cam.x = (p[0] - MM.ox) / MM.k; cam.y = (p[1] - MM.oy) / MM.k;
    if (mode === 'lenta') { var v = lVis(); cam.x -= ((v.l + v.r) / 2 - VW / 2 - cam.o) / cam.s; cam.y -= ((v.t + v.b) / 2 - VH / 2) / cam.s; }
    anim = null; kick();
  }
  function fly(to, ms, end) {
    var a = { x: cam.x, y: cam.y, s: cam.s, o: cam.o }; to = Object.assign({ x: a.x, y: a.y, s: a.s, o: side() }, to);
    if (mode === 'lenta') lClamp(to);
    if (calm.matches || ms === 0) { Object.assign(cam, to); anim = null; kick(); if (end) end(); return; }
    anim = { fly: 1, ms: ms || 700, step: function (k) { ['x', 'y', 's', 'o'].forEach(function (i) { cam[i] = a[i] + (to[i] - a[i]) * k; }); }, end: end }; kick();
  }
  function side() { return !card.hidden && VW > 760 ? -card.offsetWidth / 2 : 0; }
  function zoom(k, px, py) {
    var s = Math.max(.012, Math.min(3, cam.s * k)), x = px == null ? VW / 2 + cam.o : px, y = py == null ? VH / 2 : py;
    cam.x += (x - VW / 2 - cam.o) * (1 / cam.s - 1 / s); cam.y += (y - VH / 2) * (1 / cam.s - 1 / s); cam.s = s; anim = null; kick();
  }
  function world(p) { return [cam.x + (p[0] - VW / 2 - cam.o) / cam.s, cam.y + (p[1] - VH / 2) / cam.s]; }
  function rr(x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function fit(s, w) {
    if (c.measureText(s).width <= w) return s;
    var a = 0, b = s.length;
    while (a < b) { var m = (a + b + 1) >> 1; if (c.measureText(s.slice(0, m) + '…').width <= w) a = m; else b = m - 1; }
    return s.slice(0, a).replace(/[\s,]+$/, '') + '…';
  }
  function txt(s, x, y, size, w, font, col, align) { c.font = font.replace('#', size + 'px'); c.fillStyle = col; c.textAlign = align || 'left'; c.fillText(fit(s, w), x, y); }
  /* перенос по словам вместо обрезки: не больше max строк, лишнее — в последнюю строку с многоточием */
  function wrap(s, size, w, font, max) {
    c.font = font.replace('#', size + 'px');
    var out = [], cur = '';
    String(s || '').split(/\s+/).filter(Boolean).forEach(function (wd) { var t = cur ? cur + ' ' + wd : wd; if (!cur || c.measureText(t).width <= w) cur = t; else { out.push(cur); cur = wd; } });
    if (cur) out.push(cur);
    if (out.length > max) out = out.slice(0, max - 1).concat(out.slice(max - 1).join(' '));
    return out;
  }

  var pts = {}, drag = null;
  function pos(e) { var r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  cv.addEventListener('pointerdown', function (e) {
    if (e.button) return; anim = null;
    if (inMap(pos(e))) { mmDrag = true; cv.setPointerCapture(e.pointerId); mapGo(pos(e)); return; }
    pts[e.pointerId] = pos(e); drag = { m: 0, at: e.timeStamp, v: [0, 0] }; cv.setPointerCapture(e.pointerId); tip.hidden = true;
  });
  cv.addEventListener('pointermove', function (e) {
    var p = pos(e), o = pts[e.pointerId], ks = Object.keys(pts);
    if (mmDrag) { mapGo(p); return; }
    if (!o && inMap(p)) { cv.style.cursor = 'pointer'; hot = null; tip.hidden = true; return; }
    if (!o) {
      if (e.pointerType === 'mouse') { light = p; var h = hit(p); hot = h; cv.style.cursor = h ? 'pointer' : 'grab'; hover(h, p); kick(); }
      return;
    }
    if (ks.length === 2) {
      var q = pts[ks[0] == e.pointerId ? ks[1] : ks[0]], a = Math.hypot(o[0] - q[0], o[1] - q[1]), b = Math.hypot(p[0] - q[0], p[1] - q[1]);
      zoom(b / Math.max(1, a), (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
    }
    var dx = (p[0] - o[0]) / ks.length, dy = (p[1] - o[1]) / ks.length;
    drag.m += Math.abs(dx) + Math.abs(dy); drag.v = [dx, dy]; drag.at = e.timeStamp;
    if (drag.m > 4) { cam.x -= dx / cam.s; cam.y -= dy / cam.s; if (mode === 'lenta') mapPing(); cv.style.cursor = 'grabbing'; light = e.pointerType === 'mouse' ? p : null; kick(); }
    pts[e.pointerId] = p;
  });
  function up(e) {
    if (mmDrag) { mmDrag = false; return; }
    if (!pts[e.pointerId]) return;
    delete pts[e.pointerId];
    if (Object.keys(pts).length || !drag) return;
    if (e.type === 'pointerup' && drag.m < 7) tap(hit(pos(e)), e);
    else if (e.type === 'pointerup' && e.timeStamp - drag.at < 60 && !calm.matches) {
      var v = drag.v, x = cam.x, y = cam.y;
      anim = { ms: 600, step: function (k) { var t = (1 - Math.pow(1 - k, 3)) * 10; cam.x = x - v[0] * t / cam.s; cam.y = y - v[1] * t / cam.s; } }; kick();
    }
    drag = null; cv.style.cursor = 'grab';
  }
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('pointerleave', function () { light = null; hot = null; tip.hidden = true; kick(); });
  cv.addEventListener('wheel', function (e) {
    e.preventDefault(); var p = pos(e); anim = null;
    if (mode === 'lenta' && !e.ctrlKey && !e.metaKey) {   /* лента листается колесом, как страница; с Ctrl — масштаб */
      var u = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? VH : 1, dx = e.deltaX * u, dy = e.deltaY * u;
      if (e.shiftKey && !dx) { dx = dy; dy = 0; }
      cam.x += dx / cam.s; cam.y += dy / cam.s; mapPing(); kick(); return;
    }
    zoom(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0017)), p[0], p[1]); }, { passive: false });
  var lastTap = { t: 0, id: null };
  function tap(h, e) {
    if (!h) { if (!card.hidden) closeCard(); return; }
    if (h.btn) { h.btn(); return; }
    var dbl = e.timeStamp - lastTap.t < 380 && lastTap.id === h.id;
    lastTap = { t: e.timeStamp, id: h.id };
    if (dbl) { if (mode === 'krug') reroot(h.id); else if (mode === 'lenta' || mode === 'path') { var q = pos(e); zoom(1.8, q[0], q[1]); } else focusOn(h.id); return; }
    openCard(h.id);
  }
  cv.addEventListener('keydown', function (e) {
    var k = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (k) { e.preventDefault(); fly({ x: cam.x + k[0] * 200 / cam.s, y: cam.y + k[1] * 200 / cam.s }, 220); }
    if (e.key === '+' || e.key === '=') zoom(1.25);
    if (e.key === '-') zoom(.8);
  });
  function hit(p) { var w = world(p); return mode === 'krug' ? krHit(w) : mode === 'lenta' || mode === 'path' ? lentaHit(w) : treeHit(w); }
  function hover(h, p) {
    if (!h || h.btn || mode !== 'krug') { tip.hidden = true; return; }
    var q = P[h.id], k = kinMe(h.id);
    tip.innerHTML = '<b>' + esc(full(q)) + '</b>' + esc(life(q) || 'годы неизвестны') + (k ? '<em>' + esc(k) + '</em>' : '');
    tip.hidden = false;
    var x = Math.min(p[0] + 16, VW - tip.offsetWidth - 8), y = Math.min(p[1] + 16, VH - tip.offsetHeight - 8);
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  }

  /* ---------- древо «песочные часы» ---------- */
  var mode = 'tree', focus = 0, sel = 0, HL = null, PATH = null;
  var NODES = [], NK = {}, EDGES = [], BTNS = [], ROW0 = {}, exU = {}, exD = {}, UP = 4, DOWN = 3, ALL = false;
  function famsOf(id) {
    var byM = {}, out = [];
    (SP[id] || []).forEach(function (m) { byM[m] = { m: m, k: [] }; out.push(byM[m]); });
    (KI[id] || []).forEach(function (k) {
      var a = PA[k], o = a.f === id ? a.m : a.f; o = o && P[o] ? o : 0;
      if (!byM[o]) { byM[o] = { m: o, k: [] }; out.push(byM[o]); }
      byM[o].k.push(k);
    });
    return out;
  }
  function upTree(id, left, seen) {
    var n = { id: id, ps: [], more: 0, dup: !!seen[id] };
    if (n.dup) return n;
    seen[id] = 1;
    var pa = parentsOf(id);
    if (!pa.length) return n;
    if (left <= 0 && !exU[id] && !ALL) { n.more = pa.length; return n; }
    var L = left > 0 ? left : 3;
    n.ps = pa.map(function (p) { return upTree(p, L - 1, seen); });
    return n;
  }
  function upW(n) { if (!n.ps.length) return (n.w = CW); var w = 0; n.ps.forEach(function (q, i) { w += upW(q) + (i ? GX : 0); }); return (n.w = Math.max(CW, w)); }
  function downTree(id, left, seen) {
    var n = { id: id, mates: [], fams: [], more: 0 };
    seen[id] = 1;
    var fs = famsOf(id);
    n.mates = fs.filter(function (f) { return f.m && !seen[f.m]; }).map(function (f) { return f.m; });
    n.mates.forEach(function (m) { seen[m] = 1; });
    var kids = 0; fs.forEach(function (f) { kids += f.k.length; });
    if (!kids) return n;
    if (left <= 0 && !exD[id] && !ALL) { n.more = kids; return n; }
    var L = left > 0 ? left : BRV ? 1 : 2;   /* в показе ветви раскрываем только нужное */
    n.fams = fs.map(function (f) { return { m: n.mates.indexOf(f.m) >= 0 ? f.m : 0, k: f.k.filter(function (k) { return !seen[k]; }).map(function (k) { return downTree(k, L - 1, seen); }) }; }).filter(function (f) { return f.k.length; });
    return n;
  }
  function unitW(n) { return CW * (1 + n.mates.length) + GX * n.mates.length; }
  function downW(n) { var kw = 0, i = 0; n.fams.forEach(function (f) { f.k.forEach(function (q) { kw += downW(q) + (i++ ? GX : 0); }); }); return (n.w = Math.max(unitW(n), kw)); }
  function add(id, x, row, o) {
    var k = String(id), i = 1; while (NK[k]) k = id + '#' + (++i);
    var old = OLD[k] || (i === 1 && OLD[String(id)]), n = Object.assign({ k: k, id: id, tx: x, ty: row * RH, x: old ? old.x : x, y: old ? old.y : row * RH, a: old ? old.a : 0 }, o || {});
    NODES.push(n); NK[k] = n; return k;
  }
  function placeUp(n, cx, row, kidKeys) {
    if (!n.ps.length) return;
    var tot = n.ps.reduce(function (s, q) { return s + q.w; }, 0) + GX * (n.ps.length - 1), x = cx - tot / 2, keys = [];
    n.ps.forEach(function (q) {
      var k = add(q.id, x + q.w / 2, row, q.dup ? { dup: 1 } : { mu: q.more });
      keys.push(k); placeUp(q, x + q.w / 2, row - 1, [k]); x += q.w + GX;
    });
    if (keys.length === 2) EDGES.push({ t: 'pair', a: keys[0], b: keys[1] });
    EDGES.push({ t: 'kids', p: keys, c: kidKeys });
  }
  function placeDown(n, cx, row, selfKey) {
    var order = n.lead ? [n.lead, n.id].concat(n.mates.filter(function (m) { return m !== n.lead; })) :
      n.mates.length > 1 ? [n.mates[1], n.id, n.mates[0]].concat(n.mates.slice(2)) : [n.id].concat(n.mates);
    var uw = unitW(n), x = cx - uw / 2, keys = {};
    order.forEach(function (id) {
      keys[id] = id === n.id && selfKey ? selfKey : add(id, x + CW / 2, row, id === n.id ? { md: n.more } : { mate: 1 });
      if (id === n.id && selfKey) { NK[selfKey].tx = x + CW / 2; if (n.more) NK[selfKey].md = n.more; }
      x += CW + GX;
    });
    n.mates.forEach(function (m) { EDGES.push({ t: 'pair', a: keys[n.id], b: keys[m] }); });
    var kw = 0, i = 0; n.fams.forEach(function (f) { f.k.forEach(function (q) { kw += q.w + (i++ ? GX : 0); }); });
    x = cx - kw / 2;
    n.fams.forEach(function (f) {
      var ck = [];
      f.k.forEach(function (q) { var k = add(q.id, x + q.w / 2, row + 1, {}); ck.push(k); placeDown(q, x + q.w / 2, row + 1, k); x += q.w + GX; });
      EDGES.push({ t: 'kids', p: f.m ? [keys[n.id], keys[f.m]] : [keys[n.id]], c: ck });
    });
    return keys;
  }
  var OLD = {};
  function layoutTree() {
    OLD = NK; NODES = []; NK = {}; EDGES = []; HL = null; mode = 'tree';
    var f = focus, seen = {};
    var brv = BRV && BRV.k === f, dn = downTree(f, brv ? 1 : DOWN, seen); downW(dn);
    /* у человека нет родителей в древе, а у жены или мужа есть (зять, невестка): древо строим через супруга —
       его родители, братья и сёстры, а сам человек рядом с ним справа */
    var piv = parentsOf(f).length ? 0 : dn.mates.filter(function (m) { return parentsOf(m).length; })
      .sort(function (a, b) { return (BLOOD[b] ? 1 : 0) - (BLOOD[a] ? 1 : 0); })[0] || 0;
    if (piv) dn.lead = piv;
    var fk = add(f, 0, 0, { focus: 1 });
    var keys = placeDown(dn, 0, 0, fk), g = piv || f, gk = piv ? keys[piv] : fk;
    /* братья и сёстры: старшие слева, младшие справа; у супруга — все слева, чтобы сам человек стоял с краю */
    var pa = PA[g], sib = [];
    if (pa) sib = ((pa.f && KI[pa.f]) || (pa.m && KI[pa.m]) || []).filter(function (k) { var q = PA[k]; return k !== g && q && q.f === pa.f && q.m === pa.m && !NK[String(k)]; });
    var xs = Object.keys(keys).map(function (id) { return NK[keys[id]].tx; }), lo = Math.min.apply(null, xs), hi = Math.max.apply(null, xs);
    var fy = by(P[g]) || P[g].ey || 0, older = piv ? sib : sib.filter(function (k) { return (by(P[k]) || P[k].ey || 0) <= fy; }), younger = sib.filter(function (k) { return older.indexOf(k) < 0; });
    var sk = [], x = lo;
    older.slice().reverse().forEach(function (k) { x -= CW + GX; sk.unshift(add(k, x, 0, { sib: 1, md: (KI[k] || []).length ? -(KI[k] || []).length : 0 })); });
    sk.push(gk); x = hi;
    younger.forEach(function (k) { x += CW + GX; sk.push(add(k, x, 0, { sib: 1, md: (KI[k] || []).length ? -(KI[k] || []).length : 0 })); });
    var up = upTree(g, brv ? 2 : UP, {}); upW(up);
    var fx = NK[gk].tx, kidsKeys = sk;
    if (up.ps.length) placeUp(up, fx, -1, kidsKeys);
    else if (up.more) NK[gk].mu = up.more;
    ROW0 = { lo: NK[sk[0]].tx, hi: NK[sk[sk.length - 1]].tx };
    BTNS = [];
    NODES.forEach(function (n) {
      if (n.mu) BTNS.push({ x: n.tx, y: n.ty - 24, n: n, up: 1, run: function () { exU[n.id] = 1; layoutTree(); } });
      if (n.md) BTNS.push({ x: n.tx, y: n.ty + CH + 24, n: n, cnt: Math.abs(n.md), run: n.md < 0 ? function () { focusOn(n.id); } : function () { exD[n.id] = 1; layoutTree(); } });
    });
    if (PATH) markPath(PATH);
    TB = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
    NODES.forEach(function (n) { TB.x0 = Math.min(TB.x0, n.tx - CW / 2); TB.x1 = Math.max(TB.x1, n.tx + CW / 2); TB.y0 = Math.min(TB.y0, n.ty - 40); TB.y1 = Math.max(TB.y1, n.ty + CH + 40); });
    bands(); setWhere(); legend(); kick();
  }
  function markPath(path) { HL = {}; path.forEach(function (id) { if (NK[String(id)]) HL[String(id)] = 1; }); }
  function treeHit(w) {
    var i, b, n;
    for (i = 0; i < BTNS.length; i++) { b = BTNS[i]; if (b.w && Math.abs(w[0] - b.x) < Math.max(b.w / 2 + 4, 22 / cam.s) && Math.abs(w[1] - b.y) < Math.max(b.h / 2 + 4, 20 / cam.s)) return { btn: b.run }; }
    for (i = NODES.length - 1; i >= 0; i--) { n = NODES[i]; if (Math.abs(w[0] - n.x) < CW / 2 + 3 && w[1] > n.y - 3 && w[1] < n.y + CH + 3) return { id: n.id, k: n.k }; }
    return null;
  }
  function line(a, col, w, al) {
    c.beginPath();
    a.forEach(function (p, i) {
      if (!i) c.moveTo(p[0], p[1]);
      else if (i < a.length - 1) c.arcTo(p[0], p[1], a[i + 1][0], a[i + 1][1], Math.max(0.1, Math.min(12, Math.abs(a[i + 1][0] - p[0]) / 2 || 12, Math.abs(p[0] - a[i - 1][0]) / 2 || 12)));
      else c.lineTo(p[0], p[1]);
    });
    c.globalAlpha = al; c.lineWidth = w; c.strokeStyle = col; c.stroke(); c.globalAlpha = 1;
  }
  function drawTree() {
    var x0 = cam.x - (VW / 2 + cam.o) / cam.s, x1 = x0 + VW / cam.s, y0 = cam.y - VH / 2 / cam.s, y1 = y0 + VH / cam.s, bright = [];
    EDGES.forEach(function (e) {
      if (e.t === 'pair') {
        var a = NK[e.a], b = NK[e.b]; if (!a || !b) return;
        if (a.x > b.x) { var t = a; a = b; b = t; }
        var on = HL && HL[a.k] && HL[b.k], pts2 = [[a.x + CW / 2, a.y + CH / 2], [b.x - CW / 2, b.y + CH / 2]];
        if (on) bright.push([pts2, Math.min(a.a, b.a)]); else line(pts2, T.wire, 2, Math.min(a.a, b.a) * (T.wa + .15));
        return;
      }
      var ps = e.p.map(function (k) { return NK[k]; }).filter(Boolean), ks = e.c.map(function (k) { return NK[k]; }).filter(Boolean);
      if (!ps.length || !ks.length) return;
      var sx, sy, top = Math.min.apply(null, ks.map(function (n) { return n.y; }));
      if (ps.length === 2) { var l = ps[0].x < ps[1].x ? ps[0] : ps[1], r = l === ps[0] ? ps[1] : ps[0]; sx = (l.x + CW / 2 + r.x - CW / 2) / 2; sy = l.y + CH / 2; }
      else { sx = ps[0].x; sy = ps[0].y + CH; }
      var bus = top - GY / 2;
      ks.forEach(function (n) {
        var al = Math.min(n.a, ps[0].a), on = HL && HL[n.k] && ps.some(function (p) { return HL[p.k]; });
        var pts2 = Math.abs(n.x - sx) < 1.5 ? [[sx, sy], [n.x, n.y]] : [[sx, sy], [sx, bus], [n.x, bus], [n.x, n.y]];
        if (ps.some(function (q) { return isStep(n.id, q.id); })) { c.setLineDash([8, 7]); line(pts2, STEPC, on ? 4 : 2.5, al); c.setLineDash([]); }
        else if (on) bright.push([pts2, al]); else line(pts2, T.wire, 2, al * T.wa);
      });
    });
    bright.forEach(function (b) { if (T === TONE.dark) line(b[0], T.hl, 12, b[1] * .14); line(b[0], T.hl, 4, b[1]); });
    NODES.forEach(function (n) { if (n.x + CW > x0 && n.x - CW < x1 && n.y + CH + 30 > y0 && n.y - 30 < y1) drawCard(n); });
    var bk = Math.max(1, Math.min(2, 1 / cam.s));   /* при отдалении кнопки не мельчают: на экране около 26 точек */
    BTNS.forEach(function (b) {
      var n = b.n; if (n.a < .3) return;
      c.globalAlpha = n.a;
      var lab = b.up ? '▲' : '▼ ' + b.cnt, w = (b.up ? 32 : Math.max(46, 24 + 8 * String(b.cnt).length)) * bk, h = 26 * bk, top = b.up ? n.y - 10 - h : n.y + CH + 10;
      b.x = n.x; b.y = top + h / 2; b.w = w; b.h = h;
      rr(b.x - w / 2, top, w, h, h / 2); c.fillStyle = T.btn[0]; c.fill(); c.lineWidth = 1.2 * bk; c.strokeStyle = T.wire; c.stroke();
      txt(lab, b.x, top + h * .68, 12.5 * bk, w, '600 # ' + SANS, T.btn[1], 'center');
      c.globalAlpha = 1;
    });
  }
  function band(id) {   /* цвет ветви: null — не кровная родня или вид без «вас» */
    if (!BU || !ME.person || !P[ME.person]) return null;
    if (id === ME.person) return LINEC;
    var r = rel(ME.person, id);
    if (!r || !r.blood) return null;
    if (!r.u || !r.d) return LINEC;
    return BU[r.u] == null ? BANDC[BANDC.length - 1] : BANDC[BU[r.u]];
  }
  function bands() {   /* раскладка цветов по тому, кто сейчас на экране */
    BU = null;
    if (!ME.person || !P[ME.person] || mode === 'krug') return;
    var us = {};
    NODES.forEach(function (n) { var r = rel(ME.person, n.id); if (r && r.blood && r.u && r.d) { var g = us[r.u] || (us[r.u] = { u: r.u, n: 0, tops: (r.tops || [r.top]).filter(function (t) { return P[t]; }) }); g.n++; } });
    var order = Object.keys(us).map(Number).sort(function (a, b) { return a - b; });
    if (BRV && BRV.k === focus) { var ub = (rel(ME.person, BRV.s) || {}).u, oi = order.indexOf(ub); if (oi > 0) { order.splice(oi, 1); order.unshift(ub); } }   /* открытая ветвь — всегда первым цветом */
    BU = {}; BU.list = order.map(function (u, i) { BU[u] = Math.min(i, BANDC.length - 1); return us[u]; });
  }
  function pill(lab, cx, cy, fs, bg, fg) {
    c.font = '600 ' + fs + 'px ' + SANS; var w = c.measureText(lab).width + fs * 1.3, h = fs * 1.75;
    rr(cx - w / 2, cy - h / 2, w, h, h / 2); c.fillStyle = bg; c.fill();
    c.fillStyle = fg; c.textAlign = 'center'; c.fillText(lab, cx, cy + fs * .36);
  }
  function drawCard(n) {
    var p = P[n.id], x = n.x - CW / 2, y = n.y, me = n.id === ME.person, s = cam.s, lod = s >= .6 ? 3 : s >= .4 ? 2 : s >= .15 ? 1 : s >= .06 ? 0 : -1, far = lod < 3, k;
    c.globalAlpha = n.a;
    var bd = band(n.id), st = STEP[n.id], gc = sexc(p);
    var bg = me ? T.me[0] : far && bd ? bd[1] : T.card, fg = me ? T.me[1] : T.name, sub = me ? T.me[1] : T.sub;
    if (!far) { c.fillStyle = T.shade; rr(x + 2, y + 5, CW - 4, CH, 9); c.fill(); }
    rr(x, y, CW, CH, 8); c.fillStyle = bg; c.fill();
    if (!me || st) { c.lineWidth = st ? 3.5 : bd ? 2 : 1.2; c.strokeStyle = st ? STEPC : bd ? bd[0] : T.rim; c.stroke(); }
    if (!far && bd && !me) { c.save(); rr(x, y, CW, CH, 8); c.clip(); c.fillStyle = bd[0]; c.fillRect(x, y, CW, 5); c.restore(); }
    if (n.dup) { rr(x, y, CW, CH, 8); c.setLineDash([5, 4]); c.lineWidth = 1.6; c.strokeStyle = T.wire; c.stroke(); c.setLineDash([]); }
    if (far) {
      /* издали подписи крупнее: чем дальше, тем меньше строк, но имя видно почти до самого общего вида */
      if (lod >= 1) { c.beginPath(); c.arc(n.x, y + 30, 16, 0, Math.PI * 2); c.fillStyle = me ? T.me[2] : gc[1]; c.fill(); c.lineWidth = 2; c.strokeStyle = me ? T.me[1] : gc[0]; c.stroke(); }
      if (lod >= 0) {
        var nm = p.n || (p.o ? '' : '?'), yrs = life(p) || (p.live ? (p.x === 'f' ? 'жива' : 'жив') : '');
        var L2 = lod === 2 ? [[nm, 1, '600 # ' + SANS, fg], [surname(p), .8, '400 # ' + SANS, sub], [yrs, .72, '400 # ' + SANS, sub]]
          : lod === 1 ? [[nm, 1, '600 # ' + SANS, fg], [yrs, .74, '400 # ' + SANS, sub]] : [[nm, 1, '600 # ' + SANS, fg]];
        L2 = L2.filter(function (l) { return l[0]; });
        var wsum = L2.reduce(function (a, l) { return a + l[1] * 1.16; }, 0), base = Math.min(13 / s, (CH - (lod >= 1 ? 70 : 18)) / wsum, lod === 0 ? 46 : 99);
        var yy = y + (lod >= 1 ? 52 : 0) + (CH - (lod >= 1 ? 52 : 0) - base * wsum) / 2;
        L2.forEach(function (l) { var fs = base * l[1]; yy += fs * 1.16; txt(l[0], n.x, yy - fs * .26, fs, CW - 14, l[2], l[3], 'center'); });
      }
      if (p.live && !me && lod >= 1) { c.beginPath(); c.arc(x + CW - 16, y + 16, 8, 0, Math.PI * 2); c.fillStyle = T.live; c.fill(); }
    } else {
      var im = thumb(p), AV = 52, acx = n.x, acy = y + 14 + AV / 2, tw = CW - 18, yy;
      /* круг: фото, а без фото — первая буква имени на цвете пола */
      c.save(); c.beginPath(); c.arc(acx, acy, AV / 2, 0, Math.PI * 2); c.closePath(); c.fillStyle = me ? T.me[2] : gc[1]; c.fill(); c.clip();
      if (im) { var iw = im.naturalWidth, ih = im.naturalHeight, z = Math.min(iw, ih); c.drawImage(im, (iw - z) / 2, (ih - z) * .3, z, z, acx - AV / 2, acy - AV / 2, AV, AV); }
      else { c.font = '600 22px ' + SANS; c.textAlign = 'center'; c.fillStyle = me ? T.me[0] : gc[0]; c.fillText(ini(p.n || surname(p)), acx, acy + 8); }
      c.restore();
      c.beginPath(); c.arc(acx, acy, AV / 2, 0, Math.PI * 2); c.lineWidth = 2; c.strokeStyle = me ? T.me[1] : gc[0]; c.stroke();
      if (p.live && !me) { c.beginPath(); c.arc(x + CW - 15, y + 17, 5.5, 0, Math.PI * 2); c.fillStyle = T.live; c.fill(); }
      yy = acy + AV / 2 + 20;
      var nl = wrap(given(p), 15, tw, '600 # ' + SANS, 2);
      nl.forEach(function (l) { txt(l, n.x, yy, 15, tw, '600 # ' + SANS, fg, 'center'); yy += 18; });
      var sl = surShort(p);
      if (sl) wrap(sl, 13, tw, '400 # ' + SANS, nl.length > 1 ? 1 : 2).forEach(function (l) { txt(l, n.x, yy - 1, 13, tw, '400 # ' + SANS, sub, 'center'); yy += 16; });
      yy += 3;
      var bdt = sdate(p.birth) || sdate(p.chr), dd = p.death ? sdate(p.death) : '';
      if (bdt) { txt('р. ' + bdt, n.x, yy, 12, tw, '400 # ' + SANS, sub, 'center'); yy += 15; }
      if (p.death) { txt(dd ? 'ум. ' + dd : p.x === 'f' ? 'умерла' : 'умер', n.x, yy, 12, tw, '400 # ' + SANS, sub, 'center'); yy += 15; }
      else if (p.live && !bdt) { txt(p.x === 'f' ? 'жива' : 'жив', n.x, yy, 12, tw, '400 # ' + SANS, sub, 'center'); yy += 15; }
      else if (!bdt) { txt('годы неизвестны', n.x, yy, 12, tw, '400 # ' + SANS, sub, 'center'); yy += 15; }
      k = me ? 'это вы' : kinMe(n.id);
      if (k) {
        var kc = me ? T.me[1] : /не по крови/.test(k) ? STEPC : bd ? bd[0] : T.sub;
        var kl = wrap(k, 12.5, tw, '500 # ' + SANS, yy + 3 + 15 <= y + CH - 9 ? 2 : 1), ky = Math.min(y + CH - 9 - (kl.length - 1) * 15, yy + 3);
        kl.forEach(function (l) { txt(l, n.x, ky, 12.5, tw, '500 # ' + SANS, kc, 'center'); ky += 15; });
      }
    }
    if (st && lod >= 1) {   /* пасынок: красная метка над карточкой */
      var sw = stepWord(n.id, +Object.keys(st)[0]).kid;
      if (far) pill(sw, n.x, y - Math.min(11 / s, 34) * .2, Math.min(11 / s, 34), STEPC, '#fff');
      else pill(sw + ' · не по крови', n.x, y, 11, STEPC, '#fff');
    }
    if (sel === n.id || (hot && hot.k === n.k)) {
      rr(x - 5, y - 5, CW + 10, CH + 10, 11); c.lineWidth = sel === n.id ? 3.5 : 2; c.globalAlpha = n.a * (sel === n.id ? 1 : .55); c.strokeStyle = T.sel; c.stroke();
    } else if (HL && HL[n.k]) { rr(x - 4, y - 4, CW + 8, CH + 8, 10); c.lineWidth = 2.5; c.strokeStyle = T.hl; c.stroke(); }
    c.globalAlpha = 1;
  }
  var BRGO = false;
  function brGo() { BRGO = true; setView('rodstvo'); var b = $('#br'); if (b && b.firstChild) setTimeout(function () { b.scrollIntoView({ block: 'start' }); }, 30); }
  function focusOn(id, keep) {
    if (!P[id]) return;
    if (lentaOn() && !keep && (mode !== 'tree' || app.getAttribute('data-view') !== 'drevo')) {
      focus = id; BRV = null; PATH = null;
      if (app.getAttribute('data-view') !== 'drevo') { LCAM = null; setView('drevo', true); }
      if (mode !== 'lenta') layoutLenta();
      lentaGo(id); hash(); return;
    }
    focus = id; PATH = keep ? PATH : null; if (!keep) BRV = null;
    if (app.getAttribute('data-view') !== 'drevo') setView('drevo', true);
    layoutTree();
    var n = NK[String(id)];
    fly({ x: n.tx, y: n.ty + CH / 2 - (VW <= 760 && !card.hidden ? -VH * .2 / cam.s : 0), s: Math.max(cam.s, .75) }, 750);
    hash();
  }
  function fitAll(ms, min) {
    if (mode === 'lenta') { lentaFit(); return; }
    var xs = [], ys = [], NW = mode === 'path' ? LW : CW, NH = mode === 'path' ? LH : CH;
    if (mode === 'krug') { if (!KR) return; var R = KR.R + 20; xs = [-R, R]; ys = [-R, R]; }
    else NODES.forEach(function (n) { xs.push(n.tx - NW / 2, n.tx + NW / 2); ys.push(n.ty - (mode === 'path' ? 64 : 40), n.ty + NH + 40); });
    if (!xs.length) return;
    var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
    var w = VW - (!card.hidden && VW > 760 ? card.offsetWidth : 0) - 40, h = VH - (VW <= 760 ? 110 : 120);
    if (mode === 'path') { var wb0 = $('#where'); h = VH - (wb0 && wb0.offsetHeight ? wb0.getBoundingClientRect().bottom - cv.getBoundingClientRect().top + 8 : 16) - (VW <= 760 ? 60 : 30); }   /* путь — под панелью и над легендой */
    var s = Math.max(min || .06, Math.min(1, w / (x1 - x0), h / (y1 - y0))), cy = (y0 + y1) / 2 - (VW <= 760 ? 10 : 30) / s;
    /* древо ставим в свободную часть экрана под панелью с подсказкой; если оно выше экрана — верхом (родоначальником) сразу под панелью */
    if (mode !== 'krug') {
      var wb = $('#where'), top = wb && !wb.hidden && wb.offsetHeight ? wb.getBoundingClientRect().bottom - cv.getBoundingClientRect().top + 8 : 16, bot = VW <= 760 ? 20 : 30;
      cy = (y1 - y0) * s > VH - top - bot ? y0 + (VH / 2 - top) / s : (y0 + y1) / 2 - ((top + VH - bot) / 2 - VH / 2) / s;
    }
    fly({ x: (x0 + x1) / 2, y: cy, s: s }, ms == null ? 800 : ms);
  }

  /* ---------- «Всё древо» лентой (19.12.2026) ----------
     Весь род сразу: колена слева направо, дети друг под другом по годам рождения, муж или жена строкой в карточке.
     Предки тех, кто сейчас на экране, «прилипают» к верху своего колена: слева всегда видна линия до родоначальника.
     Ваша линия синяя. Издали карточки становятся плашками: синие — ваша линия, зелёные — живые. */
  var LW = 236, LH = 92, LCX = 280, LPY = 104, LB = null, LINE = {}, LCOLS = [], LHOST = 0, LSHOWN = 0, LCAM = null, LTP = 60, LMEC = -1;
  var TV = lsGet('istok-rod-tv') === 'tree' ? 'tree' : 'lenta';   /* как показать древо в кабинете рода: всё сразу или вокруг человека */
  var LIVEF = '#dcefe3';
  function lentaOn() { return !!CLAN && TV === 'lenta'; }
  function layoutLenta() {
    OLD = {}; NODES = []; NK = {}; EDGES = []; BTNS = []; HL = null; mode = 'lenta'; BU = null; MM = null;
    var root = CLAN.root, R = {}, q = [root], kids = {}, i;
    R[root] = 1;
    for (i = 0; i < q.length; i++) (KI[q[i]] || []).forEach(function (k) { if (!R[k] && P[k]) { R[k] = 1; q.push(k); } });
    /* у ребёнка двух людей рода место одно — у отца, у матери он виден в её семье через мужа */
    function prim(k) { var a = PA[k] || {}; return a.f && R[a.f] ? a.f : a.m && R[a.m] ? a.m : 0; }
    q.forEach(function (k) { kids[k] = []; });
    q.forEach(function (k) { if (k !== root) { var p = prim(k); if (p) kids[p].push(k); } });
    var yk = function (k) { return by(P[k]) || P[k].ey || 9999; };
    Object.keys(kids).forEach(function (k) { kids[k].sort(function (a, b) { return yk(a) - yk(b); }); });
    var row = 0, seen = {}, cols = [], shown = {};
    function place(id, col) {
      seen[id] = 1; shown[id] = 1;
      var n = NK[add(id, col * LCX, 0, { col: col, a: 1 })];
      n.ty = n.y = n.dy = row * LPY; n.ks = [];
      n.ms = (SP[id] || []).filter(function (m) { return P[m]; });
      n.ms.forEach(function (m) { shown[m] = 1; });
      (cols[col] = cols[col] || []).push(n);
      var ks = kids[id].filter(function (k) { return !seen[k]; });
      if (!ks.length) row++;
      else ks.forEach(function (k) { if (!seen[k]) n.ks.push(place(k, col + 1)); });
      n.y1 = row * LPY - (LPY - LH);
      return n;
    }
    place(root, 0);
    LSHOWN = Object.keys(shown).length;
    var me = ME.person, x;
    LHOST = me && P[me] && !NK[String(me)] ? (SP[me] || []).filter(function (s) { return NK[String(s)]; })[0] || 0 : 0;
    LINE = {}; x = NK[String(me)] ? me : LHOST; LMEC = x ? NK[String(x)].col : -1;
    while (x && !LINE[x]) { LINE[x] = 1; x = x === root ? 0 : prim(x); }
    LCOLS = cols.map(function (a, c) {
      var ys = a.map(function (n) { return by(P[n.id]); }).filter(Boolean).sort(function (u, v) { return u - v; });
      return { c: c, n: a.length, y: ys.length ? ys[ys.length >> 1] : 0 };
    });
    LB = { x0: -LW / 2, x1: (cols.length - 1) * LCX + LW / 2, y0: 0, y1: Math.max(LH, row * LPY - (LPY - LH)) };
    setWhere(); legend(); kick();
  }
  function lVis() {   /* видимая часть холста: без карточки справа (компьютер) или снизу (телефон) */
    var co = !card.hidden, mob = VW <= 760;
    lTop();
    return { l: 0, r: VW - (co && !mob ? card.offsetWidth : 0), t: LTP + 34, b: co && mob ? VH - card.offsetHeight : VH };
  }
  function lClamp(to) {   /* ленту нельзя утащить с экрана: край древа останавливается у края видимой части */
    if (!LB) return to;
    var s = to.s, o = to.o, v = lVis(), mw = VW <= 760 ? 10 : 86;   /* справа место под карту (на телефоне она прячется) */
    var xmin = LB.x0 - 24 / s + (VW / 2 + o - v.l) / s, xmax = LB.x1 + mw / s - (v.r - VW / 2 - o) / s;
    to.x = xmin > xmax ? (xmin + xmax) / 2 : Math.max(xmin, Math.min(xmax, to.x));
    var ymin = LB.y0 - (v.t + 4) / s + VH / 2 / s, ymax = LB.y1 + 60 / s - (v.b - VH / 2) / s;
    to.y = ymin > ymax ? (ymin + ymax) / 2 : Math.max(ymin, Math.min(ymax, to.y));
    return to;
  }
  function lReadable() { return VW <= 760 ? Math.max(.68, Math.min(.8, (VW - 16) / (LCX + LW))) : .9; }   /* на телефоне вы и ваш родитель целиком */
  function lentaGo(id, ms, soft, s0) {   /* показать человека на ленте: крупно, предки слева видны */
    var n = NK[String(id)];
    if (!n) { var h = (SP[id] || []).filter(function (s) { return NK[String(s)]; })[0]; n = h ? NK[String(h)] : null; }
    if (!n) return;
    var o = side(), s = s0 || (soft ? cam.s : Math.max(cam.s, lReadable())), v = lVis(), mob = VW <= 760;
    var sx = (n.tx - cam.x) * cam.s + VW / 2 + cam.o, sy = (n.ty - cam.y) * cam.s + VH / 2;
    if (soft && !anim && sx - LW / 2 * cam.s >= v.l + 4 && sx + LW / 2 * cam.s <= v.r - 4 && sy >= v.t && sy + LH * cam.s <= v.b - 8) { kick(); return; }
    var X = mob ? Math.min(v.r - 8 - LW / 2 * s, v.l + 8 + (LCX + LW / 2) * s) : v.l + (v.r - v.l) * (n.ks.length ? .42 : .62), Y = v.t + Math.min(Math.max(16, (v.b - v.t) * .3), Math.max(16, v.b - v.t - LH * s - 16));
    fly(lClamp({ x: n.tx - (X - VW / 2 - o) / s, y: n.ty - (Y - VH / 2) / s, s: s, o: o }), ms == null ? 700 : ms);
  }
  function lentaCam(ms) {
    if (LCAM) { var k = LCAM; LCAM = null; anim = null; cam.x = k.x; cam.y = k.y; cam.s = k.s; cam.o = side(); kick(); return; }
    var me = ME.person && (NK[String(ME.person)] || LHOST) ? ME.person : 0;
    if (me) { lentaGo(me, ms == null ? 0 : ms, false, lReadable()); return; }
    var s = lReadable(), v = lVis();
    fly(lClamp({ x: LB.x0 + (VW / 2 + side() - v.l - 16) / s, y: LB.y0 + (VH / 2 - v.t - 8) / s, s: s, o: side() }), ms == null ? 0 : ms);
  }
  function lentaFit() {   /* первое нажатие — все колена по ширине, второе — всё древо целиком */
    var v = lVis(), mw = MM ? MM.w + 30 : 30, sw = (v.r - v.l - mw - 20) / (LB.x1 - LB.x0), sh = (v.b - v.t - 24) / (LB.y1 - LB.y0);
    var s = Math.abs(cam.s - sw) < .004 || sw <= .015 ? Math.max(.008, Math.min(sw, sh)) : Math.min(1, sw), o = side();
    var cy = s === sw ? cam.y : (LB.y0 + LB.y1) / 2 + (VH / 2 - (v.t + v.b) / 2) / s;
    fly(lClamp({ x: (LB.x0 + LB.x1) / 2 + (VW / 2 + o - (v.l + v.r - mw + 20) / 2) / s, y: cy, s: s, o: o }), 750);
  }
  function lPin() {   /* предки тех, кто на экране: карточка держится у верха своего колена, пока видны её потомки */
    var pin = cam.y + (LTP + 34 - VH / 2) / cam.s;
    NODES.forEach(function (n) { n.dy = n.ks.length && n.ty < pin && n.y1 > pin ? Math.min(pin, n.y1 - LH) : n.ty; });
  }
  function drawLenta() {
    var s = cam.s, vx0 = cam.x - (VW / 2 + cam.o) / s, vx1 = vx0 + VW / s, vy0 = cam.y - VH / 2 / s, vy1 = vy0 + VH / s, gap = (LCX - LW) / 2;
    lPin();
    var lw = Math.max(1.6, 1.2 / s), mine = [], steps = [];
    c.beginPath();
    NODES.forEach(function (n) {
      if (!n.ks.length || n.tx + LW / 2 + gap > vx1 + 1 || n.tx + LW / 2 + gap + LCX < vx0 || n.y1 < vy0 || n.ty > vy1) return;
      var bx = n.tx + LW / 2 + gap, py = n.dy + LH / 2, f = n.ks[0], l = n.ks[n.ks.length - 1];
      c.moveTo(n.tx + LW / 2, py); c.lineTo(bx, py);
      c.moveTo(bx, Math.min(py, f.dy + LH / 2)); c.lineTo(bx, Math.max(py, l.dy + LH / 2));
      n.ks.forEach(function (k) {
        if (k.dy + LH < vy0 || k.dy > vy1) return;
        if (isStep(k.id, n.id)) { steps.push([bx, k]); return; }
        c.moveTo(bx, k.dy + LH / 2); c.lineTo(k.tx - LW / 2, k.dy + LH / 2);
        if (LINE[n.id] && LINE[k.id]) mine.push([n, bx, k]);
      });
    });
    c.globalAlpha = T.wa; c.lineWidth = lw; c.strokeStyle = T.wire; c.stroke(); c.globalAlpha = 1;
    steps.forEach(function (a) { c.beginPath(); c.moveTo(a[0], a[1].dy + LH / 2); c.lineTo(a[1].tx - LW / 2, a[1].dy + LH / 2); c.setLineDash([8, 7]); c.lineWidth = Math.max(2.5, 2 / s); c.strokeStyle = STEPC; c.stroke(); c.setLineDash([]); });
    mine.forEach(function (a) {
      var n = a[0], bx = a[1], k = a[2];
      line([[n.tx + LW / 2, n.dy + LH / 2], [bx, n.dy + LH / 2], [bx, k.dy + LH / 2], [k.tx - LW / 2, k.dy + LH / 2]], LINEC[0], Math.max(3.5, 2.6 / s), 1);
    });
    var pinned = [];
    NODES.forEach(function (n) {
      if (n.tx + LW / 2 < vx0 || n.tx - LW / 2 > vx1 || n.dy + LH < vy0 || n.dy > vy1) return;
      if (n.dy !== n.ty) pinned.push(n); else lCard(n);
    });
    pinned.forEach(function (n) { lCard(n, 1); });
  }
  function lName(p) { return [p.n || (p.o ? '' : 'Имя неизвестно'), surname(p)].filter(Boolean).join(' '); }
  function lYears(p) { return life(p) || (p.live ? (p.x === 'f' ? 'жива' : 'жив') : 'годы неизвестны'); }
  function lMates(n) {
    if (!n.ms.length) return '';
    var m = P[n.ms[0]], w = (n.ms[0] === ME.person ? 'вы, ' : '') + pk(m.x, 'муж', 'жена') + ' ' + lName(m);
    return n.ms.length > 1 ? w + ', и ещё ' + (n.ms.length - 1) : w;
  }
  /* карточка ленты; размеры букв держатся на экране: издали меньше строк, но читаемые */
  function lCard(n, pinned, ax) {
    var p = P[n.id], s = cam.s, x = n.tx - LW / 2, y = n.dy, me = n.id === ME.person, ln = LINE[n.id], hs = LH * s, st = STEP[n.id];
    var fg = me ? T.me[1] : T.name, sub = me ? T.me[1] : T.sub, rimW = Math.max(ln ? 2.5 : 1.2, (ln ? 2 : 1) / s);
    var selN = sel && (sel === n.id || n.ms.indexOf(sel) >= 0), isSel = selN || (hot && hot.k === n.k);
    if (hs < 20) {
      rr(x, y, LW, LH, 10); c.fillStyle = me ? T.me[0] : ln ? LINEC[1] : p.live ? LIVEF : T.card; c.fill();
      c.lineWidth = Math.max(1.5, 1 / s); c.strokeStyle = me ? T.me[0] : ln ? LINEC[0] : p.live ? T.live : T.rim; c.stroke();
    } else {
      if (hs >= 36) { c.fillStyle = T.shade; rr(x + 1.5, y + (pinned ? 7 : 4), LW - 3, LH, 9); c.fill(); if (pinned) { rr(x + 3, y + 10, LW - 6, LH, 9); c.fill(); } }
      rr(x, y, LW, LH, 9); c.fillStyle = me ? T.me[0] : T.card; c.fill();
      if (!me) { c.lineWidth = st ? Math.max(2.5, 2 / s) : rimW; c.strokeStyle = st ? STEPC : ln ? LINEC[0] : T.rim; c.stroke(); }
      var k = me ? 'это вы' : kinMe(n.id), kc = me ? T.me[1] : /не по крови/.test(k) ? STEPC : ln ? LINEC[0] : T.kin, mt = lMates(n);
      if (hs >= 60) {
        var AV = 36, acx = x + 12 + AV / 2, acy = y + 13 + AV / 2, tx = x + 12 + AV + 11, tw = LW - (tx - x) - 12, gc = sexc(p), im = thumb(p), yy = y + 26;
        c.save(); c.beginPath(); c.arc(acx, acy, AV / 2, 0, Math.PI * 2); c.closePath(); c.fillStyle = me ? T.me[2] : gc[1]; c.fill(); c.clip();
        if (im) { var iw = im.naturalWidth, ih = im.naturalHeight, z = Math.min(iw, ih); c.drawImage(im, (iw - z) / 2, (ih - z) * .3, z, z, acx - AV / 2, acy - AV / 2, AV, AV); }
        else { c.font = '600 16px ' + SANS; c.textAlign = 'center'; c.fillStyle = me ? T.me[0] : gc[0]; c.fillText(ini(p.n || surname(p)), acx, acy + 6); }
        c.restore();
        c.beginPath(); c.arc(acx, acy, AV / 2, 0, Math.PI * 2); c.lineWidth = 1.5; c.strokeStyle = me ? T.me[1] : gc[0]; c.stroke();
        txt(lName(p), tx, yy, 16, tw - (p.live && !me ? 10 : 0), '600 # ' + SANS, fg); yy += 19;
        txt(lYears(p), tx, yy, 13, tw, '400 # ' + SANS, sub); yy += 18;
        if (k) { txt(k, tx, yy, 13, tw, '500 # ' + SANS, kc); yy += 18; }
        if (mt) txt(mt, tx, yy, 12.5, tw, '400 # ' + SANS, sub);
      } else {
        /* издали: имя, годы и родство одинакового размера на экране, сколько поместится */
        var pad = 9 / s, avail = hs - 8, nm = lName(p), dotw = p.live && !me ? 9 : 0, L;
        c.font = '600 12.5px ' + SANS;
        if (hs >= 32 && hs < 46 && nm.indexOf(' ') > 0 && c.measureText(nm).width > LW * s - 18 - dotw) {   /* в строку не влезает — имя и фамилия в две */
          var cut = nm.indexOf(' ');
          L = [[nm.slice(0, cut), 12.5, '600 # ', fg, 15], [nm.slice(cut + 1), 12, '400 # ', fg, 14.5]];
        } else {
          L = [[nm, 12.5, '600 # ', fg, 15.5]];
          if (avail >= 29) L.push([lYears(p), 11, '400 # ', sub, 13.5]);
          if (k && avail >= 42.5) L.push([k, 11, '500 # ', kc, 13.5]);
        }
        var tot = L.reduce(function (a2, l) { return a2 + l[4]; }, 0), f0 = Math.min(1, avail / (hs < 38 ? 29.5 : tot)), yy2 = y + (LH - tot * f0 / s) / 2;
        L.forEach(function (l) { var lh = l[4] * f0 / s; yy2 += lh; txt(l[0], x + pad, yy2 - lh * .27, l[1] * f0 / s, LW - 2 * pad - dotw / s, l[2] + SANS, l[3]); });
      }
      if (p.live && !me) { c.beginPath(); c.arc(x + LW - Math.max(13, 9 / s), y + Math.max(13, 9 / s), Math.max(4.5, 3.6 / s), 0, Math.PI * 2); c.fillStyle = T.live; c.fill(); }
      if (st && hs >= 30) pill(stepWord(n.id, +Object.keys(st)[0]).kid + ' · не по крови', n.tx, y, Math.max(11, 10 / s), STEPC, '#fff');
    }
    if (isSel) { rr(x - 5, y - 5, LW + 10, LH + 10, 12); c.lineWidth = Math.max(selN ? 3.5 : 2, (selN ? 2.5 : 1.5) / s); c.globalAlpha = selN ? 1 : .55; c.strokeStyle = T.sel; c.stroke(); c.globalAlpha = 1; }
    if ((me || n.id === LHOST) && hs < 60) {   /* издали «вы» видно всегда */
      var fs2 = 12 / s; pill(me ? 'вы' : 'вы — ' + pk(P[ME.person].x, 'муж', 'жена'), n.tx, y - fs2 * .9, fs2, T.me[0], T.me[1]);
    }
  }
  function lentaHit(w) {
    for (var i = NODES.length - 1; i >= 0; i--) {
      var n = NODES[i];
      if (Math.abs(w[0] - n.tx) <= LW / 2 + 2 && w[1] >= n.dy - 2 && w[1] <= n.dy + LH + 2) {
        if (n.ms.length && cam.s * LH >= 60 && w[1] >= n.dy + LH - 22 && w[0] > n.tx - LW / 2 + 50) return { id: n.ms[0], k: n.k };
        return { id: n.id, k: n.k };
      }
    }
    return null;
  }
  function drawStrip() {   /* шапка ленты: поверх неё панель, под ней — номера колен и годы */
    var y = LTP, h = 26, s = cam.s;
    c.fillStyle = T.bg; c.fillRect(0, 0, VW, y + h);
    c.fillStyle = T.rim; c.fillRect(0, y + h, VW, 1);
    LCOLS.forEach(function (k) {
      var sx = (k.c * LCX - cam.x) * s + VW / 2 + cam.o, w = LCX * s, r = ROMAN[k.c + 1] || String(k.c + 1);
      if (sx + w / 2 < 0 || sx - w / 2 > VW) return;
      var lab = w > 168 ? r + ' колено' + (k.y ? ' · ок. ' + k.y : '') : w > 96 ? r + (k.y ? ' · ' + k.y : '') : w > 22 ? r : '';
      if (lab) txt(lab, sx, y + 17, w > 44 ? 12.5 : 10.5, w - 4, '600 # ' + SANS, k.c === LMEC ? LINEC[0] : T.sub, 'center');
    });
  }
  var MMT = 0, MMTO = 0;
  function mapPing() { MMT = Date.now(); clearTimeout(MMTO); MMTO = setTimeout(kick, 1650); }
  function lMapRect() {   /* карта ленты справа: всё древо, ваша линия, рамка «где вы»; тянуть или нажать — перейти.
                             На телефоне она появляется, только пока листаете, как полоса прокрутки */
    if (!LB || app.getAttribute('data-view') !== 'drevo') return null;
    if (VW <= 760 && !mmDrag && Date.now() - MMT > 1600) return null;
    var mob = VW <= 760, v = lVis(), s = cam.s, bw = LB.x1 - LB.x0, bh = LB.y1 - LB.y0;
    if (bw * s <= v.r - v.l && bh * s <= v.b - v.t) return null;
    var tl = $('.rk-tools'), cr = cv.getBoundingClientRect(), tb = tl && tl.offsetHeight ? tl.getBoundingClientRect().top - cr.top - 12 : v.b - 12;
    var top = v.t + 8, mh = Math.min(tb, v.b - 12) - top, mw = mob ? 40 : 60;
    if (mh < 90) return null;
    var k = Math.min((mw - 8) / bw, (mh - 8) / bh), w = bw * k + 8, h = bh * k + 8, x = v.r - w - (mob ? 6 : 14);
    return { x: x, y: top, w: w, h: h, k: k, ox: x + 4 - LB.x0 * k, oy: top + 4 - LB.y0 * k };
  }
  /* ---------- путь родства: две линии от общего предка, карточки как в ленте ---------- */
  var PTOP = [];
  function layoutPath(path) {
    OLD = {}; NODES = []; NK = {}; EDGES = []; BTNS = []; HL = null; mode = 'path'; MM = null; BU = null;
    var col = 0, row = 0, dir = '', keys = [], PX = LW + 44, PY = LH + 22, dirs = [];
    path.forEach(function (id, i) {
      var d0 = '';
      if (i) {
        var a = path[i - 1];
        d0 = parentsOf(a).indexOf(id) >= 0 ? 'up' : (KI[a] || []).indexOf(id) >= 0 ? 'down' : 'side';
        if (d0 === 'up') { if (dir === 'down' || dir === 'side') col++; row--; }
        else if (d0 === 'down') { if (dir === 'up') col++; row++; }
        else col++;
        dir = d0;
      }
      dirs.push(d0);
      var n = NK[add(id, col * PX, 0, { a: 1 })];
      n.ty = n.y = n.dy = row * PY; n.x = n.tx; n.ks = []; n.ms = []; n.col = col;
      keys.push(n.k);
    });
    /* вершина пути — общий предок — посередине над обеими линиями */
    PTOP = [];
    keys.forEach(function (k, i) {
      if (dirs[i] === 'up' && dirs[i + 1] === 'down') { NK[k].tx = NK[k].x = (NK[k].tx + NK[keys[i + 1]].tx) / 2; PTOP.push(NK[k]); }
      if (i) {
        var a = NK[keys[i - 1]], b = NK[k];
        if (dirs[i] === 'up') EDGES.push({ t: 'kids', p: [b.k], c: [a.k] });
        else if (dirs[i] === 'down') EDGES.push({ t: 'kids', p: [a.k], c: [b.k] });
        else EDGES.push({ t: 'pair', a: a.k, b: b.k });
      }
    });
    var ry = Math.min.apply(null, NODES.map(function (n) { return n.ty; }));
    NODES.forEach(function (n) { n.ty = n.y = n.dy = n.ty - ry; });
    /* синим — ваша линия до общего предка */
    LINE = {};
    if (path[0] === ME.person) for (var i = 0; i < path.length; i++) { LINE[path[i]] = 1; if (dirs[i + 1] !== 'up') break; }
    setWhere(); legend(); kick();
  }
  function drawPathL() {
    var s = cam.s, lw = Math.max(2.5, 1.5 / s);
    EDGES.forEach(function (e) {
      if (e.t === 'pair') {
        var a = NK[e.a], b = NK[e.b]; if (a.tx > b.tx) { var t = a; a = b; b = t; }
        line([[a.tx + LW / 2, a.ty + LH / 2], [b.tx - LW / 2, b.ty + LH / 2]], T.wire, lw, 1); return;
      }
      var p = NK[e.p[0]], k = NK[e.c[0]], my = p.ty + LH + (k.ty - p.ty - LH) / 2;
      var pts2 = Math.abs(p.tx - k.tx) < 1 ? [[p.tx, p.ty + LH], [k.tx, k.ty]] : [[p.tx, p.ty + LH], [p.tx, my], [k.tx, my], [k.tx, k.ty]];
      if (isStep(k.id, p.id)) { c.setLineDash([8, 7]); line(pts2, STEPC, lw, 1); c.setLineDash([]); }
      else line(pts2, LINE[p.id] && LINE[k.id] ? LINEC[0] : T.wire, LINE[p.id] && LINE[k.id] ? Math.max(3.5, 2.5 / s) : lw, 1);
    });
    NODES.forEach(function (n) { lCard(n); });
    var fs = Math.max(11.5, 11 / s);
    PTOP.forEach(function (n) { pill('общий предок', n.tx, n.ty - fs * 1.15, fs, T.kin, '#fff'); });
  }
  function lTop() { var wb = $('#where'); LTP = wb && wb.offsetHeight ? Math.max(0, Math.round(wb.getBoundingClientRect().bottom - cv.getBoundingClientRect().top)) + 8 : 10; }
  function lCenter() {   /* кто сейчас посередине ленты */
    var v = lVis(), w = world([(v.l + v.r) / 2, (v.t + v.b) / 2]), best = 0, bd = Infinity;
    NODES.forEach(function (n) { var dx = n.tx - w[0], dy = n.dy + LH / 2 - w[1], d2 = dx * dx + dy * dy; if (d2 < bd) { bd = d2; best = n.id; } });
    return best;
  }
  function tvSeg() {
    return CLAN ? '<span class="rk-seg rk-tv" role="group" aria-label="Как показать древо"><button type="button" data-tv="lenta" aria-pressed="' + (mode === 'lenta') + '">Всё древо</button><button type="button" data-tv="tree" aria-pressed="' + (mode === 'tree') + '">Вокруг человека</button></span>' : '';
  }
  function setTV(v, id) {
    if (!CLAN) return;
    if (mode === 'lenta' && v === 'tree') LCAM = { x: cam.x, y: cam.y, s: cam.s };
    var mid = mode === 'lenta' ? (!card.hidden && sel) || lCenter() : 0;
    TV = v; lsSet('istok-rod-tv', v); BRV = null; PATH = null;
    if (v === 'tree') { focus = id || mid || focus || START; ALL = false; exU = {}; exD = {}; setView('drevo'); }
    else { setView('drevo'); if (id) lentaGo(id, 600); }
  }
  function treeBack() {   /* из пути или ветви — к обычному виду древа */
    var id = PATH0 || focus; PATH = null; BRV = null; exD = {};
    if (lentaOn()) setView('drevo'); else focusOn(id);
  }

  /* ---------- круг рода ---------- */
  var KR = null, krMode = 'star', krRoot = 0, KD = 12, KUP = 8;
  var TRUNK = '#b6c0cb', PAL = ['#6b98c2', '#6aa88e', '#d9925e', '#c9b25a', '#7fb0b0', '#cf7f7f', '#93a2b8', '#a5b86a', '#b98fb0', '#8fbf9f'];
  function mix(a, b, t) {
    var A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
    var r = Math.round((A >> 16) * (1 - t) + (B >> 16) * t), g = Math.round((A >> 8 & 255) * (1 - t) + (B >> 8 & 255) * t), bl = Math.round((A & 255) * (1 - t) + (B & 255) * t);
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + bl).toString(16).slice(1);
  }
  function krBuild() {
    var nodes = [], R0 = 118, RW = krMode === 'down' ? 132 : 120, maxD = 0, mineSet = {};
    if (ME.person && P[ME.person]) { var A = ups(ME.person); Object.keys(A).forEach(function (k) { mineSet[k] = 1; }); }
    if (krMode === 'down') {
      var seen = {};
      var rec = function (id, dep) {
        seen[id] = 1; var n = { id: id, d: dep, k: [] };
        if (dep < KD) (KI[id] || []).forEach(function (k) { if (!seen[k]) n.k.push(rec(k, dep + 1)); });
        n.w = n.k.length ? n.k.reduce(function (s, q) { return s + q.w; }, 0) : 1;
        return n;
      };
      var root = rec(krRoot, 0);
      var put = function (n, a0, a1, col) {
        if (n.d) { nodes.push({ id: n.id, d: n.d, a0: a0, a1: a1, col: col }); maxD = Math.max(maxD, n.d); }
        /* цвет даём там, где род по-настоящему ветвится: пока один ребёнок несёт почти всех, ствол остаётся нейтральным */
        var a = a0, big = 0, ci = 0;
        n.k.forEach(function (q) { big = Math.max(big, q.w); });
        var fork = !col && n.k.length > 1 && big / n.w < .8;
        n.k.forEach(function (q) {
          var span = (a1 - a0) * q.w / n.w, cq = col;
          if (!col && n.k.length > 1) cq = fork || q.w !== big ? PAL[ci++ % PAL.length] : null;
          put(q, a, a + span, cq); a += span;
        });
      };
      put(root, -Math.PI / 2, Math.PI * 1.5, null);
    } else {
      var rec2 = function (id, dep, a0, a1, col) {
        if (dep) { nodes.push({ id: id, d: dep, a0: a0, a1: a1, col: col }); maxD = Math.max(maxD, dep); }
        if (dep >= KUP) return;
        var a = PA[id]; if (!a) return;
        var mid = (a0 + a1) / 2;
        if (a.f && P[a.f]) rec2(a.f, dep + 1, a0, mid, dep === 1 ? PAL[col === PAL[0] ? 0 : 2] : dep === 0 ? PAL[0] : col);
        if (a.m && P[a.m]) rec2(a.m, dep + 1, mid, a1, dep === 1 ? PAL[col === PAL[0] ? 1 : 3] : dep === 0 ? PAL[2] : col);
      };
      rec2(krRoot, 0, -Math.PI, Math.PI, PAL[0]);
    }
    nodes.forEach(function (n) { n.r0 = R0 + (n.d - 1) * RW; n.r1 = n.r0 + RW - 3; n.mine = !!mineSet[n.id] || n.id === ME.person; });
    return { nodes: nodes, R0: R0, RW: RW, R: R0 + maxD * RW, maxD: maxD, count: nodes.length };
  }
  /* ---------- звёздное древо (как картинка для поста) ---------- */
  /* Потомки расходятся от корня кругом. Расстояние от центра — год рождения, кольца — годы.
     Живые светятся, ваша линия — белая, пасынок — красный пунктир. Тёмный круг рисуем в любой теме. */
  var STAR = { sky: ['#1d2c3a', '#142029', '#0e161e'], ring: '#2a3b4c', yr: '#7d8fa1', wire: '#3b4f63', warm: '#e8a04c', dead: '#5f7487', live: '#ffc477', glow: 'rgba(255,170,60,.85)', mine: '#ffffff', name: '#c6d1dc', nameL: '#ffd9a3', hub: '#121c26', hubt: '#eef1f4', hubs: '#9fb0c0' };
  function starYear(id, py) {
    var y = by(P[id]) || P[id].ey || null;
    if (!y) y = py ? py + 28 : 1700;
    if (py && y < py + 14) y = py + 14;
    return y;
  }
  function starBuild() {
    var seen = {}, nodes = [], leaves = 0, maxD = 0, mine = {}, ymax = 0;
    if (ME.person && P[ME.person]) { var A = ups(ME.person, 1); Object.keys(A).forEach(function (k) { mine[k] = 1; }); }
    var rec = function (id, dep, py, par) {
      seen[id] = 1;
      var y = starYear(id, py), n = { id: id, d: dep, y: y, k: [], p: par, live: P[id].live, mine: !!mine[id] };
      nodes.push(n); maxD = Math.max(maxD, dep); ymax = Math.max(ymax, y);
      (KI[id] || []).forEach(function (k) { if (!seen[k]) n.k.push(rec(k, dep + 1, y, n)); });
      if (!n.k.length) n.leaf = leaves++;
      n.hl = n.live || n.k.some(function (q) { return q.hl; });
      return n;
    };
    var root = rec(krRoot, 0, 0, null);
    var ang = function (n) {
      if (!n.k.length) return (n.a = -Math.PI / 2 + (n.leaf + .5) / Math.max(1, leaves) * Math.PI * 2);
      var s = 0; n.k.forEach(function (q) { s += ang(q); }); return (n.a = s / n.k.length);
    };
    ang(root);
    var y0 = root.y, y1 = Math.max(ymax, new Date().getFullYear()), R0 = 46, R = Math.max(260, Math.min(900, leaves * 14 / (Math.PI * 2)));
    var rr2 = function (y) { return R0 + (R - R0) * (y - y0) / Math.max(1, y1 - y0); };
    nodes.forEach(function (n) {
      n.r = n.d ? rr2(n.y) : 0; n.x = Math.cos(n.a) * n.r; n.yy = Math.sin(n.a) * n.r;
      n.a0 = n.a1 = n.a; n.r0 = n.r1 = n.r;   /* для поиска и «Ко мне»: середина сектора = сама точка */
    });
    return { star: 1, nodes: nodes, root: root, R0: R0, RR: R, R: R + 50, rr: rr2, y0: y0, y1: y1, maxD: maxD, count: nodes.length - 1, leaves: leaves };
  }
  function drawStar() {
    var K = KR, s = cam.s, ns = K.nodes, i, n, q, lw = 1 / Math.max(.35, s), S = STAR;
    var g = c.createRadialGradient(0, 0, 0, 0, 0, K.R);
    g.addColorStop(0, S.sky[0]); g.addColorStop(.6, S.sky[1]); g.addColorStop(1, S.sky[2]);
    c.beginPath(); c.arc(0, 0, K.R, 0, Math.PI * 2); c.fillStyle = g; c.fill();
    /* кольца лет: века сплошные, полвека пунктиром */
    for (var y = Math.ceil((K.y0 + 1) / 50) * 50; y <= K.y1; y += 50) {
      var r = K.rr(y); if (r < K.R0 + 14) continue;
      c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.setLineDash(y % 100 ? [2 * lw, 6 * lw] : []); c.lineWidth = lw; c.strokeStyle = S.ring; c.stroke();
      if (y % 100 === 0) {
        c.setLineDash([]); c.save(); c.lineWidth = 5 / s; c.strokeStyle = S.sky[1]; c.font = '500 ' + (13 / s) + 'px ' + SANS; c.textAlign = 'right';
        c.strokeText(String(y), -r - 6 / s, -5 / s); c.fillStyle = S.yr; c.fillText(String(y), -r - 6 / s, -5 / s); c.restore();
      }
    }
    c.setLineDash([]);
    /* ветви: сначала без живых, потом к живым, сверху ваша линия */
    var pass = function (want, col, alpha, w) {
      c.beginPath();
      for (i = 1; i < ns.length; i++) {
        n = ns[i]; q = n.p; if (want(n, q) !== true) continue;
        var rm = (q.r + n.r) / 2;
        c.moveTo(q.x, q.yy); c.bezierCurveTo(Math.cos(q.a) * rm, Math.sin(q.a) * rm, Math.cos(n.a) * rm, Math.sin(n.a) * rm, n.x, n.yy);
      }
      c.globalAlpha = alpha; c.lineWidth = w; c.strokeStyle = col; c.stroke(); c.globalAlpha = 1;
    };
    pass(function (n) { return !n.hl; }, S.wire, .85, 1.1 * lw);
    pass(function (n) { return n.hl; }, S.warm, .55, 1.5 * lw);
    pass(function (n, q) { return n.mine && q.mine; }, S.mine, .9, 2.4 * lw);
    c.setLineDash([5 * lw, 4 * lw]); pass(function (n, q) { return isStep(n.id, q.id); }, STEPC, 1, 2.2 * lw); c.setLineDash([]);
    /* точки: умершие, затем светящиеся живые */
    var k = Math.max(1, .8 / s);
    c.fillStyle = S.dead; c.beginPath();
    for (i = 1; i < ns.length; i++) { n = ns[i]; if (n.live) continue; c.moveTo(n.x + 3.4 * k, n.yy); c.arc(n.x, n.yy, 3.4 * k, 0, Math.PI * 2); }
    c.fill();
    c.save(); c.shadowColor = S.glow; c.shadowBlur = 10; c.fillStyle = S.live; c.beginPath();
    for (i = 1; i < ns.length; i++) { n = ns[i]; if (!n.live) continue; c.moveTo(n.x + 4.6 * k, n.yy); c.arc(n.x, n.yy, 4.6 * k, 0, Math.PI * 2); }
    c.fill(); c.restore();
    for (i = 1; i < ns.length; i++) {
      n = ns[i];
      var ring = sel === n.id ? [S.mine, 3] : hot && hot.id === n.id ? [S.mine, 2] : STEP[n.id] ? [STEPC, 2.4] : null;
      if (ring) { c.beginPath(); c.arc(n.x, n.yy, 9 * k, 0, Math.PI * 2); c.lineWidth = ring[1] * lw; c.strokeStyle = ring[0]; c.stroke(); }
    }
    /* подписи: при приближении — имена у точек, по лучу */
    var leafOn = s >= .95, allOn = s >= 1.8, fs = 12 / s;
    if (leafOn) {
      c.font = '500 ' + fs + 'px ' + SANS;
      for (i = 1; i < ns.length; i++) {
        n = ns[i]; if (n.k.length && !allOn) continue;
        var nm = P[n.id].n || '?', flip = Math.cos(n.a) < 0, off = 9 / s;
        c.save(); c.translate(n.x, n.yy); c.rotate(flip ? n.a + Math.PI : n.a);
        c.textAlign = flip ? 'right' : 'left'; c.fillStyle = n.mine ? S.mine : n.live ? S.nameL : S.name;
        c.fillText(nm, flip ? -off : off, fs * .35); c.restore();
      }
    }
    /* вы: белая точка и подпись «вы» */
    var me = ns.filter(function (x) { return x.id === ME.person; })[0];
    if (me && me.d) {
      c.beginPath(); c.arc(me.x, me.yy, 6 * k, 0, Math.PI * 2); c.fillStyle = S.mine; c.fill();
      pill('вы', me.x, me.yy - 26 / s, 12 / s, '#ffffff', '#111111');
    }
    /* середина: от кого древо */
    var p = P[krRoot], hr = K.R0 - 8;
    c.beginPath(); c.arc(0, 0, hr, 0, Math.PI * 2); c.fillStyle = S.hub; c.fill(); c.lineWidth = 2 * lw; c.strokeStyle = S.warm; c.stroke();
    txt(p.n || given(p), 0, 4, 14, hr * 1.8, '600 # ' + SANS, S.hubt, 'center');
    txt(life(p), 0, 20, 10.5, hr * 1.7, '400 # ' + SANS, S.hubs, 'center');
  }
  function starHit(w) {
    var K = KR, best = null, bd = Math.pow(Math.max(8, 14 / cam.s), 2);
    if (Math.hypot(w[0], w[1]) < K.R0 - 6) return { id: krRoot };
    for (var i = 1; i < K.nodes.length; i++) {
      var n = K.nodes[i], dx = n.x - w[0], dy = n.yy - w[1], dd = dx * dx + dy * dy;
      if (dd < bd) { bd = dd; best = n; }
    }
    return best ? { id: best.id } : null;
  }
  function layoutKrug() {
    mode = 'krug'; KR = krMode === 'star' ? starBuild() : krBuild(); NODES = []; NK = {}; EDGES = []; BTNS = [];
    setWhere(); legend(); krBar(); kick();
  }
  function reroot(id) { if (!P[id]) return; krRoot = id; if (app.getAttribute('data-view') !== 'krug') setView('krug', true); layoutKrug(); fitAll(); hash(); }
  function lum(h) { var v = parseInt(h.slice(1), 16); return (.299 * (v >> 16) + .587 * (v >> 8 & 255) + .114 * (v & 255)) / 255; }
  function drawKrug() {
    if (!KR) return;
    if (KR.star) { drawStar(); return; }
    var s = cam.s, ns = KR.nodes, i, n, dark = T === TONE.dark;
    for (i = 0; i < ns.length; i++) {
      n = ns[i];
      var span = n.a1 - n.a0, gap = Math.min(.0035, span * .08);
      c.beginPath(); c.arc(0, 0, n.r1, n.a0 + gap, n.a1 - gap); c.arc(0, 0, n.r0, n.a1 - gap, n.a0 + gap, true); c.closePath();
      var col = mix(n.col || TRUNK, dark ? '#14181d' : '#ffffff', Math.min(.5, (n.d - 1) * .045));
      n.fill = col;
      c.fillStyle = col; c.fill();
      if (sel === n.id || (hot && hot.id === n.id)) { c.lineWidth = (sel === n.id ? 4 : 2.5) / Math.max(.6, s); c.strokeStyle = T.sel; c.stroke(); }
      else if (n.mine && !(krMode === 'up' && krRoot === ME.person)) { c.lineWidth = 3 / Math.max(.6, s); c.strokeStyle = T.sel; c.stroke(); }
      if (STEP[n.id]) { c.lineWidth = 3.5 / Math.max(.6, s); c.strokeStyle = STEPC; c.stroke(); }   /* пасынок: красная обводка сектора */
      if (P[n.id].live) { c.beginPath(); c.arc(0, 0, n.r1 - 5, n.a0 + gap * 2, n.a1 - gap * 2); c.lineWidth = 3; c.strokeStyle = T.live; c.stroke(); }
    }
    for (i = 0; i < ns.length; i++) {
      n = ns[i];
      var mid = (n.a0 + n.a1) / 2, rm = (n.r0 + n.r1) / 2, arc = (n.a1 - n.a0) * rm, ring = n.r1 - n.r0, q = P[n.id];
      var ink = lum(n.fill) < .5 ? T.ink[0] : T.ink[2], ink2 = lum(n.fill) < .5 ? T.ink[1] : T.ink[3];
      var big = Math.min(26, ring * .2), nm = given(q);
      c.font = '600 ' + big + 'px ' + SERIF;
      var tw = Math.min(c.measureText(nm).width, ring * 2.6);
      if (arc > tw + 30 && big * s >= 5) {   /* широкий сектор: подпись поперёк радиуса, крупно */
        c.save(); c.rotate(mid); c.translate(rm, 0); c.rotate(Math.sin(mid) > 0 ? -Math.PI / 2 : Math.PI / 2);
        txt(nm, 0, -big * .1, big, Math.min(arc - 20, ring * 2.6), '600 # ' + SERIF, ink, 'center');
        txt([surname(q), life(q)].filter(Boolean).join(', '), 0, big * 1.05, big * .62, Math.min(arc - 20, ring * 2.6), '400 # ' + SANS, ink2, 'center');
        c.restore();
        continue;
      }
      var fs = Math.min(15, arc * .62), len = ring - 16;
      if (fs * s < 5.5) continue;
      var flip = Math.cos(mid) < 0;
      c.save(); c.rotate(mid); if (flip) c.rotate(Math.PI);
      var x = flip ? -(n.r0 + 8) : n.r0 + 8, al = flip ? 'right' : 'left';
      var two = arc > fs * 2.3 && fs >= 9;
      txt((q.n || '?') + (q.o && len > 120 ? ' ' + q.o : ''), x, two ? -fs * .15 : fs * .36, fs, len, '600 # ' + SERIF, ink, al);
      if (two) txt(life(q) || surname(q), x, fs * 1.05, fs * .78, len, '400 # ' + SANS, ink2, al);
      c.restore();
    }
    /* середина: от кого круг */
    var r = KR.R0 - 8, p = P[krRoot];
    c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.fillStyle = T.hub; c.fill(); c.lineWidth = 2; c.strokeStyle = T.sel; c.stroke();
    var im = thumb(p), ty = 6;
    if (im) {
      c.save(); c.beginPath(); c.arc(0, -r * .38, r * .36, 0, Math.PI * 2); c.clip();
      var iw = im.naturalWidth, ih = im.naturalHeight, z = Math.min(iw, ih); c.drawImage(im, (iw - z) / 2, (ih - z) / 2, z, z, -r * .36, -r * .74, r * .72, r * .72); c.restore();
      ty = r * .2;
    }
    txt(given(p), 0, ty, 17, r * 1.7, '600 # ' + SERIF, T.hubt, 'center');
    txt(surname(p), 0, ty + 20, 14, r * 1.6, '400 # ' + SERIF, T.hubs, 'center');
    txt(life(p), 0, ty + 39, 12.5, r * 1.6, '400 # ' + SANS, T.hubs, 'center');
  }
  function krHit(w) {
    if (!KR) return null;
    if (KR.star) return starHit(w);
    var r = Math.hypot(w[0], w[1]), a = Math.atan2(w[1], w[0]);
    if (r < KR.R0 - 8) return { id: krRoot };
    var dep = Math.floor((r - KR.R0) / KR.RW) + 1;
    for (var i = 0; i < KR.nodes.length; i++) {
      var n = KR.nodes[i]; if (n.d !== dep) continue;
      var x = a; while (x < n.a0) x += Math.PI * 2; while (x > n.a0 + Math.PI * 2) x -= Math.PI * 2;
      if (x >= n.a0 && x <= n.a1 && r >= n.r0 && r <= n.r1 + 3) return { id: n.id };
    }
    return null;
  }
  var CHIPS = null;
  function chips() {
    if (CHIPS) return CHIPS;
    if (CLAN) { var rs = surname(P[CLAN.root]).replace(/(ов|ев|ин|ын)а$/, '$1'); return (CHIPS = [{ label: /(ов|ев|ин|ын)$/.test(rs) ? rs + 'ы' : rs || 'Род', id: CLAN.root }]); }
    CHIPS = [];
    var me = ME.person; if (!me || !P[me]) return CHIPS;
    var A = ups(me), groups = {};
    Object.keys(A).forEach(function (k) {
      var p = P[k]; if (p.x !== 'm' || +k === me) return;
      var s = (p.b || p.s || '').replace(/(ов|ев|ин|ын)а$/, '$1'); if (!s) return;
      var g = groups[s] || (groups[s] = { s: s, n: 0, top: +k });
      g.n++; if (A[k].n > A[g.top].n) g.top = +k;
    });
    var MAIN = ['Барабанщиков', 'Тупиков', 'Колмогоров'], own = CLAN ? CLAN.name.replace(/^Род\s+/i, '').replace(/ых$/, '') : '';
    if (own) MAIN = [own].concat(MAIN.filter(function (s) { return s !== own; }));
    CHIPS = Object.keys(groups).map(function (s) { return groups[s]; }).sort(function (a, b) {
      var ia = MAIN.indexOf(a.s), ib = MAIN.indexOf(b.s); if (ia >= 0 || ib >= 0) return (ia < 0 ? 9 : ia) - (ib < 0 ? 9 : ib); return b.n - a.n;
    }).slice(0, 8).map(function (g) { return { label: /(ов|ев|ин|ын)$/.test(g.s) ? g.s + 'ы' : g.s, id: g.top }; });
    return CHIPS;
  }
  function krBar() {
    var bar = $('#kr-bar'), ch = chips();
    bar.hidden = false;
    bar.innerHTML = '<div class="rk-seg" role="group" aria-label="Что показать"><button type="button" data-km="star" aria-pressed="' + (krMode === 'star') + '">Звёздное<span class="rk-w"> древо</span></button><button type="button" data-km="down" aria-pressed="' + (krMode === 'down') + '">Кольца<span class="rk-w"> потомков</span></button><button type="button" data-km="up" aria-pressed="' + (krMode === 'up') + '">Предки</button></div>' +
      (krMode !== 'up' ? '<span>от</span>' + ch.map(function (g) { return '<button type="button" class="rk-chip" data-kr="' + g.id + '" aria-pressed="' + (g.id === krRoot) + '" title="' + esc(full(P[g.id])) + '">' + esc(g.label) + '</button>'; }).join('') : '');
  }
  $('#kr-bar').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.hasAttribute('data-km')) {
      krMode = b.getAttribute('data-km');
      if (krMode === 'up') krRoot = sel || ME.person || krRoot; else if (!chips().some(function (g) { return g.id === krRoot; }) && !KI[krRoot]) krRoot = (chips()[0] || {}).id || krRoot;
      layoutKrug(); fitAll(); hash();
    } else if (b.hasAttribute('data-kr')) { krRoot = +b.getAttribute('data-kr'); layoutKrug(); fitAll(); hash(); }
  });

  function setWhere() {
    var w = $('#where'), p;
    app.classList.toggle('is-lenta', mode === 'lenta'); app.classList.toggle('is-path', mode === 'path'); w.classList.remove('has-tv');
    if (mode === 'lenta' && LB) {
      var nk = LCOLS.length, out = IDS.length - LSHOWN;
      w.innerHTML = tvSeg() + '<span class="rk-where-n">' + num(LSHOWN) + ' ' + plural(LSHOWN, 'человек', 'человека', 'человек') + ' в ' + nk + ' ' + plural(nk, 'колене', 'коленах', 'коленах') + '.' +
        '<i class="rk-hint"> Предки тех, кто на экране, видны вверху своего колена.' + (out > 0 ? ' Ещё ' + num(out) + ' ' + plural(out, 'человек', 'человека', 'человек') + ' из родни супругов — в виде «Вокруг человека».' : '') + '</i></span>';
    } else if (mode === 'krug' && KR) {
      p = P[krRoot];
      w.innerHTML = '<b>' + (krMode === 'up' ? 'Предки: ' : 'Потомки: ') + esc(full(p)) + '</b><span>' + num(KR.count) + ' ' + plural(KR.count, 'человек', 'человека', 'человек') + ', ' + KR.maxD + ' ' + plural(KR.maxD, 'поколение', 'поколения', 'поколений') + '.' +
        (KR.star ? ' Чем дальше от середины, тем позже родился человек; кольца — годы.<i class="rk-hint"> Приблизьте, чтобы увидеть имена. Нажмите — карточка, дважды — древо от этого человека.</i>' : '<i class="rk-hint"> Нажмите — карточка, дважды — круг от этого человека.</i>') + '</span>';
    } else if (mode === 'path' && PATH) {
      var pa0 = PATH[0], pb = PATH[PATH.length - 1], pr = rel(pa0, pb), tp = pr && pr.top && P[pr.top], nmA = P[pa0].n || given(P[pa0]), nmB = P[pb].n || given(P[pb]);
      var say = !pr ? '' : pa0 === ME.person ? nmB + ' — ' + pr.wm + '.' : nmB + ' для ' + nmA + ': ' + pr.w + '.';
      w.innerHTML = '<b>Как связаны ' + esc(nmA) + ' и ' + esc(nmB) + '</b><span>' + esc(say) + (tp ? ' Общий предок — ' + esc(full(tp)) + (by(tp) ? ', ' + by(tp) : '') + '.' : '') +
        '<i class="rk-hint"> ' + (PATH.length - 1) + ' ' + plural(PATH.length - 1, 'шаг', 'шага', 'шагов') + ' по древу' + (LINE[pa0] ? ', ваша линия синяя' : '') + '.</i></span>' +
        '<span class="rk-where-act"><button type="button" class="rk-btn is-line" id="path-off">Вернуться к древу</button></span>';
      var b = $('#path-off', w); if (b) b.addEventListener('click', treeBack);
    } else if (BRV && BRV.k === focus && P[BRV.s]) {
      w.innerHTML = '<b>Общий предок: ' + esc(full(P[focus])) + '</b><span>Ветвь «' + esc(full(P[BRV.s])) + '» раскрыта целиком, ваша линия подсвечена. Цвет карточки — общий с вами предок, подробнее внизу экрана.</span>' +
        '<span class="rk-where-act"><button type="button" class="rk-btn is-line" id="br-back">Назад к ветвям</button><button type="button" class="rk-btn is-line" id="br-off">Обычное древо</button></span>';
      $('#br-back', w).addEventListener('click', brGo);
      $('#br-off', w).addEventListener('click', treeBack);
    } else if (P[focus]) {
      p = P[focus];
      var cnt = NODES.length, atRoot = CLAN && focus === CLAN.root;
      if (CLAN) w.classList.add('has-tv');
      w.innerHTML = tvSeg() + '<b>' + (atRoot ? esc(CLAN.name) + ': ' : '') + esc(full(p)) + '</b><span class="rk-where-n">' +
        (ALL ? 'Раскрыты все ветви: ' + num(cnt) + ' ' + plural(cnt, 'человек', 'человека', 'человек') + ' из ' + num(IDS.length) + '.' : 'На экране ' + num(cnt) + ' из ' + num(IDS.length) + '. <i class="rk-hint">Нажмите на человека, чтобы открыть карточку. Двойное нажатие ставит его в центр, ▲ и ▼ раскрывают ветви.</i>') + '</span>' +
        '<span class="rk-where-act">' + (CLAN ? '' : '<button type="button" class="rk-btn is-line" id="all-tg">' + (ALL ? 'Свернуть' : 'Раскрыть всех') + '</button>') +
        (CLAN && !atRoot ? '<button type="button" class="rk-btn is-line" id="to-root">К родоначальнику</button>' : '') +
        (ME.person && P[ME.person] ? '<button type="button" class="rk-btn is-line" id="to-br">Ваши ветви</button>' : '') + '</span>';
      var tr = $('#to-root', w); if (tr) tr.addEventListener('click', function () { focusOn(CLAN.root); });
      var tb = $('#to-br', w); if (tb) tb.addEventListener('click', brGo);
      if ($('#all-tg', w)) $('#all-tg', w).addEventListener('click', function () {
        ALL = !ALL; if (!ALL) { exU = {}; exD = {}; }
        layoutTree();
        if (!ALL) { fitAll(900, VW <= 760 ? .42 : .5); return; }
        var f = NK[String(focus)], s2 = Math.max(.24, Math.min(.62, (VH - (VW <= 760 ? 150 : 190)) / (TB.y1 - TB.y0)));
        fly({ x: f ? f.tx : (TB.x0 + TB.x1) / 2, y: (TB.y0 + TB.y1) / 2 - (VW <= 760 ? 20 : 30) / s2, s: s2 }, 900);
      });
    }
  }
  $('#where').addEventListener('click', function (e) { var b = e.target.closest('[data-tv]'); if (b && b.getAttribute('aria-pressed') !== 'true') setTV(b.getAttribute('data-tv')); });
  var PATH0 = 0;
  function legend() {
    var L = $('#legend'), swl = '<i style="background:' + LINEC[1] + ';box-shadow:inset 0 0 0 2px ' + LINEC[0] + '"></i>', dot = '<span><i class="is-dot" style="background:' + T.live + '"></i>живые</span>';
    if (mode === 'lenta') L.innerHTML = (LMEC >= 0 ? '<span>' + swl + (VW <= 760 ? 'ваша линия' : 'ваша линия до родоначальника') + '</span>' : '') + dot +
      (NODES.some(function (n) { return STEP[n.id]; }) ? '<span><i style="background:' + STEPC + '"></i>пасынок, не по крови</span>' : '');
    else if (mode === 'path') L.innerHTML = (Object.keys(LINE).length ? '<span>' + swl + 'ваша линия</span>' : '') + dot;
    else if (mode === 'krug' && KR && KR.star) L.innerHTML = '<span><i style="background:' + STAR.live + ';box-shadow:0 0 6px ' + STAR.glow + '"></i>живые сегодня</span><span><i style="background:' + STAR.dead + '"></i>умершие</span>' +
      (ME.person && KR.nodes.some(function (n) { return n.id === ME.person; }) ? '<span><i style="background:#fff;box-shadow:inset 0 0 0 1px #9aa5b1"></i>вы и ваша линия</span>' : '') + (Object.keys(STEP).length ? '<span><i style="background:' + STEPC + '"></i>пасынок, не по крови</span>' : '');
    else if (mode === 'krug') L.innerHTML = krMode === 'down' ? '<span><i style="background:linear-gradient(90deg,' + PAL[0] + ' 0 33%,' + PAL[1] + ' 33% 66%,' + PAL[2] + ' 66%)"></i>цвет — своя ветвь рода</span><span><i style="background:transparent;box-shadow:inset 0 0 0 2px ' + T.sel + '"></i>ваши прямые предки</span>' : '<span><i style="background:linear-gradient(90deg,' + PAL[0] + ' 0 50%,' + PAL[1] + ' 50%)"></i>по отцу</span><span><i style="background:linear-gradient(90deg,' + PAL[2] + ' 0 50%,' + PAL[3] + ' 50%)"></i>по матери</span>';
    else if (BU && BU.list) {
      var sw = function (b) { return '<i style="background:' + b[1] + ';box-shadow:inset 0 0 0 2px ' + b[0] + '"></i>'; }, more = BU.list.length > BANDC.length;
      var lh = '<b>Цвет — общий с вами предок</b><span>' + sw(LINEC) + 'вы и ваша прямая линия</span>';
      BU.list.slice(0, BANDC.length).forEach(function (g, i) {
        var ts = g.tops.slice().sort(function (a, b) { return (P[a].x === 'm' ? 0 : 1) - (P[b].x === 'm' ? 0 : 1); }), t = P[ts[0]], last = more && i === BANDC.length - 1;
        lh += '<span>' + sw(BANDC[i]) + (last ? 'остальная кровная родня' : esc([t.n, surname(t)].filter(Boolean).join(' ') + (ts[1] ? ' и ' + (P[ts[1]].n || '?') : '') + (by(t) ? ', ' + by(t) : ''))) + '</span>';
      });
      lh += '<span><i style="background:' + T.card + ';box-shadow:inset 0 0 0 1px ' + T.rim + '"></i>не кровные: супруги и др.</span><span><i class="is-dot" style="background:' + T.live + '"></i>живые</span>';
      if (NODES.some(function (n) { return STEP[n.id]; })) lh += '<span><i style="background:' + STEPC + '"></i>пасынок, не по крови</span>';
      L.innerHTML = lh;
    }
    else L.innerHTML = '<span><i style="background:' + T.card + ';box-shadow:inset 0 0 0 2px ' + SEXC.m[0] + '"></i>мужчины</span><span><i style="background:' + T.card + ';box-shadow:inset 0 0 0 2px ' + SEXC.f[0] + '"></i>женщины</span><span><i class="is-dot" style="background:' + T.live + '"></i>живые</span><span><i style="background:' + T.me[0] + '"></i>вы</span>';
  }

  /* ---------- список ---------- */
  /* Таблица людей: панель фильтров (пол, жизнь, фамилия, годы рождения и смерти, возраст, колено, место, фото),
     сортировка по любому столбцу, разделители групп (колено, буква, десятилетие), виртуальная прокрутка. */
  var LS0 = { q: '', sex: '', st: '', kind: '', sur: '', b0: '', b1: '', bnone: false, d0: '', d1: '', a0: '', a1: '', pl: '', g0: '', g1: '', pic: false, note: false, mine: false };
  var LS = Object.assign({ sort: 'name', dir: 1 }, LS0), ROWS = [], ITEMS = [], TOPS = [], RH2 = 58, RHG = 40;
  var coll = new Intl.Collator('ru');
  var ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX'];
  function surKey(v) { return String(v || '').replace(/(ов|ев|ёв|ин|ын)а$/i, '$1').replace(/(ск|цк)ая$/i, '$1ий'); }
  function surPl(v) { return /(ов|ев|ёв|ин|ын)$/i.test(v) ? v + 'ы' : /(ский|цкий)$/i.test(v) ? v.slice(0, -2) + 'ие' : v; }
  function ageOf(p) {
    var b = p.birth && yr(p.birth) ? p.birth : p.chr && yr(p.chr) ? p.chr : null, e = p.death;
    if (!b || (e && !yr(e)) || (!e && !p.live)) return null;
    var now = new Date(), y2 = e ? yr(e) : now.getFullYear(), m2 = e ? e.m : now.getMonth() + 1, d2 = e ? e.d : now.getDate();
    var a = y2 - yr(b);
    if (b.m && m2 && (m2 < b.m || (m2 === b.m && b.d && d2 && d2 < b.d))) a--;
    if (a < 0 || a > 115) return null;
    return { a: a, ap: !b.m || !!(e && !e.m) || !!b.q || !!(e && e.q), live: !e };
  }
  function ageTxt(g) { return g ? (g.ap ? '~' : '') + g.a + ' ' + plural(g.a, 'год', 'года', 'лет') : ''; }
  function dshort(e) { return e ? fdate(e) || (yr(e) ? ytxt(e) : '') : ''; }
  function places(p) { return [p.birth && p.birth.pl, p.chr && p.chr.pl, p.death && p.death.pl, p.buri && p.buri.pl, p.res].filter(Boolean); }
  function kol(id) { return KOL[id] == null ? null : KOL[id]; }
  function genTxt(g) { return g == null ? '' : ROMAN[g] || String(g); }

  function listInit() {
    var cnt = {}, pc = {}, gmax = 0;
    IDS.forEach(function (id) {
      var p = P[id];
      [p.s, p.b].filter(Boolean).map(surKey).filter(function (v, i, a) { return a.indexOf(v) === i; }).forEach(function (v) { cnt[v] = (cnt[v] || 0) + 1; });
      places(p).forEach(function (pl) { var n = PL[pl] && PL[pl].n; if (n) pc[n] = (pc[n] || 0) + 1; });
      if (KOL[id] > gmax) gmax = KOL[id];
    });
    var surs = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a] || coll.compare(a, b); });
    var pls = Object.keys(pc).sort(function (a, b) { return pc[b] - pc[a]; }).slice(0, 400);
    var seg = function (g, opts) { return '<div class="rk-seg rk-seg-f" role="group" data-g="' + g + '">' + opts.map(function (o) { return '<button type="button" data-v="' + o[0] + '" aria-pressed="' + (LS[g] === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div>'; };
    var rng = function (a, b, ph1, ph2) { return '<div class="rk-rng"><input type="number" inputmode="numeric" data-f="' + a + '" placeholder="' + (ph1 || 'от') + '" aria-label="от"><i>–</i><input type="number" inputmode="numeric" data-f="' + b + '" placeholder="' + (ph2 || 'до') + '" aria-label="до"></div>'; };
    var gopt = function () { var o = '<option value="">—</option>'; for (var i = 1; i <= gmax; i++) o += '<option value="' + i + '">' + ROMAN[i] + '</option>'; return o; };
    $('#fp').innerHTML =
      '<div class="rk-fp-top"><b>Фильтры</b><button type="button" class="rk-lnk" data-reset>Сбросить всё</button><button type="button" class="rk-icon rk-fp-x" data-fp-close aria-label="Закрыть фильтры">' + ic('i-x') + '</button></div>' +
      '<div class="rk-fp-in">' +
      '<label class="rk-fl"><span>Имя, фамилия или год</span><input type="search" id="lq" data-f="q" placeholder="Например, Яков 1860" autocomplete="off"></label>' +
      '<div class="rk-fl"><span>Пол</span>' + seg('sex', [['', 'Все'], ['m', 'Мужчины'], ['f', 'Женщины']]) + '</div>' +
      '<div class="rk-fl"><span>Жизнь</span>' + seg('st', [['', 'Все'], ['live', 'В живых'], ['dead', 'Умершие']]) + '</div>' +
      (CLAN ? '<div class="rk-fl"><span>В роду</span>' + seg('kind', [['', 'Все'], ['blood', 'Потомки'], ['spouse', 'Супруги']]) + '</div>' : '') +
      '<label class="rk-fl"><span>Фамилия, в том числе девичья</span><select data-f="sur"><option value="">Любая</option>' + surs.map(function (v) { return '<option value="' + esc(v) + '">' + esc(surPl(v)) + ' · ' + cnt[v] + '</option>'; }).join('') + '</select></label>' +
      '<div class="rk-fl"><span>Год рождения</span>' + rng('b0', 'b1') + '<label class="rk-check"><input type="checkbox" data-f="bnone">только без года рождения</label></div>' +
      '<div class="rk-fl"><span>Год смерти</span>' + rng('d0', 'd1') + '</div>' +
      '<div class="rk-fl"><span>Возраст, лет</span>' + rng('a0', 'a1') + '<small>сколько прожил, а у живых — сколько исполнилось</small></div>' +
      (CLAN ? '<div class="rk-fl"><span>Колено от родоначальника</span><div class="rk-rng"><select data-f="g0" aria-label="с колена">' + gopt() + '</select><i>–</i><select data-f="g1" aria-label="по колено">' + gopt() + '</select></div></div>' : '') +
      '<label class="rk-fl"><span>Место</span><input type="search" data-f="pl" list="pl-list" placeholder="село, город" autocomplete="off"><datalist id="pl-list">' + pls.map(function (n) { return '<option value="' + esc(n) + '">'; }).join('') + '</datalist><small>где родился, крестился, жил, умер или похоронен</small></label>' +
      '<div class="rk-fl"><span>Ещё</span><label class="rk-check"><input type="checkbox" data-f="pic">есть фото</label><label class="rk-check"><input type="checkbox" data-f="note">есть комментарий</label>' +
      (CLAN ? '' : '<label class="rk-check"><input type="checkbox" data-f="mine">связаны со мной</label>') + '</div>' +
      '</div>' +
      '<div class="rk-fp-foot"><button type="button" class="rk-btn" data-fp-close id="fp-show">Показать</button></div>';
    var COLS = [['name', 'Человек'], ['birth', 'Рождение'], ['death', 'Смерть'], ['age', 'Возраст']].concat(CLAN ? [['gen', 'Колено']] : []).concat([['kin', CLAN ? 'Кем приходится вам' : 'Кем приходится вам']]);
    $('#thead').innerHTML = COLS.map(function (c2) { return '<button type="button" data-sort="' + c2[0] + '">' + c2[1] + '</button>'; }).join('');
    $('#lsort').innerHTML = COLS.map(function (c2) { return '<option value="' + c2[0] + '">' + c2[1].replace('Человек', 'Фамилия, имя') + '</option>'; }).join('');
    $('#v-spisok').classList.toggle('has-gen', !!CLAN);
    if (CLAN) LS.sort = 'gen';

    var t, fp = $('#fp');
    fp.addEventListener('input', function (e) {
      var f = e.target.getAttribute('data-f'); if (!f) return;
      clearTimeout(t); t = setTimeout(function () { LS[f] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; listRun(); }, e.target.type === 'checkbox' || e.target.tagName === 'SELECT' ? 0 : 160);
    });
    fp.addEventListener('click', function (e) {
      var b = e.target.closest('[data-v]'), g = b && b.parentNode.getAttribute('data-g');
      if (g) { LS[g] = b.getAttribute('data-v'); $$('button', b.parentNode).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); listRun(); return; }
      if (e.target.closest('[data-reset]')) { listReset(); return; }
      if (e.target.closest('[data-fp-close]')) fpOpen(false);
    });
    $('#fp-open').addEventListener('click', function () { fpOpen(!$('#v-spisok').classList.contains('fp-on')); });
    $('#lact').addEventListener('click', function (e) { var b = e.target.closest('[data-clear]'); if (!b) return; b.getAttribute('data-clear').split(',').forEach(function (k) { LS[k] = LS0[k]; }); listSync(); listRun(); });
    $('#thead').addEventListener('click', function (e) { var b = e.target.closest('[data-sort]'); if (!b) return; var s2 = b.getAttribute('data-sort'); LS.dir = LS.sort === s2 ? -LS.dir : 1; LS.sort = s2; listRun(); });
    $('#lsort').addEventListener('change', function (e) { LS.sort = e.target.value; LS.dir = 1; listRun(); });
    $('#tbody').addEventListener('scroll', listPaint);
    $('#rows').addEventListener('click', function (e) { var r = e.target.closest('[data-id]'); if (r) openCard(+r.getAttribute('data-id')); });
    $('#rows').addEventListener('dblclick', function (e) { var r = e.target.closest('[data-id]'); if (r) focusOn(+r.getAttribute('data-id')); });
    $('#rows').addEventListener('keydown', function (e) {
      var r = e.target.closest('.rk-row[data-id]'); if (!r) return;
      var id = +r.getAttribute('data-id');
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openCard(id, false, true); return; }
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      e.preventDefault();
      var j = ITEMS.indexOf(id), st = e.key === 'ArrowDown' ? 1 : -1;
      do { j += st; } while (j >= 0 && j < ITEMS.length && typeof ITEMS[j] === 'object');
      if (j < 0 || j >= ITEMS.length) return;
      var box = $('#tbody');
      if (TOPS[j] < box.scrollTop + RHG) box.scrollTop = TOPS[j] - RHG; else if (TOPS[j] + RH2 > box.scrollTop + box.clientHeight) box.scrollTop = TOPS[j] + RH2 - box.clientHeight;
      listPaint(); var el = $('#rows .rk-row[data-id="' + ITEMS[j] + '"]'); if (el) el.focus({ preventScroll: true });
    });
  }
  function fpOpen(on, fromPop) {
    if ($('#v-spisok').classList.contains('fp-on') === on) return;
    $('#v-spisok').classList.toggle('fp-on', on); $('#fp-open').setAttribute('aria-expanded', String(on));
    if (on) { var i = $('#lq'); if (i && W.innerWidth > 760) i.focus(); }
    if (!fromPop && W.innerWidth <= 760) { if (on) layerOn('fp'); else layerOff(); }
  }
  function listReset() { var s0 = LS.sort, d0 = LS.dir; LS = Object.assign({ sort: s0, dir: d0 }, LS0); listSync(); listRun(); }
  function listSync() {   /* поля панели по состоянию LS */
    $$('#fp [data-f]').forEach(function (el) { var f = el.getAttribute('data-f'); if (el.type === 'checkbox') el.checked = !!LS[f]; else el.value = LS[f] || ''; });
    $$('#fp [data-g]').forEach(function (g) { $$('button', g).forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-v') === LS[g.getAttribute('data-g')])); }); });
  }
  function nv(v) { return v === '' || v == null || isNaN(+v) ? null : +v; }
  function junk(id) { return /^[А-ЯЁA-Z]/i.test(listName(P[id])) && !/^\d/.test(P[id].n) ? 0 : 1; }
  function listRun() {
    var hit = null;
    if (LS.q.trim()) { hit = {}; find(LS.q, 100000).forEach(function (id, i) { hit[id] = i + 1; }); }
    var b0 = nv(LS.b0), b1 = nv(LS.b1), d0 = nv(LS.d0), d1 = nv(LS.d1), a0 = nv(LS.a0), a1 = nv(LS.a1), g0 = nv(LS.g0), g1 = nv(LS.g1), pl = norm(LS.pl);
    var ids = IDS.filter(function (id) {
      var p = P[id];
      if (hit && !hit[id]) return false;
      if (LS.sex && p.x !== LS.sex) return false;
      if (LS.st === 'live' && !p.live) return false;
      if (LS.st === 'dead' && p.live) return false;
      if (LS.kind === 'blood' && !BLOOD[id]) return false;
      if (LS.kind === 'spouse' && BLOOD[id]) return false;
      if (LS.sur && surKey(p.s) !== LS.sur && surKey(p.b) !== LS.sur) return false;
      var y = by(p);
      if (LS.bnone) { if (y) return false; }
      else if ((b0 != null || b1 != null) && (!y || (b0 != null && y < b0) || (b1 != null && y > b1))) return false;
      if (d0 != null || d1 != null) { var dy = yr(p.death); if (!dy || (d0 != null && dy < d0) || (d1 != null && dy > d1)) return false; }
      if (a0 != null || a1 != null) { var ag = ageOf(p); if (!ag || (a0 != null && ag.a < a0) || (a1 != null && ag.a > a1)) return false; }
      if (g0 != null || g1 != null) { var gg = kol(id); if (gg == null || (g0 != null && gg < g0) || (g1 != null && gg > g1)) return false; }
      if (pl && !places(p).some(function (x) { return PL[x] && norm(PL[x].n).indexOf(pl) >= 0; })) return false;
      if (LS.pic && !p.ph) return false;
      if (LS.note && !p.note) return false;
      if (LS.mine && DI[id] == null) return false;
      return true;
    });
    /* сортировка: неизвестное всегда в конце, в какую сторону ни сортируй */
    var dir = LS.dir, byName = function (a, b) { return junk(a) - junk(b) || coll.compare(listName(P[a]), listName(P[b])); };
    var val = {
      name: null,
      birth: function (id) { var e = P[id].birth && yr(P[id].birth) ? P[id].birth : P[id].chr; return e && yr(e) ? yr(e) * 400 + (e.m || 0) * 32 + (e.d || 0) : null; },
      death: function (id) { var e = P[id].death; return e && yr(e) ? yr(e) * 400 + (e.m || 0) * 32 + (e.d || 0) : null; },
      age: function (id) { var g = ageOf(P[id]); return g ? g.a : null; },
      gen: function (id) { var g = kol(id); return g == null ? null : g * 1e6 + (BLOOD[id] ? 0 : 1) * 1e5 + (by(P[id]) || 9999); },
      kin: function (id) { return id === ME.person ? -1 : DI[id] == null ? null : DI[id]; }
    }[LS.sort];
    if (val) {
      var V = {}; ids.forEach(function (id) { V[id] = val(id); });
      ids.sort(function (a, b) { var x = V[a], y = V[b]; if (x == null || y == null) return (x == null) - (y == null) || byName(a, b); return dir * (x - y) || byName(a, b); });
    } else if (hit && LS.dir === 1) ids.sort(function (a, b) { return hit[a] - hit[b]; });   /* с поиском — сначала самые точные совпадения */
    else ids.sort(function (a, b) { return junk(a) - junk(b) || dir * coll.compare(listName(P[a]), listName(P[b])); });
    ROWS = ids;
    var SC = {};   /* большие фамилии получают свой разделитель, остальные идут по букве */
    if (LS.sort === 'name') ids.forEach(function (id) { var k = surKey(surname(P[id])); SC[k] = (SC[k] || 0) + 1; });
    /* группы */
    var grp = {
      name: hit && LS.dir === 1 ? null : function (id) { if (junk(id)) return 'Без фамилии и имени'; var k = surKey(surname(P[id])); return k && SC[k] >= 12 ? surPl(k) : listName(P[id]).charAt(0).toUpperCase(); },
      birth: function (id) { var y = by(P[id]); return y ? Math.floor(y / 10) * 10 + '-е' : 'Год рождения неизвестен'; },
      death: function (id) { var p = P[id], y = yr(p.death); return y ? Math.floor(y / 10) * 10 + '-е' : p.live ? 'В живых' : 'Год смерти неизвестен'; },
      age: function (id) { var g = ageOf(P[id]); return g ? (g.a < 10 ? 'До 10 лет' : Math.floor(g.a / 10) * 10 + '–' + (Math.floor(g.a / 10) * 10 + 9) + ' лет') : 'Возраст неизвестен'; },
      gen: function (id) { var g = kol(id); return g == null ? 'Вне рода' : 'Колено ' + genTxt(g); },
      kin: null
    }[LS.sort];
    RH2 = W.innerWidth <= 760 ? 78 : 58;
    ITEMS = []; TOPS = []; var top = 0, cur = null, gi = null;
    ids.forEach(function (id) {
      if (grp) {
        var gname = grp(id);
        if (gname !== cur) { cur = gname; gi = { h: gname, n: 0, y0: 9999, y1: 0 }; ITEMS.push(gi); TOPS.push(top); top += RHG; }
        gi.n++; var y = by(P[id]); if (y) { gi.y0 = Math.min(gi.y0, y); gi.y1 = Math.max(gi.y1, y); }
      }
      ITEMS.push(id); TOPS.push(top); top += RH2;
    });
    TOPS.push(top);
    $$('#thead [data-sort]').forEach(function (b) { b.setAttribute('aria-sort', b.getAttribute('data-sort') === LS.sort ? (LS.dir > 0 ? 'ascending' : 'descending') : 'none'); });
    $('#lsort').value = LS.sort;
    var nf = listActive();
    $('#lcount').innerHTML = (nf ? 'Найдено <b>' + num(ids.length) + '</b> из ' : 'Всего <b>') + num(IDS.length) + (nf ? '' : '</b>') + ' ' + (nf ? 'человек' : plural(IDS.length, 'человек', 'человека', 'человек'));
    $('#rows').style.height = top + 'px';
    $('#tbody').scrollTop = 0;
    listPaint();
  }
  function listActive() {   /* плашки включённых фильтров над таблицей */
    var A = [], r = function (a, b, s1) { var x = nv(LS[a]), y = nv(LS[b]); return x != null && y != null ? x + '–' + y + s1 : x != null ? 'от ' + x + s1 : y != null ? 'до ' + y + s1 : ''; };
    if (LS.q.trim()) A.push(['«' + LS.q.trim() + '»', 'q']);
    if (LS.sex) A.push([LS.sex === 'm' ? 'мужчины' : 'женщины', 'sex']);
    if (LS.st) A.push([LS.st === 'live' ? 'в живых' : 'умершие', 'st']);
    if (LS.kind) A.push([LS.kind === 'blood' ? 'потомки рода' : 'вошли в род', 'kind']);
    if (LS.sur) A.push([surPl(LS.sur), 'sur']);
    if (LS.bnone) A.push(['без года рождения', 'bnone']); else if (r('b0', 'b1', '')) A.push(['рожд. ' + r('b0', 'b1', ''), 'b0,b1']);
    if (r('d0', 'd1', '')) A.push(['смерть ' + r('d0', 'd1', ''), 'd0,d1']);
    if (r('a0', 'a1', '')) A.push(['возраст ' + r('a0', 'a1', ' лет'), 'a0,a1']);
    if (nv(LS.g0) != null || nv(LS.g1) != null) A.push(['колено ' + (nv(LS.g0) != null ? genTxt(+LS.g0) : '…') + '–' + (nv(LS.g1) != null ? genTxt(+LS.g1) : '…'), 'g0,g1']);
    if (LS.pl.trim()) A.push(['место: ' + LS.pl.trim(), 'pl']);
    if (LS.pic) A.push(['есть фото', 'pic']);
    if (LS.note) A.push(['есть комментарий', 'note']);
    if (LS.mine) A.push(['связаны со мной', 'mine']);
    $('#lact').innerHTML = A.map(function (a) { return '<button type="button" class="rk-chip rk-chip-x" data-clear="' + a[1] + '" title="Убрать">' + esc(a[0]) + '<span aria-hidden="true">×</span></button>'; }).join('') + (A.length > 1 ? '<button type="button" class="rk-lnk" data-clear="' + Object.keys(LS0).join(',') + '">сбросить</button>' : '');
    $('#fcount').textContent = A.length ? ' · ' + A.length : '';
    var sh = $('#fp-show'); if (sh) sh.textContent = ROWS.length ? 'Показать список · ' + num(ROWS.length) : 'Никого не нашлось';
    return A.length;
  }
  function listAt(y) { var lo = 0, hi = ITEMS.length - 1; while (lo < hi) { var m = (lo + hi + 1) >> 1; if (TOPS[m] <= y) lo = m; else hi = m - 1; } return lo; }
  function avatar(p) {
    var u = p.ph && URLS[p.ph] && URLS[p.ph].t, cls = 'rk-av' + (p.live ? ' is-live' : '') + (p.x === 'f' ? ' is-f' : '');
    return u ? '<span class="' + cls + '" style="background-image:url(&quot;' + esc(u) + '&quot;)"></span>' : '<span class="' + cls + '">' + esc(ini(p.n || p.s)) + '</span>';
  }
  function listPaint() {
    var box = $('#tbody'), top = box.scrollTop, h = box.clientHeight, out = [];
    if (!ITEMS.length) { $('#rows').innerHTML = '<p class="rk-empty">Никого не нашёл. Уберите часть фильтров или поищите по году рождения.</p>'; return; }
    var fe = d.activeElement, fid = fe && fe.classList && fe.classList.contains('rk-row') ? fe.getAttribute('data-id') : null;
    var a = Math.max(0, listAt(top) - 6), b = Math.min(ITEMS.length, listAt(top + h) + 8), mob = W.innerWidth <= 760;
    for (var i = a; i < b; i++) {
      var it = ITEMS[i];
      if (typeof it === 'object') {
        out.push('<div class="rk-grp" style="transform:translateY(' + TOPS[i] + 'px)"><b>' + esc(it.h) + '</b><span>' + num(it.n) + ' ' + plural(it.n, 'человек', 'человека', 'человек') + (it.y1 && LS.sort === 'gen' ? ' · родились ' + (it.y0 === it.y1 ? 'в ' + it.y0 : it.y0 + '–' + it.y1) : '') + '</span></div>');
        continue;
      }
      var id = it, p = P[id], ag = ageOf(p), mdn = maiden(p) && p.s ? 'урожд. ' + maiden(p) : '';
      var sub = [mdn, CLAN && !BLOOD[id] && KOL[id] != null ? (p.x === 'f' ? 'вошла в род' : 'вошёл в род') : '', p.occ].filter(Boolean).join(' · ');
      var bd = dshort(p.birth) || dshort(p.chr), bp = bplace(p);
      var dd = p.death ? dshort(p.death) : p.live ? (p.x === 'f' ? 'жива' : 'жив') : '', dp = p.death ? place(p.death.pl) || place(p.buri && p.buri.pl) || p.death.cause : '';
      var kin = id === ME.person ? 'это вы' : kinMe(id);
      if (mob) {
        out.push('<div class="rk-row" data-id="' + id + '" style="transform:translateY(' + TOPS[i] + 'px)" role="button" tabindex="0">' + avatar(p) +
          '<div class="rk-c-who"><b>' + esc(listName(p)) + '</b><small>' + esc([life(p) || (p.live ? (p.x === 'f' ? 'жива' : 'жив') : ''), ageTxt(ag), CLAN && KOL[id] != null ? genTxt(KOL[id]) + ' кол.' : ''].filter(Boolean).join(' · ')) + '</small>' +
          (kin ? '<em>' + esc(kin) + '</em>' : '') + '</div></div>');
        continue;
      }
      out.push('<div class="rk-row' + (id === sel ? ' is-sel' : '') + '" data-id="' + id + '" style="transform:translateY(' + TOPS[i] + 'px)" role="button" tabindex="0">' +
        '<div class="rk-c-who">' + avatar(p) + '<div><b>' + esc(listName(p)) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</div></div>' +
        '<div class="rk-c-d">' + (bd ? '<span>' + esc(bd) + '</span>' : '<span class="rk-none">—</span>') + (bp ? '<small>' + esc(bp) + '</small>' : '') + '</div>' +
        '<div class="rk-c-d">' + (dd ? '<span' + (p.live ? ' class="rk-alive"' : '') + '>' + esc(dd) + '</span>' : '<span class="rk-none">' + (p.death ? (p.x === 'f' ? 'умерла, год неизвестен' : 'умер, год неизвестен') : '—') + '</span>') + (dp ? '<small>' + esc(dp) + '</small>' : '') + '</div>' +
        '<div class="rk-c-n' + (ag && ag.live ? ' rk-alive' : '') + '">' + (ag ? esc(ageTxt(ag)) : '<span class="rk-none">—</span>') + '</div>' +
        (CLAN ? '<div class="rk-c-g">' + (KOL[id] != null ? '<span>' + genTxt(KOL[id]) + '</span>' : '') + '</div>' : '') +
        '<div class="rk-c-k">' + (kin ? '<em>' + esc(kin) + '</em>' : '') + '</div></div>');
    }
    $('#rows').innerHTML = out.join('');
    if (fid) { var re = $('#rows .rk-row[data-id="' + fid + '"]'); if (re) re.focus({ preventScroll: true }); }
  }
  function listScrollTo(id) { var i = ITEMS.indexOf(id); if (i >= 0) $('#tbody').scrollTop = Math.max(0, TOPS[i] - 120); }

  /* ---------- родство ---------- */
  var KA = 0, KB = 0;
  function kinInit() {
    hitsBox($('#ka'), $('#ka-hits'), function (id) { KA = id; kinRun(); });
    hitsBox($('#kb'), $('#kb-hits'), function (id) { KB = id; kinRun(); });
    $('#kin-swap').addEventListener('click', function () { var t = KA; KA = KB; KB = t; kinRun(); });
  }
  function kinRun() {
    $('#ka').value = KA ? full(P[KA]) + (KA === ME.person ? ' (вы)' : '') : '';
    $('#kb').value = KB ? full(P[KB]) + (KB === ME.person ? ' (вы)' : '') : '';
    var out = $('#kin-out');
    if (!KA || !KB) { out.innerHTML = ''; return; }
    var r = rel(KA, KB), b = P[KB], a = P[KA];
    if (!r) { out.innerHTML = '<div class="rk-answer"><p class="rk-big">Связи не нашёл</p><p>' + esc(full(b)) + ' и ' + esc(full(a)) + ' в древе не связаны ни кровью, ни браками. Возможно, связь ещё не внесена.</p></div>'; hash(); return; }
    var w = KA === ME.person ? r.wm : r.w;
    var tops = (r.tops || []).filter(function (t) { return P[t]; });
    var html = '<div class="rk-answer"><p><b>' + esc(full(b)) + '</b> для <b>' + esc(full(a)) + (KA === ME.person ? ' (вы)' : '') + '</b>:</p><p class="rk-big">' + esc(w) + '</p>';
    var you = KA === ME.person;
    if ((r.blood || r.step) && !r.d) html += '<p>' + (r.step ? 'Линия по фамилии' : 'Прямая линия') + ': ' + r.u + ' ' + plural(r.u, 'поколение', 'поколения', 'поколений') + ' вверх от ' + (you ? 'вас' : esc(given(a))) + '.</p>';
    else if ((r.blood || r.step) && !r.u) html += '<p>' + (r.step ? 'Линия по фамилии' : 'Прямая линия') + ': ' + r.d + ' ' + plural(r.d, 'поколение', 'поколения', 'поколений') + ' вниз от ' + (you ? 'вас' : esc(given(a))) + '.</p>';
    else if (tops.length) {
      html += '<p>Общ' + (tops.length > 1 ? 'ие предки' : 'ий предок') + ': <b>' + tops.map(function (t) { return esc(full(P[t])) + (life(P[t]) ? ' (' + esc(life(P[t])) + ')' : ''); }).join(' и ') + '</b></p>';
      if (r.u != null) html += '<p>До ' + (tops.length > 1 ? 'них' : 'него') + ' ' + r.u + ' ' + plural(r.u, 'поколение', 'поколения', 'поколений') + ' вверх от ' + (you ? 'вас' : 'первого') + ' и ' + r.d + ' от второго.</p>';
    }
    if (r.far) html += '<p>Кровного родства в древе нет, связь идёт через браки.</p>';
    if (r.step) {
      var sp = null; r.path.forEach(function (x2, i) { var y2 = r.path[i + 1]; if (!sp && y2) sp = isStep(x2, y2) ? [x2, y2] : isStep(y2, x2) ? [y2, x2] : null; });
      if (sp) { var wd2 = stepWord(sp[0], sp[1]); html += '<p class="rk-step-p">Родство не кровное: путь идёт через ' + (wd2.kid === 'пасынок' ? 'пасынка' : 'падчерицу') + '. ' + esc(full(P[sp[0]])) + ' — ' + wd2.kid + ', ' + (P[sp[0]].x === 'f' ? 'её ' : 'его ') + wd2.par + ' — ' + esc(full(P[sp[1]])) + '.</p>'; }
    }
    html += '<ol class="rk-steps">' + r.path.map(function (id) {
      var q = P[id], k = id === KA ? (KA === ME.person ? 'вы' : '') : (KA === ME.person ? kinMe(id) : (rel(KA, id) || {}).w);
      return '<li' + (tops.indexOf(id) >= 0 ? ' class="is-top"' : '') + '><div><button type="button" data-open="' + id + '">' + esc(full(q)) + '</button><span>' + esc(life(q)) + '</span>' + (k ? '<i>' + esc(k) + '</i>' : '') + '</div></li>';
    }).join('') + '</ol>';
    html += '<div class="rk-act"><button type="button" class="rk-btn" id="kin-show">Показать путь на древе</button><button type="button" class="rk-btn is-line" data-open="' + KB + '">Карточка: ' + esc(given(b)) + '</button></div></div>';
    out.innerHTML = html;
    $('#kin-show').addEventListener('click', function () { showPath(r.path); });
    hash();
  }
  $('#v-rodstvo').addEventListener('click', function (e) { var b = e.target.closest('[data-open]'); if (b) openCard(+b.getAttribute('data-open')); });
  function showPath(path) {
    if (mode === 'lenta' && app.getAttribute('data-view') === 'drevo') LCAM = { x: cam.x, y: cam.y, s: cam.s };
    PATH = path; PATH0 = focus || path[0]; BRV = null;
    setView('drevo', true); closeCard(true);
    layoutPath(path); fitAll(null, VW <= 760 ? .36 : .45); hash();   /* издали подписи того же размера, поэтому путь помещается целиком */
  }
  /* ---------- ваши ветви: братья и сёстры ваших предков и их потомки, от ближних к дальним ---------- */
  var DEGP = ['', 'двоюродные', 'троюродные', 'четвероюродные', 'пятиюродные', 'шестиюродные', 'семиюродные', 'восьмиюродные', 'девятиюродные', 'десятиюродные'];
  var BRV = null;   /* открытая на древе ветвь: { s: брат или сестра предка, k: общий предок } */
  function brPaint() {
    var box = $('#br'), me = ME.person;
    if (!me || !P[me]) { box.innerHTML = ''; return; }
    var A = ups(me), G = {};
    Object.keys(A).forEach(function (k) {
      k = +k; if (k === me) return;
      var ch = A[k].c, g = G[ch] || (G[ch] = { c: ch, u: A[k].n, pars: [], sibs: [] });
      g.pars.push(k);
      (KI[k] || []).forEach(function (s2) { if (s2 !== ch && !isStep(s2, k) && !A[s2] && g.sibs.indexOf(s2) < 0) g.sibs.push(s2); });
    });
    var gs = Object.keys(G).map(function (k) { return G[k]; }).filter(function (g) { return g.sibs.length; }).sort(function (a, b) { return a.u - b.u; });
    if (!gs.length) { box.innerHTML = ''; return; }
    var h = '<h2 id="br-h">Ваши ветви</h2><p class="rk-lead">Братья и сёстры ваших предков и их потомки, от самых близких к дальним. «Показать ветвь» откроет её на древе рядом с вашей линией.</p>';
    gs.forEach(function (g) {
      var c0 = P[g.c], u = g.u, mine0 = g.c === me;
      var sibs = g.sibs.slice().sort(function (a, b) { return (by(P[a]) || P[a].ey || 9999) - (by(P[b]) || P[b].ey || 9999); });
      var any = sibs.some(function (s2) { return (KI[s2] || []).length; });
      h += '<div class="rk-br-g"><h3>' + (mine0 ? 'Ваши братья и сёстры' : '<button type="button" data-open="' + g.c + '">' + esc(full(c0)) + '</button>' + (life(c0) ? ' <span>' + esc(life(c0)) + '</span>' : '') +
        '<small>' + esc(kinMe(g.c)) + '. ' + (c0.x === 'f' ? 'Её' : 'Его') + ' братья и сёстры:</small>') + '</h3><ul>';
      sibs.forEach(function (s2) {
        var q = P[s2], ds = descOf(s2, 1), lv = ds.filter(function (x) { return P[x].live; }).length, hf = halfOf(g.c, s2);
        var info = [life(q), kinMe(s2)].filter(Boolean).join(' · ');
        h += '<li><div class="rk-br-p"><button type="button" data-open="' + s2 + '">' + esc(full(q)) + '</button><span>' + esc(info) + (hf ? ' · ' + hf : '') + '</span></div>' +
          '<div class="rk-br-n">' + (ds.length ? '<b>' + num(ds.length) + '</b> ' + plural(ds.length, 'потомок', 'потомка', 'потомков') + (lv ? ', <b class="is-live">' + num(lv) + '</b> в живых' : '') : 'потомков в древе нет') + '</div>' +
          (ds.length ? '<button type="button" class="rk-btn is-line" data-br="' + s2 + '" data-at="' + g.pars[0] + '">Показать ветвь</button>' : '') + '</li>';
      });
      h += '</ul>';
      if (any) h += '<p class="rk-br-f">' + (u === 1 ? 'Их дети — ваши племянники.' : 'Их потомки вашего поколения — ваши ' + (DEGP[u - 1] || u - 1 + '-юродные') + ' братья и сёстры.') + '</p>';
      h += '</div>';
    });
    box.innerHTML = h;
  }
  $('#br').addEventListener('click', function (e) { var b = e.target.closest('[data-br]'); if (b) showBranch(+b.getAttribute('data-br'), +b.getAttribute('data-at')); });
  function showBranch(s2, k) {   /* общий предок в центре, его ветвь целиком и ваша линия подсвечена */
    var me = ME.person, A = ups(me); if (!A[k]) return;
    var line = chain(A, k);
    exU = {}; exD = {}; ALL = false;
    [s2].concat(descOf(s2, 1), line).forEach(function (x) { exD[x] = 1; });
    if (mode === 'lenta' && app.getAttribute('data-view') === 'drevo') LCAM = { x: cam.x, y: cam.y, s: cam.s };
    closeCard(true); setView('drevo', true);
    focus = k; PATH = line; BRV = { s: s2, k: k };
    layoutTree(); NODES.forEach(function (n) { n.x = n.tx; n.y = n.ty; }); fitAll(900, .05); hash();
  }
  function kinWith(a, b) { if (W.innerWidth <= 760) closeCard(true); KA = a; KB = b; setView('rodstvo', true); kinRun(); if (!KB) setTimeout(function () { $('#kb').focus(); }, 50); }

  /* ---------- карточка ---------- */
  var EVN = { BIRT: 'Рождение', DEAT: 'Смерть', MARR: 'Брак', DIV: 'Развод', CHR: 'Крещение', BAPM: 'Крещение', BURI: 'Погребение', RESI: 'Проживание', OCCU: 'Занятие', EDUC: 'Образование', ADOP: 'Усыновление',
    EMIG: 'Эмиграция', IMMI: 'Иммиграция', NATU: 'Подданство', CONF: 'Конфирмация', FCOM: 'Первое причастие', ORDN: 'Посвящение', BLES: 'Благословение', CHRA: 'Крещение взрослым',
    'Military Service': 'Военная служба', 'Military Enlistment': 'Призыв', 'Military Discharge': 'Демобилизация', 'Military Promotion': 'Повышение в звании', Move: 'Переезд', Settlement: 'Поселение',
    Hospitalization: 'Госпитализация', Illness: 'Болезнь', 'Death of Spouse': 'Смерть супруга', Separation: 'Расставание', Marriage: 'Брак', 'Language spoken': 'Язык', 'Alternate Baptism': 'Крещение (другая запись)',
    'MYHERITAGE:REL_PARTNERS': 'Пара', 'MYHERITAGE:REL_FRIENDS': 'Друзья', 'MYHERITAGE:REL_UNKNOWN': 'Связь' };
  var MAINROLE = { 1: 1, 4: 1, 5: 1, 6: 1, 7: 1, 8: 1, 9: 1, 26: 1, 30: 1, 36: 1 };
  function stepTag(w) { return '<em class="rk-steptag">' + w + ', не по крови</em>'; }
  function halfOf(a, b) {   /* брат или сестра только по одному родителю — когда это точно известно */
    var sh = bloodPa(a).filter(function (x) { return bloodPa(b).indexOf(x) >= 0; });
    if (sh.length !== 1) return '';
    var oa = otherPa(a, sh[0]), ob = otherPa(b, sh[0]);
    return oa && ob && oa !== ob ? esc(pk(P[b].x, 'брат', 'сестра') + (P[sh[0]].x === 'f' ? ' по матери' : ' по отцу')) : '';
  }
  function lnk(id, extra) { var q = P[id]; return '<li><button type="button" data-open="' + id + '"><b>' + esc(full(q)) + '</b><span>' + esc(life(q)) + '</span>' + (extra ? '<small>' + extra + '</small>' : '') + '</button></li>'; }
  var RET = null, RETID = null;
  function openCard(id, fromPop, kbd) {
    if (!P[id]) return;
    if (card.hidden) { RET = kbd ? d.activeElement : null; RETID = RET && RET.getAttribute('data-id'); }
    sel = id; var p = P[id], k = kinMe(id), ph = p.ph && URLS[p.ph];
    var pa = parentsOf(id), fams = famsOf(id), sib = [];
    var a = PA[id]; if (a) sib = ((a.f && KI[a.f]) || (a.m && KI[a.m]) || []).filter(function (x) { var q = PA[x]; return x !== id && q && (q.f === a.f || q.m === a.m) && (q.f === a.f && q.m === a.m); });
    var evs = p.ev.filter(function (e) { return e.who.some(function (w) { return w[0] === id && MAINROLE[w[1]]; }) && (e.y || e.y2 || e.pl || e.note || e.cause || e.occ || e.who.some(function (w) { return w[1] === 31 || w[1] === 32; })); });
    var god = p.ev.filter(function (e) { return e.who.some(function (w) { return w[0] === id && (w[1] === 31 || w[1] === 32); }); });
    evs.sort(function (x, y) { return (x.y || x.y2 || 9999) - (y.y || y.y2 || 9999); });
    var h = '<button type="button" class="rk-icon rk-x" id="card-x" aria-label="Закрыть карточку">' + ic('i-x') + '</button><div class="rk-card-in">';
    h += ph && ph.f ? '<div class="rk-phw"><img class="rk-ph" src="' + esc(ph.f) + '" alt="' + esc(full(p)) + '" data-zoom="' + esc(ph.f) + '"></div>' : '<div class="rk-mono" aria-hidden="true">' + esc(ini(p.n || p.s)) + '</div>';
    if (CANPH()) {
      h += '<div class="rk-phact' + (ph && ph.f ? '' : ' is-nophoto') + '">' + (CANED() ? (ph && ph.f ?
        '<button type="button" data-phup="main">Поменять фото</button><button type="button" data-phup="more">Добавить ещё</button><button type="button" data-phact="off" data-doc="' + p.ph + '">Убрать фото</button>' :
        '<button type="button" data-phup="main">Добавить фото</button>') : '<button type="button" data-phup="more">Добавить фото</button>') +
        '<input type="file" accept="image/*" id="ph-in" hidden><span class="rk-phst" id="ph-st" role="status" aria-live="polite"></span></div>';
    }
    h += '<h2 tabindex="-1">' + esc(given(p)) + '</h2><p class="rk-sur">' + esc(surLine(p) || 'фамилия неизвестна') + '</p>';
    var bl = [life(p) || (p.live ? '' : 'годы неизвестны')].filter(Boolean), ag = age(p);
    if (ag) bl.push(ag);
    else if (p.live) bl.push('в живых');
    h += '<p class="rk-life">' + esc(bl.join(' · ')) + '</p>';
    Object.keys(STEP[id] || {}).forEach(function (pid) {   /* пасынок или падчерица: красная плашка с объяснением */
      pid = +pid; var s0 = STEP[id][pid], wd = stepWord(id, pid), ds = descOf(id, 1), lv = ds.filter(function (x) { return P[x].live; }).length;
      h += '<div class="rk-step" role="note"><b>' + wd.kid.charAt(0).toUpperCase() + wd.kid.slice(1) + ' — не по крови</b>' +
        '<p>' + (wd.par === 'мачеха' ? 'Мачеха' : 'Отчим') + ': <button type="button" data-open="' + pid + '">' + esc(full(P[pid])) + '</button></p>' +
        (s0.note ? '<p>' + esc(s0.note) + '</p>' : '') +
        (ds.length ? '<p>' + (p.x === 'f' ? 'Её' : 'Его') + ' потомков в древе: ' + num(ds.length) + (lv ? ', из них живых ' + num(lv) : '') + '.</p>' : '') + '</div>';
    });
    if (k) h += '<p class="rk-kinme"><span>' + esc(k) + '</span>' + (id !== ME.person ? '<button type="button" id="card-path">Показать путь</button>' : '') + '</p>';
    var inL = mode === 'lenta' && app.getAttribute('data-view') === 'drevo';
    h += '<div class="rk-act"><button type="button" class="rk-btn" id="card-focus">' + (inL ? 'Древо вокруг человека' : 'В центр древа') + '</button>' + ((KI[id] || []).length ? '<button type="button" class="rk-btn is-line" id="card-krug">Круг потомков</button>' : '') +
      '<button type="button" class="rk-btn is-line" id="card-kin">Кем приходится…</button>' +
      (ALSO[id] || []).map(function (a, i) { return '<button type="button" class="rk-btn is-line" data-also="' + i + '">' + ic('i-swap') + 'Открыть ' + esc(a.name.replace(/^Род\s+/i, 'у ')) + '</button>'; }).join('') + (CANED() ? '<button type="button" class="rk-btn is-line" id="card-edit">' + ic('i-pen') + 'Изменить сведения</button><button type="button" class="rk-btn is-line" id="card-add">' + ic('i-plus') + 'Добавить родственника</button>' : '') + '</div>';
    if (p.ab) h += '<div class="rk-about"><h3>Пояснение хранителя</h3><p>' + esc(p.ab) + '</p></div>';
    if (pa.length) h += '<div class="rk-sec"><h3>Родители</h3><ul class="rk-rel">' + pa.map(function (x) { return lnk(x, isStep(id, x) ? stepTag(stepWord(id, x).par) : ''); }).join('') + '</ul></div>';
    var mates = fams.filter(function (f) { return f.m; });
    if (mates.length) h += '<div class="rk-sec"><h3>' + (p.x === 'f' ? (mates.length > 1 ? 'Мужья' : 'Муж') : p.x === 'm' ? (mates.length > 1 ? 'Жёны' : 'Жена') : 'Супруги') + '</h3><ul class="rk-rel">' + mates.map(function (f) {
      var e = MAR[pair(id, f.m)]; return lnk(f.m, e ? esc(['брак', fdate(e), place(e.pl, true)].filter(Boolean).join(' ')) : '');
    }).join('') + '</ul></div>';
    var kids = []; fams.forEach(function (f) { kids = kids.concat(f.k); });
    if (kids.length) h += '<div class="rk-sec"><h3>Дети · ' + kids.length + '</h3><ul class="rk-rel">' + kids.map(function (x) { return lnk(x, isStep(x, id) ? stepTag(stepWord(x, id).kid) : ''); }).join('') + '</ul></div>';
    if (sib.length) h += '<div class="rk-sec"><h3>Братья и сёстры · ' + sib.length + '</h3><ul class="rk-rel">' + sib.map(function (x) { return lnk(x, halfOf(id, x)); }).join('') + '</ul></div>';
    if (evs.length || god.length) {
      h += '<div class="rk-sec"><h3>События</h3><ul class="rk-evs">' + evs.map(function (e) {
        var t = EVN[e.t] || e.t, other = e.t === 'MARR' || e.t === 'DIV' || e.t === 'Marriage' ? e.who.filter(function (w) { return w[0] !== id && (w[1] >= 5 && w[1] <= 8) && P[w[0]]; }).map(function (w) { return w[0]; }) : [];
        var gp = e.who.filter(function (w) { return w[1] === 31 || w[1] === 32; }).map(function (w) { return full(P[w[0]]); });
        var note = e.note.replace(/^Godparents:\s*/i, 'Крёстные: ');
        var who2 = other.map(function (o) { return (P[o].x === 'f' ? 'супруга ' : P[o].x === 'm' ? 'супруг ' : '') + full(P[o]); }).join(', ');
        return '<li><b>' + esc(t) + '</b>' + (fdate(e) || e.pl ? ': ' + esc([fdate(e), place(e.pl, true)].filter(Boolean).join(', ')) : '') + (who2 ? '<span>' + esc(who2.charAt(0).toUpperCase() + who2.slice(1)) + '</span>' : '') +
          (e.cause ? '<span>Причина: ' + esc(e.cause) + '</span>' : '') + (e.occ ? '<span>' + esc(e.occ) + '</span>' : '') + (gp.length ? '<span>Крёстные: ' + esc(gp.join(', ')) + '</span>' : '') + (note ? '<span>' + esc(note) + '</span>' : '') + '</li>';
      }).join('') + god.map(function (e) {
        var kid = e.who.filter(function (w) { return w[1] === 30 || w[1] === 1; })[0];
        return '<li><b>' + (p.x === 'f' ? 'Крёстная' : 'Крёстный') + '</b>' + (kid && P[kid[0]] ? ' у ' + esc(full(P[kid[0]])) : '') + (fdate(e) ? ', ' + esc(fdate(e)) : '') + '</li>';
      }).join('') + '</ul></div>';
    }
    var more = [];
    if (p.t) more.push('Сословие, чин: ' + p.t);
    if (p.occ) more.push('Занятие: ' + p.occ);
    if (p.res && PL[p.res]) more.push('Проживание: ' + place(p.res, true));
    if (p.ex) more.push(p.ex);
    if (more.length) h += '<div class="rk-sec"><h3>Ещё</h3>' + more.map(function (m) { return '<p class="rk-more">' + esc(m) + '</p>'; }).join('') + '</div>';
    if (p.note) h += '<div class="rk-sec"><h3>Комментарий из древа</h3><p class="rk-note">' + esc(p.note) + '</p></div>';
    var gal = (DOCBY[id] || []).filter(function (x) { return x !== p.ph && URLS[x]; });
    var talk = WHO && WHO.chat ? '<div class="rk-sec rk-talk"><h3>Воспоминания и обсуждение</h3><ol class="rk-msgs is-card" id="talk"><li class="rk-talk-none">Загружаю…</li></ol>' +
      '<form class="rk-say is-card" id="talk-f" novalidate><label class="rk-sr" for="talk-t">Ваше воспоминание</label><textarea id="talk-t" rows="3" maxlength="4000" placeholder="Что вы знаете или помните об этом человеке? Истории, где жил, у кого хранятся фото…"></textarea>' +
      '<div><button class="rk-btn is-line" type="submit">Добавить</button><span class="rk-say-err" hidden></span></div></form></div>' : '';
    if (gal.length) h += '<div class="rk-sec"><h3>Фото и документы</h3><div class="rk-gal' + (CANED() ? ' is-ed' : '') + '">' + gal.map(function (x) {
      var im = '<img src="' + esc(URLS[x].t) + '" alt="" data-zoom="' + esc(URLS[x].f) + '" loading="lazy">';
      return CANED() ? '<figure>' + im + '<figcaption><button type="button" data-phact="main" data-doc="' + x + '">Главное</button><button type="button" data-phact="off" data-doc="' + x + '">Убрать</button></figcaption></figure>' : im;
    }).join('') + '</div></div>';
    h += talk + '</div>';
    var was = card.hidden;
    card.innerHTML = h; card.hidden = false; card.scrollTop = 0; app.classList.add('card-on'); app.classList.remove('card-ed');
    if (!fromPop) layerOn('card', id);
    if (kbd) $('h2', card).focus({ preventScroll: true });
    if (talk) talkLoad(id); else TALK = { id: 0, items: [] };
    $('#card-x').addEventListener('click', function () { closeCard(); });
    $('#card-focus').addEventListener('click', function () { if (VW <= 760) closeCard(true); if (inL) setTV('tree', id); else focusOn(id); });
    var ck = $('#card-krug'); if (ck) ck.addEventListener('click', function () { if (VW <= 760) closeCard(true); krMode = 'down'; reroot(id); });
    $('#card-kin').addEventListener('click', function () { kinWith(ME.person || id, ME.person && ME.person !== id ? id : 0); });
    var cp = $('#card-path'); if (cp) cp.addEventListener('click', function () { var r = rel(ME.person, id); if (r) showPath(r.path); });
    var ce = $('#card-edit'); if (ce) ce.addEventListener('click', function () { editCard(id); });
    var ca = $('#card-add'); if (ca) ca.addEventListener('click', function () { addCard(id); });
    Array.prototype.forEach.call(card.querySelectorAll('[data-also]'), function (b) { b.addEventListener('click', function () { var a = ALSO[id][+b.getAttribute('data-also')]; b.textContent = 'Открываю…'; clanGo(a.x, id, 'Открыт ' + a.name.charAt(0).toLowerCase() + a.name.slice(1) + '.'); }); });
    var fi = $('#ph-in'); if (fi) fi.addEventListener('change', function () { var f = fi.files && fi.files[0]; fi.value = ''; if (f) phUp(id, f, PHMAIN); });
    var v = app.getAttribute('data-view');
    if (v === 'drevo' || v === 'krug') {
      var n = NK[String(id)];
      if (mode === 'lenta') lentaGo(id, 600, true);
      else if (mode === 'path') fly({}, 350);
      else if (n && mode !== 'krug') fly({ x: n.tx, y: n.ty + CH / 2 + (VW <= 760 ? VH * .28 / cam.s : 0), s: Math.max(cam.s, .7) }, 600);
      else if (was) fly({}, 350); else kick();
    }
    if (v === 'spisok') listPaint();
  }
  function closeCard(quiet, fromPop) {
    if (card.hidden) return;
    card.hidden = true; sel = 0; app.classList.remove('card-on', 'card-ed');
    if (!fromPop) layerOff(quiet);
    if (!quiet) { fly({}, 350); if (app.getAttribute('data-view') === 'spisok') listPaint(); }
    if (RET && !d.contains(RET) && RETID) RET = $('#rows .rk-row[data-id="' + RETID + '"]');
    if (RET && d.contains(RET)) RET.focus({ preventScroll: true }); RET = null; RETID = null;
  }
  card.addEventListener('click', function (e) {
    var b = e.target.closest('[data-open]'); if (b) { openCard(+b.getAttribute('data-open')); return; }
    var u = e.target.closest('[data-phup]'); if (u) { PHMAIN = u.getAttribute('data-phup') === 'main'; $('#ph-in').click(); return; }
    var a = e.target.closest('[data-phact]'); if (a) { if (a.getAttribute('data-phact') !== 'off' || arm(a, 'Точно убрать?')) phSet(sel, +a.getAttribute('data-doc'), a.getAttribute('data-phact'), a); return; }
    var z = e.target.closest('[data-zoom]'); if (z) zoomPic(z.getAttribute('data-zoom'));
  });
  function zoomPic(u) {
    var o = d.createElement('div'); o.className = 'rk-zoom'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Фото');
    o.innerHTML = '<img src="' + esc(u) + '" alt="">'; d.body.appendChild(o);
    var close = function () { o.remove(); d.removeEventListener('keydown', k); };
    var k = function (e) { if (e.key === 'Escape') close(); };
    o.addEventListener('click', close); d.addEventListener('keydown', k);
  }

  /* ---------- правка сведений и фото ---------- */
  /* Сведения правят хранитель и редакторы (rod_person_set), фото добавляют все, кроме гостей (функция rod-foto-up).
     После сохранения данные меняются на месте, без перезагрузки древа. Каждая правка пишется в журнал rod_log. */
  var PHMAIN = false, PLX = null, WEBP = null, EDIT = true;   /* EDIT: правка сведений и фото включена (rod_person_set, rod-foto-up) */
  function CANED() { return EDIT && !!ME && (ME.role === 'keeper' || ME.role === 'editor'); }
  function CANPH() { return EDIT && !!ME && ME.role !== 'guest'; }
  /* возраст: сколько прожил(а) или сколько сейчас; «около», если месяц или год неточные */
  function age(p) {
    var b = p.birth && p.birth.y ? p.birth : p.chr && p.chr.y ? p.chr : null;
    if (!b || (b.q && b.q !== 1)) return '';
    var e = p.death, t = new Date(), ey, em, ed, about = b.q === 1 || !b.m;
    if (e) { if (!e.y || (e.q && e.q !== 1)) return ''; ey = e.y; em = e.m; ed = e.d; about = about || e.q === 1 || !e.m; }
    else if (p.live) { ey = t.getFullYear(); em = t.getMonth() + 1; ed = t.getDate(); }
    else return '';
    var n = ey - b.y;
    if (b.m && em && (em < b.m || (em === b.m && b.d && ed && ed < b.d))) n--;
    if (n < 0 || n > 120) return '';
    var w = (about ? 'около ' : '') + n + ' ' + plural(n, 'год', 'года', 'лет');
    return e ? (p.x === 'f' ? 'прожила ' : p.x === 'm' ? 'прожил ' : 'прожито ') + w : w;
  }
  /* места: полное название из списка → номер; новое название сервер заведёт сам */
  function plIndex() {
    if (PLX) return PLX;
    PLX = { long: {}, short: {} };
    Object.keys(PL).forEach(function (id) {
      id = +id; var L = place(id, true), s = PL[id].n.toLowerCase();
      if (PLX.long[L] == null) PLX.long[L] = id;
      if (PLX.short[s] == null) PLX.short[s] = id;
    });
    var dl = $('#pl-list'); if (!dl) { dl = d.createElement('datalist'); dl.id = 'pl-list'; d.body.appendChild(dl); }
    dl.innerHTML = Object.keys(PLX.long).sort(coll.compare).map(function (n) { return '<option value="' + esc(n) + '">'; }).join('');
    return PLX;
  }
  var QN = [[0, 'точно'], [1, 'около'], [2, 'до'], [3, 'после']];
  function edDate(k, e, what) {
    var q = e ? (e.q >= 0 && e.q <= 3 ? e.q : 1) : 0, y = e ? e.y || e.y2 || '' : '', pl = e && e.pl && PL[e.pl] ? place(e.pl, true) : '';
    return '<div class="rk-ed-date">' +
      '<label><span>День</span><input type="number" inputmode="numeric" min="1" max="31" name="' + k + 'd" value="' + (e && e.d || '') + '"></label>' +
      '<label><span>Месяц</span><select name="' + k + 'm"><option value="">—</option>' + MONN.map(function (m, i) { return '<option value="' + (i + 1) + '"' + (e && e.m === i + 1 ? ' selected' : '') + '>' + m + '</option>'; }).join('') + '</select></label>' +
      '<label><span>Год</span><input type="number" inputmode="numeric" min="1000" max="' + new Date().getFullYear() + '" name="' + k + 'y" value="' + y + '"></label>' +
      '<label><span>Точность</span><select name="' + k + 'q">' + QN.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === q ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label></div>' +
      (e && e.q > 3 ? '<small class="rk-ed-hint">Сейчас записано: ' + esc(fdate(e)) + '. Если поменять дату, останется одна.</small>' : '') +
      '<label class="rk-fl"><span>Место ' + what + '</span><input type="text" name="' + k + 'pl" list="pl-list" autocomplete="off" value="' + esc(pl) + '" placeholder="Начните писать: д. Б-Ярки…"></label>';
  }
  function edF(t, name, v) { return '<label class="rk-fl"><span>' + t + '</span><input type="text" name="' + name + '" value="' + esc(v) + '" autocomplete="off" maxlength="80"></label>'; }
  function edRead(f) {
    var E = f.elements, g = function (n) { var el = E[n]; return el ? String(el.value).trim() : ''; };
    var dt = function (k) { return { d: g(k + 'd'), m: g(k + 'm'), y: g(k + 'y'), q: g(k + 'q') || '0', pl: g(k + 'pl') }; };
    return { s: g('s'), b: g('b'), n: g('n'), o: g('o'), x: E.x.value || '', t: g('t'), occ: g('occ'), ab: g('ab'), note: g('note'),
      live: E.live.checked, hid: E.hid ? E.hid.checked : null, bd: dt('b'), dd: dt('d') };
  }
  function editCard(id) {
    var p = P[id]; if (!p || !CANED()) return;
    plIndex();
    var kp = ME.role === 'keeper';
    var chr = !p.birth && p.chr && yr(p.chr) ? '<small class="rk-ed-hint">В древе есть крещение: ' + esc([fdate(p.chr), place(p.chr.pl, true)].filter(Boolean).join(', ')) + '.</small>' : '';
    var h = '<button type="button" class="rk-icon rk-x" id="card-x" aria-label="Закрыть карточку">' + ic('i-x') + '</button><div class="rk-card-in rk-ed">' +
      '<p class="rk-ed-k">Правка сведений</p><h2 tabindex="-1">' + esc(full(p)) + '</h2>' +
      '<form id="ed-f" novalidate>' +
      '<fieldset><legend>Имя</legend><div class="rk-ed-2">' + edF('Фамилия', 's', p.s) + edF('При рождении', 'b', p.b) + edF('Имя', 'n', p.n) + edF('Отчество', 'o', p.o) + '</div>' +
        '<div class="rk-fl"><span id="ed-sx">Пол</span><div class="rk-ed-sx" role="radiogroup" aria-labelledby="ed-sx">' +
        [['m', 'мужской'], ['f', 'женский'], ['', 'неизвестно']].map(function (o) { return '<label class="rk-check"><input type="radio" name="x" value="' + o[0] + '"' + (p.x === o[0] ? ' checked' : '') + '>' + o[1] + '</label>'; }).join('') + '</div></div></fieldset>' +
      '<fieldset><legend>Рождение</legend>' + edDate('b', p.birth, 'рождения') + chr + '</fieldset>' +
      '<fieldset><legend>Смерть</legend><label class="rk-check rk-ed-live"><input type="checkbox" name="live"' + (p.live ? ' checked' : '') + '>' + (p.x === 'f' ? 'Жива' : p.x === 'm' ? 'Жив' : 'Жив(а)') + '</label>' +
        '<div class="rk-ed-dead"' + (p.live ? ' hidden' : '') + '>' + edDate('d', p.death, 'смерти') + '<small class="rk-ed-hint">Если дата смерти неизвестна, оставьте поля пустыми.</small></div></fieldset>' +
      '<fieldset><legend>Ещё</legend>' + edF('Занятие', 'occ', p.occ) + edF('Сословие, чин', 't', p.t) +
        '<label class="rk-fl"><span>Пояснение для родных</span><textarea name="ab" rows="4" maxlength="6000">' + esc(p.ab) + '</textarea><small>Отдельный блок в карточке: откуда родом, что известно о человеке и семье.</small></label>' +
        '<label class="rk-fl"><span>Комментарий из древа</span><textarea name="note" rows="3" maxlength="8000">' + esc(p.note) + '</textarea></label>' +
        (kp ? '<label class="rk-check rk-ed-hid"><input type="checkbox" name="hid"' + (p.hid ? ' checked' : '') + '>Скрыть карточку от родных: её увидит только хранитель</label>' : '') + '</fieldset>' +
      '<p class="rk-ed-err" id="ed-err" role="alert" hidden></p>' +
      '<div class="rk-ed-go"><button type="submit" class="rk-btn">Сохранить</button><button type="button" class="rk-btn is-line" id="ed-no">Отмена</button></div>' +
      '<div class="rk-ed-hist" id="ed-hist"></div></form>' + delBox(id) + '</div>';
    card.innerHTML = h; card.scrollTop = 0; card.hidden = false; app.classList.add('card-on', 'card-ed');
    $('h2', card).focus({ preventScroll: true });
    var f = $('#ed-f'), S0 = edRead(f);
    $('#card-x').addEventListener('click', function () { closeCard(); });
    $('#ed-no').addEventListener('click', function () { openCard(id, true); });
    f.elements.live.addEventListener('change', function () { $('.rk-ed-dead', f).hidden = f.elements.live.checked; });
    f.addEventListener('input', function () { $('#ed-err').hidden = true; });
    f.addEventListener('submit', function (e) { e.preventDefault(); edSave(id, f, S0); });
    var db = $('#ed-del'); if (db) db.addEventListener('click', function () { delPerson(id, db); });
    api('/rest/v1/rpc/rod_hist', { k: KEY, p: id }).then(function (L) {
      if (!L || !L.length || !d.contains(f)) return;
      $('#ed-hist').innerHTML = '<h3>Последние правки</h3><ul>' + L.map(function (x) {
        return '<li><time datetime="' + esc(x[0]) + '">' + esc(whenFull(x[0])) + '</time> · ' + esc(x[1] || 'без имени') + (x[3] && x[3].length ? ': ' + esc(x[3].join(', ')) : '') + '</li>';
      }).join('') + '</ul>';
    }).catch(function () {});
  }
  function edDt(a) {
    var o = { d: a.d, m: a.m, y: a.y, q: a.q }, t = a.pl, X = plIndex();
    if (t) { var pid = X.long[t] != null ? X.long[t] : X.short[t.toLowerCase()]; if (pid != null) o.pl = pid; else o.pn = t; }
    return o;
  }
  function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
  function edChk(a, k, w, E, bad) {
    var yr0 = new Date().getFullYear();
    if (a.d && (!/^\d{1,2}$/.test(a.d) || +a.d < 1 || +a.d > 31)) return bad(w + ': день — число от 1 до 31.', E[k + 'd']);
    if (a.y && (!/^\d{4}$/.test(a.y) || +a.y < 1000 || +a.y > yr0)) return bad(w + ': проверьте год, нужны четыре цифры.', E[k + 'y']);
    if ((a.d || a.m) && !a.y) return bad(w + ': без года день и месяц не сохранить. Впишите год, хотя бы примерный, и выберите «около».', E[k + 'y']);
    if (a.d && a.m && a.y) { var t = new Date(+a.y, +a.m - 1, +a.d); if (t.getMonth() !== +a.m - 1) return bad(w + ': такого дня нет в календаре.', E[k + 'd']); }
    return true;
  }
  function edSave(id, f, S0) {
    var S = edRead(f), v = {}, E = f.elements, err = $('#ed-err');
    var bad = function (t, el) { err.textContent = t; err.hidden = false; if (el) el.focus(); return false; };
    var chk = function (a, k, w) { return edChk(a, k, w, E, bad); };
    if (!S.n && !S.s && !S.b && !S.o) return bad('Нужно хотя бы имя или фамилия.', E.n);
    var bch = !same(S.bd, S0.bd), dch = !S.live && !same(S.dd, S0.dd);
    if (bch && !chk(S.bd, 'b', 'Рождение')) return;
    if (dch && !chk(S.dd, 'd', 'Смерть')) return;
    if (!S.live && S.bd.y && S.dd.y && +S.dd.y < +S.bd.y) return bad('Год смерти получается раньше года рождения.', E.dy);
    ['s', 'b', 'n', 'o', 'x', 't', 'occ', 'ab', 'note'].forEach(function (k) { if (S[k] !== S0[k]) v[k] = S[k]; });
    if (S.hid !== null && S.hid !== S0.hid) v.hid = S.hid;
    if (S.live !== S0.live) v.live = S.live;
    if (bch) v.bd = edDt(S.bd);
    if (S.live) { if (P[id].death) v.dd = {}; }
    else if (dch) v.dd = edDt(S.dd);
    if (!Object.keys(v).length) { openCard(id, true); return; }
    var go = $('button[type="submit"]', f); go.disabled = true; go.textContent = 'Сохраняю…';
    api('/rest/v1/rpc/rod_person_set', { k: KEY, p: id, v: v }, 30000).then(function (r) {
      edApply(id, r);
      openCard(id, true);
      var m = d.createElement('p'); m.className = 'rk-saved-ok'; m.setAttribute('role', 'status');
      m.textContent = 'Сохранено. Родные увидят изменения, когда откроют кабинет заново.';
      var ci = $('.rk-card-in', card); if (ci) ci.insertBefore(m, ci.firstChild);
    }).catch(function (x) {
      go.disabled = false; go.textContent = 'Сохранить';
      bad(x && /[а-яё]/i.test(x.message || '') && x.status !== 401 ? x.message : 'Не сохранилось: нет связи с сервером. Ничего не пропало, попробуйте ещё раз.');
    });
  }
  /* ответ сервера: строка человека, его рождение и смерть, новые места, удалённые события */
  function edApply(id, r) {
    var p = P[id], sx = p.x;
    (r.pl || []).forEach(function (q) { PL[q[0]] = { p: q[1], n: q[2] }; PLX = null; });
    prow(r.p, p);
    p.tok = norm([p.s, p.b, p.n, p.o].join(' ')).split(' ').filter(Boolean);
    if (p.ph && !DOCS[p.ph]) p.ph = null;
    (r.del || []).forEach(function (eid) {
      p.ev = p.ev.filter(function (e) { return e.id !== eid; });
      if (p.death && p.death.id === eid) p.death = null;
      delete EV[eid];
    });
    (r.e || []).forEach(function (q) {
      var e = EV[q[0]];
      if (!e) { e = EV[q[0]] = { id: q[0], t: q[1], note: '', cause: '', occ: '', who: [[id, q[10]]] }; p.ev.push(e); }
      e.d = q[2]; e.m = q[3]; e.y = q[4]; e.d2 = q[5]; e.m2 = q[6]; e.y2 = q[7]; e.q = q[8] || 0; e.pl = q[9];
      if (q[1] === 'BIRT') p.birth = p.birth || e; else if (q[1] === 'DEAT') p.death = e;
    });
    if (p.x !== sx) KC = {};
    var vw = app.getAttribute('data-view');
    if (vw === 'drevo' && mode === 'tree') layoutTree(); else kick();
    if (vw === 'spisok') listPaint();
  }

  /* ---------- новые люди и удаление ---------- */
  /* Хранитель и редакторы добавляют человека к уже известному: сына, дочь, отца, мать, супруга, брата, сестру (rod_person_add).
     Удаление мягкое (rod_person_del): человек пропадает из древа, хранитель может вернуть его из журнала правок.
     После добавления или удаления кабинет перезагружается и открывает нужную карточку (rk-after в sessionStorage). */
  var AFTER = 'rk-after';
  function after(open, say) { try { sessionStorage.setItem(AFTER, JSON.stringify({ open: open || 0, say: say || '' })); } catch (e) { /* приватный режим */ } }
  function afterShow() {
    var a = null; try { a = JSON.parse(sessionStorage.getItem(AFTER) || 'null'); sessionStorage.removeItem(AFTER); } catch (e) { a = null; }
    if (!a || !a.open || !P[a.open]) return;
    openCard(a.open, true);
    if (a.say) { var m = d.createElement('p'); m.className = 'rk-saved-ok'; m.setAttribute('role', 'status'); m.textContent = a.say; var ci = $('.rk-card-in', card); if (ci) ci.insertBefore(m, ci.firstChild); }
  }
  function goReload(id) { history.replaceState(null, '', '#drevo/' + id); location.reload(); }
  /* отчество по имени отца — только по надёжным правилам; иначе пусто, впишут сами */
  var PATX = { 'павел': 'Павлов', 'лев': 'Львов', 'пётр': 'Петров', 'петр': 'Петров', 'михаил': 'Михайлов', 'яков': 'Яковлев' };
  function patrOf(name, x) {
    var n = String(name || '').trim(), l = n.toLowerCase(), st = '';
    if (!n || / /.test(n)) return '';
    if (PATX[l]) st = PATX[l];
    else if (/[бвгдзклмнпрстфх]$/.test(l)) st = n + 'ов';
    else if (/[еа]й$/.test(l) || /ь$/.test(l)) st = n.slice(0, -1) + 'ев';
    if (!st) return '';
    return st + (x === 'f' ? 'на' : 'ич');
  }
  var PATB = { 'павл': 'Павел', 'льв': 'Лев', 'петр': 'Петр', 'михайл': 'Михаил', 'яковл': 'Яков' };
  function nameOfPatr(o) {   /* имя отца по отчеству: Иванович → Иван, Андреевич → Андрей */
    var m = String(o || '').trim().match(/^(.+?)(ович|овна|евич|евна)$/i); if (!m) return '';
    var st = m[1], l = st.toLowerCase();
    if (PATB[l]) return PATB[l];
    if (/^ов/i.test(m[2])) return /[бвгдзклмнпрстфх]$/.test(l) ? st : '';
    return /[еа]$/.test(l) ? st + 'й' : '';
  }
  function patrSwap(o, x, x0) {   /* отчество брата по отчеству сестры и наоборот */
    if (!o) return '';
    if (x === x0) return o;
    if (x === 'f') return /ович$/.test(o) ? o.replace(/ович$/, 'овна') : /евич$/.test(o) ? o.replace(/евич$/, 'евна') : '';
    if (x === 'm') return /овна$/.test(o) ? o.replace(/овна$/, 'ович') : /евна$/.test(o) ? o.replace(/евна$/, 'евич') : '';
    return '';
  }
  function surFor(v, x) { var m = surKey(v || ''); return x === 'f' ? fem(m) : m; }
  /* кем можно добавить: только то, чего ещё нет (второго отца не бывает) */
  function relOpts(id) {
    var p = P[id], a = PA[id] || {}, hf = !!(a.f && P[a.f]), hm = !!(a.m && P[a.m]), o = [];
    if (p.x === 'm' || p.x === 'f') o.push(['child', 'm', 'Сын'], ['child', 'f', 'Дочь']);
    if (!hf) o.push(['father', 'm', 'Отец']);
    if (!hm) o.push(['mother', 'f', 'Мать']);
    o.push(['spouse', p.x === 'f' ? 'm' : p.x === 'm' ? 'f' : '', p.x === 'f' ? 'Муж' : p.x === 'm' ? 'Жена' : 'Супруг(а)']);
    if (hf || hm) o.push(['sibling', 'm', 'Брат'], ['sibling', 'f', 'Сестра']);
    return o;
  }
  /* что подставить в форму: фамилия, отчество, имя отца */
  function addGuess(id, rel, x, other) {
    var p = P[id], a = PA[id] || {}, fa = a.f && P[a.f], o = other && P[other], g = { s: '', b: '', n: '', o: '' };
    if (rel === 'child') {
      var f = p.x === 'm' ? p : o && o.x === 'm' ? o : null;
      g.s = f ? surFor(f.s || f.b, x) : surFor(p.s || p.b, x);
      g.o = f ? patrOf(f.n, x) : '';
    } else if (rel === 'sibling') {
      g.s = fa ? surFor(fa.s || fa.b, x) : surFor(p.b || p.s, x);
      g.o = patrSwap(p.o, x, p.x);
    } else if (rel === 'father') {
      g.s = surFor(p.b || p.s, 'm'); g.n = nameOfPatr(p.o);
    } else if (rel === 'mother') {
      g.s = fa ? surFor(fa.s || fa.b, 'f') : '';
    } else if (rel === 'spouse') {
      if (x === 'f') g.s = surFor(p.s || p.b, 'f');
      else if (x === 'm' && p.s && p.b && surKey(p.s) !== surKey(p.b)) g.s = surFor(p.s, 'm');
    }
    return g;
  }
  function addCard(id) {
    var p = P[id]; if (!p || !CANED()) return;
    plIndex();
    var R = relOpts(id), sp = (SP[id] || []).filter(function (s) { return P[s]; });
    var h = '<button type="button" class="rk-icon rk-x" id="card-x" aria-label="Закрыть карточку">' + ic('i-x') + '</button><div class="rk-card-in rk-ed">' +
      '<p class="rk-ed-k">Новый человек в древе</p><h2 tabindex="-1">Родственник: ' + esc(full(p)) + '</h2>' +
      '<form id="add-f" novalidate><input type="hidden" name="x" value="">' +
      '<fieldset><legend>Кем ' + (p.x === 'f' ? 'ей' : 'ему') + ' приходится</legend><div class="rk-ed-rel" role="radiogroup" aria-label="Кем приходится">' +
        R.map(function (r, i) { return '<label class="rk-pill"><input type="radio" name="rel" value="' + i + '">' + r[2] + '</label>'; }).join('') + '</div>' +
        (p.x !== 'm' && p.x !== 'f' ? '<small class="rk-ed-hint">Чтобы добавить детей, сначала укажите пол в «Изменить сведения».</small>' : '') +
        (sp.length ? '<label class="rk-fl" id="add-pa" hidden><span>Второй родитель</span><select name="other">' +
          sp.map(function (s) { return '<option value="' + s + '">' + esc(full(P[s])) + '</option>'; }).join('') + '<option value="">Другой человек или неизвестно</option></select></label>' : '') + '</fieldset>' +
      '<div id="add-rest" hidden>' +
      '<fieldset><legend>Имя</legend><div class="rk-ed-2">' + edF('Фамилия', 's', '') + edF('При рождении', 'b', '') + edF('Имя', 'n', '') + edF('Отчество', 'o', '') + '</div>' +
        '<small class="rk-ed-hint">Фамилию и отчество мы подставили сами, проверьте их.</small></fieldset>' +
      '<fieldset id="add-mar" hidden><legend>Брак</legend>' + edDate('m', null, 'брака') + '</fieldset>' +
      '<fieldset><legend>Рождение</legend>' + edDate('b', null, 'рождения') + '</fieldset>' +
      '<fieldset><legend>Смерть</legend><label class="rk-check rk-ed-live"><input type="checkbox" name="live"><span id="add-lv">Жив(а)</span></label>' +
        '<div class="rk-ed-dead">' + edDate('d', null, 'смерти') + '<small class="rk-ed-hint">Если дата смерти неизвестна, оставьте поля пустыми.</small></div></fieldset>' +
      '</div>' +
      '<p class="rk-ed-err" id="ed-err" role="alert" hidden></p>' +
      '<div class="rk-ed-go"><button type="submit" class="rk-btn" disabled>Добавить в древо</button><button type="button" class="rk-btn is-line" id="ed-no">Отмена</button></div></form></div>';
    card.innerHTML = h; card.scrollTop = 0; card.hidden = false; app.classList.add('card-on', 'card-ed');
    $('h2', card).focus({ preventScroll: true });
    var f = $('#add-f'), E = f.elements, touched = {};
    ['s', 'b', 'n', 'o'].forEach(function (k) { E[k].addEventListener('input', function () { touched[k] = 1; }); });
    E.live.addEventListener('change', function () { touched.live = 1; $('.rk-ed-dead', f).hidden = E.live.checked; });
    var fill = function () {
      var r = R[+(f.querySelector('input[name="rel"]:checked') || {}).value]; if (!r) return;
      var rel = r[0], x = r[1], oth = rel === 'child' && E.other ? +E.other.value || 0 : 0, g = addGuess(id, rel, x, oth);
      E.x.value = x;
      ['s', 'b', 'n', 'o'].forEach(function (k) { if (!touched[k]) E[k].value = g[k]; });
      if (!touched.live) { E.live.checked = rel === 'child' ? p.live || by(p) > new Date().getFullYear() - 110 : rel !== 'father' && rel !== 'mother' && p.live; $('.rk-ed-dead', f).hidden = E.live.checked; }
      $('#add-lv').textContent = x === 'f' ? 'Жива' : x === 'm' ? 'Жив' : 'Жив(а)';
      var pa = $('#add-pa'); if (pa) pa.hidden = rel !== 'child';
      $('#add-mar').hidden = rel !== 'spouse';
      $('#add-rest').hidden = false;
      $('button[type="submit"]', f).disabled = false;
    };
    $$('input[name="rel"]', f).forEach(function (el) { el.addEventListener('change', fill); });
    if (E.other) E.other.addEventListener('change', fill);
    $('#card-x').addEventListener('click', function () { closeCard(); });
    $('#ed-no').addEventListener('click', function () { openCard(id, true); });
    f.addEventListener('input', function () { $('#ed-err').hidden = true; });
    f.addEventListener('submit', function (e) { e.preventDefault(); addSave(id, f, R); });
  }
  function anyDate(a) { return !!(a.d || a.m || a.y || a.pl); }
  function addSave(id, f, R) {
    var E = f.elements, err = $('#ed-err'), r = R[+(f.querySelector('input[name="rel"]:checked') || {}).value];
    var bad = function (t, el) { err.textContent = t; err.hidden = false; if (el) el.focus(); else err.scrollIntoView({ block: 'center' }); return false; };
    if (!r) return bad('Выберите, кем новый человек приходится.');
    var S = edRead(f), g = function (n) { return String(E[n].value).trim(); };
    var md = { d: g('md'), m: g('mm'), y: g('my'), q: g('mq') || '0', pl: g('mpl') };
    if (!S.n && !S.s && !S.b && !S.o) return bad('Нужно хотя бы имя или фамилия.', E.n);
    if (anyDate(S.bd) && !edChk(S.bd, 'b', 'Рождение', E, bad)) return;
    if (!S.live && anyDate(S.dd) && !edChk(S.dd, 'd', 'Смерть', E, bad)) return;
    if (r[0] === 'spouse' && anyDate(md) && !edChk(md, 'm', 'Брак', E, bad)) return;
    if (!S.live && S.bd.y && S.dd.y && +S.dd.y < +S.bd.y) return bad('Год смерти получается раньше года рождения.', E.dy);
    var v = { s: S.s, b: S.b, n: S.n, o: S.o, x: S.x, live: S.live };
    if (anyDate(S.bd)) v.bd = edDt(S.bd);
    if (!S.live && anyDate(S.dd)) v.dd = edDt(S.dd);
    if (r[0] === 'spouse' && anyDate(md)) v.md = edDt(md);
    var oth = r[0] === 'child' && E.other ? +E.other.value || null : null;
    var go = $('button[type="submit"]', f); go.disabled = true; go.textContent = 'Добавляю…';
    api('/rest/v1/rpc/rod_person_add', { k: KEY, base: id, rel: r[0], other: oth, v: v }, 30000).then(function (res) {
      after(res.id, 'Добавлено в древо. Фото и пояснение можно добавить здесь же, в карточке.');
      goReload(res.id);
    }).catch(function (x) {
      go.disabled = false; go.textContent = 'Добавить в древо';
      bad(x && /[а-яё]/i.test(x.message || '') && x.status !== 401 ? x.message : 'Не сохранилось: нет связи с сервером. Попробуйте ещё раз.');
    });
  }
  /* блок удаления внизу правки */
  function delBox(id) {
    var p = P[id], kids = (KI[id] || []).filter(function (k) { return P[k]; }), kp = ME.role === 'keeper', who = p.x === 'f' ? 'её' : 'его';
    var why = CLAN && CLAN.root === id ? 'Это родоначальник рода, его удалить нельзя.' :
      kids.length ? 'Удалить нельзя: в древе есть ' + (kids.length === 1 ? 'ребёнок' : 'дети, ' + kids.length) + '. Сначала удалите ' + (kids.length === 1 ? 'его' : 'их') + '.' : '';
    return '<div class="rk-ed-del"><h3>Удалить из древа</h3>' + (why ? '<p>' + why + '</p>' :
      '<p>Если человек записан по ошибке или дважды. ' + (kp ? 'Вернуть можно в «Родных», в журнале правок.' : 'Хранитель сможет вернуть ' + who + '.') + '</p>' +
      '<button type="button" class="rk-btn is-danger" id="ed-del">Удалить ' + who + ' из древа</button><p class="rk-ed-err" id="del-err" role="alert" hidden></p>') + '</div>';
  }
  function arm(b, t) {   /* опасная кнопка срабатывает со второго нажатия */
    if (b.classList.contains('is-armed')) return true;
    var t0 = b.textContent; b.classList.add('is-armed'); b.textContent = t;
    setTimeout(function () { if (d.contains(b) && !b.disabled) { b.classList.remove('is-armed'); b.textContent = t0; } }, 5000);
    return false;
  }
  function delPerson(id, b) {
    if (!arm(b, 'Точно удалить? Нажмите ещё раз')) return;
    var p = P[id], a = PA[id] || {}, nb = [a.f, a.m].concat(SP[id] || []).filter(function (x) { return x && P[x] && x !== id; })[0] || (START !== id ? START : 0);
    var er = $('#del-err'); b.disabled = true; b.textContent = 'Удаляю…'; er.hidden = true;
    api('/rest/v1/rpc/rod_person_del', { k: KEY, p: id }, 30000).then(function () {
      after(nb, 'Удалено из древа: ' + full(p) + '. ' + (ME.role === 'keeper' ? 'Вернуть можно в «Родных», в журнале правок.' : 'Хранитель сможет вернуть.'));
      goReload(nb || '');
    }).catch(function (x) {
      b.disabled = false; b.classList.remove('is-armed'); b.textContent = 'Удалить ' + (p.x === 'f' ? 'её' : 'его') + ' из древа';
      er.textContent = x && /[а-яё]/i.test(x.message || '') && x.status !== 401 ? x.message : 'Не получилось: нет связи с сервером. Попробуйте ещё раз.'; er.hidden = false;
    });
  }

  /* фото: браузер сам делает миниатюру 320×320 и крупное до 1600 px, как при первой загрузке архива */
  function canWebp() {
    if (WEBP == null) { try { var c0 = d.createElement('canvas'); c0.width = c0.height = 2; WEBP = c0.toDataURL('image/webp').indexOf('data:image/webp') === 0; } catch (e) { WEBP = false; } }
    return WEBP;
  }
  function cvBlob(cv0, q) {
    return new Promise(function (ok, no) { cv0.toBlob(function (b) { if (b) ok(b); else no(new Error('Не получилось подготовить фото.')); }, canWebp() ? 'image/webp' : 'image/jpeg', q); });
  }
  function phOpen(file) {
    return new Promise(function (ok, no) {
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () { ok(im); setTimeout(function () { URL.revokeObjectURL(u); }, 1500); };
      im.onerror = function () { URL.revokeObjectURL(u); no(new Error('Этот файл не открылся как картинка. Подойдёт фото в формате JPG или PNG.')); };
      im.src = u;
    });
  }
  function phSay(t, bad) { var st = $('#ph-st'); if (st) { st.textContent = t; st.classList.toggle('is-bad', !!bad); } }
  function phBusy(on) { $$('[data-phup],[data-phact]', card).forEach(function (b) { b.disabled = on; }); }
  function phUp(id, file, main) {
    if (file.type && !/^image\//.test(file.type)) { phSay('Это не картинка. Выберите фото.', 1); return; }
    if (file.size > 40e6) { phSay('Файл больше 40 МБ. Выберите фото поменьше.', 1); return; }
    phBusy(true); phSay('Готовлю фото…');
    var fw, fh;
    phOpen(file).then(function (im) {
      var w = im.naturalWidth, h = im.naturalHeight;
      if (!w || !h) throw new Error('Этот файл не открылся как картинка. Подойдёт фото в формате JPG или PNG.');
      var k = Math.min(1, 1600 / Math.max(w, h)); fw = Math.max(1, Math.round(w * k)); fh = Math.max(1, Math.round(h * k));
      var big = d.createElement('canvas'); big.width = fw; big.height = fh;
      var bx = big.getContext('2d'); bx.imageSmoothingQuality = 'high'; bx.drawImage(im, 0, 0, fw, fh);
      var z = Math.min(w, h), th = d.createElement('canvas'); th.width = th.height = 320;
      var tx = th.getContext('2d'); tx.imageSmoothingQuality = 'high'; tx.drawImage(im, Math.round((w - z) / 2), Math.round((h - z) * .25), z, z, 0, 0, 320, 320);
      return Promise.all([cvBlob(th, .8), cvBlob(big, .82)]);
    }).then(function (B) {
      phSay('Загружаю фото…');
      var fd = new FormData(), ext = canWebp() ? 'webp' : 'jpg';
      fd.append('k', KEY); fd.append('p', String(id)); fd.append('main', main ? '1' : '0'); fd.append('w', String(fw)); fd.append('h', String(fh));
      fd.append('t', B[0], 't.' + ext); fd.append('f', B[1], 'f.' + ext);
      var ctl = W.AbortController ? new AbortController() : null, tm = ctl ? setTimeout(function () { ctl.abort(); }, 120000) : 0;
      return fetch(CFG.url + '/functions/v1/rod-foto-up', { method: 'POST', headers: { apikey: CFG.pub }, body: fd, signal: ctl ? ctl.signal : undefined })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { clearTimeout(tm); if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status); return j; }); },
          function (e) { clearTimeout(tm); throw e; });
    }).then(function (r) {
      DOCS[r.id] = { id: r.id, w: r.w, h: r.h, who: [id] }; (DOCBY[id] = DOCBY[id] || []).push(r.id); URLS[r.id] = { t: r.t, f: r.f };
      if (main) P[id].ph = r.id;
      kick(); if (app.getAttribute('data-view') === 'spisok') listPaint();
      if (sel === id) { openCard(id, true); phSay(main ? 'Фото сохранено.' : 'Фото добавлено, оно в разделе «Фото и документы» ниже.'); }
    }).catch(function (e) {
      phBusy(false);
      phSay(e && /[а-яё]/i.test(e.message || '') ? e.message : 'Фото не загрузилось: нет связи. Попробуйте ещё раз.', 1);
    });
  }
  function phSet(id, doc, act, btn) {
    if (!id || !doc) return;
    btn.disabled = true;
    (act === 'off' ? api('/functions/v1/rod-foto-del', { k: KEY, p: id, doc: doc }, 30000) : api('/rest/v1/rpc/rod_photo_set', { k: KEY, p: id, doc: doc, act: act })).then(function (r) {
      P[id].ph = r.photo && DOCS[r.photo] ? r.photo : null;
      if (act === 'off') { DOCBY[id] = (DOCBY[id] || []).filter(function (x) { return x !== doc; }); if (r.removed) { delete DOCS[doc]; delete URLS[doc]; } }
      kick(); if (app.getAttribute('data-view') === 'spisok') listPaint();
      openCard(id, true);
      phSay(act === 'main' ? 'Теперь это главное фото.' : r.removed ? 'Фото удалено.' : 'Фото убрано из карточки.');
    }).catch(function (x) {
      btn.disabled = false;
      phSay(x && /[а-яё]/i.test(x.message || '') && x.status !== 401 ? x.message : 'Не получилось: нет связи. Попробуйте ещё раз.', 1);
    });
  }

  /* ---------- беседа рода и воспоминания у карточки ---------- */
  /* Сообщения лежат в rod_msg; читать и писать — только через rod_chat / rod_say / rod_unsay по личному ключу.
     Общая беседа обновляется раз в 12 секунд, пока открыта, и раз в минуту в фоне (точка на вкладке «Беседа»). */
  var WHO = null, CHAT = { last: 0, items: [], t: 0, busy: false, sending: false }, TALK = { id: 0, items: [] }, RK = 'istok-rod-read-';
  var fine = W.matchMedia('(pointer: fine)');
  function hm(t) { return ('0' + t.getHours()).slice(-2) + ':' + ('0' + t.getMinutes()).slice(-2); }
  function dnum(t) { return Math.floor((t.getTime() - t.getTimezoneOffset() * 6e4) / 864e5); }
  function dayName(t) {
    var n = new Date(), dd = dnum(n) - dnum(t);
    return dd === 0 ? 'Сегодня' : dd === 1 ? 'Вчера' : t.getDate() + ' ' + MON[t.getMonth()] + (t.getFullYear() !== n.getFullYear() ? ' ' + t.getFullYear() : '');
  }
  function when(s) { var t = new Date(s), dn = dayName(t); return dn === 'Сегодня' ? hm(t) : dn.toLowerCase() + ', ' + hm(t); }
  function whenFull(s) { var t = new Date(s); return dayName(t) === 'Сегодня' ? 'сегодня, ' + hm(t) : when(s); }
  function rich(s) {
    return esc(s).replace(/https?:\/\/[^\s<]+[^\s<.,;:!?)»"']/g, function (u) { return '<a href="' + u + '" target="_blank" rel="noopener noreferrer nofollow">' + u + '</a>'; });
  }
  function msgsHtml(L, inCard) {   /* сообщение: [id, имя, человек в древе, текст, время, моё] */
    var out = [], pd = '', prev = null;
    L.forEach(function (m) {
      var t = new Date(m[4]), dk = t.toDateString();
      if (!inCard && dk !== pd) { out.push('<li class="rk-day"><span>' + esc(dayName(t)) + '</span></li>'); pd = dk; prev = null; }
      var cont = prev && prev[1] === m[1] && prev[2] === m[2] && t - new Date(prev[4]) < 6e5;
      var who = m[2] && P[m[2]], k = who && m[2] !== ME.person ? kinMe(m[2]) : '';
      out.push('<li class="rk-msg' + (m[5] ? ' is-mine' : '') + (cont ? ' is-cont' : '') + '"><div class="rk-msg-h">' +
        (cont ? '' : (who ? '<button type="button" data-open="' + m[2] + '">' + esc(m[1]) + '</button>' : '<b>' + esc(m[1]) + '</b>') + (k ? '<em>' + esc(k) + '</em>' : '')) +
        '<time datetime="' + esc(m[4]) + '">' + esc(inCard ? when(m[4]) : hm(t)) + '</time>' +
        (m[5] || ME.role === 'keeper' ? '<button type="button" class="rk-msg-del" data-del="' + m[0] + '">удалить</button>' : '') + '</div>' +
        '<p>' + rich(m[3]) + '</p></li>');
      prev = m;
    });
    return out.join('');
  }
  function chatPaint(stick) {
    var sc = $('#chat-sc'), end = sc.scrollHeight - sc.scrollTop - sc.clientHeight < 90;
    $('#msgs').innerHTML = CHAT.items.length ? msgsHtml(CHAT.items) :
      '<li class="rk-chat-empty">Здесь пока тихо. Напишите первым: что вы помните о бабушках и дедушках, откуда семья родом, у кого хранятся старые фотографии.</li>';
    if (stick || end) sc.scrollTop = sc.scrollHeight;
  }
  function chatDot() {
    var rd = +(lsGet(RK + WHO.id) || 0), other = 0;
    CHAT.items.forEach(function (m) { if (!m[5]) other = m[0]; });
    if (app.getAttribute('data-view') === 'beseda' && !d.hidden) { if (CHAT.last) lsSet(RK + WHO.id, String(CHAT.last)); $('#chat-dot').hidden = true; }
    else $('#chat-dot').hidden = !(other > rd);
  }
  function chatLoad(stick) {
    if (CHAT.busy) return; CHAT.busy = true;
    api('/rest/v1/rpc/rod_chat', { k: KEY, after: CHAT.last }).then(function (L) {
      CHAT.busy = false;
      L = L.filter(function (m) { return m[0] > CHAT.last; });
      if (L.length) { CHAT.items = CHAT.items.concat(L); CHAT.last = L[L.length - 1][0]; }
      if (app.getAttribute('data-view') === 'beseda' && (L.length || stick)) chatPaint(stick);
      chatDot();
    }).catch(function () { CHAT.busy = false; });
  }
  function chatTick() {
    clearTimeout(CHAT.t);
    if (!WHO || !WHO.chat) return;
    var on = app.getAttribute('data-view') === 'beseda' && !d.hidden;
    chatLoad();
    CHAT.t = setTimeout(chatTick, on ? 12000 : 60000);
  }
  d.addEventListener('visibilitychange', function () { if (!d.hidden && WHO && WHO.chat) chatTick(); });
  function chatHead() {
    $('#chat-tg').innerHTML = WHO.tg ? '<a class="rk-btn is-line" href="' + esc(WHO.tg) + '" target="_blank" rel="noopener noreferrer">Группа рода в Telegram</a>' :
      ME.role === 'keeper' && CLAN ? '<button type="button" class="rk-btn is-line" data-go="rodnye">Добавить ссылку на группу в Telegram</button>' : '';
  }
  function grow(ta) { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight + 2, 200) + 'px'; }
  function sayErr(x) { return x && /[а-яё]/i.test(x.message || '') && x.status !== 401 ? x.message : 'Не отправилось: нет связи. Текст остался в поле, попробуйте ещё раз.'; }
  $('#say-t').addEventListener('input', function (e) { grow(e.target); });
  $('#say-t').addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && (fine.matches || e.ctrlKey || e.metaKey)) { e.preventDefault(); $('#say').requestSubmit ? $('#say').requestSubmit() : $('#say button').click(); } });
  $('#say').addEventListener('submit', function (e) {
    e.preventDefault();
    var ta = $('#say-t'), v = ta.value.trim(), er = $('#say-err'); if (!v || CHAT.sending) return;
    CHAT.sending = true; er.hidden = true;
    api('/rest/v1/rpc/rod_say', { k: KEY, txt: v }).then(function (m) {
      CHAT.sending = false; ta.value = ''; grow(ta);
      if (m[0] > CHAT.last) { CHAT.items.push(m); CHAT.last = m[0]; }
      chatPaint(true); chatDot();
    }).catch(function (x) { CHAT.sending = false; er.textContent = sayErr(x); er.hidden = false; });
  });
  $('#v-beseda').addEventListener('click', function (e) {
    var o = e.target.closest('[data-open]'); if (o) { openCard(+o.getAttribute('data-open')); return; }
    if (e.target.closest('[data-go="rodnye"]')) setView('rodnye');
  });
  function talkPaint() {
    var el = $('#talk'); if (!el) return;
    el.innerHTML = TALK.items.length ? msgsHtml(TALK.items, true) : '<li class="rk-talk-none">Пока никто ничего не написал. Если вы что-то знаете или помните, добавьте: это останется в кабинете для всех родных.</li>';
    var h3 = $('#card .rk-talk h3'); if (h3) h3.textContent = 'Воспоминания и обсуждение' + (TALK.items.length ? ' · ' + TALK.items.length : '');
  }
  function talkLoad(id) {
    TALK = { id: id, items: [] };
    api('/rest/v1/rpc/rod_chat', { k: KEY, p: id }).then(function (L) { if (TALK.id === id) { TALK.items = L; talkPaint(); } })
      .catch(function () { var el = $('#talk'); if (el && TALK.id === id) el.innerHTML = '<li class="rk-talk-none">Не получилось загрузить: нет связи.</li>'; });
    var f = $('#talk-f'); if (!f) return;
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var ta = $('#talk-t'), v = ta.value.trim(), er = $('.rk-say-err', f); if (!v || f.dataset.busy) return;
      f.dataset.busy = '1'; er.hidden = true;
      api('/rest/v1/rpc/rod_say', { k: KEY, p: id, txt: v }).then(function (m) { delete f.dataset.busy; if (TALK.id !== id) return; ta.value = ''; TALK.items.push(m); talkPaint(); })
        .catch(function (x) { delete f.dataset.busy; er.textContent = sayErr(x); er.hidden = false; });
    });
  }
  d.addEventListener('click', function (e) {   /* удалить своё сообщение (хранитель — любое): второе нажатие подтверждает */
    var b = e.target.closest('[data-del]'); if (!b) return;
    if (!b.classList.contains('is-arm')) {
      b.classList.add('is-arm'); b.textContent = 'точно удалить?';
      setTimeout(function () { if (b.isConnected) { b.classList.remove('is-arm'); b.textContent = 'удалить'; } }, 4000);
      return;
    }
    var id = +b.getAttribute('data-del');
    api('/rest/v1/rpc/rod_unsay', { k: KEY, mid: id }).then(function () {
      var keep = function (m) { return m[0] !== id; };
      CHAT.items = CHAT.items.filter(keep); TALK.items = TALK.items.filter(keep);
      if (app.getAttribute('data-view') === 'beseda') chatPaint(); talkPaint();
    });
  });

  /* ---------- родные в кабинете (только хранитель) ---------- */
  var TEAM = null, INV = { who: 0 };
  var ROLE = { keeper: 'хранитель', editor: 'редактор', member: 'участник', guest: 'гость' };
  var ROLEH = { member: 'Видит всё древо, пишет в беседу и воспоминания, добавляет фото.', editor: 'То же, что участник, и ещё правит сведения: имена, даты, места, главное фото.', guest: 'Видит только тех, кто умер больше 100 лет назад; без беседы.' };
  function clanWord() { return CLAN ? '«' + CLAN.name + '»' : 'нашего рода'; }
  function inviteLink(key) { return location.origin + location.pathname + '#k=' + key; }
  function inviteText() { return 'Здравствуйте! Приглашаю вас в семейный кабинет ' + clanWord() + ': там общее древо, фотографии и воспоминания родных. Откройте ссылку, древо откроется сразу, без паролей. Ссылка личная, не пересылайте её никому: по ней кабинет откроется любому.'; }
  function copyText(s, btn) {
    var done = function () { var t = btn.textContent; btn.textContent = 'Скопировано'; setTimeout(function () { btn.textContent = t; }, 1800); };
    if (navigator.clipboard && W.isSecureContext) navigator.clipboard.writeText(s).then(done, function () { fallback(); });
    else fallback();
    function fallback() { var ta = $('.rk-inv-msg'); if (ta) { ta.select(); try { d.execCommand('copy'); done(); } catch (e) { /* выделено — можно скопировать вручную */ } } }
  }
  function teamInv(res) {
    var box = $('#team-inv');
    if (res) {
      var link = inviteLink(res.key), msg = inviteText() + '\n\n' + link;
      box.innerHTML = '<div class="rk-inv is-done"><h2>Ссылка для: ' + esc(res.name) + '</h2>' +
        '<p class="rk-lead">Отправьте это сообщение родственнику. Ссылка показывается один раз: если потеряется, сделайте новую в списке ниже, старая тогда перестанет работать.</p>' +
        '<textarea class="rk-inv-msg" readonly rows="7">' + esc(msg) + '</textarea>' +
        '<div class="rk-act"><button type="button" class="rk-btn" id="inv-copy">Скопировать сообщение</button>' +
        '<a class="rk-btn is-line" href="https://t.me/share/url?url=' + encodeURIComponent(link) + '&amp;text=' + encodeURIComponent(inviteText()) + '" target="_blank" rel="noopener noreferrer">Отправить в Telegram</a>' +
        '<a class="rk-btn is-line" href="https://wa.me/?text=' + encodeURIComponent(msg) + '" target="_blank" rel="noopener noreferrer">В WhatsApp</a>' +
        '<button type="button" class="rk-btn is-line" id="inv-more">Пригласить ещё</button></div></div>';
      $('#inv-copy').addEventListener('click', function (e) { copyText(msg, e.currentTarget); });
      $('#inv-more').addEventListener('click', function () { teamInv(); $('#inv-name').focus(); });
      $('#v-rodnye').scrollTop = 0;
      return;
    }
    box.innerHTML = '<form class="rk-inv" id="inv-f" novalidate><h2>Пригласить родственника</h2><div class="rk-inv-g">' +
      '<label class="rk-fl"><span>Как подписать</span><input type="text" id="inv-name" maxlength="120" placeholder="Например, Надежда Коструб" autocomplete="off"><small>Так его увидят в беседе.</small></label>' +
      '<div class="rk-fl"><span>Кто он в древе</span><div class="rk-find" id="find-inv"><label for="inv-who">' + ic('i-find') + '</label><input id="inv-who" type="search" autocomplete="off" spellcheck="false" placeholder="Найти (можно пропустить)" role="combobox" aria-expanded="false" aria-controls="inv-hits"><ul class="rk-hits" id="inv-hits" role="listbox" hidden></ul></div><small>Тогда кабинет покажет ему родство: «ваш дед», «ваша тётя».</small></div>' +
      '<label class="rk-fl"><span>Доступ</span><select id="inv-role"><option value="member">Участник</option><option value="editor">Редактор</option><option value="guest">Гость</option></select><small id="inv-role-t">' + ROLEH.member + '</small></label>' +
      '<label class="rk-fl"><span>Контакт, для себя</span><input type="text" id="inv-cont" maxlength="200" placeholder="Телефон или Telegram" autocomplete="off"><small>Видите только вы.</small></label>' +
      '</div><div class="rk-act"><button class="rk-btn" type="submit">Создать ссылку</button><p class="rk-say-err" id="inv-err" hidden></p></div></form>';
    hitsBox($('#inv-who'), $('#inv-hits'), function (id) {
      INV.who = id; $('#inv-who').value = full(P[id]) + (life(P[id]) ? ' (' + life(P[id]) + ')' : '');
      if (!$('#inv-name').value.trim()) $('#inv-name').value = full(P[id]);
    });
    $('#inv-who').addEventListener('input', function () { INV.who = 0; });
    $('#inv-role').addEventListener('change', function (e) { $('#inv-role-t').textContent = ROLEH[e.target.value]; });
    $('#inv-f').addEventListener('submit', function (e) {
      e.preventDefault();
      var nm = $('#inv-name').value.trim(), er = $('#inv-err');
      if (!nm) { er.textContent = 'Напишите, как подписать родственника.'; er.hidden = false; $('#inv-name').focus(); return; }
      er.hidden = true;
      api('/rest/v1/rpc/rod_invite', { k: KEY, nm: nm, rl: $('#inv-role').value, who: INV.who || null, cont: $('#inv-cont').value }).then(function (r) {
        INV.who = 0; teamInv({ name: nm, key: r.key }); teamLoad();
      }).catch(function (x) { er.textContent = 'Не получилось: ' + x.message; er.hidden = false; });
    });
  }
  function teamLoad() {
    api('/rest/v1/rpc/rod_members', { k: KEY }).then(function (L) { TEAM = L; teamAsks(); teamList(); })
      .catch(function (x) { $('#team-list').innerHTML = '<p class="rk-more">Не получилось загрузить список: ' + esc(x.message) + '</p>'; });
  }
  function waiting(m) { return m.asked && !m.decided; }
  /* заявки с открытой страницы: хранитель пускает или отказывает; ключ у человека уже есть, после «Пустить» кабинет откроется у него сам */
  var ASKOK = '';
  function teamAsks() {
    var L = (TEAM || []).filter(waiting), box = $('#team-ask');
    setAsks(L.length);
    if (!L.length) { box.innerHTML = ASKOK ? '<p class="rk-ask-ok" role="status">' + ASKOK + '</p>' : ''; return; }
    box.innerHTML = (ASKOK ? '<p class="rk-ask-ok" role="status">' + ASKOK + '</p>' : '') + '<h2>Заявки · ' + L.length + '</h2><p class="rk-lead">Проверьте, кем человек приходится роду. «Пустить» откроет ему кабинет: древо появится у него само, когда он снова зайдёт на страницу.</p><ul class="rk-ask-l">' + L.map(function (m, i) {
      return '<li data-mid="' + esc(m.id) + '" data-name="' + esc(m.name) + '"><div class="rk-ask-who"><b>' + esc(m.name) + '</b><span>заявка: ' + esc(whenFull(m.asked)) + (!CLAN && m.clan_name ? ' · ' + esc(m.clan_name) : '') + '</span>' +
        '<p>' + esc(m.note || '') + '</p>' + (m.contact ? '<small>Контакт: ' + esc(m.contact) + '</small>' : '<small>Контакт не оставлен</small>') + '</div>' +
        '<div class="rk-ask-do rk-fl"><div class="rk-find"><label for="aw-' + i + '">' + ic('i-find') + '</label><input id="aw-' + i + '" type="search" autocomplete="off" spellcheck="false" placeholder="Кто он в древе (можно пропустить)" role="combobox" aria-expanded="false" aria-controls="aw-' + i + '-h"><ul class="rk-hits" id="aw-' + i + '-h" role="listbox" hidden></ul></div>' +
        '<select data-role aria-label="Доступ для ' + esc(m.name) + '">' + ['member', 'editor', 'guest'].map(function (r) { return '<option value="' + r + '">' + ROLE[r].charAt(0).toUpperCase() + ROLE[r].slice(1) + '</option>'; }).join('') + '</select>' +
        '<div class="rk-act"><button type="button" class="rk-btn" data-yes>Пустить</button><button type="button" class="rk-btn is-line" data-no>Отказать</button></div><p class="rk-say-err" hidden></p></div></li>';
    }).join('') + '</ul>';
    L.forEach(function (m, i) {
      var inp = $('#aw-' + i), li = inp.closest('li');
      hitsBox(inp, $('#aw-' + i + '-h'), function (id) { li.setAttribute('data-who', id); inp.value = full(P[id]) + (life(P[id]) ? ' (' + life(P[id]) + ')' : ''); });
      inp.addEventListener('input', function () { li.removeAttribute('data-who'); });
    });
  }
  $('#team-ask').addEventListener('click', function (e) {
    var b = e.target.closest('button'), li = b && b.closest('li[data-mid]');
    if (!li || !(b.hasAttribute('data-yes') || b.hasAttribute('data-no'))) return;
    var yes = b.hasAttribute('data-yes'), er = $('.rk-say-err', li), nm = li.getAttribute('data-name');
    if (!yes && !b.classList.contains('is-arm')) { b.classList.add('is-arm'); b.textContent = 'Точно отказать?'; setTimeout(function () { if (b.isConnected) { b.classList.remove('is-arm'); b.textContent = 'Отказать'; } }, 5000); return; }
    $$('button', li).forEach(function (x) { x.disabled = true; });
    api('/rest/v1/rpc/rod_decide', { k: KEY, mid: li.getAttribute('data-mid'), yes: yes, rl: $('select[data-role]', li).value, who: +li.getAttribute('data-who') || null }).then(function () {
      ASKOK = yes ? 'Доступ открыт: ' + esc(nm) + '. Кабинет откроется у него сам, когда он снова зайдёт на страницу с того же устройства.' : 'Заявка отклонена: ' + esc(nm) + '.';
      teamLoad(); statLoad();
    }).catch(function (x) { $$('button', li).forEach(function (y) { y.disabled = false; }); er.textContent = 'Не получилось: ' + x.message; er.hidden = false; });
  });
  function setAsks(n) {
    var b = $('#to-rodnye'), x = $('#ask-dot');
    if (!x) { x = d.createElement('b'); x.className = 'rk-badge'; x.id = 'ask-dot'; x.setAttribute('aria-hidden', 'true'); b.appendChild(x); }
    x.textContent = n > 9 ? '9+' : String(n); x.hidden = !n;
    var t = 'Родные в кабинете' + (n ? ': ' + n + ' ' + plural(n, 'новая заявка', 'новые заявки', 'новых заявок') : ': заявки и приглашения');
    b.setAttribute('aria-label', t); b.title = t;
  }
  /* посещения: открытия страницы с заявкой (без ключа) и дни, когда родные заходили в кабинет; хранители не считаются */
  function statLoad() {
    api('/rest/v1/rpc/rod_stats', { k: KEY }).then(function (s) {
      var cell = function (b, t) { return '<div><b>' + b + '</b><span>' + t + '</span></div>'; };
      var days = (s.days || []).slice(-7).reverse();
      var SRCN = { vk: 'ВКонтакте', tg: 'Telegram', wa: 'WhatsApp', ok: 'Одноклассники', '': 'без метки в ссылке' };
      var src = (s.src || []).filter(function (x) { return x.p || x.a; });
      $('#team-stat').innerHTML = '<h2>Переходы и посещения</h2><div class="rk-stat">' +
        cell(num(s.pv_today || 0), plural(s.pv_today || 0, 'человек перешёл', 'человека перешли', 'человек перешли') + ' по ссылке сегодня') +
        cell(num(s.pv_all || 0), 'всего перешли по ссылке' + (s.pv_7 && s.pv_7 !== s.pv_all ? ', за 7 дней ' + num(s.pv_7) : '')) +
        (s.form_all != null ? cell(num(s.form_all), plural(s.form_all, 'человек начал', 'человека начали', 'человек начали') + ' заполнять заявку' +
          ', нажали «Отправить»: ' + num(s.try_all || 0) + (s.fail_all ? ', не отправилось из-за ошибки: ' + num(s.fail_all) : '')) : '') +
        cell(num(s.ask_all), plural(s.ask_all, 'заявка всего', 'заявки всего', 'заявок всего') + (s.ask_wait ? ', ждут ответа: ' + s.ask_wait : '')) +
        cell(num(s.came) + ' из ' + num(s.members), 'родных с доступом уже входили') +
        cell(num(s.vis_7), plural(s.vis_7, 'человек заходил', 'человека заходили', 'человек заходили') + ' за 7 дней') + '</div>' +
        (src.length ? '<table class="rk-days"><thead><tr><th scope="col">Откуда пришли</th><th scope="col">Перешли</th><th scope="col">Заявок</th></tr></thead><tbody>' +
          src.map(function (x) { return '<tr><td>' + esc(SRCN[x.s] || x.s) + '</td><td>' + num(x.p) + '</td><td>' + num(x.a) + '</td></tr>'; }).join('') + '</tbody></table>' : '') +
        '<table class="rk-days"><thead><tr><th scope="col">День</th><th scope="col">Перешли по ссылке</th><th scope="col">Родных в кабинете</th></tr></thead><tbody>' +
        days.map(function (x) { var t = new Date(x.d + 'T12:00:00'); return '<tr><td>' + esc(dayName(t)) + '</td><td>' + num(x.pv || 0) + '</td><td>' + num(x.vis) + '</td></tr>'; }).join('') + '</tbody></table>' +
        '<p class="rk-more">Человек — это один телефон или компьютер за день: если он открыл страницу пять раз, считается один раз. Откуда пришёл — по хвосту ссылки (?ot=vk, tg, wa, ok). Дни — по тюменскому времени. Вы сами в счёт не входите.</p>';
    }).catch(function () { $('#team-stat').innerHTML = ''; });
  }
  function teamList() {
    var L = (TEAM || []).filter(function (m) { return !waiting(m); });
    $('#team-list').innerHTML = '<h2>Кто в кабинете · ' + L.length + '</h2><ul class="rk-team-l">' + L.map(function (m) {
      var p = m.person && P[m.person], kp = m.role === 'keeper';
      return '<li class="' + (m.active ? '' : 'is-off') + '" data-mid="' + esc(m.id) + '" data-name="' + esc(m.name) + '"><div class="rk-tm-who"><b>' + esc(m.name) + (m.me ? ' (вы)' : '') + '</b>' +
        '<span>' + esc(ROLE[m.role] || m.role) + (!CLAN && m.clan_name ? ' · ' + esc(m.clan_name) : !CLAN ? ' · весь архив' : '') + (m.active ? '' : m.asked && m.decided ? ' · заявка отклонена' : ' · доступ закрыт') + (m.asked ? ' · по заявке' : '') + '</span>' +
        (p ? '<button type="button" class="rk-tm-p" data-open="' + m.person + '">в древе: ' + esc(full(p)) + '</button>' : '<span class="rk-tm-p">в древе не отмечен</span>') +
        (m.note ? '<small>о себе: «' + esc(m.note) + '»</small>' : '') + (m.contact ? '<small>' + esc(m.contact) + '</small>' : '') + '</div>' +
        '<div class="rk-tm-st">' + (m.seen ? 'последний вход: ' + esc(whenFull(m.seen)) + (m.days ? '<br>дней в кабинете: ' + m.days + (m.days7 ? ', за неделю ' + m.days7 : '') : '') : 'ещё не входил(а)') + (m.agreed || kp ? '' : '<br>анкету не заполнил(а)') + '</div>' +
        (kp ? '<div class="rk-tm-act"><button type="button" class="rk-btn is-line" data-ed>Имя и место в древе</button></div>' : '<div class="rk-tm-act"><button type="button" class="rk-btn is-line" data-ed>Имя и место в древе</button><select data-role aria-label="Доступ для ' + esc(m.name) + '">' + ['member', 'editor', 'guest'].map(function (r) { return '<option value="' + r + '"' + (r === m.role ? ' selected' : '') + '>' + ROLE[r].charAt(0).toUpperCase() + ROLE[r].slice(1) + '</option>'; }).join('') + '</select>' +
          '<button type="button" class="rk-btn is-line" data-rekey>Новая ссылка</button><button type="button" class="rk-btn is-line" data-act="' + (m.active ? '0' : '1') + '">' + (m.active ? 'Закрыть доступ' : 'Открыть доступ') + '</button></div>') + '</li>';
    }).join('') + '</ul>';
  }
  $('#team-list').addEventListener('click', function (e) {
    var o = e.target.closest('[data-open]'); if (o) { openCard(+o.getAttribute('data-open')); return; }
    var li = e.target.closest('li[data-mid]'); if (!li) return;
    var mid = li.getAttribute('data-mid'), b = e.target.closest('button'); if (!b) return;
    if (b.hasAttribute('data-ed')) { teamEd(li); return; }
    if (b.hasAttribute('data-ed-no')) { var fo = b.closest('form'); if (fo) fo.remove(); return; }
    if (b.hasAttribute('data-rekey')) {
      if (!b.classList.contains('is-arm')) { b.classList.add('is-arm'); b.textContent = 'Старая перестанет работать. Да?'; setTimeout(function () { if (b.isConnected) { b.classList.remove('is-arm'); b.textContent = 'Новая ссылка'; } }, 5000); return; }
      api('/rest/v1/rpc/rod_rekey', { k: KEY, mid: mid }).then(function (r) { teamInv({ name: li.getAttribute('data-name'), key: r.key }); teamLoad(); });
    } else if (b.hasAttribute('data-act')) {
      api('/rest/v1/rpc/rod_member_set', { k: KEY, mid: mid, act: b.getAttribute('data-act') === '1' }).then(teamLoad);
    }
  });
  /* хранитель поправляет имя родного и отмечает, кто он в древе (rod_member_set) */
  function teamEd(li) {
    var old = $('#team-list .rk-tm-ed'); if (old) { var was = old.closest('li') === li; old.remove(); if (was) return; }
    var mid = li.getAttribute('data-mid'), m = (TEAM || []).filter(function (x) { return String(x.id) === mid; })[0]; if (!m) return;
    var who = m.person && P[m.person] ? m.person : 0, f = d.createElement('form');
    f.className = 'rk-inv rk-tm-ed'; f.noValidate = true;
    f.innerHTML = '<label class="rk-fl"><span>Имя в кабинете</span><input type="text" name="nm" maxlength="120" autocomplete="off" value="' + esc(m.name) + '"></label>' +
      '<div class="rk-fl"><span>Кто в древе</span><div class="rk-find"><label for="ted-w">' + ic('i-find') + '</label><input id="ted-w" type="search" autocomplete="off" spellcheck="false" placeholder="Найти человека в древе" role="combobox" aria-expanded="false" aria-controls="ted-h" value="' + (who ? esc(full(P[who]) + (life(P[who]) ? ' (' + life(P[who]) + ')' : '')) : '') + '"><ul class="rk-hits" id="ted-h" role="listbox" hidden></ul></div>' +
      '<small>Если этого человека ещё нет в древе, оставьте поле пустым.</small></div>' +
      '<div class="rk-act"><button type="submit" class="rk-btn">Сохранить</button><button type="button" class="rk-btn is-line" data-ed-no>Отмена</button><span class="rk-say-err" hidden></span></div>';
    li.appendChild(f);
    var w = $('#ted-w', f), pick = who;
    hitsBox(w, $('#ted-h', f), function (id) { pick = id; w.value = full(P[id]) + (life(P[id]) ? ' (' + life(P[id]) + ')' : ''); });
    w.addEventListener('input', function () { pick = 0; });
    f.elements.nm.focus();
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var nm = f.elements.nm.value.trim(), er = $('.rk-say-err', f);
      if (nm.length < 2) { er.textContent = 'Впишите имя.'; er.hidden = false; return; }
      var body = { k: KEY, mid: mid, nm: nm };
      if (pick !== who) body.who = pick || -1;
      else if (who && !w.value.trim()) body.who = -1;
      api('/rest/v1/rpc/rod_member_set', body).then(function () { teamLoad(); })
        .catch(function (x) { er.textContent = x && /[а-яё]/i.test(x.message || '') ? x.message : 'Не сохранилось: нет связи.'; er.hidden = false; });
    });
  }
  $('#team-list').addEventListener('change', function (e) {
    var s = e.target.closest('select[data-role]'); if (!s) return;
    api('/rest/v1/rpc/rod_member_set', { k: KEY, mid: s.closest('li').getAttribute('data-mid'), rl: s.value }).then(teamLoad);
  });
  function teamTg() {
    var box = $('#team-tg');
    if (!CLAN) { box.innerHTML = ''; return; }
    box.innerHTML = '<form class="rk-inv" id="tg-f" novalidate><h2>Группа рода в Telegram</h2><p class="rk-lead">Если у семьи есть группа или чат в Telegram, вставьте ссылку на него. В беседе появится кнопка «Группа рода в Telegram».</p>' +
      '<div class="rk-tg-row"><label class="rk-sr" for="tg-u">Ссылка на группу</label><input type="url" id="tg-u" placeholder="https://t.me/…" value="' + esc(WHO.tg || '') + '" autocomplete="off"><button class="rk-btn" type="submit">Сохранить</button></div><p class="rk-say-err" id="tg-err" hidden></p></form>';
    $('#tg-f').addEventListener('submit', function (e) {
      e.preventDefault(); var er = $('#tg-err');
      api('/rest/v1/rpc/rod_tg', { k: KEY, url: $('#tg-u').value }).then(function (r) { WHO.tg = r.tg; er.textContent = r.tg ? 'Сохранено. Кнопка появилась в беседе.' : 'Ссылка убрана.'; er.hidden = false; chatHead(); })
        .catch(function (x) { er.textContent = x.message; er.hidden = false; });
    });
  }
  $('#v-rodnye').addEventListener('click', function (e) { var o = e.target.closest('#team-inv [data-open]'); if (o) openCard(+o.getAttribute('data-open')); });
  function teamKeys() {
    var a = keysGet().filter(function (x) { return x.k !== KEY; }), box = $('#team-keys');
    box.innerHTML = a.length ? '<h2>Другие кабинеты в этом браузере</h2><div class="rk-act">' + a.map(function (x) { return '<button type="button" class="rk-btn is-line" data-k="' + esc(x.k) + '">' + esc(x.t) + '</button>'; }).join('') + '</div>' : '';
  }
  $('#team-keys').addEventListener('click', function (e) { var b = e.target.closest('[data-k]'); if (b) { lsSet(CFG.key, b.getAttribute('data-k')); location.reload(); } });
  /* журнал правок: кто, когда и что поменял в древе; нажатие на имя открывает карточку */
  var LOGW = { person: 'сведения', photo_add: 'добавил(а) фото', photo_main: 'главное фото', photo_off: 'убрал(а) фото', person_add: 'новый человек', person_del: 'удалён из древа', person_back: 'возвращён в древо' };
  function logLoad() {
    if (!CANED() || ME.role !== 'keeper') { $('#team-log').innerHTML = ''; return; }
    api('/rest/v1/rpc/rod_journal', { k: KEY, lim: 60 }).then(function (L) {
      var seen = {}, NM = {};
      (L || []).forEach(function (x) { if (x[6] && !NM[x[4]]) NM[x[4]] = x[6]; });   /* имя удалённого — из записи о добавлении или удалении */
      $('#team-log').innerHTML = '<h2>Журнал правок</h2>' + (L && L.length ? '<ul class="rk-log">' + L.map(function (x) {
        var q = P[x[4]], ch = (x[5] || []).join(', '), back = x[3] === 'person_del' && x[7] && !q && !seen[x[4]];
        if (x[3] === 'person_del') seen[x[4]] = 1;
        return '<li><time datetime="' + esc(x[1]) + '">' + esc(whenFull(x[1])) + '</time><span><b>' + esc(x[2] || 'без имени') + '</b> · ' +
          (q ? '<button type="button" data-open="' + x[4] + '">' + esc(full(q)) + '</button>' : esc(x[6] || NM[x[4]] || 'человек скрыт или удалён')) + (ch ? ': ' + esc(ch) : x[3] !== 'person' ? ': ' + esc(LOGW[x[3]] || '') : '') +
          (back ? ' <button type="button" class="rk-log-back" data-back="' + x[4] + '">Вернуть в древо</button>' : '') + '</span></li>';
      }).join('') + '</ul>' : '<p class="rk-more">Правок пока не было. Когда вы или редакторы поменяете сведения или фото, здесь будет видно, кто, когда и что изменил.</p>');
    }).catch(function () { $('#team-log').innerHTML = ''; });
  }
  $('#team-log').addEventListener('click', function (e) {
    var o = e.target.closest('[data-open]'); if (o) { openCard(+o.getAttribute('data-open')); return; }
    var b = e.target.closest('[data-back]'); if (!b) return;
    var id = +b.getAttribute('data-back'); b.disabled = true; b.textContent = 'Возвращаю…';
    api('/rest/v1/rpc/rod_person_restore', { k: KEY, p: id }).then(function () { after(id, 'Возвращено в древо.'); goReload(id); })
      .catch(function (x) { b.disabled = false; b.textContent = x && /[а-яё]/i.test(x.message || '') && x.status !== 401 ? x.message : 'Нет связи, попробуйте ещё раз'; });
  });
  function teamShow() { ASKOK = ''; teamInv(); teamTg(); teamKeys(); $('#team-list').innerHTML = '<p class="rk-more">Загружаю список…</p>'; teamLoad(); statLoad(); logLoad(); }

  /* ---------- анкета при первом входе ---------- */
  var NOSELF = 'istok-rod-noself-';
  function helloFind() {
    return '<div class="rk-find" id="find-h"><label for="h-who">' + ic('i-find') + '</label><input id="h-who" type="search" autocomplete="off" spellcheck="false" placeholder="Найдите себя: имя, фамилия, год" role="combobox" aria-expanded="false" aria-controls="h-hits"><ul class="rk-hits" id="h-hits" role="listbox" hidden></ul></div>' +
      '<small>Если себя не нашли, нажмите «Пропустить»: хранитель добавит вас позже.</small>';
  }
  function hello() {
    var o = d.createElement('div'), mp = ME.person && P[ME.person], who = 0, only = WHO.agreed;   /* only: согласия уже даны в заявке, осталось найти себя */
    o.className = 'rk-gate rk-hello'; o.id = 'hello';
    o.innerHTML = '<form class="rk-gate-in" id="hello-f" novalidate><p class="rk-kind">' + esc(CLAN ? CLAN.name : 'Родовой кабинет') + '</p><h1>Здравствуйте, ' + esc(ME.name) + '!</h1>' +
      (only ? '<p>Доступ открыт. Найдите себя в древе: тогда кабинет покажет, кем вам приходится каждый человек — «ваш прадед», «ваша двоюродная тётя».</p>' + helloFind() +
        '<div class="rk-act"><button class="rk-btn" type="submit" id="h-go">Готово</button><button class="rk-btn is-line" type="button" id="h-skip">Пропустить</button></div><p class="rk-gate-err" id="h-err" hidden></p></form>' :
      '<p>Здесь общее древо рода: можно найти себя и родных, посмотреть фотографии и рассказать, что вы помните. Перед входом два коротких шага.</p>' +
      '<fieldset><legend>1. Кто вы в древе</legend>' +
      (mp ? '<p class="rk-hello-me">Хранитель отметил вас: <b>' + esc(full(mp)) + '</b>' + (life(mp) ? ', ' + esc(life(mp)) : '') + '.</p>' :
        '<div class="rk-find" id="find-h"><label for="h-who">' + ic('i-find') + '</label><input id="h-who" type="search" autocomplete="off" spellcheck="false" placeholder="Найдите себя: имя, фамилия, год" role="combobox" aria-expanded="false" aria-controls="h-hits"><ul class="rk-hits" id="h-hits" role="listbox" hidden></ul></div>' +
        '<small>Если себя не нашли, пропустите: хранитель добавит вас позже.</small>') +
      '<label class="rk-fl"><span>Кем вы приходитесь роду, своими словами</span><textarea id="h-note" rows="2" maxlength="500" placeholder="Например: правнучка Анны Васильевны Кулаковой"></textarea></label></fieldset>' +
      '<fieldset><legend>2. Договорённости</legend>' +
      '<label class="rk-check"><input type="checkbox" id="h-c1"><span>Согласен(на), чтобы хранитель кабинета хранил и показывал родным в этом кабинете сведения обо мне: имя, даты, родственные связи, фотографии и мои сообщения. Это согласие на обработку персональных данных, отозвать его можно, написав хранителю.</span></label>' +
      '<label class="rk-check"><input type="checkbox" id="h-c2"><span>Не буду пересылать свою ссылку и сведения о живых родственниках людям вне семьи.</span></label></fieldset>' +
      '<button class="rk-btn" type="submit" id="h-go" disabled>Войти в кабинет</button><p class="rk-gate-err" id="h-err" hidden></p></form>');
    d.body.appendChild(o);
    if (only) {
      hitsBox($('#h-who'), $('#h-hits'), function (id) { who = id; $('#h-who').value = full(P[id]) + (life(P[id]) ? ' (' + life(P[id]) + ')' : ''); });
      $('#h-who').addEventListener('input', function () { who = 0; });
      var skip = function () { lsSet(NOSELF + WHO.id, '1'); o.remove(); };
      $('#h-skip').addEventListener('click', skip);
      $('#hello-f').addEventListener('submit', function (e) {
        e.preventDefault();
        if (!who) { skip(); return; }
        api('/rest/v1/rpc/rod_agree', { k: KEY, who: who }).then(function (r) { if (r.person) location.reload(); else skip(); })
          .catch(function (x) { var er = $('#h-err'); er.textContent = 'Не получилось сохранить: ' + x.message + '. Попробуйте ещё раз.'; er.hidden = false; });
      });
      return;
    }
    if (!mp) {
      hitsBox($('#h-who'), $('#h-hits'), function (id) { who = id; $('#h-who').value = full(P[id]) + (life(P[id]) ? ' (' + life(P[id]) + ')' : ''); });
      $('#h-who').addEventListener('input', function () { who = 0; });
    }
    var chk = function () { $('#h-go').disabled = !($('#h-c1').checked && $('#h-c2').checked); };
    $('#h-c1').addEventListener('change', chk); $('#h-c2').addEventListener('change', chk);
    $('#hello-f').addEventListener('submit', function (e) {
      e.preventDefault(); if ($('#h-go').disabled) return;
      api('/rest/v1/rpc/rod_agree', { k: KEY, who: who || null, about: $('#h-note').value }).then(function (r) {
        WHO.agreed = true;
        if (r.person && r.person !== ME.person) { location.reload(); return; }   /* отметился в древе — пересчитать родство */
        o.remove();
      }).catch(function (x) { var er = $('#h-err'); er.textContent = 'Не получилось сохранить: ' + x.message + '. Попробуйте ещё раз.'; er.hidden = false; });
    });
  }

  /* ---------- виды и адрес ---------- */
  /* Кнопка «Назад» в телефоне: каждый новый адрес — шаг истории, открытая карточка и панель фильтров — отдельный шаг,
     поэтому «Назад» сначала закрывает их, потом возвращает к прошлому виду, и только потом уводит со страницы. */
  var NOPUSH = true, SKIPPOP = 0, HASH = '', TREECAM = null, START = 0;
  function layerOn(kind, id) {
    var st = { l: kind, id: id || 0 };
    if (history.state && history.state.l) history.replaceState(st, '', location.href); else history.pushState(st, '', location.href);
  }
  function layerOff(nav) {
    if (!history.state || !history.state.l) return;
    if (nav) history.replaceState(null, '', location.href); else { SKIPPOP++; history.back(); }
  }
  W.addEventListener('popstate', function (e) {
    if (/(?:^#|&)k=[A-Za-z0-9_-]{20,}/.test(location.hash)) { location.reload(); return; }   /* открыли другую личную ссылку в этой вкладке */
    if (SKIPPOP) { SKIPPOP--; return; }
    if (!ME) return;
    var st = e.state || {}, z = $('.rk-zoom'); if (z) z.click();
    if (location.hash !== HASH) { NOPUSH = true; closeCard(true, true); fpOpen(false, true); route(true); NOPUSH = false; }
    if (st.l === 'card' && P[st.id]) openCard(st.id, true); else closeCard(false, true);
    if (st.l !== 'fp') fpOpen(false, true);
  });
  function treeCam(ms) {   /* участник видит себя крупно, хранитель — родоначальника и ближние колена целиком */
    var n = NK[String(focus)];
    if (n && !ALL && focus === ME.person) fly({ x: n.tx, y: n.ty + CH / 2, s: VW <= 760 ? .72 : .85 }, ms);
    else fitAll(ms, VW <= 760 ? .55 : .5);
  }
  function setView(v, quiet) {
    var was = app.getAttribute('data-view');
    if (was === 'drevo' && v !== 'drevo' && mode === 'tree') TREECAM = { f: focus, all: ALL, x: cam.x, y: cam.y, s: cam.s };
    if (was === 'drevo' && v !== 'drevo' && mode === 'lenta') LCAM = { x: cam.x, y: cam.y, s: cam.s };
    app.setAttribute('data-view', v);
    $$('.rk-tabs [data-view]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-view') === v)); });
    $('#v-cv').hidden = !(v === 'drevo' || v === 'krug');
    $('#v-spisok').hidden = v !== 'spisok';
    $('#v-rodstvo').hidden = v !== 'rodstvo';
    $('#v-beseda').hidden = v !== 'beseda';
    $('#v-rodnye').hidden = v !== 'rodnye';
    $('#kr-bar').hidden = v !== 'krug';
    $('#to-me').hidden = !ME.person;
    tip.hidden = true;
    if (v === 'drevo' || v === 'krug') { resize(); }
    if (quiet) return;
    if (v === 'drevo' && lentaOn() && !(BRV && BRV.k === focus)) { PATH = null; BRV = null; layoutLenta(); lentaCam(0); }
    else if (v === 'drevo') {
      PATH = BRV && BRV.k === focus ? PATH : null; layoutTree(); NODES.forEach(function (n) { n.x = n.tx; n.y = n.ty; });
      /* вернулись на вкладку — древо там же, где его оставили */
      if (was !== 'drevo' && TREECAM && TREECAM.f === focus && TREECAM.all === ALL) { anim = null; cam.x = TREECAM.x; cam.y = TREECAM.y; cam.s = TREECAM.s; cam.o = side(); kick(); }
      else treeCam(was === 'drevo' ? 600 : 0);
    }
    else if (v === 'krug') { if (!krRoot) krRoot = CLAN ? CLAN.root : (chips()[0] || {}).id || focus; layoutKrug(); fitAll(); }
    else if (v === 'spisok') { listRun(); }
    else if (v === 'rodstvo') { brPaint(); if (!KA) KA = ME.person || focus; if (!KB) KB = sel && sel !== KA ? sel : 0; kinRun(); if (!KB && !BRGO) setTimeout(function () { $('#kb').focus(); }, 50); BRGO = false; }
    else if (v === 'beseda') { chatHead(); chatPaint(true); chatTick(); if (fine.matches) setTimeout(function () { $('#say-t').focus(); }, 50); }
    else if (v === 'rodnye') { teamShow(); }
    hash();
  }
  $('.rk-tabs').addEventListener('click', function (e) { var b = e.target.closest('[data-view]'); if (b) setView(b.getAttribute('data-view')); });
  function hash() {
    var v = app.getAttribute('data-view'), h = '#' + v;
    if (v === 'drevo') h += mode === 'path' && PATH ? '/put/' + PATH[0] + '/' + PATH[PATH.length - 1] : mode === 'lenta' ? '/vse' : '/' + focus;
    else if (v === 'krug') h += '/' + krMode + '/' + krRoot;
    else if (v === 'rodstvo' && KA && KB) h += '/' + KA + '/' + KB;
    HASH = h;
    if (location.hash !== h) { if (NOPUSH) history.replaceState(history.state, '', h); else history.pushState(null, '', h); }
  }
  function route(fromPop) {
    var m = location.hash.slice(1).split('/'), v = m[0];
    if (v === 'krug' && P[+m[2]]) { krMode = m[1] === 'up' ? 'up' : m[1] === 'down' ? 'down' : 'star'; krRoot = +m[2]; setView('krug'); return; }
    if (v === 'rodstvo') { KA = P[+m[1]] ? +m[1] : 0; KB = P[+m[2]] ? +m[2] : 0; setView('rodstvo'); return; }
    if (v === 'spisok') { setView('spisok'); return; }
    if (v === 'beseda' && WHO && WHO.chat) { setView('beseda'); return; }
    if (v === 'rodnye' && ME.role === 'keeper') { setView('rodnye'); return; }
    if (v === 'drevo' && m[1] === 'put' && P[+m[2]] && P[+m[3]]) { var r = rel(+m[2], +m[3]); if (r) { focus = +m[2]; setView('drevo', true); showPath(r.path); return; } }
    if (v === 'drevo' && m[1] === 'vse' && CLAN) { TV = 'lenta'; setView('drevo'); if (P[+m[2]]) lentaGo(+m[2], 0); return; }
    if (v === 'drevo' && P[+m[1]]) {
      focus = +m[1];
      if (fromPop && CLAN) TV = 'tree';   /* «назад» на древо вокруг человека */
      else if (lentaOn()) { setView('drevo'); lentaGo(focus, 0); return; }   /* старая ссылка на человека: лента сразу на нём */
    }
    setView('drevo');
  }

  /* ---------- кнопки холста, тема, клавиши ---------- */
  $('.rk-tools').addEventListener('click', function (e) {
    var b = e.target.closest('[data-cv]'); if (!b) return;
    var a = b.getAttribute('data-cv');
    if (a === 'in') zoom(1.3); else if (a === 'out') zoom(1 / 1.3); else if (a === 'fit') fitAll();
    else if (a === 'full') { if (d.fullscreenElement) d.exitFullscreen(); else if (app.requestFullscreen) app.requestFullscreen().catch(function () {}); }
  });
  $('#to-me').addEventListener('click', function () {
    if (app.getAttribute('data-view') !== 'krug') { focusOn(ME.person); return; }
    /* в круге потомков, где вы есть, — к своему месту; иначе круг ваших предков */
    var kn = krMode !== 'up' && KR && KR.nodes.filter(function (n) { return n.id === ME.person; })[0];
    if (kn) { openCard(ME.person); var m = (kn.a0 + kn.a1) / 2, r = (kn.r0 + kn.r1) / 2; fly({ x: Math.cos(m) * r, y: Math.sin(m) * r, s: Math.max(cam.s, .9) }, 700); }
    else { krMode = 'up'; reroot(ME.person); }
  });
  $('#to-rodnye').addEventListener('click', function () { setView('rodnye'); });
  $('#home').addEventListener('click', function (e) {
    e.preventDefault(); if (!ME) return;
    closeCard(true); ALL = false; exU = {}; exD = {}; TREECAM = null; LCAM = null; BRV = null; focus = START; setView('drevo');
  });
  if (!app.requestFullscreen) $('[data-cv="full"]').hidden = true;   /* iPhone не умеет «во весь экран» для страницы */
  function theme(on) { d.body.classList.toggle('is-light', on); T = on ? TONE.light : TONE.dark; d.querySelector('meta[name="theme-color"]').content = on ? TONE.light.bg : TONE.dark.bg; legend(); kick(); }
  $('#theme').addEventListener('click', function () { var on = !d.body.classList.contains('is-light'); lsSet(CFG.light, on ? '1' : '0'); theme(on); });
  d.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !$('.rk-zoom') && !card.hidden && (!/INPUT|TEXTAREA|SELECT/.test((d.activeElement || {}).tagName) || (d.activeElement.id === 'q' && $('#q-hits').hidden))) closeCard();
    if (e.key === '/' && !/INPUT|TEXTAREA/.test((d.activeElement || {}).tagName)) { e.preventDefault(); $('#q').focus(); }
  });
  W.addEventListener('resize', function () { if (!$('#v-cv').hidden) resize(); if (app.getAttribute('data-view') === 'spisok') { if ((W.innerWidth <= 760 ? 78 : 58) !== RH2) listRun(); else listPaint(); } });

  /* ---------- открытая страница: заявка на вход ----------
     Без ключа видно только название рода, сколько в нём людей и форма заявки. Заявка создаёт закрытого участника, его ключ сразу
     остаётся в этом браузере: когда хранитель нажмёт «Пустить», та же страница откроет древо сама. */
  var PUB = null, ASKR = (location.search.match(/[?&]r=([a-z0-9-]+)/) || location.pathname.match(/\/rod\/([a-z0-9-]+)\/?$/) || [])[1] || null, YM = 114898583, POLL = 0;
  /* Яндекс Метрика — только здесь, на странице без ключа: без Вебвизора и карты кликов; в кабинете с древом её нет */
  function ymLoad() {
    if (W.ym) return;
    W.ym = function () { (W.ym.a = W.ym.a || []).push(arguments); }; W.ym.l = +new Date();
    var s = d.createElement('script'); s.async = true; s.src = 'https://mc.yandex.ru/metrika/tag.js?id=' + YM; d.head.appendChild(s);
    W.ym(YM, 'init', { clickmap: false, webvisor: false, trackLinks: false, accurateTrackBounce: true });
  }
  /* переходы: откуда пришёл (?ot=vk, tg, wa, ok) и случайная метка браузера; считаем только на istokfamily.com */
  var SRC = (function () { var m = location.search.match(/[?&](?:ot|utm_source)=([A-Za-z0-9_-]{1,24})/), s = m ? m[1].toLowerCase() : lsGet('istok-rod-src'); if (m) lsSet('istok-rod-src', s); return s || null; })();
  function vid() {
    if (!/(^|\.)istokfamily\.com$/.test(location.hostname)) return null;
    var v = lsGet('istok-rod-vid');
    if (!v) { var a = new Uint8Array(12); (W.crypto || W.msCrypto).getRandomValues(a); v = Array.prototype.map.call(a, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); lsSet('istok-rod-vid', v); }
    return v;
  }
  function ymMark(what) { if (W.ym) W.ym(YM, 'params', { rod: what }); }
  function fam() { return PUB ? PUB.name.replace(/^Род\s+/i, '') : ''; }
  /* родоначальник: «Андрей?» в древе — имя под вопросом (ранние колена не подтверждены документами) */
  function rootName() { return PUB && PUB.root ? PUB.root.replace(/\?/g, '').replace(/\s+/g, ' ').trim() : ''; }
  function rootGuess() { return !!(PUB && PUB.root && /\?/.test(PUB.root)); }
  function landing(why) {
    ymLoad();
    api('/rest/v1/rpc/rod_pub', { r: ASKR, s: SRC, v: vid() }, 20000).then(function (p) {
      PUB = p && p.open ? p : null;
      gate(why);
      if (!PUB) { $('#gate-link').open = true; return; }
      var n = PUB.n, g = PUB.gen;
      $('#gate-h').textContent = PUB.name;
      $('#gate-lead').innerHTML = '<p>Общее древо для представителей и потомков рода ' + esc(fam()) + ': ' + num(n) + ' ' + plural(n, 'человек', 'человека', 'человек') + (g ? ' в ' + g + ' ' + plural(g, 'поколении', 'поколениях', 'поколениях') : '') + '.' +
        (PUB.root ? ' Родоначальник — ' + (rootGuess() ? 'предположительно ' : '') + esc(rootName()) + (PUB.y0 ? ', самая ранняя дата в древе — ' + PUB.y0 + ' год' : '') + '.' : '') + (PUB.keeper ? ' Древо ведёт ' + esc(PUB.keeper) + '.' : '') + '</p>' +
        gatePic() +
        '<p>Кабинет закрытый: в нём есть живые родные. Чтобы войти, оставьте заявку. Хранитель проверит, кем вы приходитесь роду, и откроет доступ.</p>';
      savedBlock(); askForm(); faq();
    }).catch(function () {
      ymMark('offline'); gate(why); $('#gate-link').open = true; savedBlock();
      $('#gate-body').innerHTML = '<div class="rk-gate-why is-err"><p>Сервер кабинета сейчас не отвечает. Обновите страницу через пару минут. Если не поможет, попробуйте другой интернет: мобильный вместо Wi-Fi или наоборот.</p><button type="button" class="rk-btn is-line" id="gate-retry">Обновить страницу</button></div>';
      $('#gate-retry').addEventListener('click', function () { location.reload(); });
    });
  }
  /* схема древа рода на странице заявки: без имён, только родоначальник; живые — огоньки (та же картинка, что в посте) */
  function gatePic() {
    var src = PUB && CLANS[PUB.slug] && CLANS[PUB.slug].pic; if (!src) return '';
    return '<figure class="rk-gate-pic"><img src="' + src + '" width="1040" height="1040" decoding="async" alt="Схема древа рода: в центре родоначальник, вокруг потомки по годам рождения, живые отмечены огоньками">' +
      '<figcaption><b>Так выглядит древо рода.</b> В центре ' + esc(rootName() || 'родоначальник') + ', чем дальше от центра, тем позже родился человек. Огоньки — родные, которые живы сегодня.</figcaption></figure>' +
      '<ul class="rk-gate-feat"><li>Всё древо рода с фотографиями: можно приближать, искать по имени и году.</li><li>Кем вам приходится любой человек: словом и путём по древу.</li><li>Беседа рода и воспоминания о предках.</li></ul>';
  }
  function askForm() {
    var F = fam();
    $('#gate-body').innerHTML = '<form class="rk-ask" id="ask-f" novalidate><h2>Заявка на вход</h2>' +
      '<label class="rk-fl"><span>Как вас зовут</span><input type="text" id="a-name" maxlength="120" autocomplete="name" placeholder="Имя и фамилия"><small>Если меняли фамилию, напишите и прежнюю.</small></label>' +
      '<label class="rk-fl"><span>Через кого вы из ' + esc(F || 'рода') + '</span><textarea id="a-who" rows="3" maxlength="500" placeholder="Например: моя бабушка по маме — Мария Ивановна ' + esc(F ? F.replace(/ых$/, 'а').replace(/их$/, 'а') : '') + '"></textarea>' +
        '<small>Хватит пары строк: кто из ваших родителей, бабушек или дедушек из этого рода. Если вы муж или жена человека из рода, так и напишите.</small></label>' +
      '<label class="rk-fl"><span>Как с вами связаться</span><input type="text" id="a-cont" maxlength="200" autocomplete="tel" placeholder="Телефон или Telegram"><small>Необязательно. Увидит только хранитель, если нужно будет что-то уточнить.</small></label>' +
      '<div class="rk-hp" aria-hidden="true"><label>Не заполняйте это поле <input type="text" id="a-hp" tabindex="-1" autocomplete="off"></label></div>' +
      '<fieldset><legend class="rk-sr">Договорённости</legend>' +
      '<label class="rk-check"><input type="checkbox" id="a-c1"><span>Согласен(на), чтобы хранитель кабинета хранил сведения из этой заявки, а после проверки показывал родным в кабинете сведения обо мне: имя, даты, родственные связи, фотографии и мои сообщения. Это согласие на обработку персональных данных, отозвать его можно, написав хранителю.</span></label>' +
      '<label class="rk-check"><input type="checkbox" id="a-c2"><span>Не буду пересылать свою ссылку и сведения о живых родственниках людям вне семьи.</span></label></fieldset>' +
      '<button class="rk-btn" type="submit" id="a-go">Отправить заявку</button><p class="rk-gate-err" id="a-err" role="alert" hidden></p></form>';
    /* воронка заявки: начали заполнять, нажали «Отправить», ошибка отправки — один раз за открытие страницы (rod_mark) */
    var MK = {}, mk = function (k) { if (MK[k] || !PUB) return; MK[k] = 1; ymMark('ask_' + k); api('/rest/v1/rpc/rod_mark', { r: PUB.slug, k: k }, 15000).catch(function () {}); };
    $('#ask-f').addEventListener('input', function () { $('#a-err').hidden = true; mk('form'); });
    $('#ask-f').addEventListener('change', function () { mk('form'); });
    $('#ask-f').addEventListener('submit', function (e) {
      e.preventDefault(); mk('form'); mk('try');
      var nm = $('#a-name').value.trim(), who = $('#a-who').value.trim(), er = $('#a-err'), go = $('#a-go');
      var bad = function (t, el) { er.textContent = t; er.hidden = false; if (el) el.focus(); };
      if (!nm) return bad('Напишите, как вас зовут.', $('#a-name'));
      if (who.length < 3) return bad('Напишите, через кого вы из рода.', $('#a-who'));
      if (!$('#a-c1').checked || !$('#a-c2').checked) return bad('Отметьте обе галочки: без них войти в кабинет нельзя.', $('#a-c1').checked ? $('#a-c2') : $('#a-c1'));
      go.disabled = true; go.textContent = 'Отправляю…';
      api('/rest/v1/rpc/rod_ask', { r: PUB.slug, nm: nm, who: who, cont: $('#a-cont').value, ok: true, hp: $('#a-hp').value, s: SRC }, 30000).then(function (r) {
        KEY = r.key; lsSet(CFG.key, KEY); keysPut(KEY, 'Заявка: ' + nm + ' (ждёт проверки)', PUB.slug); ymMark('ask');
        pending({ state: 'pending', name: nm, asked: new Date().toISOString(), clan: PUB.name }, true);
      }).catch(function (x) {
        go.disabled = false; go.textContent = 'Отправить заявку'; mk('fail');
        bad(x.name === 'AbortError' || x instanceof TypeError ? 'Не получилось отправить: нет связи с сервером. Проверьте интернет и нажмите ещё раз.' : 'Не получилось отправить: ' + x.message + '.');
      });
    });
  }
  function pending(st, fresh) {
    gate();
    var t = st.asked ? new Date(st.asked) : null, dn = t ? dayName(t) : '';
    $('#gate-kind').textContent = st.clan || 'Родовой кабинет';
    $('#gate-h').textContent = fresh ? 'Заявка отправлена' : 'Заявка ждёт проверки';
    $('#gate-lead').innerHTML = '<p>' + esc(st.name) + ', хранитель проверит заявку и откроет доступ. Тогда древо откроется на этой странице само: зайдите на неё ещё раз с этого же телефона или компьютера.</p>' +
      (t ? '<p class="rk-gate-when">Заявка отправлена ' + (dn === 'Сегодня' ? 'сегодня' : dn === 'Вчера' ? 'вчера' : esc(dn)) + ' в ' + hm(t) + '.</p>' : '');
    $('#gate-why').hidden = true; $('#gate-link').hidden = false; $('#gate-link').open = false; $('#gate-faq').innerHTML = '';
    keysPut(KEY, 'Заявка: ' + st.name + ' (ждёт проверки)'); savedBlock();
    var link = location.origin + location.pathname + '#k=' + KEY;
    $('#gate-body').innerHTML = '<div class="rk-keep"><h2>Ваша личная ссылка</h2><p>Сохраните её, например, отправьте себе в «Избранное» в Telegram. По ней вы войдёте с любого телефона или компьютера, когда доступ откроют. Никому её не пересылайте: по ней кабинет откроется любому.</p>' +
      '<label class="rk-sr" for="keep-l">Личная ссылка</label><input type="text" readonly id="keep-l" value="' + esc(link) + '">' +
      '<div class="rk-act"><button type="button" class="rk-btn" id="keep-copy">Скопировать ссылку</button><button type="button" class="rk-btn is-line" id="keep-check">Проверить, открыт ли доступ</button></div><p class="rk-gate-note" id="keep-st" role="status"></p></div>';
    $('#keep-l').addEventListener('focus', function (e) { e.target.select(); });
    $('#keep-copy').addEventListener('click', function (e) {
      var b = e.currentTarget, done = function () { b.textContent = 'Скопировано'; setTimeout(function () { b.textContent = 'Скопировать ссылку'; }, 1800); };
      var fb = function () { var f = $('#keep-l'); f.focus(); f.select(); try { if (d.execCommand('copy')) done(); } catch (x) { /* выделено — можно скопировать вручную */ } };
      if (navigator.clipboard && W.isSecureContext) navigator.clipboard.writeText(link).then(done, fb); else fb();
    });
    var check = function (byHand) {
      api('/rest/v1/rpc/rod_state', { k: KEY }, 20000).then(function (s) {
        if (s.state === 'open') { clearInterval(POLL); $('#keep-st').textContent = 'Доступ открыт! Открываю древо…'; location.reload(); return; }
        if (s.state === 'declined' || s.state === 'none' || s.state === 'closed') { clearInterval(POLL); lsSet(CFG.key, null); keysDrop(KEY); KEY = ''; $('#gate-link').hidden = false; landing(deniedWhy(s.state)); return; }
        if (byHand) $('#keep-st').textContent = 'Пока не открыт. Страница проверяет сама каждую минуту, можно просто оставить её открытой.';
      }).catch(function () { if (byHand) $('#keep-st').textContent = 'Нет связи с сервером. Проверьте интернет и попробуйте ещё раз.'; });
    };
    $('#keep-check').addEventListener('click', function () { check(true); });
    clearInterval(POLL); POLL = setInterval(function () { if (!d.hidden) check(false); }, 60000);
    W.scrollTo(0, 0); $('#gate').scrollTop = 0;
  }
  /* новая личная ссылка открылась в той же вкладке (меняется только #k=…): перезапустить страницу с новым ключом */
  W.addEventListener('hashchange', function () { if (/(?:^#|&)k=[A-Za-z0-9_-]{20,}/.test(location.hash)) location.reload(); });
  $('#gate-saved').addEventListener('click', function (e) {
    var b = e.target.closest('[data-k]'); if (!b) return;
    clearInterval(POLL); lsSet(CFG.key, b.getAttribute('data-k')); location.reload();
  });
  /* ---------- другие роды в этом браузере: переключатель в шапке и «Открыть у …» в карточке ---------- */
  var ALSO = {};   /* человек → роды, где он тоже есть и куда в этом браузере уже входили */
  function clansHere() { return keysGet().filter(function (x) { return !/^Заявка:/.test(x.t); }); }
  /* адрес кабинета рода: на сайте /rod/<slug>/, в предпросмотре ?r=<slug> */
  function clanUrl(s) {
    var path = location.pathname, q = location.search.replace(/([?&])r=[a-z0-9-]+&?/, '$1').replace(/[?&]$/, ''), re = /\/rod(\/[a-z0-9-]+)?\/?$/;
    if (re.test(path)) path = path.replace(re, '/rod/' + (s ? s + '/' : ''));
    else if (s) q += (q ? '&' : '?') + 'r=' + s;
    return path + q;
  }
  function clanGo(x, id, say) {
    lsSet(CFG.key, x.k); if (id) after(id, say);
    var u = clanUrl(x.s), h = id ? '#drevo/' + id : '';
    if (u === location.pathname + location.search) { history.replaceState(null, '', u + h); location.reload(); }
    else location.href = u + h;
  }
  function clanBar() {
    var a = clansHere(), on = a.length > 1;
    $('#clan-btn').hidden = $('#clan-ico').hidden = !on;
    $('#brand-w').classList.toggle('has-clan', on); app.classList.toggle('has-clans', on);
    if (on) $('#clan-name').textContent = CLAN ? CLAN.name : 'Весь архив';
  }
  function clanMenu(on) {
    var m = $('#clan-menu'), a = clansHere();
    if (on) {
      m.innerHTML = '<p>Роды, в которые вы входили в этом браузере</p>' + a.map(function (x, i) {
        var t = x.t.split(' — '), cur = x.k === KEY;
        return '<button type="button" role="menuitemradio" aria-checked="' + cur + '" data-i="' + i + '">' + ic('i-check') + '<b>' + esc(t[0]) + '</b>' + (t[1] ? '<span>' + esc(t[1]) + '</span>' : '') + '</button>';
      }).join('');
      m.hidden = false;
      var f = $('[aria-checked="true"]', m) || $('button', m); if (f) f.focus();
    } else m.hidden = true;
    $('#clan-btn').setAttribute('aria-expanded', on ? 'true' : 'false'); $('#clan-ico').setAttribute('aria-expanded', on ? 'true' : 'false');
  }
  ['#clan-btn', '#clan-ico'].forEach(function (s) { $(s).addEventListener('click', function (e) { e.stopPropagation(); clanMenu($('#clan-menu').hidden); }); });
  $('#clan-menu').addEventListener('click', function (e) {
    var b = e.target.closest('[data-i]'); if (!b) return;
    var x = clansHere()[+b.getAttribute('data-i')];
    if (!x || x.k === KEY) { clanMenu(false); return; }
    var sp = b.querySelector('span'); if (sp) sp.textContent = 'Открываю…';
    clanGo(x);
  });
  $('#clan-menu').addEventListener('keydown', function (e) {
    var bs = Array.prototype.slice.call(this.querySelectorAll('button')), i = bs.indexOf(d.activeElement);
    if (e.key === 'Escape') { clanMenu(false); $(VW <= 760 ? '#clan-ico' : '#clan-btn').focus(); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); bs[(i + (e.key === 'ArrowDown' ? 1 : bs.length - 1)) % bs.length].focus(); }
  });
  d.addEventListener('click', function (e) { if (!$('#clan-menu').hidden && !e.target.closest('#clan-menu')) clanMenu(false); });
  /* люди этого рода, которые есть и в другом роду с ключом в этом браузере */
  function alsoLoad() {
    var mine = CLAN ? slugOf(CLAN.id) : null, other = clansHere().filter(function (x) { return x.s && x.s !== mine; });
    if (!CLAN || !other.length) return;
    api('/rest/v1/rpc/rod_also', { k: KEY }, 20000).then(function (r) {
      (r || []).forEach(function (a) {
        var x = other.filter(function (o) { return o.s === a[1]; })[0]; if (!x) return;
        (ALSO[a[0]] || (ALSO[a[0]] = [])).push({ x: x, name: a[2] });
      });
    }).catch(function () {});
  }
  function deniedWhy(st) {
    return st === 'declined' ? 'Хранитель не подтвердил вашу заявку. Если это ошибка, оставьте новую и подробнее напишите, через кого вы из рода.' :
      st === 'closed' ? 'Доступ по этой ссылке закрыт. Если это ошибка, напишите хранителю.' : 'Эта ссылка больше не действует. Откройте новую ссылку или оставьте заявку.';
  }
  function faq() {
    var F = fam(), kp = PUB && PUB.keeper ? PUB.keeper : 'хранитель';
    var Q = [
      ['Что это за кабинет?', 'Закрытый семейный сайт: общее древо рода' + (F ? ' ' + F : '') + '. В нём можно найти себя и родных, узнать, кем вам приходится любой человек в древе, посмотреть фотографии, написать воспоминания и поговорить с родными в беседе. Древо ведёт ' + kp + '.'],
      ['Кто может войти?', 'Представители и потомки рода' + (F ? ' ' + F : '') + ', а также их мужья и жёны. У каждого свой вход: одна заявка — один человек.'],
      ['Это платно?', 'Нет, для родных кабинет бесплатный.'],
      ['Как я войду после заявки?', 'Хранитель проверит заявку и откроет доступ. После этого откройте эту страницу на том же телефоне или компьютере, где оставляли заявку, и древо откроется само. Паролей нет. На другом устройстве войдёте по личной ссылке: её покажем сразу после заявки.'],
      ['Кто увидит сведения обо мне и моих близких?', 'Только родные, которым хранитель открыл доступ. Поисковики эту страницу не показывают, а без личного доступа видна только эта страница с заявкой.'],
      ['Нашёл ошибку или хочу дополнить древо', 'У каждого человека в древе есть «Воспоминания и обсуждение»: напишите туда, что знаете или что нужно поправить, хранитель увидит. Общие разговоры — в беседе рода.'],
      ['Как убрать сведения о себе?', 'Напишите хранителю в беседе рода: он скроет сведения о вас или исправит их. Так же можно отозвать согласие на обработку данных.'],
      ['Страница не открывается или древо не грузится', 'Обновите страницу. Если не помогло, попробуйте другой интернет: мобильный вместо Wi-Fi или наоборот. Если ссылка открылась внутри Telegram, ВКонтакте или Одноклассников, откройте её в обычном браузере: Chrome, Safari или Яндекс Браузере.']
    ];
    $('#gate-faq').innerHTML = '<section class="rk-faq" aria-labelledby="faq-h"><h2 id="faq-h">Частые вопросы</h2>' + Q.map(function (q) { return '<details><summary>' + esc(q[0]) + '</summary><p>' + esc(q[1]) + '</p></details>'; }).join('') + '</section>';
  }

  /* ---------- запуск ---------- */
  function gate(why) {
    $('#load').hidden = true; $('#gate').hidden = false; app.hidden = true;
    var w = $('#gate-why'); w.hidden = !why; if (why) w.textContent = why;
  }
  /* ссылку открыли в другом браузере (например, внутри Telegram): её можно вставить вручную */
  $('#gate-f').addEventListener('submit', function (e) {
    e.preventDefault();
    var v = $('#gate-in').value.trim(), m = v.match(/(?:^|[#&?]|\b)k=([A-Za-z0-9_-]{20,})/) || v.match(/^([A-Za-z0-9_-]{20,})$/);
    if (!m) { $('#gate-err').hidden = false; $('#gate-in').focus(); return; }
    history.replaceState(null, '', location.pathname + location.search + '#k=' + m[1]); location.reload();
  });
  $('#gate-in').addEventListener('input', function () { $('#gate-err').hidden = true; });
  function boot() {
    theme(lsGet(CFG.light) !== '0');
    KEY = pickKey(getKey());
    if (!KEY) { landing(); return; }
    var slow = setTimeout(function () { var p = $('#load p'); if (p) p.textContent = 'Открываю древо… При медленном интернете это может занять до минуты.'; }, 7000);
    var whoP = api('/rest/v1/rpc/rod_whoami', { k: KEY }).then(function (w) { WHO = w; }).catch(function () { WHO = null; });
    api('/rest/v1/rpc/rod_data', { k: KEY }, 90000).then(function (j) {
      clearTimeout(slow);
      build(j);
      /* старая запись без адреса рода: ключ оказался от другого рода — запомнить его род и показать заявку этого */
      var cs = CLAN ? slugOf(CLAN.id) : null;
      if (ASKR && !HASHKEY && cs && cs !== ASKR) { keysPut(KEY, CLAN.name + ' — ' + ME.name, cs); var o = new Error('other'); o.other = true; throw o; }
      api('/rest/v1/rpc/rod_seen', { k: KEY }).catch(function () {});
      var ids = Object.keys(DOCS).map(Number);
      return (ids.length ? api('/functions/v1/rod-foto', { k: KEY, ids: ids }).then(function (r) { URLS = r.urls || {}; }).catch(function () { URLS = {}; }) : Promise.resolve())
        .then(function () { return whoP; })
        .then(function () { return d.fonts && d.fonts.ready ? Promise.race([d.fonts.ready, new Promise(function (r) { setTimeout(r, 1500); })]) : null; });
    }).then(function () {
      $('#me-name').textContent = ME.name;
      keysPut(KEY, (CLAN ? CLAN.name : 'Весь архив') + ' — ' + ME.name + ', ' + ({ keeper: 'хранитель', editor: 'редактор', member: 'участник', guest: 'гость' }[ME.role] || ''), CLAN ? slugOf(CLAN.id) : null);
      $('#me-role').textContent = { keeper: 'хранитель', editor: 'редактор', member: 'участник', guest: 'гость' }[ME.role] || '';
      var myP = ME.person && P[ME.person] ? ME.person : 0;
      START = focus = myP && ME.role !== 'keeper' ? myP : CLAN ? CLAN.root : myP || IDS[0];
      if (W.innerWidth <= 760) $('#q').placeholder = 'Найти человека';
      clanBar(); alsoLoad();
      if (CLAN) { $('.rk-brand span').textContent = CLAN.name.charAt(0).toLowerCase() + CLAN.name.slice(1); d.title = CLAN.name + ' — родовой кабинет'; app.classList.add('is-clan'); }
      hitsBox($('#q'), $('#q-hits'), function (id) {
        var v = app.getAttribute('data-view');
        $('#q').value = '';
        if (v === 'krug') { var kn = KR && KR.nodes.filter(function (n) { return n.id === id; })[0]; if (kn || id === krRoot) { openCard(id); if (kn) { var m = (kn.a0 + kn.a1) / 2, r = (kn.r0 + kn.r1) / 2; fly({ x: Math.cos(m) * r, y: Math.sin(m) * r, s: Math.max(cam.s, .9) }, 700); } } else { reroot(id); openCard(id); } }
        else if (v === 'drevo') { focusOn(id); openCard(id); }
        else if (v === 'rodstvo') { KB = id; kinRun(); }
        else { openCard(id); listScrollTo(id); }
      });
      listInit(); kinInit();
      if (WHO && WHO.chat) $('.rk-tabs [data-view="beseda"]').hidden = false;
      if (ME.role === 'keeper') {
        $('#to-rodnye').hidden = false; setAsks(WHO && WHO.asks || 0);
        /* новые заявки: раз в минуту, пока кабинет открыт */
        setInterval(function () {
          if (d.hidden) return;
          api('/rest/v1/rpc/rod_whoami', { k: KEY }).then(function (w) {
            var was = WHO.asks || 0; WHO.asks = w.asks || 0; setAsks(WHO.asks);
            if (WHO.asks !== was && app.getAttribute('data-view') === 'rodnye') { teamLoad(); statLoad(); }
          }).catch(function () {});
        }, 60000);
      }
      $('#load').hidden = true;
      route(); NOPUSH = false; afterShow();
      if (WHO && WHO.chat) setTimeout(chatTick, 1200);
      if (WHO && ME.role !== 'keeper' && (!WHO.agreed || (!ME.person && !lsGet(NOSELF + WHO.id)))) hello();
    }).catch(function (e) {
      clearTimeout(slow);
      if (e && e.other) { KEY = ''; landing(); return; }
      if (e.code === '28000' || e.status === 401 || e.status === 403) {
        /* ключ не пускает: заявка ждёт проверки, отклонена или доступ закрыт */
        api('/rest/v1/rpc/rod_state', { k: KEY }, 20000).then(function (s) {
          if (s.state === 'pending') { pending(s); return; }
          lsSet(CFG.key, null); keysDrop(KEY); KEY = ''; landing(deniedWhy(s.state));
        }).catch(function () { lsSet(CFG.key, null); KEY = ''; landing(deniedWhy('none')); });
      }
      else {
        if (W.console) console.error(e);
        var L = $('#load'); L.classList.add('is-err');
        L.innerHTML = '<div class="rk-gate-in"><h1>Древо не загрузилось</h1><p>Не получилось связаться с сервером кабинета. Проверьте интернет и попробуйте ещё раз. Если не выйдет и через несколько минут, напишите хранителю.</p><button type="button" class="rk-btn" id="retry">Попробовать ещё раз</button></div>';
        $('#retry').addEventListener('click', function () { location.reload(); });
      }
    });
  }
  boot();
})();
