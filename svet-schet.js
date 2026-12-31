/* Блок «оплатить»: сумма, кнопка СБП, QR-код для приложения банка, реквизиты. Общий для кабинета (/svet-lk.js)
   и страницы оплаты заказа (/svet-oplata.js). Деньги идут на расчётный счёт ИП, не на номер телефона. */
(function () {
  'use strict';
  function el(tag, cls, kids) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    [].concat(kids == null ? [] : kids).forEach(function (k) { if (k != null && k !== false) n.append(k); });
    return n;
  }
  function btn(label, cls, f) { var b = el('button', cls || 'btn', label); b.type = 'button'; b.addEventListener('click', f); return b; }
  function rub(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ' ') + ' ₽'; }
  function copy(s, b, was) {
    var ok = function () { b.textContent = 'Готово'; setTimeout(function () { b.textContent = was; }, 1600); };
    var old = function () {
      var t = el('textarea'); t.value = s; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select();
      try { document.execCommand('copy'); ok(); } catch (e) { /* человек выделит сам */ } t.remove();
    };
    if (navigator.clipboard) navigator.clipboard.writeText(s).then(ok, old); else old();
  }

  function draw(data, level, alt) {
    if (!window.qrcode) return null;
    try {
      qrcode.stringToBytes = function (s) { return Array.from(new TextEncoder().encode(s)); };
      var q = qrcode(0, level);
      q.addData(data, 'Byte');
      q.make();
      var n = q.getModuleCount(), m = 4, z = 8, c = el('canvas'), x = c.getContext('2d');
      c.width = c.height = (n + m * 2) * z;
      x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#000';
      for (var r = 0; r < n; r++) for (var k = 0; k < n; k++) if (q.isDark(r, k)) x.fillRect((k + m) * z, (r + m) * z, z, z);
      var img = el('img'); img.src = c.toDataURL('image/png'); img.alt = alt;
      return img;
    } catch (e) { return null; }
  }
  /* Код с реквизитами по ГОСТ Р 56042: его читают только приложения банков. Камера айфона принимает БИК
     за номер телефона и предлагает позвонить, поэтому на компьютере он спрятан, а на виду ссылка на эту же страницу. */
  function bankQr(o, why, sum) {
    return draw(['ST00012', 'Name=' + o.name.replace('Индивидуальный предприниматель', 'ИП'), 'PersonalAcc=' + o.acc, 'BankName=' + o.bank, 'BIC=' + o.bic, 'CorrespAcc=' + o.corr, 'PayeeINN=' + o.inn, 'Sum=' + Math.round(sum * 100), 'Purpose=' + why].join('|'), 'L', 'QR-код с реквизитами для приложения банка');
  }
  /* На телефоне картинку удобнее отдать в «Поделиться»: оттуда она попадает в галерею, а «скачать» кладёт её в файлы. */
  function saveQr(img, name) {
    var bin = atob(img.src.split(',')[1]), a = new Uint8Array(bin.length), file = null;
    for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    try { file = new File([a], name, { type: 'image/png' }); } catch (e) { /* старый браузер */ }
    var share = !!(file && matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] }));
    function load() { var l = el('a'); l.href = img.src; l.download = name; document.body.append(l); l.click(); l.remove(); }
    return btn('Сохранить QR-код', 'btn line', function () {
      if (!share) return load();
      navigator.share({ files: [file] }).catch(function (e) { if (e.name !== 'AbortError') load(); });
    });
  }

  /* o: { title, sub, org, why, sum, file, told, wait, hint, pay } ; pay — обещание, которое сохраняет «Перевод сделан» */
  function bill(o) {
    var org = o.org, phone = matchMedia('(max-width: 759px)').matches;
    var rq = el('dl', 'rq', [['Получатель', org.name], ['ИНН', org.inn], ['Расчётный счёт', org.acc], ['Банк', org.bank], ['БИК', org.bic], ['Корреспондентский счёт', org.corr], ['Сумма', String(Math.round(o.sum)), rub(o.sum)], ['Назначение платежа', o.why]].map(function (r) {
      var b = btn('Копировать', 'txt', function () { copy(r[1], b, 'Копировать'); });
      b.setAttribute('aria-label', 'Копировать: ' + r[0]);
      return el('div', '', [el('dt', '', r[0]), el('dd', '', r[2] || r[1]), b]);
    }));
    var hint = el('p', '', o.hint), paid = btn('Перевод сделан', 'btn', function () {
      paid.disabled = true;
      o.pay().catch(function () { paid.disabled = false; hint.textContent = 'Нет связи. Нажмите ещё раз чуть позже.'; });
    });
    var pic = bankQr(org, o.why, o.sum), here = draw(location.href, 'M', 'QR-код: открыть эту страницу на телефоне');
    var bank = pic && el('details', 'bankqr', [el('summary', '', phone ? 'QR-код для приложения банка' : 'Код для приложения банка'), el('div', '', [pic, el('div', '', [
      el('p', '', phone ? 'Сохраните код, откройте приложение банка, найдите «Оплата по QR» и выберите там сохранённую картинку. Сумма и реквизиты заполнятся сами.'
        : 'В приложении банка выберите «Оплата по QR» и наведите на этот код. Реквизиты и сумма заполнятся сами. Обычная камера его не понимает.'), saveQr(pic, o.file)])])]);
    var sbp = null;
    if (/^https:\/\//.test(org.sbp || '')) {
      var go = el('a', 'btn', 'Оплатить через СБП'); go.href = org.sbp; go.target = '_blank'; go.rel = 'noopener';
      var cp = btn('Скопировать сумму', 'txt', function () { copy(String(Math.round(o.sum)), cp, 'Скопировать сумму'); });
      sbp = el('div', 'sbp', [el('div', 'row', [go, cp]), el('p', 'muted', ['Откроется приложение вашего банка. Если сумма там не указана, впишите ', el('span', 'num', rub(o.sum)), '. Комиссии нет.'])]);
    }
    if (bank && phone && !sbp) bank.open = true;
    return el('section', 'sheet noprint', el('div', 'bill', [
      el('div', '', [el('h2', '', o.title), el('p', 'sum num', rub(o.sum)), el('p', 'muted', o.sub), sbp, phone && bank,
        phone || sbp ? el('h3', 'by', 'Или по реквизитам') : null, rq,
        el('p', 'muted fee', 'Некоторые банки берут за перевод по реквизитам около 1\u00a0%. Комиссию видно до подтверждения.'), !phone && bank,
        el('div', 'pay', o.told ? el('p', '', o.wait) : [paid, hint])]),
      here && el('div', 'qr', [here, el('p', '', 'Наведите камеру телефона, и эта страница откроется на нём. Платить оттуда удобнее.')])
    ]));
  }

  window.ISTOK_SCHET = { el: el, btn: btn, rub: rub, copy: copy, bill: bill };
})();
