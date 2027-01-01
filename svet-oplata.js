/* Оплата заказа без договора: istokfamily.com/oplata/#k=<ключ>&n=<номер>&s=<сумма>&d=<дата>. Всё стоит после решётки, серверу сайта не уходит.
   Номер, сумма и дата в самой ссылке, поэтому QR-код виден сразу, даже если база не отвечает: 1 января 2027 у клиенток на МТС и МегаФоне
   запросы к ней висели до полутора минут. База (pay_open и pay_told, миграция 052 в bureau-istok) потом досылает, за что платёж и не оплачен ли он.
   В старых ссылках только ключ, они ждут базу. &t в конце: смотрим сами, без отметки «клиент открыл». */
(function () {
  'use strict';
  var BASE = 'https://onreggwtvhujluopaygj.supabase.co/rest/v1/rpc/';
  var PUB = 'sb_publishable_br9pQPsPzpmX0Fy5md7yXQ_m3Fd46YH'; /* открытый ключ: таблицы им не читаются */
  var S = window.ISTOK_SCHET, el = S.el;
  var app = document.getElementById('app'), bar = document.getElementById('bar-n');
  var hash = new URLSearchParams(location.hash.slice(1)), KEY = hash.get('k') || '', QUIET = hash.has('t');
  var MON = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  /* первые два месяца объясняем, почему не на карту, как раньше (Евгений, 31.12.2026) */
  var LAW = new Date() < new Date(2027, 2, 1) ? 'С 1 января в России новые правила для переводов на личные карты. Поэтому оплату мы принимаем на расчётный счёт, а не на карту.' : null;
  var view = null;
  /* Реквизиты как в CRM («Шаблоны», «Реквизиты бюро»). Если там другие, база пришлёт свои, и страница перерисуется. */
  var ORG = { name: 'Индивидуальный предприниматель Кравченко Максим Александрович', inn: '721801786301', acc: '40802810267770006295', bank: 'Западно-Сибирское отделение № 8647 ПАО Сбербанк', bic: '047102651', corr: '30101810800000000651' };
  function fromLink() {
    var n = hash.get('n') || '', s = Number(hash.get('s')), d = hash.get('d') || '', p = d.split('-');
    if (!/^\d{1,9}$/.test(n) || !(s > 0) || !/^20\d\d-(0[1-9]|1[0-2])-[0-3]\d$/.test(d)) return null;
    /* назначение слово в слово как в bill_view: по нему узнаём платёж */
    return { st: 'open', n: n, date: d, sum: s, told: false, org: ORG, why: 'Оплата заказа ' + n + ' от ' + p[2] + '.' + p[1] + '.' + p[0] + ', поиск записей в архивах. Без НДС' };
  }
  function same(a, b) {
    return ['st', 'n', 'sum', 'why', 'told', 'demo'].every(function (k) { return (a[k] || '') === (b[k] || ''); })
      && ['name', 'inn', 'acc', 'bank', 'bic', 'corr', 'sbp'].every(function (k) { return ((a.org || {})[k] || '') === ((b.org || {})[k] || ''); });
  }
  function day(iso) { var p = iso.split('-').map(Number); return p[2] + ' ' + MON[p[1] - 1] + ' ' + p[0]; }

  /* Мобильная связь и VPN рвутся, повторяем сами; повтор «Деньги отправлены» второго вопроса не заводит.
     Ключ в адресе и тело формой: так браузер не шлёт предварительный запрос OPTIONS, на нём связь и застревала. */
  function rpc(fn, body, tries) {
    body.k = KEY;
    var ctl = new AbortController(), t = setTimeout(function () { ctl.abort(); }, 12000);
    return fetch(BASE + fn + '?apikey=' + PUB, { method: 'POST', body: new URLSearchParams(body), signal: ctl.signal })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .finally(function () { clearTimeout(t); })
      .catch(function (e) {
        if (tries <= 1) throw e;
        return new Promise(function (go) { setTimeout(go, 900); }).then(function () { return rpc(fn, body, tries - 1); });
      });
  }
  function page(h1, lead, more) {
    app.textContent = '';
    app.append(el('div', 'top', [el('h1', '', h1), lead && el('p', '', lead)]));
    if (more) app.append(more);
  }
  function show(v) {
    if (v.err) return oops('no');
    view = v;
    bar.textContent = 'Заказ № ' + v.n;
    if (v.st === 'void') return page('Эта ссылка больше не действует', 'Заказ № ' + v.n + '. Если вы собирались платить, напишите нам, пришлём новую.');
    if (v.st === 'paid') return page('Заказ оплачен, спасибо', v.goods + '. ' + S.rub(v.sum) + ' получены ' + day(v.paid) + '.');
    page(v.told ? 'Ждём ваши деньги' : 'Оплата заказа', v.goods || 'Поиск записей в архивах', S.bill({
      title: 'Заказ № ' + v.n, sub: 'От ' + day(v.date), sum: v.sum, org: v.org, why: v.why, file: 'istok-zakaz-' + v.n + '.png', told: v.told, share: true, law: LAW,
      wait: 'Отметку получили. Когда деньги придут на счёт, здесь появится «оплачен». Банковский перевод идёт до трёх рабочих дней.',
      hint: 'Мы увидим отметку, проверим счёт и напишем вам.',
      pay: function () { return rpc('pay_told', {}, 2).then(show).then(function () { window.scrollTo(0, 0); }); }
    }));
    if (v.demo) app.lastChild.before(el('p', 'note demo', 'Пробный заказ: деньги переводить не нужно.'));
  }
  function oops(kind) {
    var w = { key: ['Страница открывается по личной ссылке', 'Она в сообщении, которое мы вам прислали. Если не можете её найти, напишите нам, пришлём ещё раз.'],
      no: ['По этой ссылке заказа нет', 'Возможно, она скопировалась не полностью. Напишите нам, и мы разберёмся.'],
      net: ['Страница не загрузилась', 'Так бывает из-за провайдера или VPN. Попробуйте ещё раз или переключитесь с Wi-Fi на мобильный интернет. Не поможет, напишите нам: пришлём реквизиты в чат.'] }[kind];
    page(w[0], w[1], kind === 'net' && el('p', '', S.btn('Попробовать ещё раз', 'btn lamp', start)));
  }
  function start() {
    if (!KEY) return oops('key');
    var v = fromLink();
    if (v) show(v);
    else { app.textContent = ''; app.append(el('div', 'wait', el('p', '', 'Открываю заказ…'))); }
    rpc('pay_open', { quiet: QUIET }, 4).then(function (got) {
      if (view && view.told && !got.told && got.st === 'open') return; /* успели нажать «Деньги отправлены», ответ старый */
      /* человек уже читает страницу: если всё совпало, дописываем только, за что платёж */
      if (v && !got.err && same(v, got)) { view = got; app.querySelector('.top p').textContent = got.goods; } else show(got);
    }).catch(function () { if (!v) oops('net'); });
  }
  window.addEventListener('hashchange', function () { location.reload(); });
  /* вернулись из приложения банка: деньги могли уже отметить */
  document.addEventListener('visibilitychange', function () {
    if (document.hidden || !view || view.st !== 'open') return;
    rpc('pay_open', { quiet: true }, 1).then(function (v) { if (!v.err && !same(v, view)) show(v); }, function () {});
  });
  start();
})();
