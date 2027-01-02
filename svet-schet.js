/* Блок «оплатить»: сумма, QR-код для приложения банка по шагам, другие способы, реквизиты, кнопка СБП. Общий для кабинета (/svet-lk.js)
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
  /* Код с реквизитами по ГОСТ Р 56042, такой же стоит на квитанциях ЖКХ. Его читают только приложения банков:
     обычная камера айфона принимает БИК за номер телефона и предлагает позвонить, поэтому рядом всегда шаги. */
  function bankQr(o, why, sum) {
    return draw(['ST00012', 'Name=' + ip(o), 'PersonalAcc=' + o.acc, 'BankName=' + o.bank, 'BIC=' + o.bic, 'CorrespAcc=' + o.corr, 'PayeeINN=' + o.inn, 'Sum=' + Math.round(sum * 100), 'Purpose=' + why].join('|'), 'L', 'QR-код с суммой и счётом бюро для приложения банка');
  }
  function ip(o) { return o.name.replace('Индивидуальный предприниматель', 'ИП'); }
  var IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.platform || '') && navigator.maxTouchPoints > 1);

  /* В картинку под кодом дописываем заказ и сумму, чтобы её узнали в галерее. */
  function picFile(img, name, label) {
    var c = el('canvas'), x = c.getContext('2d'), w = img.naturalWidth, h = Math.round(w * .1);
    c.width = w; c.height = w + h;
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, w + h); x.drawImage(img, 0, 0);
    x.fillStyle = '#000'; x.textAlign = 'center'; x.font = '500 ' + Math.round(w * .042) + 'px "Golos Text", sans-serif'; x.fillText(label, w / 2, w + h * .3);
    var url = c.toDataURL('image/png'), bin = atob(url.split(',')[1]), a = new Uint8Array(bin.length), file = null;
    for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    try { file = new File([a], name, { type: 'image/png' }); } catch (e) { /* старый браузер */ }
    return { url: url, file: file && navigator.canShare && navigator.canShare({ files: [file] }) ? file : null };
  }
  /* На айфоне картинка попадает в фото только через «Поделиться», на Android обычная загрузка сразу видна в галерее. */
  function saveBtn(img, o, label, cls, send) {
    return btn(label, cls, function () {
      var f = picFile(img, o.file, o.title + ', ' + rub(o.sum));
      function load() { var l = el('a'); l.href = f.url; l.download = o.file; document.body.append(l); l.click(); l.remove(); }
      if (!f.file || !(IOS || send)) return load();
      navigator.share({ files: [f.file] }).catch(function (e) { if (e.name !== 'AbortError') load(); });
    });
  }

  function more(title, kids) { return el('details', 'way2', [el('summary', '', title), el('div', '', kids)]); }
  function table(cls, rows) { return el('dl', cls, rows.map(function (r) { return el('div', '', [el('dt', '', r[0]), el('dd', '', r[1])]); })); }

  /* Квитанция на бумагу: на экране её нет, печатается одна, без остальной страницы. */
  function printKvit(o, img) {
    var old = document.querySelector('.kvit'); if (old) old.remove();
    var pic = img.cloneNode();
    document.body.append(el('section', 'kvit', [el('h1', '', 'Квитанция. ' + o.title), el('div', '', [pic, table('', [['Получатель', ip(o.org)], ['ИНН', o.org.inn], ['Расчётный счёт', o.org.acc], ['Банк', o.org.bank], ['БИК', o.org.bic], ['Корреспондентский счёт', o.org.corr], ['Назначение платежа', o.why], ['Сумма', rub(o.sum)]])]),
      el('p', '', 'QR-код читают приложения банков, терминалы и сотрудник в отделении. Родословное бюро «Исток», +7 922 008-97-61.')]));
    document.body.classList.add('kvit-on');
    window.print();
  }
  window.addEventListener('afterprint', function () { document.body.classList.remove('kvit-on'); });

  /* o: { title, sub, org, why, sum, file, law, share, told, wait, hint, pay }
     law — строка про личные карты; share — ссылку можно переслать родным (в кабинете нельзя: по ней виден договор);
     pay — обещание, которое сохраняет «Деньги отправлены».
     Страницей пользуются пожилые люди: крупно, по одному действию в шаге, без банковских слов. */
  function bill(o) {
    var org = o.org, phone = matchMedia('(max-width: 759px)').matches, img = bankQr(org, o.why, o.sum);
    var head = [el('h2', '', o.title), el('p', 'sum num', rub(o.sum)), el('p', 'muted', o.sub)];
    if (o.told) return el('section', 'sheet noprint', el('div', 'bill', el('div', '', [].concat(head, el('p', 'said', o.wait)))));

    var hint = el('p', 'muted', o.hint), paid = btn('Деньги отправлены', 'btn big', function () {
      paid.disabled = true; hint.textContent = 'Отправляю отметку…';
      o.pay().catch(function () { paid.disabled = false; hint.textContent = 'Отметка не ушла, связь прервалась. Ничего страшного: напишите нам в чат, что заплатили.'; });
    });
    var link = /^https:\/\//.test(org.sbp || '') ? org.sbp : null;
    var fee = Math.max(1, Math.round(o.sum / 100));
    var seen = [table('seen', [['Получатель', ip(org)], ['Сумма', rub(o.sum)], ['Назначение', o.why]]),
      el('p', '', 'Назначение не меняйте: по нему мы узнаём, что деньги пришли от вас.'),
      el('p', 'muted', ['Это счёт нашего бюро, он открыт на Максима Кравченко. Банк может взять около 1\u00a0% за перевод, то есть ', el('span', 'num', rub(fee)), '. Он покажет это до оплаты.'])];
    function step(t, kids) { return el('li', '', [el('h3', '', t)].concat(kids)); }

    var steps = img && el('ol', 'how', phone ? [
      step('Сохраните QR-код', [img, saveBtn(img, o, 'Сохранить QR-код', 'btn big'),
        el('p', 'muted', (IOS ? 'Откроется меню, выберите в нём «Сохранить изображение».' : 'Картинка появится в галерее телефона.') + ' Не получилось? Сделайте снимок экрана с этим кодом, он тоже подойдёт.')]),
      step('Откройте приложение своего банка', el('p', '', 'То, где вы платите за свет и воду. Нажмите «Платежи», потом «Оплата по QR».')),
      step('Выберите сохранённую картинку', el('p', '', 'В Сбербанке внизу экрана нажмите «Загрузить изображение». В других банках ищите значок картинки или «Из галереи».')),
      step('Сверьте и нажмите «Оплатить»', [el('p', '', 'Банк сам покажет вот это, вписывать цифры не нужно:')].concat(seen)),
      step('Вернитесь сюда и нажмите кнопку', [paid, hint])
    ] : [
      step('Откройте приложение банка в телефоне', el('p', '', 'То, где вы платите за свет и воду. Нажмите «Платежи», потом «Оплата по QR».')),
      step('Наведите телефон на код', el('p', '', 'Как на квитанцию. Обычная камера этот код не понимает, нужна именно та, что в приложении банка.')),
      step('Сверьте и нажмите «Оплатить»', [el('p', '', 'Банк сам покажет вот это, вписывать цифры не нужно:')].concat(seen)),
      step('Вернитесь сюда и нажмите кнопку', [paid, hint])
    ]);
    /* На телефоне код открыт там же, откуда платят. 2 января 2027 клиентка пыталась навести на него камеру и не заплатила. */
    var what = el('p', 'what', phone ? [el('b', '', 'Наводить камеру на QR-код не нужно.'), ' Он уже в этом телефоне: сохраните его картинкой и выберите её в приложении своего банка.']
      : 'QR-код здесь такой же, как на квитанции за свет: в нём уже записаны наш счёт и сумма.');
    var side = !phone && img && el('div', 'qr', [link ? draw(link, 'M', 'QR-код для оплаты через СБП') : img, el('p', '', link ? 'Наведите камеру телефона: откроется приложение вашего банка.' : 'Код для приложения банка')]);

    var sbp = null;
    if (link) {
      var go = el('a', 'btn big', 'Оплатить через СБП'); go.href = link; go.target = '_blank'; go.rel = 'noopener';
      var cp = btn('Скопировать сумму', 'txt', function () { copy(String(Math.round(o.sum)), cp, 'Скопировать сумму'); });
      sbp = el('div', 'sbp', [phone && go, el('p', '', ['Откроется приложение вашего банка. Если суммы там нет, впишите ', el('span', 'num', rub(o.sum)), '. Комиссии нет.']), phone && cp]);
    }

    var rq = el('dl', 'rq', [['Получатель', org.name], ['ИНН', org.inn], ['Расчётный счёт', org.acc], ['Банк', org.bank], ['БИК', org.bic], ['Корреспондентский счёт', org.corr], ['Сумма', String(Math.round(o.sum)), rub(o.sum)], ['Назначение платежа, обязательно', o.why]].map(function (r) {
      var b = btn('Копировать', 'txt', function () { copy(r[1], b, 'Копировать'); });
      b.setAttribute('aria-label', 'Копировать: ' + r[0]);
      return el('div', '', [el('dt', '', r[0]), el('dd', '', r[2] || r[1]), b]);
    }));
    var ask = img && (o.share ? btn('Переслать ссылку', 'btn line', function () {
      var t = 'Помогите, пожалуйста, оплатить заказ в родословном бюро «Исток», ' + rub(o.sum) + '. Всё уже заполнено: ' + location.href.replace(/&t\b.*$/, '');
      if (navigator.share && matchMedia('(pointer: coarse)').matches) navigator.share({ text: t }).catch(function () {});
      else copy(t, ask, 'Переслать ссылку');
    }) : saveBtn(img, o, 'Переслать QR-код', 'btn line', true));

    var other = el('div', 'other', [el('h3', '', 'Другие способы'),
      link && img && more('Заплатить по QR-коду', [what, !phone && img, steps]),
      img && more('Попросить детей или внуков', [el('p', '', o.share ? 'Перешлите им ссылку на эту страницу. Заплатить можно с любого телефона и из любого банка.' : 'Перешлите им картинку с QR-кодом. Заплатить по ней можно с любого телефона и из любого банка.'), ask]),
      img && more('Заплатить в отделении банка', [el('p', '', 'Покажите сотруднику QR-код на экране телефона или распечатанную квитанцию. Комиссия в отделении обычно выше, чем в приложении.'), btn('Распечатать квитанцию', 'btn line', function () { printKvit(o, img); })]),
      more('Перевести по реквизитам', [el('p', 'must', [el('b', '', 'Назначение платежа обязательно.'), ' Скопируйте его слово в слово: по нему мы узнаём, что деньги пришли от вас.']), rq])]);

    return el('section', 'sheet noprint', [el('div', 'bill' + (side ? '' : ' one'), [
      el('div', '', [].concat(head, o.law ? el('p', 'law', o.law) : null, link ? [sbp, el('div', 'pay', [paid, hint])] : [what, steps || rq, steps ? null : el('div', 'pay', [paid, hint])])),
      side]),
      other, el('p', 'safe', 'Мы никогда не просим код из СМС, пароль и номер карты. Если их спрашивают от нашего имени, это мошенники.')]);
  }

  window.ISTOK_SCHET = { el: el, btn: btn, rub: rub, copy: copy, bill: bill };
})();
