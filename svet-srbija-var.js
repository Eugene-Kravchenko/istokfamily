/* =====================================================================
   «Исток» · страницы-сертификаты: /srbija «Книга рода» (реклама в Сербии; черновики lampa и delo)
   и /podarok на основном сайте (data-market="ru": рубли по умолчанию, без Сербии). Работает вместе с svet.js
   (шапка, меню, лампа первого экрана, просмотр).
   Здесь: бонус из ссылки (?b=10|card|meet) и метки utm, поля «для кого»,
   «от кого», «фамилия рода» — они сразу появляются на сертификате, книге
   или деле; выбор исследования; заказ через WhatsApp (текст вставится сам)
   или Telegram (текст копируется).
   ===================================================================== */
(function () {
  'use strict';
  var d = document, W = window, h = d.documentElement, body = d.body;
  var RM = h.classList.contains('rm');
  /* /podarok на основном сайте (data-market="ru"): рубли или евро по переключателю из svet.js,
     без бонусов «Сербия — LIVE» и слова СЕРБИЯ (6 декабря 2026) */
  var RU = body.getAttribute('data-market') === 'ru', MK = RU ? 'Подарок' : 'Сербия';
  var TG = 'https://t.me/+79220089761', WA = 'https://wa.me/79220089761';
  function waUrl(msg) { return WA + '?text=' + encodeURIComponent(msg); }
  /* Telegram тоже вставляет текст по ссылке на номер (6 декабря 2026) */
  function tgUrl(msg) { return TG + '?text=' + encodeURIComponent(msg); }

  function $(s, r) { return (r || d).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); }
  function on(el, ev, fn, opt) { if (el) el.addEventListener(ev, fn, opt || false); }
  /* EN — английская копия скрипта на /en/… (собирает sborka/en.js): «€250» вместо «250 €», два числа вместо трёх */
  var EN = h.lang === 'en';
  function eur(n) { return EN ? '€' + n : n + ' €'; }
  function plural(n, one, few, many) { if (EN) return n === 1 ? one : many; var a = n % 10, b = n % 100; if (a === 1 && b !== 11) return one; if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return few; return many; }
  function clean(s, max) { return String(s || '').replace(/\s+/g, ' ').trim().slice(0, max || 40); }

  /* Яндекс Метрика: шаги к заказу (счётчик вставляет сборка; в черновике молчим) */
  var STEP = { sr_fam: 'вписал фамилию', sr_name: 'вписал имя', sr_package: 'выбрал пакет', sr_order: 'нажал «Заказать»', sr_free: 'нажал «Узнать бесплатно»' }, sent = {};
  function goal(id, once) {
    if (once && sent[id]) return;
    sent[id] = true;
    try {
      if (!W.ym || !W.ISTOK_YM) return;
      var p = {}; p[STEP[id]] = 1;
      W.ym(W.ISTOK_YM, 'reachGoal', id);
      var q = {}; q[MK + ', шаги'] = p; q[MK + ', вариант'] = body.getAttribute('data-variant') || '';
      W.ym(W.ISTOK_YM, 'params', q);
    } catch (e) {}
  }
  /* Вебвизор не записывает фамилию и имена, которые вписывает человек (так обещано в политике) */
  $$('[data-in], [data-out="fam"], [data-out="for"], [data-out="from"], #ordText').forEach(function (el) {
    el.classList.add('ym-hide-content');
    if (el.hasAttribute('data-in')) el.classList.add('ym-disable-keys');
  });

  /* через какой мессенджер отправили заказ */
  function via(name) { try { var q = {}; q[MK + ', мессенджер'] = name; if (W.ym && W.ISTOK_YM) W.ym(W.ISTOK_YM, 'params', q); } catch (e) {} }

  /* 1. Бонус и метки из ссылки; без них — из прошлого захода (30 дней) */
  var BONUS = {
    '10': { html: 'скидка 10&nbsp;% на&nbsp;любое исследование', text: 'скидка 10 % на любое исследование', short: 'скидка 10 %' },
    'card': { html: 'печатная открытка-сертификат с&nbsp;доставкой по&nbsp;Сербии', text: 'печатная открытка-сертификат с доставкой по Сербии', short: 'открытка в подарок' },
    'meet': { html: 'личная встреча: покажем настоящую книгу о&nbsp;роде и&nbsp;ответим на&nbsp;вопросы', text: 'личная встреча: покажем настоящую книгу о роде и ответим на вопросы', short: 'личная встреча' }
  };
  var UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
  var KEY = RU ? 'istok_gift' : 'istok_sr', bonusKey = null, utm = {};
  (function () {
    var qs = null, fromUrl = false;
    try { qs = new URLSearchParams(W.location.search); } catch (e) {}
    if (qs) {
      UTM_KEYS.forEach(function (k) { var v = qs.get(k); if (v) { utm[k] = v.replace(/[^\w.\-]/g, '').slice(0, 60); fromUrl = true; } });
      var b = qs.get('b');
      if (!RU && b && BONUS[b]) { bonusKey = b; fromUrl = true; }
      if (!RU && !bonusKey && /serbia/i.test(utm.utm_source || '')) bonusKey = 'card';
    }
    if (fromUrl) {
      try { localStorage.setItem(KEY, JSON.stringify({ b: bonusKey, utm: utm, t: Date.now() })); } catch (e) {}
      return;
    }
    try {
      var s = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (s && s.t && Date.now() - s.t < 30 * 864e5) {
        if (!RU && s.b && BONUS[s.b]) bonusKey = s.b;
        if (s.utm && typeof s.utm === 'object') UTM_KEYS.forEach(function (k) { if (s.utm[k]) utm[k] = String(s.utm[k]).replace(/[^\w.\-]/g, '').slice(0, 60); });
      }
    } catch (e) {}
  })();
  var bonus = bonusKey ? BONUS[bonusKey] : null;
  if (bonus) {
    $$('[data-promo]').forEach(function (el) {
      el.innerHTML = 'Читателям «Сербия&nbsp;— LIVE» по&nbsp;слову <b>СЕРБИЯ</b>: ' + bonus.html + '.';
      el.hidden = false;
    });
    $$('[data-bonus-only]').forEach(function (el) { el.hidden = el.getAttribute('data-bonus-only') !== bonusKey; });
  }

  /* дней до Нового года (только в декабре) */
  (function () {
    var now = new Date(), ny = new Date(now.getFullYear() + 1, 0, 1), days = Math.ceil((ny - now) / 864e5);
    if (now.getMonth() !== 11) return;
    var txt = days <= 1 ? 'Сегодня последний день: заказы принимаем до 31 декабря включительно.'
      : 'До Нового года ' + plural(days, 'остался', 'осталось', 'осталось') + ' <b>' + days + ' ' + plural(days, 'день', 'дня', 'дней') + '</b>, заказы принимаем до 31 декабря.';
    $$('[data-days]').forEach(function (el) { el.innerHTML = txt; el.hidden = false; });
  })();

  /* 2. Поля и всё, что от них зависит */
  var IN = { for: $$('[data-in="for"]'), from: $$('[data-in="from"]'), fam: $$('[data-in="fam"]') };
  var DEF = { for: 'мамы и папы', fam: body.getAttribute('data-fam-def') || 'Вашего рода' };
  var sums = $('#cardSums'), sum = 250, named = false, pkgChosen = false;
  var dock = $('#dockGo');

  function val(k) { var v = ''; IN[k].forEach(function (i) { if (!v && i.value) v = i.value; }); return clean(v); }
  function sync(src) { var k = src.getAttribute('data-in'); IN[k].forEach(function (i) { if (i !== src) i.value = src.value; }); }
  function radio() { return $('input[name="pkg"]:checked') || $('input[name="pkg"][value="line"]'); }
  /* цена в рублях или евро — по переключателю; без него (на /srbija) — data-price */
  function cur() { var c = $('input[name="cur"]:checked'); return c ? c.value : ''; }
  function priceOf(r) { var c = cur(); return (c && r.getAttribute('data-price-' + c)) || r.getAttribute('data-price') || ''; }
  function sizeCls(s, a, b) { return s.length > b ? 'xlong' : s.length > a ? 'long' : ''; }
  /* фамилия на обложке и на деле: «Ивановы» как вписали, первая буква заглавная */
  /* пост зовёт «впишите фамилию»: если на странице есть это поле, панель сначала ведёт к нему */
  function needFam() { return IN.fam.length > 0 && !val('fam'); }
  function famText() { var f = val('fam'); return f ? f.charAt(0).toUpperCase() + f.slice(1) : ''; }

  function render() {
    var f = val('for') || DEF.for, fc = sizeCls(f, 22, 34);
    $$('[data-out="for"]').forEach(function (el) { el.textContent = f; el.classList.remove('long', 'xlong'); if (fc) el.classList.add(fc); });
    var fr = val('from');
    $$('[data-out="from"]').forEach(function (el) { el.textContent = fr ? 'от ' + fr : 'с любовью'; });
    var fm = famText() || DEF.fam, mc = sizeCls(fm, 11, 16);
    $$('[data-out="fam"]').forEach(function (el) { el.textContent = fm; el.classList.remove('long', 'xlong'); if (mc) el.classList.add(mc); });
    body.classList.toggle('has-fam', !!famText());
    var r = radio(), k = r.value;
    body.setAttribute('data-pkg', k);
    if (sums) sums.hidden = k !== 'card';
    var pk = k === 'card' ? 'Подарочная карта на ' + eur(sum) + ' на любое исследование' : r.getAttribute('data-cert');
    $$('[data-out="pkg"]').forEach(function (el) { el.textContent = pk; });
    $$('[data-out="pkgname"]').forEach(function (el) { el.textContent = r.getAttribute('data-name'); });
    $$('[data-out="sub"]').forEach(function (el) { el.textContent = r.getAttribute('data-sub') || 'История рода'; });
    $$('[data-out="price"]').forEach(function (el) { el.textContent = k === 'card' ? eur(sum) : priceOf(r); });
    /* «пример книги» к выбранному пакету; у пакета без примера ссылки нет */
    $$('[data-out="ex"]').forEach(function (a) {
      var ex = r.getAttribute('data-ex');
      a.hidden = !ex;
      if (ex) { a.href = ex; a.textContent = r.getAttribute('data-ex-t') || 'Посмотреть пример книги'; }
    });
    $$('[data-for-chip]').forEach(function (c) { c.setAttribute('aria-pressed', c.getAttribute('data-for-chip') === val('for').toLowerCase() ? 'true' : 'false'); });
    if (dock) dock.textContent = needFam() ? 'Вписать фамилию' : named ? 'Заказать сертификат' : 'Вписать имя';
  }

  /* имя «проступает чернилами» там, где оно видно */
  function ink() {
    if (RM) return;
    $$('[data-ink]').forEach(function (n) { n.classList.remove('is-ink'); void n.offsetWidth; n.classList.add('is-ink'); });
  }

  Object.keys(IN).forEach(function (k) {
    IN[k].forEach(function (i) {
      on(i, 'input', function () { sync(i); if (k === 'for') named = !!val('for'); render(); });
      on(i, 'change', function () { if (val(k)) { ink(); if (k === 'for') goal('sr_name', true); if (k === 'fam') goal('sr_fam', true); } });
    });
  });
  $$('[data-for-chip]').forEach(function (c) {
    on(c, 'click', function () {
      IN.for.forEach(function (i) { i.value = c.getAttribute('data-for-chip'); });
      named = true; render(); ink(); goal('sr_name', true);
    });
  });
  $$('input[name="pkg"]').forEach(function (r) { on(r, 'change', function () { pkgChosen = true; render(); ink(); goal('sr_package', true); }); });
  if (sums) $$('[data-sum]', sums).forEach(function (b) {
    b.setAttribute('aria-pressed', b.getAttribute('data-sum') === String(sum) ? 'true' : 'false');
    on(b, 'click', function () {
      $$('[data-sum]', sums).forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      sum = +b.getAttribute('data-sum'); pkgChosen = true; render(); goal('sr_package', true);
    });
  });
  $$('[data-pick]').forEach(function (a) {
    on(a, 'click', function () {
      var r = $('input[name="pkg"][value="' + a.getAttribute('data-pick') + '"]');
      if (r) { r.checked = true; pkgChosen = true; render(); goal('sr_package', true); }
    });
  });

  /* на телефоне клавиатура закрывает пол-экрана: держим имя на сертификате в виду */
  function keepInView() {
    var vv = W.visualViewport, el = d.activeElement, tgt = el && el.closest('[data-keep]');
    var nm = tgt && $(tgt.getAttribute('data-keep'));
    if (!vv || !nm) return;
    var nr = nm.getBoundingClientRect(), ir = el.getBoundingClientRect();
    var top = vv.offsetTop + 70, bottom = vv.offsetTop + vv.height - 8;
    if (nr.top >= top || ir.bottom > bottom) return;
    var dy = Math.min(top - nr.top, bottom - ir.bottom);
    if (dy > 4) W.scrollBy(0, -dy);
  }
  if (W.matchMedia && matchMedia('(pointer: coarse)').matches) {
    $$('[data-keep] input').forEach(function (i) { on(i, 'focus', function () { setTimeout(keepInView, 450); }); });
  }

  /* первое появление: имя проступает, когда сцена видна и шрифты загружены */
  (function () {
    var sc = $('[data-reveal]'); if (!sc) return;
    var go = function () {
      if (RM || !('IntersectionObserver' in W)) { sc.classList.add('is-shown'); return; }
      var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { io.disconnect(); sc.classList.add('is-shown'); setTimeout(ink, 500); } }, { threshold: .3 });
      io.observe(sc);
    };
    var started = false, start = function () { if (!started) { started = true; go(); } };
    if (d.fonts && d.fonts.ready) d.fonts.ready.then(start, start);
    setTimeout(start, 1000);
  })();

  /* документы и книги лежат стопкой и раскрываются веером, когда их видно;
     без движения или без скриптов они раскрыты сразу (закрытое состояние только у .js.motion) */
  (function () {
    var fans = $$('[data-fan]'); if (!fans.length) return;
    function open(f) {
      if (f.classList.contains('is-open')) return;
      f.classList.add('is-open');
      setTimeout(function () { f.classList.add('is-done'); }, 1500);
    }
    if (RM || !('IntersectionObserver' in W)) fans.forEach(function (f) { f.classList.add('is-open', 'is-done'); });
    else {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); open(e.target); } });
      }, { threshold: .35 });
      fans.forEach(function (f) { io.observe(f); });
    }
    /* лист, на который нажали, поднимается к свету, под веером — что это за документ */
    $$('.sr-fan').forEach(function (f) {
      var sh = $$('.sr-sheet', f), cap = $('.sr-fan-cap', f);
      sh.forEach(function (b) {
        on(b, 'click', function () {
          var big = b.getAttribute('data-full');
          /* второй раз по поднятому листу — открыть его крупно (просмотр из svet.js) */
          if (b.classList.contains('is-up')) { var l = cap && $('a[data-view]', cap); if (l) l.click(); return; }
          open(f);
          sh.forEach(function (x) { var u = x === b; x.classList.toggle('is-up', u); x.setAttribute('aria-pressed', u ? 'true' : 'false'); });
          if (!cap) return;
          var t = d.createElement('b');
          t.textContent = b.getAttribute('data-t');
          cap.textContent = '';
          cap.appendChild(t);
          cap.appendChild(d.createTextNode(' ' + b.getAttribute('data-d')));
          if (big) {
            var a = d.createElement('a');
            a.href = big; a.setAttribute('data-view', ''); a.setAttribute('data-cap', b.getAttribute('data-t'));
            a.textContent = 'Открыть крупно';
            cap.appendChild(d.createTextNode(' '));
            cap.appendChild(a);
          }
        });
      });
    });
  })();

  /* 3. Заказ: текст в буфер и Telegram; если копирование не вышло — окно с текстом */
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
  /* текст, который человек отправит сам: коротко и по-человечески (6.12: из поста 5 человек открыли
     чат с длинным текстом заказа, ценой и строкой «Метки: utm_…» и не отправили). Без цены и без меток:
     метки форма передаёт отдельно, а читателя поста видно по кодовому слову. */
  function tailMsg() {
    if (RU) return '';
    return '\nКодовое слово СЕРБИЯ' + (bonus && bonus.short ? ': ' + bonus.short : '');
  }
  function orderMsg() {
    var r = radio(), k = r.value, f = val('for'), fr = val('from'), fm = famText();
    var ask = !pkgChosen ? 'Подскажите, что лучше выбрать?' :
      'Интересует ' + (k === 'card' ? 'подарочная карта на ' + eur(sum) : '«' + r.getAttribute('data-name') + '»') + '. Что нужно, чтобы оформить?';
    return 'Здравствуйте! Хочу сертификат «История вашего рода» в подарок' + (f ? ' для ' + f : '') + '.' +
      (fm ? '\nФамилия: ' + fm : '') + (fr ? '\nПодпись: от ' + fr : '') +
      '\n' + ask + tailMsg();
  }
  /* окно заказа «Мы сами с вами свяжемся»: форма #ordForm (её отправляет svet.js),
     ниже WhatsApp и Telegram с готовым текстом для тех, кому удобнее написать самим */
  var sheet = $('#ordSheet'), sheetText = $('#ordText'), sheetCopy = $('#ordCopy');
  var sheetWa = $('#ordWa'), sheetTg = $('#ordTg'), sheetNote = $('#ordNote');
  /* то же окно в режиме «Узнать бесплатно, что можно найти» (6.12: единственный, кто написал
     после поста, пришёл за бесплатной оценкой из «Вопросов»): другой заголовок, текст и тема письма */
  var sheetH = $('#ord-h'), sheetP = sheetH && sheetH.nextElementSibling, sheetForm = $('#ordForm');
  var SHEET = {
    order: { h: sheetH ? sheetH.innerHTML : '', p: sheetP ? sheetP.innerHTML : '', subj: sheetForm ? sheetForm.getAttribute('data-subject') : '' },
    free: { h: 'Узнаем бесплатно, что можно найти', p: 'Оставьте имя и&nbsp;телефон или Telegram. Спросим, что известно о&nbsp;семье, и&nbsp;до&nbsp;оплаты скажем, что сохранилось в&nbsp;архивах.', subj: 'Бесплатная оценка' + (RU ? '' : ' (Сербия)') }
  };
  function freeMsg() {
    var fm = famText();
    return 'Здравствуйте! Хочу узнать, что можно найти о моём роде.' + (fm ? '\nФамилия: ' + fm : '') + '\nЧто нужно для оценки?';
  }
  function showSheet(msg, note, mode) {
    if (!sheet || typeof sheet.showModal !== 'function') { W.location.href = waUrl(msg); return; }
    var m = SHEET[mode === 'free' ? 'free' : 'order'];
    if (sheetH) sheetH.innerHTML = m.h;
    if (sheetP) sheetP.innerHTML = m.p;
    if (sheetForm && m.subj) sheetForm.setAttribute('data-subject', m.subj);
    sheetText.value = msg;
    if (sheetWa) sheetWa.href = waUrl(msg);
    if (sheetTg) sheetTg.href = tgUrl(msg);
    if (sheetCopy) $('span', sheetCopy).textContent = sheetWa ? 'Скопировать текст' : 'Скопировать';
    if (sheetNote) sheetNote.textContent = note || '';
    if (!sheet.open) sheet.showModal();
    if (!note) ($('#ord-h') || sheetWa || sheet).focus();
    else { sheetText.focus(); sheetText.setSelectionRange(0, msg.length); }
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
  /* MAX открывается обычной ссылкой, текст заказа к этому моменту уже скопирован */
  function toMax(msg) {
    via('MAX');
    copyNow(msg, function (ok) {
      var t = ok ? 'Текст заказа скопирован. Нажмите в MAX «Начать» и вставьте его в чат.' : 'Скопируйте текст заказа и вставьте его в чат MAX.';
      $$('[data-order-note]').forEach(function (n) { n.textContent = t; });
      if (sheetNote && sheet && sheet.open) sheetNote.textContent = t;
      toast(t);
    });
  }
  /* Telegram откроется с готовым текстом; на всякий случай текст ещё и копируем:
     старые версии Telegram и Telegram в браузере могут его не вставить */
  function goTg(msg) {
    copyText(msg, function (ok) {
      var t = ok ? 'Открываем Telegram с текстом заказа. Если он не вставился сам, вставьте его: текст скопирован.' : 'Открываем Telegram с текстом заказа.';
      $$('[data-order-note]').forEach(function (n) { n.textContent = t; });
      if (sheetNote && sheet && sheet.open) sheetNote.textContent = t;
      toast(t);
      setTimeout(function () { W.location.href = tgUrl(msg); }, 900);
    });
  }
  if (sheet) {
    on($('[data-close]', sheet), 'click', function () { sheet.close(); });
    on(sheet, 'click', function (e) { if (e.target === sheet) sheet.close(); });
    on(sheetCopy, 'click', function () {
      sheetText.focus(); sheetText.setSelectionRange(0, sheetText.value.length);
      copyText(sheetText.value, function (ok) { $('span', sheetCopy).textContent = ok ? 'Скопировано' : 'Выделите текст и скопируйте'; });
    });
    on(sheetWa, 'click', function () { via('WhatsApp'); });
    on($('#ordMax'), 'click', function () { toMax(sheetText.value); });
    on($('#ordForm'), 'submit', function () { via('Оставил телефон'); });
    on(sheetTg, 'click', function (e) {
      via('Telegram');
      e.preventDefault();
      goTg(sheetText.value);
    });
  }
  function order(custom) {
    goal('sr_order');
    showSheet(custom ? custom + tailMsg() : orderMsg());
  }
  $$('[data-order]').forEach(function (b) { on(b, 'click', function (e) { e.preventDefault(); order(); }); });
  $$('[data-free]').forEach(function (b) { on(b, 'click', function (e) { e.preventDefault(); goal('sr_free'); showSheet(freeMsg() + tailMsg(), '', 'free'); }); });

  /* ссылки на мессенджеры (подвал, меню, панель) несут текст заказа:
     в WhatsApp он вставится сам, для Telegram копируем. Кнопки окна помечены data-direct. */
  on(d, 'click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href*="t.me/"], a[href*="wa.me/"], a[href*="max.ru/"]');
    if (!a || a.hasAttribute('data-direct')) return;
    var c = a.getAttribute('data-msg'), msg = c ? c + tailMsg() : orderMsg();
    goal('sr_order');
    if (a.href.indexOf('wa.me/') > -1) { via('WhatsApp'); a.href = waUrl(msg); return; }
    if (a.href.indexOf('max.ru/') > -1) { toMax(msg); return; }
    e.preventDefault(); via('Telegram'); goTg(msg);
  });

  /* панель на телефоне: «Вписать фамилию» (если есть это поле), потом «Вписать имя», потом «Заказать сертификат» */
  on(dock, 'click', function (e) {
    e.preventDefault();
    var fam = needFam();
    if (named && !fam) { order(); return; }
    var i = fam ? IN.fam[0] : IN.for[0], fld = i && i.closest('.sr-field');
    if (fld) fld.scrollIntoView({ block: 'center', behavior: RM ? 'auto' : 'smooth' });
    if (i) setTimeout(function () { i.focus({ preventScroll: true }); }, RM ? 0 : 420);
  });

  /* переключатель ₽/€ (/svet.js шлёт istok:cur): подарочная карта только в евро,
     в рублях выбор с неё переходит на «До 1800 года» */
  on(d, 'istok:cur', function () {
    var r = radio();
    if (r && r.value === 'card' && cur() !== 'eur') { var l = $('input[name="pkg"][value="line"]'); if (l) l.checked = true; }
    render();
  });
  /* имя, вписанное на главной в блоке «Родословная в подарок» */
  if (RU) {
    try {
      var pre = clean(sessionStorage.getItem('istok_gift_for'));
      if (pre && !val('for')) { IN.for.forEach(function (i) { i.value = pre; }); named = true; }
    } catch (e) {}
  }
  render();
})();
