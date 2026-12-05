/* =====================================================================
   «Исток» · страница-сертификат для рекламы в Сербии (/srbija).
   Работает вместе с общим svet.js (меню, просмотр документов, лента).
   Здесь: бонус из ссылки (?b=10|card|meet) и метки utm, конверт,
   живой сертификат, заказ через Telegram (текст копируется, чат открывается).
   Сервера заявок на сайте нет: заказ уходит только через Telegram.
   ===================================================================== */
(function () {
  'use strict';
  var d = document, W = window, h = d.documentElement;
  var RM = h.classList.contains('rm');
  var TG = 'https://t.me/+79220089761';
  W.srReady = true;

  function $(s, r) { return (r || d).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); }
  function on(el, ev, fn, opt) { if (el) el.addEventListener(ev, fn, opt || false); }
  function plural(n, one, few, many) { var a = n % 10, b = n % 100; if (a === 1 && b !== 11) return one; if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return few; return many; }
  function clean(s, max) { return String(s || '').replace(/\s+/g, ' ').trim().slice(0, max || 40); }

  /* Яндекс Метрика: шаги к заказу. Счётчик вставляет сборка сайта; без него (предпросмотр, черновик) молчим.
     Цели sr_name, sr_package, sr_order; те же шаги — в параметрах визита, они видны и без настройки целей */
  var STEP = { sr_name: 'вписал имя', sr_package: 'выбрал пакет', sr_order: 'нажал «Заказать»' }, sent = {};
  function goal(id, once) {
    if (once && sent[id]) return;
    sent[id] = true;
    try {
      if (!W.ym || !W.ISTOK_YM) return;
      var p = {}; p[STEP[id]] = 1;
      W.ym(W.ISTOK_YM, 'reachGoal', id);
      W.ym(W.ISTOK_YM, 'params', { 'Сербия, шаги': p });
    } catch (e) {}
  }

  /* =====================================================================
     1. Бонус и метки из ссылки. Если в ссылке их нет — берём из прошлого
        захода (30 дней), чтобы человек, вернувшийся позже, не потерял бонус.
     ===================================================================== */
  var BONUS = {
    '10': { html: 'скидка 10&nbsp;% на&nbsp;любой пакет', text: 'скидка 10 % на любой пакет' },
    'card': { html: 'печатная открытка-сертификат с&nbsp;доставкой по&nbsp;Сербии в&nbsp;подарок', text: 'печатная открытка-сертификат с доставкой по Сербии в подарок' },
    'meet': { html: 'личная встреча: покажем настоящий отчёт-книгу и&nbsp;ответим на&nbsp;вопросы', text: 'личная встреча: покажем настоящий отчёт-книгу и ответим на вопросы' }
  };
  var UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
  var KEY = 'istok_sr', bonusKey = null, utm = {};
  (function () {
    var qs = null, fromUrl = false;
    try { qs = new URLSearchParams(W.location.search); } catch (e) {}
    if (qs) {
      UTM_KEYS.forEach(function (k) { var v = qs.get(k); if (v) { utm[k] = v.replace(/[^\w.\-]/g, '').slice(0, 60); fromUrl = true; } });
      var b = qs.get('b');
      if (b && BONUS[b]) { bonusKey = b; fromUrl = true; }
      /* ссылка из канала без b= — открытка, как в посте по умолчанию */
      if (!bonusKey && /serbia/i.test(utm.utm_source || '')) bonusKey = 'card';
    }
    if (fromUrl) {
      try { localStorage.setItem(KEY, JSON.stringify({ b: bonusKey, utm: utm, t: Date.now() })); } catch (e) {}
      return;
    }
    try {
      var s = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (s && s.t && Date.now() - s.t < 30 * 864e5) {
        if (s.b && BONUS[s.b]) bonusKey = s.b;
        if (s.utm && typeof s.utm === 'object') UTM_KEYS.forEach(function (k) { if (s.utm[k]) utm[k] = String(s.utm[k]).replace(/[^\w.\-]/g, '').slice(0, 60); });
      }
    } catch (e) {}
  })();
  var bonus = bonusKey ? BONUS[bonusKey] : null;

  if (bonus) {
    $$('[data-promo]').forEach(function (el) {
      var t = $('[data-promo-text]', el) || el;
      t.innerHTML = 'Для читателей «Сербия&nbsp;— LIVE»: по&nbsp;слову <b>СЕРБИЯ</b>&nbsp;— ' + bonus.html;
      el.hidden = false;
    });
    $$('[data-bonus-line]').forEach(function (el) { $('span', el).innerHTML = 'Ваш бонус: ' + bonus.html; el.hidden = false; });
    $$('[data-bonus-only]').forEach(function (el) { el.hidden = el.getAttribute('data-bonus-only') !== bonusKey; });
    if (bonusKey === 'meet') { var m = $('#vstrecha'); if (m) m.classList.add('is-bonus'); }
  }

  /* дней до Нового года — в финале (только в декабре) */
  (function () {
    var now = new Date(), ny = new Date(now.getFullYear() + 1, 0, 1), days = Math.ceil((ny - now) / 864e5);
    if (now.getMonth() !== 11) return;
    $$('[data-days]').forEach(function (el) {
      el.innerHTML = 'До&nbsp;Нового года&nbsp;— <b>' + days + '</b>&nbsp;' + plural(days, 'день', 'дня', 'дней');
      el.hidden = false;
    });
  })();

  /* =====================================================================
     2. Живой сертификат
     ===================================================================== */
  var inFor = $('#inFor'), inFrom = $('#inFrom'), sums = $('#cardSums');
  var outFor = $$('[data-out="for"]'), outEnv = $$('[data-out="env"]'), outFrom = $$('[data-out="from"]'), outPkg = $$('[data-out="pkg"]');
  var pickName = $('#pickName'), pickPrice = $('#pickPrice'), note = $('#orderNote');
  var chips = $$('.sr-chips [data-for]');
  var dock = $('#dockGo');
  var DEF_FOR = 'мамы и папы';
  var sum = 250, named = false, pkgChosen = false;

  function radio() { return $('input[name="pkg"]:checked') || $('input[name="pkg"][value="line"]'); }
  function forText() { return clean(inFor && inFor.value); }
  function fromText() { return clean(inFrom && inFrom.value); }
  function sizeCls(s, a, b) { return s.length > b ? 'xlong' : s.length > a ? 'long' : ''; }
  function dockLabel() { if (dock) dock.textContent = named ? 'Заказать сертификат' : 'Вписать имя'; }

  function render() {
    var f = forText() || DEF_FOR, fc = sizeCls(f, 22, 34), ec = sizeCls(f, 20, 30);
    outFor.forEach(function (el) { el.textContent = f; el.classList.remove('long', 'xlong'); if (fc) el.classList.add(fc); });
    outEnv.forEach(function (el) { el.textContent = f; el.className = ec; });
    var fr = fromText();
    outFrom.forEach(function (el) { el.textContent = fr ? 'от ' + fr : 'с любовью'; });
    var r = radio(), k = r.value;
    if (sums) sums.hidden = k !== 'card';
    var pk = k === 'card' ? 'Подарочная карта · ' + sum + ' € на любое исследование' : r.getAttribute('data-cert');
    outPkg.forEach(function (el) { el.textContent = pk; });
    if (pickName) pickName.textContent = r.getAttribute('data-name');
    if (pickPrice) pickPrice.textContent = k === 'card' ? sum + ' €' : r.getAttribute('data-price');
    var cur = forText().toLowerCase();
    chips.forEach(function (c) { c.setAttribute('aria-pressed', c.getAttribute('data-for') === cur ? 'true' : 'false'); });
    dockLabel();
  }

  /* имя «вписывается чернилами», а красный карандаш подчёркивает его заново */
  function ink() {
    if (RM) return;
    $$('.sr-stage .c-name, .sr-final-cert .c-name').forEach(function (n) {
      var b = $('b', n); if (!b) return;
      b.classList.remove('ink'); n.classList.add('is-wet');
      void b.offsetWidth;
      b.classList.add('ink');
      setTimeout(function () { n.classList.remove('is-wet'); }, 650);
    });
  }

  on(inFor, 'input', function () { named = !!forText(); render(); });
  on(inFor, 'change', function () { if (forText()) { ink(); goal('sr_name', true); } });
  on(inFrom, 'input', render);
  chips.forEach(function (c) {
    on(c, 'click', function () {
      if (!inFor) return;
      inFor.value = c.getAttribute('data-for'); named = true; render(); ink(); goal('sr_name', true);
    });
  });
  $$('input[name="pkg"]').forEach(function (r) { on(r, 'change', function () { pkgChosen = true; render(); goal('sr_package', true); }); });
  if (sums) $$('button', sums).forEach(function (b) {
    b.setAttribute('aria-pressed', b.getAttribute('data-sum') === String(sum) ? 'true' : 'false');
    on(b, 'click', function () {
      $$('button', sums).forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      sum = +b.getAttribute('data-sum'); pkgChosen = true; render(); goal('sr_package', true);
    });
  });
  function setPkg(k) { var r = $('input[name="pkg"][value="' + k + '"]'); if (r) { r.checked = true; pkgChosen = true; render(); goal('sr_package', true); } }
  $$('[data-pick]').forEach(function (a) { on(a, 'click', function () { setPkg(a.getAttribute('data-pick')); }); });

  /* на телефоне клавиатура закрывает пол-экрана: стараемся держать имя на сертификате в виду */
  function keepCertInView() {
    var vv = W.visualViewport, nm = $('.sr-stage .c-name'), el = d.activeElement;
    if (!vv || !nm || !el || el.tagName !== 'INPUT') return;
    var nr = nm.getBoundingClientRect(), ir = el.getBoundingClientRect();
    var top = vv.offsetTop + 8, bottom = vv.offsetTop + vv.height - 8;
    if (nr.top >= top || ir.bottom > bottom) return;
    var dy = Math.min(top - nr.top, bottom - ir.bottom);
    if (dy > 4) W.scrollBy(0, -dy);
  }
  if (W.matchMedia && matchMedia('(pointer: coarse)').matches) {
    [inFor, inFrom].forEach(function (i) { on(i, 'focus', function () { setTimeout(keepCertInView, 450); }); });
  }

  /* =====================================================================
     3. Конверт: клапан открывается, сертификат выходит и ложится сверху
     ===================================================================== */
  var stage = $('#srStage'), replay = $('#srReplay'), timers = [];
  function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
  function openEnv() {
    if (!stage) return;
    timers.forEach(clearTimeout); timers = [];
    if (RM || !stage.classList.contains('sr-js')) { stage.classList.add('is-open', 'is-out', 'is-front'); return; }
    later(function () { stage.classList.add('is-open'); }, 200);
    later(function () { stage.classList.add('is-out'); }, 720);
    later(function () { stage.classList.add('is-front'); ink(); }, 1420);
    later(function () { if (replay) replay.hidden = false; }, 2500);
  }
  function closeAndOpen() {
    if (!stage) return;
    timers.forEach(clearTimeout); timers = [];
    stage.classList.add('is-hide');
    later(function () {
      stage.classList.add('no-anim');
      stage.classList.remove('is-open', 'is-out', 'is-front');
      void stage.offsetWidth;
      stage.classList.remove('no-anim', 'is-hide');
      later(openEnv, 500);
    }, 320);
  }
  on(replay, 'click', closeAndOpen);
  if (stage) {
    var go = function () {
      if ('IntersectionObserver' in W) {
        var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { io.disconnect(); openEnv(); } }, { threshold: .35 });
        io.observe(stage);
      } else openEnv();
    };
    /* ждём шрифты (не дольше секунды), чтобы имя не «прыгало» во время открытия */
    var started = false, start = function () { if (!started) { started = true; go(); } };
    if (d.fonts && d.fonts.ready) d.fonts.ready.then(start, start);
    setTimeout(start, 1000);
  }

  /* =====================================================================
     4. Заказ: текст в буфер и Telegram; если копирование не вышло — окно с текстом
     ===================================================================== */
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
  var toastEl = $('#toast'), toastT = 0;
  function toast(text) {
    if (!toastEl) return;
    toastEl.textContent = text; toastEl.classList.add('is-on');
    clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove('is-on'); }, 3600);
  }

  function tailMsg() {
    var t = '';
    if (bonus) t += '\nБонус для читателей «Сербия — LIVE»: ' + bonus.text + '.';
    t += '\nКодовое слово: СЕРБИЯ';
    var u = UTM_KEYS.filter(function (k) { return utm[k]; }).map(function (k) { return k + '=' + utm[k]; });
    if (u.length) t += '\nМетки: ' + u.join(', ');
    return t;
  }
  function orderMsg() {
    var r = radio(), k = r.value, f = forText(), fr = fromText();
    var what = k === 'card' ? 'подарочная карта на ' + sum + ' €' : '«' + r.getAttribute('data-name') + '», ' + r.getAttribute('data-price');
    if (!pkgChosen) what += ' — или подскажите, что лучше';
    return 'Здравствуйте! Хочу подарочный сертификат «История вашего рода».' +
      (f ? '\nКому: для ' + f : '') + (fr ? '\nОт кого: ' + fr : '') +
      '\nЧто дарю: ' + what + tailMsg();
  }
  var sheet = $('#ordSheet'), sheetText = $('#ordText'), sheetCopy = $('#ordCopy');
  function showSheet(msg) {
    if (!sheet || typeof sheet.showModal !== 'function') { W.location.href = TG; return; }
    sheetText.value = msg; $('span', sheetCopy).textContent = 'Скопировать';
    sheet.showModal(); sheetText.focus(); sheetText.setSelectionRange(0, msg.length);
  }
  if (sheet) {
    on($('[data-close]', sheet), 'click', function () { sheet.close(); });
    on(sheet, 'click', function (e) { if (e.target === sheet) sheet.close(); });
    on(sheetCopy, 'click', function () {
      sheetText.focus(); sheetText.setSelectionRange(0, sheetText.value.length);
      copyText(sheetText.value, function (ok) { $('span', sheetCopy).textContent = ok ? 'Скопировано' : 'Выделите текст и скопируйте'; });
    });
  }
  function order(custom) {
    goal('sr_order');
    var msg = custom ? custom + tailMsg() : orderMsg();
    copyText(msg, function (ok) {
      if (!ok) { showSheet(msg); return; }
      if (note) { note.textContent = 'Текст заказа скопирован — вставьте его в чат Telegram.'; note.className = 'order-note ok'; }
      toast('Текст заказа скопирован. Открываем Telegram — вставьте текст в чат.');
      setTimeout(function () { W.location.href = TG; }, 900);
    });
  }
  on($('#orderBtn'), 'click', function () { order(); });

  /* все ссылки на Telegram на этой странице идут через заказ (кроме «Открыть Telegram» в окне) */
  on(d, 'click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href*="t.me/"]');
    if (!a || a.hasAttribute('data-direct')) return;
    e.preventDefault();
    order(a.getAttribute('data-msg'));
  });

  /* нижняя панель на телефоне: сначала «Вписать имя», после — «Заказать сертификат» */
  on(dock, 'click', function (e) {
    e.preventDefault();
    if (named) { order(); return; }
    var fld = inFor && inFor.closest('.field');
    if (fld) fld.scrollIntoView({ block: 'center', behavior: RM ? 'auto' : 'smooth' });
    if (inFor) setTimeout(function () { inFor.focus({ preventScroll: true }); }, RM ? 0 : 420);
  });

  render();

  /* =====================================================================
     5. Снег в луче лампы: только на первом экране, только пока его видно
     ===================================================================== */
  (function () {
    var cv = $('.sr-snow'); if (!cv || RM || !cv.getContext) return;
    var hero = cv.parentNode, ctx = cv.getContext('2d'), dpr = Math.min(W.devicePixelRatio || 1, 2);
    var Wc = 0, Hc = 0, ps = [], run = false, raf = 0;
    function size() { Wc = cv.clientWidth; Hc = cv.clientHeight; cv.width = Wc * dpr; cv.height = Hc * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    function mk(y) { return { x: Math.random() * Wc, y: y == null ? Math.random() * Hc : y, r: Math.random() * 1.5 + .5, s: Math.random() * .4 + .18, w: Math.random() * 1.2 + .3, p: Math.random() * 6.28, a: Math.random() * .5 + .25 }; }
    size();
    var N = Wc < 700 ? 55 : 110; for (var i = 0; i < N; i++) ps.push(mk());
    /* свет падает туда, где лежит конверт */
    function pool() {
      var st = stage && stage.getBoundingClientRect(), hb = hero.getBoundingClientRect();
      if (!st) return { x: Wc * .5, y: Hc * .4, R: Math.max(Wc, Hc) * .5 };
      return { x: st.left - hb.left + st.width / 2, y: st.top - hb.top + st.height * .45, R: Math.max(st.width * 1.1, 360) };
    }
    var P = pool();
    function frame() {
      if (!run) return;
      ctx.clearRect(0, 0, Wc, Hc);
      for (var i = 0; i < ps.length; i++) {
        var f = ps[i]; f.y += f.s; f.p += .01; f.x += Math.sin(f.p) * f.w * .22;
        if (f.y > Hc + 4) ps[i] = f = mk(-4);
        var dx = f.x - P.x, dy = f.y - P.y, lit = 1 - Math.sqrt(dx * dx + dy * dy) / P.R;
        var al = f.a * (.25 + .75 * Math.max(0, lit));
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283);
        ctx.fillStyle = 'rgba(255,236,200,' + al.toFixed(3) + ')'; ctx.fill();
      }
      raf = requestAnimationFrame(frame);
    }
    function startS() { if (!run) { run = true; raf = requestAnimationFrame(frame); } }
    function stopS() { run = false; cancelAnimationFrame(raf); }
    var rzT = 0;
    on(W, 'resize', function () { clearTimeout(rzT); rzT = setTimeout(function () { size(); P = pool(); }, 150); });
    on(W, 'scroll', function () { if (run) P = pool(); }, { passive: true });
    if ('IntersectionObserver' in W) new IntersectionObserver(function (es) { if (es[0].isIntersecting) startS(); else stopS(); }).observe(hero);
    else startS();
    on(d, 'visibilitychange', function () { if (d.hidden) stopS(); else if (hero.getBoundingClientRect().bottom > 0) startS(); });
  })();
})();
