/* =====================================================================
   «Исток» · первый экран главной «Живая линия рода»
   Лампа сама поднимается по линии: Анна → Семён → … → солдат Иван,
   наверху задерживается и возвращается вниз. Наведение мышью, нажатие
   или клавиатура ставят лампу на выбранное поколение и ненадолго
   останавливают ход. При «меньше движения» лампа стоит, пока её не переставят.
   Разметка — первый раздел svet.html (.liniya-hero), стили — svet-liniya.css.
   ===================================================================== */
(function () {
  'use strict';
  var d = document, W = window, sec = d.querySelector('.liniya-hero');
  if (!sec) return;
  var RM = d.documentElement.classList.contains('rm');
  var FINE = !!(W.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches);
  var lh = sec.querySelector('.lh'), note = sec.querySelector('.lh-note');
  var gs = [].slice.call(sec.querySelectorAll('.lh-g')), N = gs.length;
  var STEP = 2600, HOLD = 5200, FIRST = 1900;
  var a = 0, timer = 0, swapT = 0, until = 0, inView = true;

  /* подпись под линией: имя, годы и одна строка о человеке */
  function fill(g) {
    var n = g.querySelector('.lh-n').textContent, t = g.querySelector('.lh-t').textContent, dt = g.getAttribute('data-d') || '';
    if (dt) t = t.replace(/^[^.]*\d{4}[^.]*\.\s*/, '');           /* годы уже стоят рядом с именем */
    var b = d.createElement('b'), s = d.createElement('span'), f = d.createElement('span');
    b.textContent = n; s.className = 'lh-d'; s.textContent = dt; f.className = 'lh-f'; f.textContent = t;
    note.textContent = '';
    note.appendChild(b); note.appendChild(d.createTextNode(' ')); if (dt) note.appendChild(s); note.appendChild(f);
  }

  /* место под подпись берём по самой длинной из десяти, иначе при смене человека
     подпись меняет высоту и сдвигает древо над собой (замечание владельца 10.12.2026) */
  var lastW = 0;
  function measure() {
    var w = note.clientWidth;
    if (!w || w === lastW) return;
    lastW = w;
    note.style.minHeight = '';
    var max = 0;
    gs.forEach(function (g) { fill(g); max = Math.max(max, note.offsetHeight); });
    fill(gs[a]);
    note.style.minHeight = Math.ceil(max) + 'px';
  }
  function remeasure() { lastW = 0; measure(); }
  measure();
  if (d.fonts && d.fonts.ready) d.fonts.ready.then(remeasure);
  var rz = 0;
  W.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(measure, 150); });

  function set(i, quiet) {
    if (i === a) return;
    a = i;
    lh.style.setProperty('--a', i);
    gs.forEach(function (g, k) { g.classList.toggle('is-on', k === i); g.classList.toggle('is-past', k < i); });
    clearTimeout(swapT);
    if (quiet || RM) { fill(gs[i]); note.classList.remove('is-swap'); return; }
    note.classList.add('is-swap');
    swapT = setTimeout(function () { fill(gs[i]); note.classList.remove('is-swap'); }, 200);
  }

  function tick() {
    clearTimeout(timer);
    if (RM || !inView || d.hidden) return;
    var left = until - Date.now();
    if (left > 0) { timer = setTimeout(tick, left); return; }
    var next = a >= N - 1 ? 0 : a + 1;
    set(next);
    timer = setTimeout(tick, next === N - 1 ? HOLD : STEP);
  }
  function pause(ms) { until = Date.now() + ms; clearTimeout(timer); if (!RM) timer = setTimeout(tick, ms); }

  gs.forEach(function (g, k) {
    var b = g.querySelector('.lh-row');
    b.addEventListener('click', function () { set(k); pause(12000); });
    b.addEventListener('focus', function () { set(k); pause(12000); });
    if (FINE) b.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { set(k); pause(6000); } });
  });

  /* ход только пока первый экран виден и вкладка открыта */
  if ('IntersectionObserver' in W) {
    new IntersectionObserver(function (es) {
      var was = inView; inView = es[0].isIntersecting;
      if (inView && !was) { clearTimeout(timer); timer = setTimeout(tick, STEP); }
    }, { threshold: .15 }).observe(sec);
  }
  d.addEventListener('visibilitychange', function () { if (!d.hidden) { clearTimeout(timer); timer = setTimeout(tick, STEP); } });

  if (!RM) timer = setTimeout(tick, FIRST);
})();
