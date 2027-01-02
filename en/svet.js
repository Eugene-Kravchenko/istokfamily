/* =====================================================================
   «Исток» · мир «Свет над архивом» — общий скрипт главной и открытки.
   Без библиотек. Всё содержимое видно и без скрипта; скрипт добавляет
   лампу над столом документов, лупу расшифровки, веер поколений, книгу,
   просмотр с увеличением и пояснениями, конверт с сертификатом, заявку
   и заказ через Telegram.
   ===================================================================== */
(function () {
  'use strict';
  var d = document, h = d.documentElement, W = window;
  var RM = h.classList.contains('rm');
  var FINE = !!(W.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches);

  /* Высота экрана без прыжков. Во встроенных браузерах (Телеграм, ВК) нижняя панель прячется
     при прокрутке, окно становится выше, и всё, что считалось от высоты окна, дёргалось.
     На сенсорном экране высоту запоминаем один раз и меняем только при повороте (меняется ширина).
     В стилях она идёт как var(--vh). */
  var vhW = -1;
  function lockVh() {
    if (!FINE && W.innerWidth === vhW) return false;
    vhW = W.innerWidth; h.style.setProperty('--vh', (W.innerHeight / 100).toFixed(2) + 'px');
    return true;
  }
  lockVh();
  var TG = 'https://t.me/+79220089761', WA = 'https://wa.me/79220089761';
  function waUrl(msg) { return WA + '?text=' + encodeURIComponent(msg); }
  /* Telegram тоже вставляет готовый текст по ссылке на номер: t.me/+номер?text=… (6 декабря 2026:
     владелец заметил, что в Telegram текст заказа не приходил, а в WhatsApp приходил) */
  function tgUrl(msg) { return TG + '?text=' + encodeURIComponent(msg); }
  /* СМС с готовым текстом: «?&body=» понимают и iPhone, и Android. Уходит без интернета и мессенджеров */
  function smsUrl(msg) { return 'sms:+79220089761?&body=' + encodeURIComponent(msg); }

  /* Где человек сейчас — по часовому поясу (VPN его не меняет). Не в России — класс abroad:
     в нижней панели на телефоне вместо MAX показывается WhatsApp (2 января 2027). Не поняли — считаем, что в России */
  (function () {
    var z = ''; try { z = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
    var RU = /^(W-SU|Europe\/(Moscow|Kaliningrad|Samara|Volgograd|Saratov|Ulyanovsk|Astrakhan|Kirov|Simferopol)|Asia\/(Yekaterinburg|Omsk|Novosibirsk|Barnaul|Tomsk|Novokuznetsk|Krasnoyarsk|Irkutsk|Chita|Yakutsk|Khandyga|Vladivostok|Ust-Nera|Magadan|Sakhalin|Srednekolymsk|Kamchatka|Anadyr))$/;
    if (/^[A-Z][a-z]+\//.test(z) && !RU.test(z)) h.classList.add('abroad');
  })();

  /* Откуда пришёл человек (30 декабря 2026, перед рекламой ВКонтакте). Раньше в заявку попадали метки
     только той страницы, с которой её отправили: стоило уйти с первой страницы, и реклама терялась.
     Теперь браузер 30 дней помнит два захода: a — последний по ссылке с метками, v — последний со стороны
     (или самый первый, если пришли напрямую). Прямой заход прежний источник не стирает.
     Уходит только вместе с заявкой, строкой «Метки» (Code.gs режет её до 300 знаков, поэтому метки в конце).
     Описано в политике, раздел «Что делает форма на сайте». */
  var otkuda = (function () {
    var KEY = 'istok_otkuda', TTL = 30 * 864e5, now = Date.now(), L = W.location, s = {}, ref = '', tags = [];
    function clean(v, n) { return String(v || '').replace(/[^\wА-Яа-яЁё.\-\/]/g, '').slice(0, n); }
    function fresh(x) { return x && x.t && now - x.t < TTL ? x : null; }
    try { s = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) {}
    s = { a: fresh(s.a), v: fresh(s.v) };
    try { ref = d.referrer ? new URL(d.referrer).hostname.replace(/^www\./, '') : ''; } catch (e) {}
    if (ref === L.hostname.replace(/^www\./, '')) ref = '';
    try {
      var qs = new URLSearchParams(L.search);
      ['source', 'medium', 'campaign', 'content', 'term'].forEach(function (k) { var x = clean(qs.get('utm_' + k), 40); if (x) tags.push('utm_' + k + '=' + x); });
    } catch (e) {}
    if (tags.length) s.a = { u: tags.join('&'), t: now };
    if (tags.length || ref || !s.v) s.v = { p: clean(L.pathname, 60), r: clean(ref, 60), t: now };
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
    function day(t) { var x = new Date(t); return ('0' + x.getDate()).slice(-2) + '.' + ('0' + (x.getMonth() + 1)).slice(-2); }
    return function () {
      var out = 'вход ' + day(s.v.t) + ': ' + s.v.p + (s.v.r ? ', с сайта ' + s.v.r : '');
      return s.a ? out + '; реклама ' + day(s.a.t) + ': ' + s.a.u : out;
    };
  })();

  /* Телефон или Telegram в заявке. Просьба владельца 6 декабря 2026: человек может вписать что-то
     непонятное, и связаться с ним не получится. Принимаем номер с кодом страны, @имя из Telegram
     (или ссылку t.me/имя) и почту; в остальных случаях говорим, что поправить. */
  var C_BAD = 'That does not look like a phone number or Telegram. Enter a number with country code, for example +44 7700 900123, or your Telegram @username.';
  var C_CODE = 'Add the country code at the start of the number, for example +1 for the USA, +44 for the UK, +49 for Germany.';
  function contactCheck(v) {
    var s = String(v || '').trim(), m, u, dg, plus;
    if (!s) return { ok: false, msg: 'Leave a phone number or your Telegram @username.' };
    m = s.match(/^(?:https?:\/\/)?(?:t\.me|telegram\.me)\/@?([^\/?#\s]+)\/?$/i);
    if (m) s = '@' + m[1];
    if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s)) return { ok: true, value: s };
    if (s.charAt(0) === '@') {
      u = s.slice(1);
      if (/^[A-Za-z][A-Za-z0-9_]{3,31}$/.test(u)) return { ok: true, value: '@' + u };
      return { ok: false, msg: /[А-Яа-яЁё]/.test(u) ? 'A Telegram username is written in Latin letters, for example @john_smith. You can see it in Telegram settings. Or leave a phone number.' : C_BAD };
    }
    if (/^[A-Za-z]/.test(s)) return { ok: false, msg: 'If this is a Telegram username, put @ in front, for example @john_smith. Or leave a phone number.' };
    if (/[^\d\s()+\-.]/.test(s)) return { ok: false, msg: C_BAD };
    dg = s.replace(/\D/g, ''); plus = s.charAt(0) === '+';
    if (!plus && dg.slice(0, 2) === '00') { dg = dg.slice(2); plus = true; }
    if (plus) return dg.length >= 8 && dg.length <= 15 ? { ok: true, value: '+' + dg } : { ok: false, msg: C_BAD };
    if (dg.length === 11 && /^[78]/.test(dg)) return { ok: true, value: '+7' + dg.slice(1) };
    if ((dg.length === 10 && dg.charAt(0) === '9') || (dg.charAt(0) === '0' && dg.length >= 8)) return { ok: false, msg: C_CODE };
    if (dg.length >= 11 && dg.length <= 15) return { ok: true, value: '+' + dg };
    return { ok: false, msg: C_BAD };
  }
  /* поле «Телефон или @telegram»: подсказка под ним (aria-describedby) при ошибке говорит, что не так */
  function contactField(inp) {
    if (!inp) return function () { return { ok: false, msg: '' }; };
    var hint = d.getElementById(inp.getAttribute('aria-describedby') || ''), base = hint ? hint.innerHTML : '', shown = false;
    function mark(r) {
      var fld = inp.closest('.field'); if (fld) fld.classList.toggle('is-bad', !r.ok);
      inp.setAttribute('aria-invalid', r.ok ? 'false' : 'true');
      if (hint) { hint.classList.toggle('is-bad', !r.ok); if (r.ok) hint.innerHTML = base; else hint.textContent = r.msg; }
      shown = !r.ok;
    }
    inp.addEventListener('blur', function () { if (inp.value.trim()) mark(contactCheck(inp.value)); });
    inp.addEventListener('input', function () { if (shown) { var r = contactCheck(inp.value); if (r.ok) mark(r); } });
    return function () { var r = contactCheck(inp.value); mark(r); return r; };
  }

  function $(s, r) { return (r || d).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function seg(p, a, b) { return clamp((p - a) / (b - a), 0, 1); }
  function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
  function easeInOut(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function on(el, ev, fn, opt) { if (el) el.addEventListener(ev, fn, opt || false); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }

  /* общий цикл прокрутки: все обработчики в одном кадре */
  var scrollFns = [], resizeFns = [], ticking = false;
  function onScrollFrame() { ticking = false; for (var i = 0; i < scrollFns.length; i++) scrollFns[i](); }
  on(W, 'scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(onScrollFrame); } }, { passive: true });
  var rzT = 0;
  on(W, 'resize', function () { if (!lockVh()) return; clearTimeout(rzT); rzT = setTimeout(function () { for (var i = 0; i < resizeFns.length; i++) resizeFns[i](); onScrollFrame(); }, 120); });

  /* ---------- копирование и тост ---------- */
  function copyText(s, cb) {
    var legacy = function () {
      var ok = false;
      try {
        var t = d.createElement('textarea');
        t.value = s; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.top = '0'; t.style.left = '0'; t.style.opacity = '0';
        d.body.appendChild(t); t.select(); t.setSelectionRange(0, s.length);
        ok = d.execCommand('copy');
        d.body.removeChild(t);
      } catch (e) { ok = false; }
      cb(!!ok);
    };
    try {
      if (navigator.clipboard && W.isSecureContext) navigator.clipboard.writeText(s).then(function () { cb(true); }, legacy);
      else legacy();
    } catch (e) { legacy(); }
  }
  /* MAX готовый текст по ссылке не принимает, поэтому кладём его в буфер. Сначала сразу, в само нажатие:
     через миг откроется чат, и страница потеряет право копировать */
  function copyNow(s, cb) {
    var ok = false, a = d.activeElement;
    try {
      var t = d.createElement('textarea'), box = (a && a.closest && a.closest('dialog')) || d.body;
      t.value = s; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.top = '0'; t.style.left = '0'; t.style.opacity = '0';
      box.appendChild(t); t.select(); t.setSelectionRange(0, s.length);
      ok = d.execCommand('copy');
      box.removeChild(t);
    } catch (e) { ok = false; }
    if (a && a.focus) try { a.focus({ preventScroll: true }); } catch (e) {}
    if (ok) cb(true); else copyText(s, cb);
  }
  var toastEl = $('#toast'), toastT = 0;
  function toast(text) {
    if (!toastEl) return;
    toastEl.textContent = text; toastEl.classList.add('is-on');
    clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove('is-on'); }, 3600);
  }

  /* ---------- шапка ---------- */
  var topBar = $('.top');
  if (topBar) { scrollFns.push(function () { topBar.classList.toggle('is-solid', W.scrollY > 40); }); }

  /* ---------- меню на телефоне ---------- */
  (function () {
    var btn = $('#menuBtn'), sheet = $('#menuSheet'), scrim = $('#scrim');
    if (!btn || !sheet) return;
    function open() {
      sheet.hidden = false; scrim.hidden = false;
      requestAnimationFrame(function () { sheet.classList.add('is-open'); scrim.classList.add('is-on'); });
      btn.setAttribute('aria-expanded', 'true');
      var f = $('a', sheet); if (f) f.focus({ preventScroll: true });
    }
    function close(back) {
      sheet.classList.remove('is-open'); scrim.classList.remove('is-on');
      btn.setAttribute('aria-expanded', 'false');
      setTimeout(function () { sheet.hidden = true; scrim.hidden = true; }, 460);
      if (back) btn.focus({ preventScroll: true });
    }
    on(btn, 'click', function () { if (sheet.classList.contains('is-open')) close(true); else open(); });
    on(scrim, 'click', function () { close(true); });
    on($('[data-close]', sheet), 'click', function () { close(true); });
    $$('a', sheet).forEach(function (a) { on(a, 'click', function () { close(false); }); });
    on(d, 'keydown', function (e) { if (e.key === 'Escape' && sheet.classList.contains('is-open')) close(true); });
  })();

  /* =====================================================================
     ЛАМПА первого экрана
     ===================================================================== */
  function initLamp(sec) {
    var stage = $('.stage', sec), docEl = $('.stage-doc', sec), dark = $('.stage-dark', sec);
    var lines = $$('.stage-lines li', sec), copy = $('.hero-copy', sec), hint = $('.hero-hint', sec), found = $('.found', sec);
    var scrimEl = $('.hero-scrim', sec);
    if (!stage || !dark) return;
    /* темнота рисуется на холсте в 320 точек шириной: дёшево для видеокарты при любой прокрутке */
    var cv = d.createElement('canvas'), cx = cv.getContext('2d'), desk = sec.classList.contains('desk-hero');
    if (!cx) return;
    dark.appendChild(cv);
    var SH = desk ? [[0, 0], [.36, .06], [.7, .38], [1, .66]] : [[0, 0], [.3, .1], [.64, .62], [1, .955]];
    var dim = null;
    if (docEl && $('.stage-lines', docEl)) { dim = d.createElement('div'); dim.className = 'stage-dim'; docEl.insertBefore(dim, $('.stage-lines', docEl)); }
    var AR = parseFloat(docEl && docEl.getAttribute('data-ar')) || (1000 / 1044);
    /* на телефоне у «стола» своя раскладка — и своё соотношение сторон */
    var ARm = parseFloat(docEl && docEl.getAttribute('data-ar-m')) || 0;
    var home = (sec.getAttribute('data-home') || '').split(',').map(parseFloat);
    var homeM = (sec.getAttribute('data-home-m') || '').split(',').map(parseFloat);
    var scrollMode = sec.hasAttribute('data-scroll') && !RM;
    var rD = parseFloat(sec.getAttribute('data-r')) || .27, rM = parseFloat(sec.getAttribute('data-r-m')) || .36;
    var wan = parseFloat(sec.getAttribute('data-wander')) || 1;
    var Ws = 0, Hs = 0, cover = 1, R0 = 200, mobile = false, grow = 0;
    var L = { x: 0, y: 0, tx: 0, ty: 0, user: false, last: -1e9 };

    function homeXY() {
      var hm = mobile ? homeM : home;
      var hx = isFinite(hm[0]) ? hm[0] : (mobile ? .5 : .64), hy = isFinite(hm[1]) ? hm[1] : (mobile ? .3 : .42);
      return [Ws * hx, Hs * hy];
    }
    function size() {
      Ws = stage.clientWidth; Hs = stage.clientHeight; mobile = Ws < 760;
      if (docEl) {
        var dW, dH, ar = (mobile && ARm) ? ARm : AR;
        if (mobile || !scrollMode) {
          if (Ws / Hs > ar) { dW = Ws; dH = Ws / ar; } else { dH = Hs; dW = Hs * ar; }
          cover = 1;
        } else {
          dH = Hs * .76; dW = dH * ar;
          if (dW > Ws * .9) { dW = Ws * .9; dH = dW / ar; }
          cover = Math.max(Ws / dW, Hs / dH) * 1.04;
        }
        docEl.style.width = Math.round(dW) + 'px'; docEl.style.height = Math.round(dH) + 'px';
        if (!scrollMode) docEl.style.transform = 'translate(-50%,-50%)';
      }
      R0 = Math.max(120, Math.min(Ws, Hs) * (mobile ? rM : rD));
      cv.width = 320; cv.height = Math.max(1, Math.round(320 * Hs / Ws));
      if (!L.user) { var p = homeXY(); L.tx = p[0]; L.ty = p[1]; if (!L.x) { L.x = L.tx; L.y = L.ty; } }
      if (RM) paint(0);
    }
    function paint(t) {
      var fl = RM ? 1 : 1 + .02 * Math.sin(t * 8.3) + .012 * Math.sin(t * 21.7 + 1);
      var sc = fl * (1 + grow * 7);
      var k = cv.width / Ws, x = L.x * k, y = L.y * k, r = R0 * sc * k, i, g, A = 1 - grow;
      cx.clearRect(0, 0, cv.width, cv.height);
      if (A > .004) {
        g = cx.createRadialGradient(x, y, 0, x, y, r);
        for (i = 0; i < SH.length; i++) g.addColorStop(SH[i][0], 'rgba(18,13,9,' + (SH[i][1] * A).toFixed(3) + ')');
        cx.fillStyle = g; cx.fillRect(0, 0, cv.width, cv.height);
      }
      A = 1 - grow * .9;
      g = cx.createRadialGradient(x, y, 0, x, y, r * 1.25);
      g.addColorStop(0, 'rgba(255,196,120,' + (.16 * A).toFixed(3) + ')'); g.addColorStop(.55, 'rgba(255,196,120,' + (.05 * A).toFixed(3) + ')'); g.addColorStop(1, 'rgba(255,196,120,0)');
      cx.fillStyle = g; cx.fillRect(0, 0, cv.width, cv.height);
      if (sec._onFrame) sec._onFrame(L.x, L.y, R0 * sc, grow, t);
    }
    size();
    resizeFns.push(size);

    var raf = 0, running = false;
    function frame(now) {
      var t = now / 1000;
      var idle = !L.user || (now - L.last > 3400);
      if (idle) {
        var p = homeXY();
        L.tx = p[0] + Ws * (mobile ? .2 : .16) * wan * Math.sin(t * .31);
        L.ty = p[1] + Hs * (mobile ? .09 : .14) * wan * Math.sin(t * .43 + 1.2);
      }
      L.x += (L.tx - L.x) * .085; L.y += (L.ty - L.y) * .085;
      paint(t);
      if (running) raf = requestAnimationFrame(frame);
    }
    function start() { if (!running && !RM) { running = true; raf = requestAnimationFrame(frame); } }
    function stop() { running = false; cancelAnimationFrame(raf); }
    function move(x, y) { var b = stage.getBoundingClientRect(); L.tx = x - b.left; L.ty = y - b.top; L.user = true; L.last = performance.now(); }
    if (!RM) {
      on(stage, 'pointermove', function (e) { if (e.pointerType === 'mouse') move(e.clientX, e.clientY); });
      on(stage, 'pointerleave', function (e) { if (e.pointerType === 'mouse') L.user = false; });
      on(stage, 'touchstart', function (e) { var t = e.touches[0]; if (t) move(t.clientX, t.clientY); }, { passive: true });
      on(stage, 'touchmove', function (e) { var t = e.touches[0]; if (t) move(t.clientX, t.clientY); }, { passive: true });
      if ('IntersectionObserver' in W) {
        new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) start(); else stop(); }); }).observe(stage);
      } else start();
    } else {
      var p0 = homeXY(); L.x = L.tx = p0[0]; L.y = L.ty = p0[1]; paint(0);
    }

    /* прокрутка: свет раскрывается, лист встаёт целиком, строки проявляются */
    if (scrollMode) {
      var apply = function () {
        var r = sec.getBoundingClientRect(), total = Math.max(1, sec.offsetHeight - Hs);
        var p = clamp(-r.top / total, 0, 1);
        var c = seg(p, 0, .18);
        if (copy) { copy.style.opacity = (1 - c).toFixed(3); copy.style.transform = 'translateY(' + (-46 * c).toFixed(1) + 'px)'; copy.style.visibility = c >= 1 ? 'hidden' : ''; }
        /* затемнение под текстом уходит вместе с текстом: стол открывается целиком */
        if (scrimEl) scrimEl.style.opacity = (1 - c).toFixed(3);
        if (hint) hint.style.opacity = (1 - seg(p, 0, .08)).toFixed(3);
        var g = seg(p, .04, .4); grow = g * g;
        if (docEl) {
          var e = easeInOut(seg(p, .32, .58)), s = mobile ? 1 : cover + (1 - cover) * e;
          var up = mobile ? 0 : -.055 * Hs * e;
          docEl.style.transform = 'translate(-50%,-50%) translateY(' + up.toFixed(1) + 'px) scale(' + s.toFixed(4) + ')';
          if (dim) dim.style.opacity = (.4 * seg(p, .44, .64)).toFixed(3);
        }
        for (var i = 0; i < lines.length; i++) {
          var a = .5 + i * .027, q = seg(p, a, a + .07), li = lines[i];
          li.style.opacity = q.toFixed(3);
          li.style.visibility = q > 0 ? 'visible' : 'hidden';
          li.style.clipPath = 'inset(0 ' + (100 - 100 * q).toFixed(1) + '% 0 0)';
        }
        if (found) {
          var f = seg(p, .87, .95);
          found.style.opacity = f.toFixed(3); found.style.visibility = f > 0 ? 'visible' : 'hidden';
          found.style.transform = 'translate(-50%,' + (18 * (1 - f)).toFixed(1) + 'px)';
        }
        if (!running) paint(performance.now() / 1000);
      };
      scrollFns.push(apply); apply();
    }
    return L;
  }
  var heroLamp = null;
  $$('[data-lamp]').forEach(function (s, i) { var L = initLamp(s); if (i === 0) heroLamp = s; });

  /* мягкий свет лампы над всей страницей — только мышь, только вне первого экрана */
  (function () {
    var lamp = $('.page-lamp');
    if (!lamp || !FINE || RM) return;
    var mx = -999, my = -999, pend = false, heroIn = true;
    on(W, 'pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      mx = e.clientX; my = e.clientY;
      if (!pend) { pend = true; requestAnimationFrame(function () { pend = false; lamp.style.transform = 'translate3d(' + mx + 'px,' + my + 'px,0)'; }); }
    }, { passive: true });
    if (heroLamp && 'IntersectionObserver' in W) {
      new IntersectionObserver(function (es) { heroIn = es[0].isIntersecting; lamp.classList.toggle('on', !heroIn); }, { threshold: .02 }).observe($('.stage', heroLamp));
    } else lamp.classList.add('on');
  })();

  /* =====================================================================
     Семь поколений: веерное древо-пример (перенесено с основного сайта)
     ===================================================================== */
  (function () {
    var svg = $('#rodFan'); if (!svg) return;
    var wrap = svg.parentNode, NS = 'http://www.w3.org/2000/svg';
    var GENS = 7, START = 195, SPAN = 330;                /* веер на 330°, внизу просвет под годы */
    var R = [40, 80, 117, 152, 185, 216, 245, 272];
    var YEARS = ['', '1950', '1920', '1890', '1860', '1830', '1800', '1770'];
    var ROLE = [null, ['Father', 'Mother'], ['Grandfather', 'Grandmother'], ['Great-grandfather', 'Great-grandmother']];
    var TIP = [null, ['Father', 'Mother'], ['Grandfather', 'Grandmother'], ['Great-grandfather', 'Great-grandmother'], ['Great-great-grandfather', 'Great-great-grandmother']];
    var SRC = ['', 'family archive', 'household register', 'parish register', 'parish register', '1858 revision list', '1834 revision list', 'confession list'];
    var FOUND = [0, 1, 1, 1, .94, .8, .62, .42];          /* доля найденных по поколениям — пример */
    var LINE_END = 40;                                     /* предок 7-го поколения на прямой линии */
    function el(tag, at, par) { var e = d.createElementNS(NS, tag); for (var k in at) e.setAttribute(k, at[k]); if (par) par.appendChild(e); return e; }
    function pt(r, a) { var t = a * Math.PI / 180; return [Math.round(r * Math.sin(t) * 100) / 100, Math.round(-r * Math.cos(t) * 100) / 100]; }
    function P(p) { return p[0] + ' ' + p[1]; }
    function sector(r1, r2, a1, a2) {
      var L = (a2 - a1) > 180 ? 1 : 0;
      return 'M' + P(pt(r1, a1)) + 'L' + P(pt(r2, a1)) + 'A' + r2 + ' ' + r2 + ' 0 ' + L + ' 1 ' + P(pt(r2, a2)) + 'L' + P(pt(r1, a2)) + 'A' + r1 + ' ' + r1 + ' 0 ' + L + ' 0 ' + P(pt(r1, a1)) + 'Z';
    }
    function arc(r, a1, a2, rev) {
      var L = (a2 - a1) > 180 ? 1 : 0;
      return rev ? 'M' + P(pt(r, a2)) + 'A' + r + ' ' + r + ' 0 ' + L + ' 0 ' + P(pt(r, a1)) : 'M' + P(pt(r, a1)) + 'A' + r + ' ' + r + ' 0 ' + L + ' 1 ' + P(pt(r, a2));
    }
    function onLine(g, i) { return i === (LINE_END >> (GENS - g)); }
    function isFound(g, i) { return onLine(g, i) || Math.floor((i + 1) * FOUND[g]) > Math.floor(i * FOUND[g]); }
    var defs = el('defs', {}, svg), root = el('g', {}, svg), rings = el('g', {}, root);
    var segs = el('g', { 'class': 'rf-segs' }, root), labels = el('g', { 'class': 'rf-labels' }, root);
    var found = 0;
    el('path', { d: arc(R[0], START, START + SPAN), 'class': 'rf-ring' }, rings);
    for (var g = 1; g <= GENS; g++) {
      var n = Math.pow(2, g), step = SPAN / n, gap = Math.min(.45, step * .08);
      for (var i = 0; i < n; i++) {
        var a1 = START + i * step, a2 = a1 + step, f = isFound(g, i), line = onLine(g, i);
        if (f) found++;
        var sg = el('path', { d: sector(R[g - 1] + .7, R[g] - .7, a1 + gap, a2 - gap), 'class': 'rf-seg ' + (f ? 'is-found' : 'is-blank') + (line ? ' is-line' : ''), 'data-g': g, 'data-i': i }, segs);
        sg.style.setProperty('--d', (g * 90 + Math.round(i / n * 200)) + 'ms');
        sg.style.setProperty('--g', g);
        if (ROLE[g]) {
          var mid = (R[g - 1] + R[g]) / 2, am = ((a1 + a2) / 2) % 360, bottom = am > 90 && am < 270, id = 'rf' + g + '_' + i;
          el('path', { id: id, d: arc(mid, a1, a2, bottom) }, defs);
          var t = el('text', { 'class': 'rf-role g' + g + (line ? ' on-line' : '') }, labels);
          var tp = el('textPath', { href: '#' + id, startOffset: '50%', 'text-anchor': 'middle' }, t);
          tp.textContent = ROLE[g][i % 2];
        }
      }
      el('path', { d: arc(R[g], START, START + SPAN), 'class': 'rf-ring' }, rings);
      var yr = el('text', { x: 0, y: (R[g - 1] + R[g]) / 2 + 4, 'class': 'rf-year' }, labels);
      yr.textContent = YEARS[g];
    }
    /* нить прямой линии: от «Вы» через семь поколений к 1615 году */
    var tpts = [pt(R[0], START + ((LINE_END >> (GENS - 1)) + .5) * SPAN / 2)];
    for (var gg = 1; gg <= GENS; gg++) { var ii = LINE_END >> (GENS - gg); tpts.push(pt((R[gg - 1] + R[gg]) / 2, START + (ii + .5) * SPAN / Math.pow(2, gg))); }
    tpts.push(pt(R[GENS], START + (LINE_END + .5) * SPAN / 128));
    var td = 'M' + P(tpts[0]);
    for (var k = 1; k < tpts.length - 1; k++) { var mm = [(tpts[k][0] + tpts[k + 1][0]) / 2, (tpts[k][1] + tpts[k + 1][1]) / 2]; td += 'Q' + P(tpts[k]) + ' ' + P(mm); }
    td += 'L' + P(tpts[tpts.length - 1]);
    el('path', { d: td, 'class': 'rf-thread', pathLength: '1' }, root);
    el('circle', { r: R[0] - 4, 'class': 'rf-center' }, root);
    var me = el('text', { 'class': 'rf-me', x: 0, y: 7 }, root); me.textContent = 'You';
    var ang = START + (LINE_END + .5) * SPAN / 128, outer = R[GENS];
    el('path', { d: 'M' + P(pt(outer + 2, ang)) + 'L' + P(pt(outer + 24, ang)), 'class': 'rf-ray' }, root);
    var lp = pt(outer + 36, ang);
    var anc = el('text', { 'class': 'rf-1615', x: lp[0], y: lp[1] + 6 }, root); anc.textContent = '1615';

    /* подсказка: кто это и где его ищут */
    var tip = d.createElement('div'); tip.className = 'rf-tip'; tip.setAttribute('aria-hidden', 'true'); wrap.appendChild(tip);
    function describe(s) {
      var g = +s.getAttribute('data-g'), i = +s.getAttribute('data-i'), n = Math.pow(2, g), male = i % 2 === 0;
      var role = TIP[g] ? TIP[g][male ? 0 : 1] : (male ? 'Forefather' : 'Foremother') + ', generation ' + g + '';
      var side = g === 1 ? '' : (i < n / 2 ? 'father’s side · ' : 'mother’s side · ');
      var year = 'born c. ' + (parseInt(YEARS[g], 10) - 2 + (i % 5)) + '';
      var isF = s.classList.contains('is-found'), isL = s.classList.contains('is-line');
      return '<b>' + role + '</b><span>' + side + year + '</span>' +
        (isF ? '<em>Found in: ' + SRC[g] + (isL ? '. Direct line to 1615' : '') + '</em>' : '<em class="blank">A blank spot: there is scope to search</em>');
    }
    function hot(s) { $$('.rf-seg.is-hot', segs).forEach(function (x) { if (x !== s) x.classList.remove('is-hot'); }); if (s) s.classList.add('is-hot'); }
    function show(e, s) {
      tip.innerHTML = describe(s);
      var r = wrap.getBoundingClientRect(), x = e.clientX - r.left, yy = e.clientY - r.top, w = tip.offsetWidth || 230;
      tip.style.left = Math.max(8, Math.min(r.width - w - 8, x + 16)) + 'px';
      tip.style.top = Math.max(8, yy + 18) + 'px';
      tip.classList.add('on'); hot(s);
    }
    function hide() { tip.classList.remove('on'); hot(null); }
    on(segs, 'mousemove', function (e) { var s = e.target.closest('.rf-seg'); if (s) show(e, s); });
    on(segs, 'mouseleave', hide);
    on(segs, 'click', function (e) { var s = e.target.closest('.rf-seg'); if (s) show(e, s); });
    on(d, 'click', function (e) { if (!e.target.closest || !e.target.closest('.rf-seg')) hide(); });

    /* веер собирается, когда до него докрутили; счётчик бежит до числа найденных */
    var cnt = $('#rodCount');
    function setCount(v) { if (cnt) cnt.textContent = v; }
    if (RM || !('IntersectionObserver' in W)) { svg.classList.add('is-on', 'no-anim'); setCount(found); return; }
    var io = new IntersectionObserver(function (es) {
      if (!es[0].isIntersecting) return;
      io.disconnect(); svg.classList.add('is-on');
      var t0 = performance.now() + 250, dur = 1500;
      (function tick(now) { var p = clamp((now - t0) / dur, 0, 1); setCount(Math.round(found * easeOut(p))); if (p < 1) requestAnimationFrame(tick); })(performance.now());
    }, { threshold: .3 });
    io.observe(svg);
  })();

  /* цель из «С чего начнём?» сразу отмечается в заявке */
  on(d, 'click', function (e) {
    var a = e.target.closest && e.target.closest('[data-goal]'); if (!a) return;
    var box = $('#leadForm input[data-goal-key="' + a.getAttribute('data-goal') + '"]'); if (box) box.checked = true;
  });

  /* =====================================================================
     Вкладки (документы, отчёты)
     ===================================================================== */
  function tabs(list, onChange) {
    var ts = $$('[role="tab"]', list);
    function sel(i, focus) {
      ts.forEach(function (t, k) {
        var on_ = k === i;
        t.setAttribute('aria-selected', on_ ? 'true' : 'false');
        t.tabIndex = on_ ? 0 : -1;
        var p = d.getElementById(t.getAttribute('aria-controls')); if (p) p.hidden = !on_;
      });
      if (focus) ts[i].focus();
      if (onChange) onChange(i);
    }
    ts.forEach(function (t, i) {
      on(t, 'click', function () { sel(i); });
      on(t, 'keydown', function (e) {
        var k = e.key, n = ts.length;
        if (k === 'ArrowRight' || k === 'ArrowDown') { e.preventDefault(); sel((i + 1) % n, true); }
        else if (k === 'ArrowLeft' || k === 'ArrowUp') { e.preventDefault(); sel((i - 1 + n) % n, true); }
        else if (k === 'Home') { e.preventDefault(); sel(0, true); }
        else if (k === 'End') { e.preventDefault(); sel(n - 1, true); }
      });
    });
    return sel;
  }
  $$('.doc-tabs').forEach(function (l) { tabs(l); });

  /* =====================================================================
     Лупа-лампа над документом: под светом — расшифровка
     ===================================================================== */
  $$('.lens-doc').forEach(function (doc) {
    var x = parseFloat(doc.style.getPropertyValue('--lx')) || 50, y = parseFloat(doc.style.getPropertyValue('--ly')) || 30;
    var pend = false, nx = x, ny = y;
    function put() { pend = false; x = nx; y = ny; doc.style.setProperty('--lx', x.toFixed(2) + '%'); doc.style.setProperty('--ly', y.toFixed(2) + '%'); }
    function setPos(cx, cy) {
      var r = doc.getBoundingClientRect();
      nx = clamp((cx - r.left) / r.width * 100, 0, 100); ny = clamp((cy - r.top) / r.height * 100, 0, 100);
      if (!pend) { pend = true; requestAnimationFrame(put); }
    }
    on(doc, 'pointermove', function (e) { if (e.pointerType === 'mouse') setPos(e.clientX, e.clientY); });
    on(doc, 'pointerdown', function (e) { if (e.pointerType !== 'mouse') setPos(e.clientX, e.clientY); });
    on(doc, 'touchmove', function (e) { var t = e.touches[0]; if (t) setPos(t.clientX, t.clientY); }, { passive: true });
    on(doc, 'keydown', function (e) {
      var st = 4, k = e.key;
      if (k === 'ArrowLeft') nx = x - st; else if (k === 'ArrowRight') nx = x + st;
      else if (k === 'ArrowUp') ny = y - st; else if (k === 'ArrowDown') ny = y + st; else return;
      e.preventDefault(); nx = clamp(nx, 0, 100); ny = clamp(ny, 0, 100); put();
    });
    var modes = (doc.closest('.doc-panel') || doc.parentNode).querySelector('.lens-modes');
    if (modes) $$('input', modes).forEach(function (r) {
      on(r, 'change', function () { if (r.checked) doc.setAttribute('data-mode', r.value); });
    });
  });

  /* отписка на телефоне: по одному листу; «Рассмотреть крупно» открывает тот лист, что на экране,
     а после нажатия «Читать второй лист» внизу страница поднимается к началу листа */
  (function () {
    var p = $('#doc-chel'); if (!p) return;
    var rs = $$('input[name="leaf-chel"]', p), imgs = $$('.leaves img', p), pick = $('.leaf-pick', p), big = $('.lens-modes a[data-view]', p);
    function upd(scroll) {
      var n = 1;
      rs.forEach(function (r) { if (r.checked) n = +r.value; });
      p.setAttribute('data-leaf', n);
      if (big && imgs[n - 1]) { big.setAttribute('href', imgs[n - 1].getAttribute('src')); big.setAttribute('data-cap', '1699 letter, ' + (n === 2 ? 'second' : 'first') + ' sheet'); }
      /* после фокуса на переключателе: браузер сам подкручивает к нему страницу, наша прокрутка идёт следом */
      if (scroll && pick && pick.offsetParent) setTimeout(function () {
        if (pick.getBoundingClientRect().top < 0 || pick.getBoundingClientRect().top > W.innerHeight * .3) pick.scrollIntoView({ block: 'start', behavior: RM ? 'auto' : 'smooth' });
      }, 60);
    }
    rs.forEach(function (r) { on(r, 'change', function () { upd(true); }); });
    upd(false);
  })();

  function plural(n, one, few, many) { var a = n % 10, b = n % 100; if (a === 1 && b !== 11) return one; if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return few; return many; }

  /* ---------- карточки Красного Креста: выбранная выходит на свет ---------- */
  (function () {
    var fan = $('#fan'); if (!fan) return;
    var bs = $$('button', fan);
    bs.forEach(function (b) {
      b.setAttribute('aria-pressed', b.classList.contains('is-up') ? 'true' : 'false');
      on(b, 'click', function () { bs.forEach(function (x) { x.classList.toggle('is-up', x === b); x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); }); });
    });
  })();

  /* =====================================================================
     Ящик описи: листы проезжают под лампой
     ===================================================================== */
  $$('.drawer').forEach(function (dr) {
    var track = $('.track', dr), figs = $$('figure', track), nav = $$('.track-nav button', dr);
    if (!track) return;
    var pinned = false, dist = 0, pace = parseFloat(dr.getAttribute('data-pin')) || 1; /* pace < 1: полоска едет быстрее прокрутки */
    function lit() {
      var cx = W.innerWidth / 2;
      figs.forEach(function (f) {
        var r = f.getBoundingClientRect(), dd = Math.abs(r.left + r.width / 2 - cx) / (W.innerWidth * .5);
        f.style.setProperty('--lit', clamp(1 - dd * dd * 1.1, .05, 1).toFixed(3));
      });
    }
    function layout() {
      var want = dr.hasAttribute('data-pin') && !RM && W.innerWidth >= 900;
      dr.classList.toggle('is-pinned', want); pinned = want;
      if (want) {
        track.style.transform = '';
        dist = Math.max(0, track.scrollWidth - W.innerWidth);
        dr.style.height = (dist * pace + W.innerHeight) + 'px';
      } else { dr.style.height = ''; track.style.transform = ''; }
      move();
    }
    function move() {
      if (pinned) {
        var r = dr.getBoundingClientRect(), total = Math.max(1, dr.offsetHeight - W.innerHeight);
        var p = clamp(-r.top / total, 0, 1);
        track.style.transform = 'translate3d(' + (-p * dist).toFixed(1) + 'px,0,0)';
      }
      lit();
    }
    on(track, 'scroll', lit, { passive: true });
    /* мышью полоску можно потянуть вбок; щелчок после протяжки лист не открывает */
    var dn = false, sx = 0, sl = 0, moved = false;
    on(track, 'pointerdown', function (e) { if (e.pointerType !== 'mouse' || e.button !== 0) return; dn = true; moved = false; sx = e.clientX; sl = track.scrollLeft; });
    on(W, 'pointermove', function (e) { if (!dn) return; var dx = e.clientX - sx; if (Math.abs(dx) > 6) { moved = true; track.classList.add('is-drag'); } if (moved) track.scrollLeft = sl - dx; });
    on(W, 'pointerup', function () { if (!dn) return; dn = false; track.classList.remove('is-drag'); });
    on(track, 'click', function (e) { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    nav.forEach(function (b) {
      on(b, 'click', function () { track.scrollBy({ left: (+b.getAttribute('data-dir')) * Math.min(520, track.clientWidth * .8), behavior: RM ? 'auto' : 'smooth' }); });
    });
    scrollFns.push(move); resizeFns.push(layout);
    if (d.readyState === 'complete') layout(); else on(W, 'load', layout);
    layout();
  });

  /* =====================================================================
     Отчёт-книга: развороты двух отчётов
     ===================================================================== */
  (function () {
    var root = $('#bookRoot'); if (!root) return;
    var reports = $$('.book-report', root), ctrl = $('#bookCtrl'), pos = $('#bookPos'), tEl = $('#bookTitle'), xEl = $('#bookText');
    var cur = 0, idx = [], sub = 0, one = W.matchMedia('(max-width: 699px)');
    reports.forEach(function () { idx.push(0); });
    /* открыт тот отчёт, чья вкладка выбрана в разметке (с 6 декабря 2026 это «Полное исследование») */
    reports.forEach(function (r, k) { if (!r.hidden) cur = k; });
    function pagesOf(s) { return $$('.book-page:not(.book-blank)', s); }
    function show() {
      var rep = reports[cur], book = $('.book', rep), sp = $$('.book-spread', rep), i = idx[cur], s = sp[i], bs = ctrl ? $$('button', ctrl) : [];
      sp.forEach(function (x, k) { x.classList.toggle('is-on', k === i); });
      /* на телефоне показываем по одной странице: разворот там нечитаемо мелкий */
      book.classList.toggle('is-single', one.matches);
      /* широкий лист показываем на всю ширину и на телефоне */
      book.classList.toggle('is-wide', !!$('.book-wide', s));
      var pg = pagesOf(s); sub = clamp(sub, 0, pg.length - 1);
      pg.forEach(function (x, k) { x.classList.toggle('is-off', one.matches && k !== sub); });
      if (one.matches) {
        var all = 0, at = 0;
        sp.forEach(function (x, k) { var n = pagesOf(x).length; if (k < i) at += n; all += n; });
        at += sub;
        var al = $('img', pg[sub]).getAttribute('alt') || '', dot = al.indexOf('. ');
        if (tEl) tEl.textContent = dot > 0 ? al.slice(0, dot) : al;
        if (xEl) xEl.textContent = dot > 0 ? al.slice(dot + 2) : '';
        if (pos) pos.textContent = (at + 1) + ' of ' + all;
        if (bs[0]) { bs[0].disabled = at === 0; bs[1].disabled = at === all - 1; }
        return;
      }
      book.classList.toggle('is-cover', s.getAttribute('data-kind') === 'cover');
      book.classList.toggle('is-end', s.getAttribute('data-kind') === 'end');
      if (tEl) tEl.textContent = s.getAttribute('data-title');
      if (xEl) xEl.textContent = s.getAttribute('data-text');
      if (pos) pos.innerHTML = 'Double page ' + (i + 1) + ' of ' + sp.length + '<span class="book-pages-n">' + s.getAttribute('data-pages') + '</span>';
      if (bs[0]) { bs[0].disabled = i === 0; bs[1].disabled = i === sp.length - 1; }
    }
    function go(dir) {
      var sp = $$('.book-spread', reports[cur]), k = idx[cur];
      if (one.matches && sub + dir >= 0 && sub + dir < pagesOf(sp[k]).length) { sub += dir; show(); return; }
      var to = clamp(k + dir, 0, sp.length - 1);
      if (to !== k) sub = dir < 0 ? 9 : 0;
      idx[cur] = to; show();
    }
    if (ctrl) { ctrl.hidden = false; $$('button', ctrl).forEach(function (b) { on(b, 'click', function () { go(+b.getAttribute('data-dir')); }); }); }
    /* «Открыть целиком» и «Скачать PDF» ведут на отчёт открытой вкладки */
    var links = $$('#bookLinks a', root);
    function setLinks() {
      var r = reports[cur]; if (links.length < 2 || !r.getAttribute('data-html')) return;
      links[0].setAttribute('href', r.getAttribute('data-html'));
      links[1].setAttribute('href', r.getAttribute('data-pdf'));
      links[1].setAttribute('download', r.getAttribute('data-dl'));
    }
    var tl = $('.book-tabs', root); if (tl) tabs(tl, function (i) { cur = i; sub = 0; setLinks(); show(); });
    /* листать пальцем */
    reports.forEach(function (rep) {
      var bk = $('.book', rep), sx = 0, sy = 0;
      on(bk, 'touchstart', function (e) { var t = e.touches[0]; sx = t.clientX; sy = t.clientY; }, { passive: true });
      on(bk, 'touchend', function (e) { var t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) go(dx < 0 ? 1 : -1); }, { passive: true });
      /* страницу можно открыть крупно */
      $$('.book-page img', rep).forEach(function (img) {
        img.style.cursor = 'zoom-in';
        on(img, 'click', function () {
          var ss = (img.getAttribute('srcset') || '').split(',').pop().trim().split(' ')[0] || img.src;
          var al = img.getAttribute('alt') || '', dot = al.indexOf('. ');
          openViewer(ss, dot > 0 ? al.slice(0, dot) : al, dot > 0 ? al.slice(dot + 2) : '');
        });
      });
    });
    if (one.addEventListener) one.addEventListener('change', show);
    setLinks(); show();
  })();

  /* =====================================================================
     Этапы: свет идёт вниз
     ===================================================================== */
  (function () {
    var list = $('#steps'); if (!list || RM) return;
    var items = $$('li', list);
    function upd() {
      var line = W.innerHeight * .62, n = 0;
      items.forEach(function (li) { var lit_ = li.getBoundingClientRect().top < line; li.classList.toggle('is-lit', lit_); if (lit_) n++; });
      var r = list.getBoundingClientRect();
      list.style.setProperty('--beam', clamp((line - r.top) / r.height, 0, 1).toFixed(3));
    }
    scrollFns.push(upd); upd();
  })();

  /* =====================================================================
     Цены: Россия ₽ / Другая страна €
     ===================================================================== */
  (function () {
    /* переключателей может быть несколько (на /podarok — у конструктора и в ценах): они заодно, выбор помнится между страницами */
    var radios = $$('input[name="cur"]'); if (!radios.length) return;
    function set(v, save) {
      d.body.setAttribute('data-cur', v);
      $$('[data-cur]').forEach(function (e) { e.setAttribute('data-cur', v); });
      radios.forEach(function (r) { r.checked = r.value === v; });
      $$('[data-rub]').forEach(function (e) { e.hidden = v !== 'rub'; });
      $$('[data-eur]').forEach(function (e) { e.hidden = v !== 'eur'; });
      $$('[data-cur-show]').forEach(function (e) { e.hidden = e.getAttribute('data-cur-show') !== v; });
      if (save) store('istok_cur', v);
      try { d.dispatchEvent(new CustomEvent('istok:cur', { detail: v })); } catch (e) {}
    }
    radios.forEach(function (r) { on(r, 'change', function () { if (r.checked) set(r.value, true); }); });
    $$('[data-set-cur]').forEach(function (a) { on(a, 'click', function () { set(a.getAttribute('data-set-cur'), true); }); });
    var saved = store('istok_cur');
    /* английская версия (/en/…): цены только в евро, что бы ни было выбрано на русской */
    if (h.lang === 'en') set('eur');
    else if (saved === 'eur' || saved === 'rub') set(saved);
    /* пришёл из сербского канала (бонус ?b= или метка serbia) и сам ещё не выбирал — показываем евро */
    else if (/[?&](b=|utm_source=[^&]*serbia)/i.test(location.search)) set('eur');
  })();

  /* =====================================================================
     Фильм о семье: нажали на вопрос, и в кадре на него отвечают.
     Файл грузится только после нажатия, играет всегда один ролик.
     Если вопросов рядом нет, кадр берёт ролик из своего data-video.
     ===================================================================== */
  $$('.kino').forEach(function (k) {
    var box = k.closest('.sprosi, .rod'), qs = box ? $$('.sp-q a, .rod-t a', box) : [], im = $$('img', k), at = 0, v;
    qs.forEach(function (q, i) { if (q.hasAttribute('aria-current')) at = i; }); /* первым открыт отмеченный в разметке, не обязательно первый по счёту */
    /* подпись на кадре (главная): какой вопрос задали и кто отвечает */
    var capQ = $('.kino-cap q', k), capWho = $('.kino-cap small', k);
    var b = d.createElement('button');
    b.type = 'button'; b.className = 'btn kino-play';
    b.textContent = k.getAttribute('data-play') || (qs.length ? 'Hear the answer' : 'Watch, ' + k.getAttribute('data-len'));
    k.appendChild(b);
    function play() {
      var src = qs.length ? qs[at].getAttribute('href') : k.getAttribute('data-video');
      if (!v) {
        v = d.createElement('video'); v.controls = true; v.setAttribute('playsinline', '');
        on(v, 'play', function () { $$('.kino video').forEach(function (o) { if (o !== v) o.pause(); }); });
        on(v, 'timeupdate', function () { if (qs[at] && v.duration) qs[at].style.setProperty('--p', (v.currentTime / v.duration).toFixed(3)); });
        on(v, 'ended', function () { k.classList.remove('is-play'); if (qs[at]) qs[at].style.removeProperty('--p'); });
        k.appendChild(v);
      }
      if (v.getAttribute('src') !== src) v.src = src;
      k.classList.add('is-play');
      var p = v.play(); if (p && p.catch) p.catch(function () {});
    }
    on(b, 'click', function () { play(); v.focus(); });
    qs.forEach(function (q, i) {
      on(q, 'click', function (e) {
        e.preventDefault();
        qs[at].removeAttribute('aria-current'); qs[at].style.removeProperty('--p'); im[at].classList.remove('is-on');
        at = i;
        q.setAttribute('aria-current', 'true'); im[i].classList.add('is-on');
        if (capQ && $('b', q)) capQ.textContent = $('b', q).textContent;
        if (capWho && $('span', q)) capWho.textContent = $('span', q).textContent.split(',')[0];
        play();
        k.scrollIntoView({ block: 'nearest', behavior: RM ? 'auto' : 'smooth' });
      });
    });
  });

  /* живой кадр без звука: грузится после страницы, вне экрана стоит */
  $$('video[data-live]').forEach(function (v) {
    if (RM || !W.IntersectionObserver || (navigator.connection && navigator.connection.saveData)) return;
    on(v, 'playing', function () { v.classList.add('is-on'); });
    function start() {
      new IntersectionObserver(function (es) {
        if (!es[es.length - 1].isIntersecting) return v.pause();
        if (!v.getAttribute('src')) v.src = v.getAttribute('data-live');
        var p = v.play(); if (p && p.catch) p.catch(function () {});
      }).observe(v);
    }
    if (d.readyState === 'complete') start(); else on(W, 'load', start);
  });

  /* ---------- предзаполнение заявки из ссылок ---------- */
  if (/[?&]kabinet/.test(W.location.search) && $('#f-family')) $('#f-family').value = 'I’m interested in the Family Portal. ';
  on(d, 'click', function (e) {
    var a = e.target.closest && e.target.closest('[data-prefill]'); if (!a) return;
    var ta = $('#f-family'); if (!ta) return;
    var pre = a.getAttribute('data-prefill');
    if (!ta.value.trim() || ta.getAttribute('data-pre') === ta.value) { ta.value = pre; ta.setAttribute('data-pre', pre); }
  });

  /* =====================================================================
     Заявка. Если у формы есть data-endpoint, заявка уходит сама (имя, контакт и что интересует)
     и посетитель видит «Спасибо». Нет адреса или он не ответил — честно показываем текст для Telegram.
     Поле «что известно о семье» есть только на странице фильма; на главной — скрытое «что интересует».
     ===================================================================== */
  (function () {
    var form = $('#leadForm'); if (!form) return;
    var fb = $('#leadFallback'), sent = $('#leadSent'), ta = $('#leadText'), err = $('#f-err'), copyB = $('#leadCopy'), btn = $('button[type="submit"]', form);
    var copyT = copyB && $('span', copyB) ? $('span', copyB).textContent : 'Copy'; /* подпись кнопки со страницы */
    function bad(id, on_) { var f = d.getElementById(id); if (f) f.closest('.field') && f.closest('.field').classList.toggle('is-bad', on_); if (f) f.setAttribute('aria-invalid', on_ ? 'true' : 'false'); }
    function show(box) { form.hidden = true; box.hidden = false; box.focus({ preventScroll: true }); box.scrollIntoView({ block: 'center', behavior: RM ? 'auto' : 'smooth' }); }
    function goal(id) { try { if (W.ym && W.ISTOK_YM) W.ym(W.ISTOK_YM, 'reachGoal', id); } catch (e) {} }
    var checkContact = contactField(form.contact);
    on(form, 'submit', function (e) {
      e.preventDefault();
      var cr = checkContact(), name = form.name.value.trim(), contact = cr.ok ? cr.value : '', fam = form.family ? form.family.value.trim() : '', ok = form.consent.checked;
      var goals = $$('input[name="goal"]:checked', form).map(function (x) { return x.value; });
      var msgs = [];
      bad('f-name', !name);
      if (!name) msgs.push('tell us your name');
      if (!cr.ok) msgs.push(form.contact.value.trim() ? 'check your phone number or Telegram: see the hint under the field' : 'leave a phone number or your Telegram @username');
      if (!ok) msgs.push('tick the consent to data processing');
      if (msgs.length) {
        err.textContent = 'To send your request, ' + msgs.join(', ') + '.'; err.hidden = false;
        var first = !name ? form.name : !cr.ok ? form.contact : form.consent; first.focus();
        return;
      }
      err.hidden = true;
      var subj = form.getAttribute('data-subject') || 'Free assessment request';
      var about = form.getAttribute('data-about') || (form.family && form.family.type === 'hidden' ? 'Comment' : 'What you know about your family');
      var txt = 'Hello! ' + subj + ' from the Istok website.\n' +
        'Name: ' + name + '\n' + 'Contact: ' + contact + '\n' +
        (goals.length ? 'What I want to find: ' + goals.join(', ') + '\n' : '') +
        (fam ? about + ': ' + fam + '\n' : '') +
        'Consent to data processing: yes';
      ta.value = txt;
      /* в СМС коротко: номер отправителя и так виден, а длинный текст режется на несколько платных сообщений */
      var sms = $('#leadSms');
      if (sms) sms.href = smsUrl('Request from the Istok website. ' + name + ', ' + contact + (goals.length ? '. ' + goals.join(', ') : '') + (fam ? '. ' + fam.slice(0, 160) : ''));
      var url = form.getAttribute('data-endpoint');
      if (!url || !W.fetch) { show(fb); return; }
      btn.disabled = true;
      var ctl = W.AbortController ? new AbortController() : null, tm = setTimeout(function () { if (ctl) ctl.abort(); }, 12000);
      fetch(url, {
        method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, signal: ctl ? ctl.signal : undefined,
        body: JSON.stringify({ subject: subj, name: name, contact: contact, about: fam, goals: goals.join(', '), consent: true, page: W.location.pathname, utm: otkuda(), text: txt })
      }).then(function (r) { return r.json(); }).then(function (j) {
        clearTimeout(tm); btn.disabled = false;
        /* у формы может быть своя цель Метрики вдобавок к общей lead: на странице фильма — lead_film */
        if (j && j.ok) { goal('lead'); if (form.getAttribute('data-goal')) goal(form.getAttribute('data-goal')); show(sent); } else show(fb);
      }).catch(function () { clearTimeout(tm); btn.disabled = false; show(fb); });
    });
    on(copyB, 'click', function () {
      copyText(ta.value, function (ok) {
        $('span', copyB).textContent = ok ? 'Copied' : 'Select the text and copy it';
        if (!ok) { ta.focus(); ta.setSelectionRange(0, ta.value.length); }
        else toast('Request text copied. Paste it into the Telegram chat.');
      });
    });
    /* WhatsApp в запасном окне заявки: текст вставится в чат сам */
    on($('a[href*="wa.me/"]', fb), 'click', function (e) { e.currentTarget.href = waUrl(ta.value); });
    on($('a[href*="t.me/"]', fb), 'click', function (e) { e.currentTarget.href = tgUrl(ta.value); });
    on($('a[href*="max.ru/"]', fb), 'click', function () {
      copyNow(ta.value, function (ok) { toast(ok ? 'Text copied. Press “Start” in MAX and paste it into the chat.' : 'Copy the request text and paste it into the MAX chat.'); });
    });
    on($('#leadBack'), 'click', function () { fb.hidden = true; form.hidden = false; $('span', copyB).textContent = copyT; form.name.focus(); });
  })();

  /* =====================================================================
     Окно заказа сертификата «Мы сами с вами свяжемся» (просьба владельца 6 декабря 2026:
     «чтобы люди мне не писали»). Сразу открыта форма: имя, телефон или Telegram, согласие.
     Заказ уходит сам, в тот же Google-скрипт, что и заявки с главной; текст берётся из #ordText.
     WhatsApp и Telegram ниже (#ordSelf) — для тех, кому удобнее написать самим.
     ===================================================================== */
  (function () {
    var f = $('#ordForm'); if (!f) return;
    var sheet = $('#ordSheet'), self = $('#ordSelf'), done = $('#ordSent'), ta = $('#ordText'), err = $('.err', f), btn = $('button[type="submit"]', f);
    var check = contactField(f.contact);
    function goal(id) { try { if (W.ym && W.ISTOK_YM) W.ym(W.ISTOK_YM, 'reachGoal', id); } catch (e) {} }
    function sentView(s) { f.hidden = s; if (self) self.hidden = s; if (done) done.hidden = !s; }
    function fail() { err.textContent = 'Could not send. Message us with the buttons below: +7 922 008-97-61.'; err.hidden = false; }
    /* окно закрыли после отправки: в следующий раз в нём снова форма */
    on(sheet, 'close', function () { if (done && !done.hidden) sentView(false); });
    on(f, 'submit', function (e) {
      e.preventDefault();
      var name = f.name.value.trim(), cr = check(), msgs = [], fld = f.name.closest('.field');
      if (fld) fld.classList.toggle('is-bad', !name);
      f.name.setAttribute('aria-invalid', name ? 'false' : 'true');
      if (!name) msgs.push('tell us your name');
      if (!cr.ok) msgs.push(f.contact.value.trim() ? 'check your phone number or Telegram: see the hint under the field' : 'leave a phone number or your Telegram @username');
      if (!f.consent.checked) msgs.push('tick the consent to data processing');
      if (msgs.length) {
        err.textContent = 'To send your order, ' + msgs.join(', ') + '.'; err.hidden = false;
        (!name ? f.name : !cr.ok ? f.contact : f.consent).focus();
        return;
      }
      err.hidden = true;
      var url = f.getAttribute('data-endpoint'), subj = f.getAttribute('data-subject') || 'Certificate order', order = ta ? ta.value : '';
      if (!url || !W.fetch) { fail(); return; }
      btn.disabled = true;
      var ctl = W.AbortController ? new AbortController() : null, tm = setTimeout(function () { if (ctl) ctl.abort(); }, 12000);
      fetch(url, {
        method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, signal: ctl ? ctl.signal : undefined,
        body: JSON.stringify({ subject: subj, name: name, contact: cr.value, about: order, goals: '', consent: true, page: W.location.pathname, utm: otkuda(), text: order })
      }).then(function (r) { return r.json(); }).then(function (j) {
        clearTimeout(tm); btn.disabled = false;
        if (!(j && j.ok)) { fail(); return; }
        goal('lead');
        sentView(true);
        if (done) done.focus();
      }).catch(function () { clearTimeout(tm); btn.disabled = false; fail(); });
    });
  })();

  /* ---------- тарифы на телефоне: «Что входит» раскрывается по нажатию ---------- */
  $$('.ledger > li').forEach(function (li, i) {
    var ul = $('.what ul', li), sh = $('.short', li); if (!ul || !sh) return;
    ul.id = ul.id || 'incl-' + i;
    var b = d.createElement('button');
    b.type = 'button'; b.className = 'more'; b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-controls', ul.id);
    b.innerHTML = 'What’s included <svg class="ico" aria-hidden="true"><use href="#i-down"/></svg>';
    sh.parentNode.insertBefore(b, sh.nextSibling);
    on(b, 'click', function () { var o = li.classList.toggle('is-open'); b.setAttribute('aria-expanded', o ? 'true' : 'false'); });
  });

  /* ---------- картинки не тащатся мышью и не открываются отдельной вкладкой (замечание 5 декабря 2026) ---------- */
  on(d, 'dragstart', function (e) { if (e.target && (e.target.tagName === 'IMG' || (e.target.closest && e.target.closest('a[data-view], .leaf')))) e.preventDefault(); });
  on(d, 'contextmenu', function (e) { var t = e.target; if (t && (t.tagName === 'IMG' || (t.closest && t.closest('a[data-view], .leaf, .book-page, .stage-doc')))) e.preventDefault(); });

  /* =====================================================================
     Просмотр документа крупно
     ===================================================================== */
  var viewer = $('#viewer');
  var vPic = viewer && $('.vw-pic', viewer), vNote = viewer && $('.vw-note', viewer), vZoom = viewer && $('.vw-zoom', viewer);
  var vImg = null, zoomed = false;
  if (vPic) { vImg = d.createElement('img'); vImg.alt = ''; vImg.decoding = 'async'; vPic.appendChild(vImg); }
  /* увеличение: нажатая точка листа встаёт в центр, дальше лист можно двигать */
  function setZoom(z, cx, cy) {
    if (!vPic || !vImg) return;
    var r = vImg.getBoundingClientRect();
    zoomed = z; vPic.classList.toggle('is-zoom', z);
    if (vZoom) { vZoom.setAttribute('aria-pressed', z ? 'true' : 'false'); $('span', vZoom).textContent = z ? 'Zoom out' : 'Zoom in'; }
    if (z) {
      var fx = cx == null ? .5 : clamp((cx - r.left) / r.width, 0, 1), fy = cy == null ? .3 : clamp((cy - r.top) / r.height, 0, 1);
      vImg.style.width = Math.round(Math.max(r.width * 2.4, vPic.clientWidth * 1.6)) + 'px';
      vPic.scrollLeft = fx * vImg.offsetWidth - vPic.clientWidth / 2;
      vPic.scrollTop = fy * vImg.offsetHeight - vPic.clientHeight / 2;
    } else { vImg.style.width = ''; vPic.scrollLeft = 0; vPic.scrollTop = 0; }
  }
  if (vPic) {
    var drag = null, moved = false;
    on(vPic, 'pointerdown', function (e) { moved = false; if (!zoomed || e.pointerType !== 'mouse' || e.button) return; e.preventDefault(); drag = { x: e.clientX, y: e.clientY, l: vPic.scrollLeft, t: vPic.scrollTop }; });
    on(W, 'pointermove', function (e) {
      if (!drag) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 5) { moved = true; vPic.classList.add('is-drag'); }
      vPic.scrollLeft = drag.l - dx; vPic.scrollTop = drag.t - dy;
    });
    on(W, 'pointerup', function () { drag = null; vPic.classList.remove('is-drag'); });
    on(vPic, 'click', function (e) { if (moved) { moved = false; return; } if (e.target === vImg) setZoom(!zoomed, e.clientX, e.clientY); });
    on(vZoom, 'click', function () { setZoom(!zoomed); });
  }
  function openViewer(src, cap, ref, ex) {
    if (!viewer || typeof viewer.showModal !== 'function') { W.open(src, '_blank', 'noopener'); return; }
    var fc = $('figcaption', viewer);
    if (!vImg) { vImg = $('img', viewer); if (!vImg) { vImg = d.createElement('img'); fc.parentNode.insertBefore(vImg, fc); } }
    setZoom(false);
    vImg.src = src; vImg.alt = cap || '';
    fc.innerHTML = '<b>' + esc(cap || '') + '</b>' + (ref ? esc(ref) : '');
    /* пояснение к документу: «что это, как читать, что даёт семье» */
    var tpl = ex ? d.getElementById(ex) : null;
    /* другой лист того же дела: рассказ остаётся на месте, меняется только картинка */
    var same = viewer.open && tpl && vNote && vNote.getAttribute('data-ex') === ex;
    if (vNote && !same) { vNote.innerHTML = ''; if (tpl && tpl.content) vNote.appendChild(tpl.content.cloneNode(true)); vNote.hidden = !tpl; vNote.setAttribute('data-ex', ex || ''); }
    if (vNote) $$('.vn-leaves a', vNote).forEach(function (l) { if (l.getAttribute('href') === src) l.setAttribute('aria-current', 'true'); else l.removeAttribute('aria-current'); });
    viewer.classList.toggle('has-note', !!tpl);
    if (!viewer.open) viewer.showModal();
    if (vNote && !same) vNote.scrollTop = 0;
  }
  if (viewer) {
    on($('[data-close]', viewer), 'click', function () { viewer.close(); });
    on(viewer, 'click', function (e) { if (e.target === viewer) viewer.close(); });
    on(viewer, 'close', function () { setZoom(false); if (vImg) vImg.removeAttribute('src'); });
  }
  on(d, 'click', function (e) {
    var a = e.target.closest && e.target.closest('a[data-view]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault();
    openViewer(a.getAttribute('href'), a.getAttribute('data-cap'), a.getAttribute('data-ref'), a.getAttribute('data-explain'));
  });

  /* =====================================================================
     Подарок на главной: конверт открывается, имя сразу на сертификате
     ===================================================================== */
  (function () {
    var env = $('#env'); if (!env) return;
    var inp = $('#giftFor'), go = $('#giftGo'), outs = $$('[data-gift="for"]'), envTo = $$('[data-gift="env"]');
    function upd() {
      var v = ((inp && inp.value) || '').trim(), f = v || 'Mum and Dad', cls = f.length > 28 ? 'xlong' : f.length > 17 ? 'long' : '';
      outs.forEach(function (el) { el.textContent = f; el.className = cls; });
      envTo.forEach(function (el) { el.textContent = f; });
    }
    on(inp, 'input', upd);
    /* имя переносим в конструктор открытки без адресной строки */
    on(go, 'click', function () { try { var v = ((inp && inp.value) || '').trim(); if (v) sessionStorage.setItem('istok_gift_for', v); } catch (e) {} });
    if (RM || !('IntersectionObserver' in W)) { env.classList.add('is-open'); return; }
    var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { env.classList.add('is-open'); io.disconnect(); } }, { threshold: .55 });
    io.observe(env);
  })();

  /* =====================================================================
     МЕТРИКА: нажатия на Telegram, WhatsApp, MAX, телефон и СМС — цели tg, wa, max, call, sms.
     Видно, сколько людей пытались написать или позвонить, даже без заявки с формы.
     Слушаем на погружении: обработчики страниц ниже меняют ссылку и отменяют переход.
     ===================================================================== */
  (function () {
    function goal(id) { try { if (W.ym && W.ISTOK_YM) W.ym(W.ISTOK_YM, 'reachGoal', id); } catch (e) {} }
    on(d, 'click', function (e) {
      var a = e.target.closest && e.target.closest('a[href]'); if (!a) return;
      var h = a.getAttribute('href') || '';
      var id = /\/\/t\.me\//.test(h) ? 'tg' : /\/\/(wa\.me|api\.whatsapp\.com)\//.test(h) ? 'wa' : /\/\/max\.ru\//.test(h) ? 'max' : /^tel:/.test(h) ? 'call' : /^sms:/.test(h) ? 'sms' : '';
      if (id) goal(id);
    }, true);
  })();

  /* =====================================================================
     ОТКРЫТКА: бонус, живой сертификат, заказ через Telegram
     ===================================================================== */
  (function () {
    var page = $('body.svet-gift'); if (!page) return;
    try { if (!sessionStorage.getItem('istok_utm') && !/[?&]utm_/.test(location.search)) sessionStorage.setItem('istok_utm', JSON.stringify({ utm_campaign: page.getAttribute('data-campaign') || 'srbija' })); } catch (e) {}

    /* дней до Нового года */
    var now = new Date(), ny = new Date(now.getFullYear() + 1, 0, 1), days = Math.ceil((ny - now) / 864e5);
    $$('[data-days]').forEach(function (el) {
      if (days <= 45) { el.innerHTML = 'Time left before New Year: <b>' + days + '</b>&nbsp;' + plural(days, 'day', 'days', 'days'); el.hidden = false; }
    });

    /* бонус для читателей канала: ?b=10 | card | meet; без b, но с utm_source=serbia — открытка */
    var BONUS = {
      '10': '10% off any package',
      'card': 'a printed certificate card delivered within Serbia, free',
      'meet': 'a meeting in person: we show you a real report book'
    };
    var bonus = null;
    try {
      var qs = new URLSearchParams(location.search);
      bonus = BONUS[qs.get('b')] || (/serbia/i.test(qs.get('utm_source') || '') ? BONUS.card : null);
    } catch (e) {}
    if (bonus) {
      $$('[data-promo]').forEach(function (el) {
        var t = $('[data-promo-text]', el) || el;
        t.innerHTML = 'For readers of “Serbia — LIVE”: with the word <b>SERBIA</b>: ' + bonus;
        el.hidden = false;
      });
      $$('[data-promo-note]').forEach(function (el) { el.hidden = false; });
    }
    var bonusPlain = bonus ? bonus.replace(/&nbsp;/g, ' ') : '';

    /* конструктор сертификата */
    /* цена: рубли или евро — по переключателю «Где вы живёте»; без переключателя (старый конверт) — евро */
    var PKG = {
      first: ['Expert Check', { rub: '€400', eur: '400 €' }, 'Expert Check · an answer to one question about your family'],
      sud: ['An Ancestor’s Story', { rub: '€500', eur: '500 €' }, '“An Ancestor’s Story” research'],
      line: ['Back to 1800', { rub: '€800', eur: '800 €' }, '“Back to 1800” research · one surname'],
      rod: ['Complete Research', { rub: '€1,300', eur: '1 300 €' }, 'Complete Research · one surname'],
      four: ['Four Family Lines', { rub: '€4,000', eur: '4 000 €' }, '“Four Family Lines” research · all grandparents'],
      card: ['Gift card', {}, '']
    };
    function cur() { var r = $('input[name="cur"]:checked'); return r ? r.value : 'eur'; }
    function price(k) { return PKG[k][1][cur()] || PKG[k][1].eur; }
    var inFor = $('#inFor'), inFrom = $('#inFrom'), sums = $('#cardSums');
    var cFor = $$('[data-out="for"]'), cFrom = $$('[data-out="from"]'), cPkg = $$('[data-out="pkg"]');
    var pickName = $('#pickName'), pickPrice = $('#pickPrice'), note = $('#orderNote');
    var sum = 250, touched = false;
    function pkg() { var r = $('input[name="pkg"]:checked'); return r ? r.value : 'line'; }
    function forText() { return ((inFor && inFor.value) || '').trim() || 'Mum and Dad'; }
    function render() {
      var f = forText(), cls = f.length > 28 ? 'xlong' : f.length > 17 ? 'long' : '';
      cFor.forEach(function (el) { el.textContent = f; el.className = cls; });
      var fr = ((inFrom && inFrom.value) || '').trim();
      cFrom.forEach(function (el) { el.textContent = fr ? 'from ' + fr : 'with love'; });
      var k = pkg();
      /* подарочная карта только в евро: в рублях выбор переходит на «До 1800 года» */
      if (k === 'card' && cur() !== 'eur') { var rl = $('input[name="pkg"][value="line"]'); if (rl) rl.checked = true; k = 'line'; }
      if (sums) sums.hidden = k !== 'card';
      var pk = k === 'card' ? 'Gift card · ' + sum + ' € towards any research' : PKG[k][2];
      cPkg.forEach(function (el) { el.textContent = pk; });
      if (pickName) pickName.textContent = PKG[k][0];
      if (pickPrice) pickPrice.textContent = k === 'card' ? sum + ' €' : 'from ' + price(k);
    }
    function setPkg(k) { var r = $('input[name="pkg"][value="' + k + '"]'); if (r) { r.checked = true; touched = true; render(); } }
    function tailMsg() { return bonusPlain || !page.hasAttribute('data-campaign') ? (bonusPlain ? '\nBonus for readers of “Serbia — LIVE”: ' + bonusPlain + '.' : '') + '\nCode word: SERBIA' : ''; }
    function orderMsg() {
      var tail = tailMsg();
      if (!touched) return 'Hello! I’d like to give a “Your Family History” certificate. Which package would suit?' + tail;
      var k = pkg(), fr = ((inFrom && inFrom.value) || '').trim();
      var what = k === 'card' ? 'a gift card of ' + sum + ' €' : '«' + PKG[k][0] + '” (from ' + price(k) + ')';
      return 'Hello! I’d like a “Your Family History” gift certificate.\nFor: ' + forText() + (fr ? '\nFrom: ' + fr : '') + '\nPackage: ' + what + tail;
    }
    /* окно «Куда отправить заказ?»: WhatsApp с готовым текстом или Telegram (текст копируем) */
    var sheet = $('#ordSheet'), sheetText = $('#ordText'), sheetCopy = $('#ordCopy');
    var sheetWa = $('#ordWa'), sheetTg = $('#ordTg'), sheetNote = $('#ordNote');
    function showSheet(msg, why) {
      if (!sheet || typeof sheet.showModal !== 'function') { location.href = waUrl(msg); return; }
      sheetText.value = msg;
      if (sheetWa) sheetWa.href = waUrl(msg);
      if (sheetTg) sheetTg.href = tgUrl(msg);
      if (sheetCopy) $('span', sheetCopy).textContent = 'Copy text';
      if (sheetNote) sheetNote.textContent = why || '';
      if (!sheet.open) sheet.showModal();
      if (!why) ($('#ord-h') || sheetWa || sheet).focus();
      else { sheetText.focus(); sheetText.setSelectionRange(0, msg.length); }
    }
    /* Telegram откроется с готовым текстом (tgUrl). На всякий случай текст ещё и копируем:
       старые версии Telegram и Telegram в браузере могут его не вставить */
    function goTg(msg) {
      copyText(msg, function (ok) {
        var t = ok ? 'Opening Telegram with your order text. If it does not appear, paste it: the text has been copied.' : 'Opening Telegram with your order text.';
        if (note) { note.textContent = t; note.className = 'order-note ok'; }
        if (sheetNote && sheet && sheet.open) sheetNote.textContent = t;
        toast(t);
        setTimeout(function () { location.href = tgUrl(msg); }, 900);
      });
    }
    if (sheet) {
      on($('[data-close]', sheet), 'click', function () { sheet.close(); });
      on(sheet, 'click', function (e) { if (e.target === sheet) sheet.close(); });
      on(sheetCopy, 'click', function () {
        sheetText.focus(); sheetText.setSelectionRange(0, sheetText.value.length);
        copyText(sheetText.value, function (ok) { $('span', sheetCopy).textContent = ok ? 'Copied' : 'Select the text and copy it'; });
      });
      on(sheetTg, 'click', function (e) {
        e.preventDefault();
        goTg(sheetText.value);
      });
    }
    function order(custom) { showSheet(custom ? custom + tailMsg() : orderMsg()); }
    if (inFor) {
      /* имя, вписанное на главной в «Родословная в подарок» */
      try { var preFor = sessionStorage.getItem('istok_gift_for'); if (preFor && !inFor.value) { inFor.value = preFor; touched = true; } } catch (e) {}
      var touch = function () { touched = true; render(); };
      on(inFor, 'input', touch); on(inFrom, 'input', touch);
      $$('input[name="pkg"]').forEach(function (r) { on(r, 'change', touch); });
      if (sums) $$('button', sums).forEach(function (b) {
        b.setAttribute('aria-pressed', b.getAttribute('data-sum') === String(sum) ? 'true' : 'false');
        on(b, 'click', function () {
          $$('button', sums).forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
          sum = +b.getAttribute('data-sum'); touch();
        });
      });
      on($('#orderBtn'), 'click', function () { touched = true; order(); });
      on(d, 'istok:cur', render);
      render();
    }
    $$('[data-pick]').forEach(function (a) { on(a, 'click', function () { setPkg(a.getAttribute('data-pick')); }); });
    /* ссылки на мессенджеры на этой странице несут текст заказа: в WhatsApp он вставится сам,
       для Telegram копируем; «Заказать сертификат» (data-choose) открывает окно выбора */
    on(d, 'click', function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target.closest && e.target.closest('a[href*="t.me/"], a[href*="wa.me/"]');
      if (!a || a.hasAttribute('data-direct')) return;
      var k = a.getAttribute('data-pkg'); if (k) setPkg(k);
      var c = a.getAttribute('data-msg'), msg = c ? c + tailMsg() : orderMsg();
      if (a.href.indexOf('wa.me/') > -1) { a.href = waUrl(msg); return; }
      e.preventDefault();
      if (a.hasAttribute('data-choose')) showSheet(msg); else goTg(msg);
    });

    /* пылинки в луче лампы — под Новый год они похожи на снег */
    var hero = $('[data-lamp]'), cv = $('.motes', hero || d);
    /* сертификат на первом экране: темнеет, когда лампу уводят от него */
    var hc = $('.hero-cert', hero || d), hcx = 0, hcy = 0, shade = -1;
    function hcPos() {
      if (!hc || !hero) return;
      var sb = $('.stage', hero).getBoundingClientRect(), r = hc.getBoundingClientRect();
      hcx = r.left - sb.left + r.width / 2; hcy = r.top - sb.top + r.height / 2;
    }
    function hcShade(lx, ly, R) {
      if (!hc) return;
      var dist = Math.sqrt((lx - hcx) * (lx - hcx) + (ly - hcy) * (ly - hcy));
      var v = Math.round(clamp((dist - R * .45) / (R * 1.3), 0, 1) * 70) / 100;
      if (v !== shade) { shade = v; hc.style.setProperty('--shade', v); }
    }
    hcPos(); resizeFns.push(hcPos);
    if (!hero || !cv || RM || !cv.getContext) return;
    var ctx = cv.getContext('2d'), dpr = Math.min(W.devicePixelRatio || 1, 2), Wc = 0, Hc = 0, ps = [];
    function sz() { Wc = cv.clientWidth; Hc = cv.clientHeight; cv.width = Wc * dpr; cv.height = Hc * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    function mk(y) { return { x: Math.random() * Wc, y: y == null ? Math.random() * Hc : y, r: Math.random() * 1.6 + .5, s: Math.random() * .35 + .12, w: Math.random() * 1.1 + .3, p: Math.random() * 6.28, a: Math.random() * .55 + .35 }; }
    sz(); resizeFns.push(sz);
    var N = Wc < 700 ? 70 : 140; for (var i = 0; i < N; i++) ps.push(mk());
    hero._onFrame = function (lx, ly, R, grow) {
      hcShade(lx, ly, R);
      ctx.clearRect(0, 0, Wc, Hc);
      var R2 = R * 1.15;
      for (var i = 0; i < ps.length; i++) {
        var f = ps[i]; f.y += f.s; f.p += .012; f.x += Math.sin(f.p) * f.w * .25;
        if (f.y > Hc + 4) ps[i] = f = mk(-4);
        var dx = f.x - lx, dy = f.y - ly, dist = Math.sqrt(dx * dx + dy * dy);
        var lit_ = clamp(1 - dist / R2, 0, 1); if (lit_ <= 0) continue;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283);
        ctx.fillStyle = 'rgba(255,226,170,' + (f.a * lit_).toFixed(3) + ')'; ctx.fill();
      }
    };
  })();
})();
