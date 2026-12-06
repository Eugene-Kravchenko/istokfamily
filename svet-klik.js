/* =====================================================================
   «Исток» · /srbija: свой счётчик нажатий вместо карты кликов Метрики.
   С 11 октября 2026 Метрика не собирает данные группы «Поведение»
   (карта кликов, карта скроллинга, Вебвизор), поэтому считаем сами
   (решение владельца 6 декабря 2026).

   Что уходит в Метрику (отчёт «Параметры визитов»):
   · «Сербия, нажатия» → раздел → что нажали («пакет: Экспертиза»,
     «вопрос: Как оплатить из Сербии?», «текст: …», «пустое место»);
   · «Сербия, долистал до» → «4 цены» и т. п.: до каких разделов дошёл.
   Что человек вписал в поля, не отправляем никогда: только подписи
   кнопок и полей. Блоки, где видна вписанная фамилия или имя, без текста.
   Одно и то же нажатие в одном показе страницы считается один раз.
   ===================================================================== */
(function () {
  'use strict';
  var d = document, W = window;
  var CLICK = 'Сербия, нажатия', REACH = 'Сербия, долистал до';
  var MAX = 60, sentN = 0, seen = {};

  function clean(s, max) { return String(s || '').replace(/\s+/g, ' ').trim().slice(0, max || 40); }
  /* send(ключ, раздел) → {ключ: раздел}; send(ключ, раздел, что) → {ключ: {раздел: что}} */
  function send(key, sec, val) {
    var id = key + '|' + sec + '|' + (val || '');
    if (!W.ym || !W.ISTOK_YM || seen[id] || sentN >= MAX) return; /* без счётчика (черновик) молчим */
    seen[id] = true; sentN++;
    try {
      var q = {};
      if (val) { var inner = {}; inner[sec] = val; q[key] = inner; } else q[key] = sec;
      W.ym(W.ISTOK_YM, 'params', q);
    } catch (e) {}
  }

  /* где на странице: разделы по порядку сверху вниз, плюс окна и панели */
  var NAMES = {
    put: 'что будет после подарка', esche: 'кроме книги', ceny: 'цены', pismo: 'письмо основателя',
    voprosy: 'вопросы', zakaz: 'заказ', top: 'шапка', ordSheet: 'окно заказа', viewer: 'документ крупно', menuSheet: 'меню'
  };
  var order = Array.prototype.slice.call(d.querySelectorAll('main > section, footer'));
  function baseName(s) {
    if (s.id && NAMES[s.id]) return NAMES[s.id];
    if (s.tagName === 'FOOTER') return 'подвал';
    if (s.classList.contains('sr-hero2')) return 'первый экран';
    if (s.classList.contains('dock')) return 'нижняя панель';
    var hh = s.querySelector('h1, h2');
    return hh ? clean(hh.textContent, 30) : 'другое';
  }
  function secName(s) {
    if (!s) return 'другое';
    var i = order.indexOf(s);
    return (i >= 0 ? (i + 1) + ' ' : '') + baseName(s);
  }
  function secOf(el) { return secName(el.closest('dialog, #menuSheet, .dock, header, footer, main > section')); }

  /* текст без вписанных фамилий и имён (они в [data-out] и полях с ym-hide-content) */
  var PRIV = '[data-out], .ym-hide-content';
  function safeText(el) {
    if (el.closest(PRIV) || el.querySelector(PRIV)) return '';
    return clean(el.textContent, 200);
  }
  function fieldName(inp) {
    var lb = inp.id && d.querySelector('label[for="' + inp.id + '"]');
    return clean((lb && lb.textContent) || inp.getAttribute('aria-label') || inp.getAttribute('placeholder') || inp.name, 30);
  }

  var HIT = 'a, button, summary, label, input, select, textarea, [role="button"]';
  function what(t) {
    var el = t.closest(HIT);
    if (el) {
      var inp = el.matches('input, select, textarea') ? el : (el.tagName === 'LABEL' ? el.querySelector('input, select, textarea') : null);
      if (inp) {
        var ty = (inp.type || '').toLowerCase();
        if (ty === 'radio') return (inp.name === 'pkg' ? 'пакет: ' : 'выбор: ') + clean(inp.getAttribute('data-name') || safeText(inp.closest('label') || inp), 30);
        if (ty === 'checkbox') return 'галочка: ' + clean(safeText(inp.closest('label') || inp), 30);
        return 'поле: ' + fieldName(inp);
      }
      if (el.tagName === 'SUMMARY') return 'вопрос: ' + clean(el.textContent, 60);
      var img = el.querySelector('img');
      if (el.classList.contains('sr-sheet')) return 'документ: ' + clean(el.getAttribute('data-t') || (img && img.alt), 30);
      if (el.hasAttribute('data-for-chip')) return 'для кого: ' + clean(el.textContent, 30);
      if (el.hasAttribute('data-sum')) return 'сумма карты: ' + clean(el.textContent, 10);
      var txt = clean(el.getAttribute('aria-label') || safeText(el) || el.getAttribute('data-t') || (img && img.alt), 40);
      return txt || (el.tagName === 'A' ? 'ссылка' : 'кнопка');
    }
    if (t.tagName === 'IMG') return 'картинка: ' + clean(t.alt, 30);
    /* нажали не на кнопку: на абзац (пишем его начало) или на пустое место раздела */
    var tx = safeText(t);
    if (!tx || t.children.length > 3 || tx.length > 400) return 'пустое место';
    return 'текст: ' + tx.slice(0, 30);
  }

  d.addEventListener('click', function (e) {
    try {
      var t = e.target;
      if (t && !(t instanceof HTMLElement)) t = t.parentElement && t.parentElement.closest(':not(svg):not(use):not(path)'); /* значок внутри кнопки */
      if (!t || !t.closest) return;
      send(CLICK, secOf(t), what(t));
    } catch (err) {}
  }, true);

  /* до какого раздела долистали: раздел считается увиденным, когда его верх поднялся выше 60 % экрана */
  if ('IntersectionObserver' in W) {
    var io = new IntersectionObserver(function (list) {
      list.forEach(function (en) {
        if (!en.isIntersecting) return;
        send(REACH, secName(en.target));
        io.unobserve(en.target);
      });
    }, { rootMargin: '0px 0px -40% 0px' });
    order.forEach(function (s) { io.observe(s); });
  }
})();
