/* Демо личного кабинета: этап исследования переключает новости, древо, отчёты, документы и переписку.
   Ничего никуда не отправляется: сообщения и фото живут только на странице. */
(function () {
  'use strict';
  var d = document, W = window;
  var calm = W.matchMedia('(prefers-reduced-motion: reduce)');
  function $(s, r) { return (r || d).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); }
  function esc(s) { var e = d.createElement('i'); e.textContent = s; return e.innerHTML; }


  var stage = 6;

  function docOpen(k) { var e = d.getElementById('d-' + k); return e && +e.getAttribute('data-from') <= stage ? e : null; }
  function count(sel) { return $$(sel).filter(function (e) { return !e.hidden; }).length; }

  function apply(n) {
    stage = Math.max(1, Math.min(6, n));
    $$('[data-from]').forEach(function (e) {
      var f = +e.getAttribute('data-from'), to = +(e.getAttribute('data-to') || 6), on = stage >= f && stage <= to;
      e.toggleAttribute('hidden', !on);
      e.hidden = !on;
      e.classList.toggle('is-new', f === stage && stage > 1);
    });
    $$('[data-at]').forEach(function (b) { b.disabled = stage < +b.getAttribute('data-at'); });
    $$('.stop').forEach(function (l, i) {
      l.classList.toggle('is-now', i + 1 === stage); l.classList.toggle('is-done', i + 1 < stage);
      $('input', l).checked = i + 1 === stage;
    });
    $$('.rail-b').forEach(function (b) { b.disabled = +b.getAttribute('data-step') < 0 ? stage === 1 : stage === 6; });
    $('[data-count="doc"]').textContent = count('.doc');
    $('[data-count="chat"]').textContent = count('.chat li');
    if (W.Drevo) W.Drevo.stage(stage);
  }

  /* ---------- вкладки ---------- */
  var tabs = $$('.tabs [role="tab"]');
  function open(i, focus) {
    if (typeof i === 'string') i = tabs.indexOf(d.getElementById('t-' + i));
    tabs.forEach(function (t, k) {
      var on = k === i;
      t.setAttribute('aria-selected', on ? 'true' : 'false'); t.tabIndex = on ? 0 : -1;
      d.getElementById(t.getAttribute('aria-controls')).classList.toggle('is-on', on);
    });
    if (focus) tabs[i].focus({ preventScroll: true });
    if (W.Drevo && tabs[i].id !== 't-tree') W.Drevo.full(false);
  }
  function top(el) { return el.getBoundingClientRect().top + W.scrollY - $('#rail').offsetHeight - 14; }
  function toSheet() { var y = top($('.sheet')); if (W.scrollY > y) W.scrollTo(0, Math.max(0, y)); }
  function toEl(el) { W.scrollTo({ top: Math.max(0, top(el)), behavior: calm.matches ? 'auto' : 'smooth' }); }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { open(i); toSheet(); });
    t.addEventListener('keydown', function (e) {
      var n = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (n == null) return; e.preventDefault(); open((n + tabs.length) % tabs.length, true);
    });
  });

  /* ---------- отчёты за месяц и книга рода: одна страница за раз, на весь экран ---------- */
  var rd = $('#reader'), sheet = $('.rd-b', rd), cur = '', past = false;
  function pages() { return $$('.rd-nav [data-ch]').filter(function (b) { return !b.disabled; }); }
  function at(id) { return pages().map(function (b) { return b.getAttribute('data-ch'); }).indexOf(String(id)); }
  function read(id) {
    var all = pages(), i, b, n;
    if (id === 'book') id = $$('.rd-nav ol [data-ch]').filter(function (x) { return !x.disabled; })[0].getAttribute('data-ch');
    i = at(id); if (i < 0) return;
    b = all[i]; n = all[i + 1]; cur = id;
    $$('.pg', rd).forEach(function (p) { p.hidden = p.getAttribute('data-page') !== String(id); });
    $$('.rd-nav [data-ch]').forEach(function (x) { x.setAttribute('aria-current', x === b ? 'true' : 'false'); });
    $('.rd-top > b', rd).textContent = /^m/.test(id) ? b.textContent : 'Глава ' + (+id + 1) + ' из ' + $$('.rd-nav ol button').length;
    $('.rd-n', rd).hidden = !n; if (n) $('.rd-n b', rd).textContent = n.textContent;
    $('.rd-top [data-turn="-1"]', rd).disabled = !i; $('.rd-top [data-turn="1"]', rd).disabled = !n;
    if (!rd.open) { rd.showModal(); if (!past) { history.pushState({ rd: 1 }, ''); past = true; } }   /* «Назад» на телефоне закрывает книгу */
    sheet.scrollTop = 0; sheet.focus({ preventScroll: true }); b.scrollIntoView({ block: 'nearest' });
  }
  function shut() { if (rd.open) rd.close(); }
  W.addEventListener('popstate', function () { past = false; shut(); });
  rd.addEventListener('keydown', function (e) { var k = { ArrowLeft: -1, ArrowRight: 1 }[e.key], n = k && pages()[at(cur) + k]; if (n) read(n.getAttribute('data-ch')); });

  $('#rail').addEventListener('change', function (e) { apply(+e.target.value); });
  $$('.rail-b').forEach(function (b) { b.addEventListener('click', function () { apply(stage + +b.getAttribute('data-step')); }); });
  d.addEventListener('click', function (e) {
    var l = e.target.closest('[data-doc]'), a = e.target.closest('[data-ask]'), c = e.target.closest('[data-ch]'), t = e.target.closest('[data-turn]');
    if (e.target.closest('#reader [data-x]')) shut();
    if (t) read(pages()[at(cur) + +t.getAttribute('data-turn')].getAttribute('data-ch'));
    if (l) {
      var doc = docOpen(l.getAttribute('data-doc')); if (!doc) return;
      shut(); open('docs'); doc.open = true; toEl(doc); $('summary', doc).focus({ preventScroll: true });
    }
    if (a) { shut(); open('chat'); toSheet(); var s = $('#sayText'); s.value = a.getAttribute('data-ask'); s.focus(); }
    if (c) read(c.getAttribute('data-ch'));
  });

  /* ---------- переписка ---------- */
  var last = '';
  $('#say').addEventListener('submit', function (e) {
    e.preventDefault();
    var t = $('#sayText'), v = t.value.trim(); if (!v) { t.focus(); return; }
    var li = d.createElement('li'); li.className = 'me'; li.innerHTML = '<b>Вы, сейчас</b><p>' + esc(v) + '</p>';
    $('#chat').appendChild(li); last = v; t.value = '';
    $('#sayNote').hidden = false;
    $('[data-count="chat"]').textContent = count('.chat li');
  });
  $('#sayTg').addEventListener('click', function () { if (last && navigator.clipboard) navigator.clipboard.writeText(last).catch(function () {}); });

  /* ---------- свои фото: только на этой странице ---------- */
  var drop = $('#drop');
  function add(files) {
    Array.prototype.forEach.call(files || [], function (f) {
      if (!/^image\//.test(f.type)) return;
      var li = d.createElement('li');
      li.innerHTML = '<figure><img alt="Ваше фото"><figcaption></figcaption></figure>';
      $('img', li).src = URL.createObjectURL(f); $('figcaption', li).textContent = f.name.replace(/\.[^.]+$/, '');
      $('#prints').insertBefore(li, $('.add'));
    });
  }
  $('#addPhoto').addEventListener('change', function () { add(this.files); this.value = ''; });
  ['dragover', 'dragleave', 'drop'].forEach(function (n) {
    drop.addEventListener(n, function (e) { e.preventDefault(); drop.classList.toggle('is-over', n === 'dragover'); if (n === 'drop') add(e.dataTransfer.files); });
  });

  W.kab = {
    doc: docOpen, open: function (k) { shut(); open(k); toSheet(); },
    chapter: function (n) { return at(n) >= 0; }
  };
  open('tree'); apply(stage);
})();
