/* Личный кабинет клиента: istokfamily.com/lk/#k=<ключ>.
   Ключ стоит после решётки, поэтому серверу сайта он не уходит. Данные отдают функции базы CRM (миграции 041 и 044 в bureau-istok):
   lk_open, lk_text, lk_code, lk_sign, lk_paid, lk_again. Файл отчёта выдаёт функция lk-file (миграция 043). Ответы маленькие, текст договора собираем здесь из svet-lk-tekst.js
   и сверяем контрольную сумму: подписывают ровно то, что лежит в базе. */
(function () {
  'use strict';
  var BASE = 'https://onreggwtvhujluopaygj.supabase.co/rest/v1/rpc/';
  var FILE = 'https://onreggwtvhujluopaygj.supabase.co/functions/v1/lk-file';
  var PUB = 'sb_publishable_br9pQPsPzpmX0Fy5md7yXQ_m3Fd46YH'; /* открытый ключ: таблицы им не читаются */
  var BOT = { max: 'https://max.ru/id721800330001_bot', tg: 'https://t.me/istok_predki_bot' };
  var NAME = { max: 'MAX', tg: 'Telegram' };
  function to(ch) { return ch === 'mail' ? 'на почту' : 'в ' + (NAME[ch] || 'мессенджер'); }
  var app = document.getElementById('app');
  var hash = new URLSearchParams(location.hash.slice(1));
  var KEY = hash.get('k') || '', QUIET = hash.has('t');
  var view = null, text = '', sha = '', dockWatch = null;

  /* ---------- мелочи ---------- */
  function el(tag, cls, kids) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    [].concat(kids == null ? [] : kids).forEach(function (k) { if (k != null && k !== false) n.append(k); });
    return n;
  }
  function on(n, f) { n.addEventListener('click', f); return n; }
  function btn(label, cls, f) { var b = el('button', cls || 'btn', label); b.type = 'button'; return on(b, f); }
  function num(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ' '); }
  function rub(n) { return num(n) + ' ₽'; }
  function money(n) { return el('span', 'num', rub(n)); }
  var MON = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  function day(iso, year) {
    var p = String(iso).slice(0, 10).split('-').map(Number);
    return p[2] + ' ' + MON[p[1] - 1] + (year || p[0] !== new Date().getFullYear() ? ' ' + p[0] : '');
  }
  function moment(iso) {
    return new Date(iso).toLocaleString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Yekaterinburg' }) + ' по Тюмени';
  }
  function keep(v) { try { v ? sessionStorage.setItem('lk' + KEY.slice(0, 8), JSON.stringify(v)) : sessionStorage.removeItem('lk' + KEY.slice(0, 8)); } catch (e) { /* хранилище закрыто */ } }
  function kept() { try { return JSON.parse(sessionStorage.getItem('lk' + KEY.slice(0, 8))) || {}; } catch (e) { return {}; } }
  function copy(s, b, was) {
    var ok = function () { b.textContent = 'Готово'; setTimeout(function () { b.textContent = was; }, 1600); };
    var old = function () {
      var t = el('textarea'); t.value = s; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select();
      try { document.execCommand('copy'); ok(); } catch (e) { /* человек выделит сам */ } t.remove();
    };
    if (navigator.clipboard) navigator.clipboard.writeText(s).then(ok, old); else old();
  }

  /* Связь через VPN и мобильный интернет рвётся: повторяем сами. Повторять безопасно и подпись:
     второй вызов по уже подписанному договору просто возвращает его. */
  function rpc(fn, body, tries) {
    body.k = KEY;
    var ctl = new AbortController(), t = setTimeout(function () { ctl.abort(); }, 12000);
    return fetch(BASE + fn, { method: 'POST', headers: { apikey: PUB, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .finally(function () { clearTimeout(t); })
      .catch(function (e) {
        if (tries <= 1) throw e;
        return new Promise(function (go) { setTimeout(go, 900); }).then(function () { return rpc(fn, body, tries - 1); });
      });
  }
  function hashOf(s) {
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)).then(function (b) {
      return Array.prototype.map.call(new Uint8Array(b), function (x) { return x.toString(16).padStart(2, '0'); }).join('');
    });
  }
  /* То же правило, что в CRM (src/lib/contract/contract.ts): строка с пустой подстановкой выпадает целиком */
  function fill(tpl, vars) {
    return tpl.split('\n').filter(function (l) { return (l.match(/\{\{\w+\}\}/g) || []).every(function (m) { return vars[m.slice(2, -2)]; }); })
      .map(function (l) { return l.replace(/\{\{(\w+)\}\}/g, function (m, k) { return vars[k]; }); }).join('\n').trim();
  }
  function loadText(v) {
    var tpl = (window.ISTOK_DOGOVOR || {})[v.tpl], mine = tpl ? fill(tpl, v.vars || {}) : '';
    return hashOf(mine).then(function (h) {
      if (h === v.sha) { text = mine; sha = h; return; }
      return rpc('lk_text', {}, 3).then(function (full) {
        return hashOf(full || '').then(function (h2) { if (h2 !== v.sha) throw new Error('text'); text = full; sha = h2; });
      });
    });
  }

  /* ---------- текст договора → страница ---------- */
  function doc() {
    var root = el('div', 'doc'), list = null, table = null, rek = null;
    text.split('\n').forEach(function (l, i) {
      l = l.trim();
      if (l[0] !== '-') list = null;
      if (l[0] !== '|') table = null;
      if (!l) return;
      var m;
      if (/^# /.test(l)) root.append(el('h2', '', l.slice(2)));
      else if (i === 1) root.append(el('p', 'sub', l));
      else if (/^## /.test(l)) { rek = null; root.append(el('h3', '', l.slice(3))); if (/Реквизиты/.test(l)) { rek = el('div', 'rek'); root.append(rek); } }
      else if (/^- /.test(l)) { if (!list) { list = el('ul'); root.append(list); } list.append(el('li', '', l.slice(2))); }
      else if (l[0] === '|') {
        var cells = l.replace(/^\||\|$/g, '').split('|').map(function (c) { return c.trim(); });
        if (!table) { table = el('table'); root.append(table); table.append(el('thead', '', el('tr', '', cells.map(function (c) { return el('th', '', c); })))); table.append(el('tbody')); }
        else table.tBodies[0].append(el('tr', '', cells.map(function (c) { return el('td', '', c); })));
      }
      else if ((m = l.match(/^(\d+\.\d+\.) (.*)$/))) root.append(el('p', 'pt', [el('i', '', m[1]), m[2]]));
      else (rek || root).append(el('p', '', l));
    });
    return root;
  }
  function hand(name, fresh) {
    var h = el('span', 'hand' + (fresh ? ' fresh' : ''), name);
    h.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M1 5.4C16 3.2 31 6.6 47 4.6S79 2.8 99 4.4"/></svg>');
    return h;
  }

  /* ---------- блоки ---------- */
  function top(h1, lead, extra) { return el('div', 'top', [view && steps(), el('h1', '', h1), lead && el('p', '', lead), extra]); }
  /* Ссылка у клиента одна, а страница меняется: договор, счёт, ход работы. Полоса показывает, где он сейчас. */
  function steps() {
    var first = view.pays[0], over = view.reps.length && view.reps.every(function (r) { return r.done; }) && view.pays.every(function (p) { return p.paid; });
    var at = view.st !== 'signed' ? 0 : !first.paid ? 1 : over ? 3 : 2;
    var next = view.reps.find(function (r) { return !r.done; });
    var got = view.pays.filter(function (p) { return p.paid; }).length;
    return el('ol', 'steps', [
      ['Договор', at ? 'подписан ' + day(new Date(Date.parse(view.sign.at) + 5 * 36e5).toISOString()) /* день по Тюмени */ : view.st === 'draft' ? 'готовим' : 'прочитать и подписать'],
      ['Оплата', at > 1 ? (got === view.pays.length ? 'всё оплачено' : got > 1 ? 'оплачено ' + got + '\u00a0из\u00a0' + view.pays.length : 'первый платёж получен') : at ? (first.told ? 'ждём поступления' : ['первый платёж ', money(first.sum)]) : 'откроется после подписи'],
      ['Работа', at > 2 ? 'завершена' : at > 1 ? (next && next.due ? 'ближайший отчёт до ' + day(next.due) : 'идёт') : 'начнётся после оплаты']
    ].map(function (s, i) {
      var li = el('li', i < at ? 'ok' : i === at ? 'now' : '', [el('b', '', s[0]), el('span', '', s[1])]);
      if (i === at) li.setAttribute('aria-current', 'step');
      return li;
    }));
  }
  function demoNote() {
    if (view.st === 'draft') return el('p', 'note', QUIET ? 'Это черновик: так договор увидит клиент. Подписать его пока нельзя.' : 'Договор сейчас правится. Когда всё будет готово, мы вам напишем, и его можно будет подписать.');
    if (!view.demo) return null;
    var p = el('p', 'note', 'Пробный договор: человек и суммы вымышлены, деньги переводить не нужно. Код и подпись работают по-настоящему.');
    if (view.st === 'signed') p.append(' ', btn('Пройти заново', 'again', function () { rpc('lk_again', {}, 2).then(function (v) { keep(null); show(v); }); }));
    return p;
  }
  function line(cls, a, b) { return el('div', cls, [el('dt', '', a), el('dd', '', b)]); }
  function brief() {
    var left = view.price - (view.credit || 0);
    var d = el('dl', 'sums', [
      line('', 'Цена исследования', [view.was > view.price ? el('s', 'num', rub(view.was)) : null, money(view.price)]),
      view.credit ? line('', 'Уже оплачено' + (view.credit_for ? ': ' + view.credit_for : ''), el('span', 'num', '− ' + rub(view.credit))) : null,
      line('total', view.credit ? 'Остаётся заплатить' : 'Всего', money(left))
    ]);
    if (view.pays.length > 1) view.pays.forEach(function (p) { d.append(line('part', p.when, money(p.sum))); });
    return el('section', 'sheet noprint', el('div', 'brief', [
      el('div', '', [el('h3', '', 'Сколько и когда платить'), d]),
      el('div', '', [el('h3', '', 'Что вы получите'), el('ul', 'gets', (view.gets || []).map(function (g) { return el('li', '', g); })), view.term && el('p', '', 'Срок: ' + view.term + '.')])
    ]));
  }
  function bureauSide() {
    return el('div', '', [el('h3', '', 'Исполнитель'), view.st === 'draft' ? null : hand('Кравченко М. А.'),
      el('small', '', 'ИП Кравченко Максим Александрович, родословное бюро «Исток». ' + (view.date ? 'Договор размещён в кабинете ' + day(view.date, true) + ' года.' : ''))]);
  }

  /* ---------- подпись ---------- */
  function field(label, attrs) {
    var i = el('input', 'in'); Object.keys(attrs).forEach(function (k) { i.setAttribute(k, attrs[k]); });
    return { box: el('label', 'f', [el('span', '', label), i]), i: i };
  }
  function signSide() {
    var st = kept(), side = el('div', '', el('h3', '', 'Заказчик')), one = el('div', 'step'), two = el('div', 'step');
    var fio = field('Фамилия, имя, отчество', { autocomplete: 'name', autocapitalize: 'words', maxlength: 120 });
    var tel = field('Телефон', { type: 'tel', autocomplete: 'tel', inputmode: 'tel', maxlength: 24, placeholder: '+7' });
    var mail = field('Электронная почта', { type: 'email', autocomplete: 'email', inputmode: 'email', autocapitalize: 'none', spellcheck: 'false', maxlength: 120 });
    var box = el('input'); box.type = 'checkbox';
    var err = el('p', 'err'); err.hidden = true; err.setAttribute('role', 'alert');
    fio.i.value = st.fio || ''; tel.i.value = st.tel || ''; mail.i.value = st.mail || ''; box.checked = !!st.agree;
    /* Мессенджер основной, почта для тех, у кого его нет. Базе вместо способа уходит сам адрес. */
    var byMail = false;
    var ask = btn('', 'btn', function () { send(byMail ? 'mail' : view.ch ? 'chat' : 'link', ask); });
    var hint = el('small'), other = btn('', 'txt', function () { way1(!byMail); if (byMail) mail.i.focus(); });
    function way1(m) {
      byMail = m; mail.box.hidden = !m; fail('');
      ask.textContent = m ? 'Получить код на почту' : view.ch ? 'Получить код в ' + NAME[view.ch] : 'Получить код';
      hint.textContent = m ? 'Письмо с шестизначным кодом обычно приходит за минуту. Если его нет, проверьте папку «Спам».'
        : view.ch ? 'Шестизначный код придёт в ваш чат с «Истоком» в ' + NAME[view.ch] + '.' : 'Шестизначный код придёт в мессенджер, MAX или Telegram.';
      other.textContent = m ? 'Получить код в мессенджере' : view.ch ? 'Получить код на почту' : 'Нет MAX и Telegram? Код на почту';
    }
    one.append(fio.box, tel.box, mail.box, el('label', 'agree', [box, el('span', '', 'Договор № ' + view.n + ' мной прочитан. Соглашаюсь со всеми его условиями')]), err,
      el('div', 'row', ask), hint);
    if (view.mail) one.append(el('p', 'step', other));
    way1(!!(view.mail && st.ch === 'mail'));
    two.hidden = true;
    side.append(one, two);
    [fio.i, tel.i, mail.i].forEach(function (i) { i.addEventListener('input', function () { if (!err.hidden) fail(''); }); });

    function fail(t, bad) { err.textContent = t; err.hidden = !t; [fio.i, tel.i, mail.i].forEach(function (i) { i.setAttribute('aria-invalid', String(i === bad)); }); if (bad) bad.focus(); }
    function send(via, b) {
      fail('');
      var name = fio.i.value.trim().replace(/\s+/g, ' ');
      if (name.split(' ').length < 2) return fail('Впишите фамилию и имя полностью.', fio.i);
      if (tel.i.value.replace(/\D/g, '').length < 10) return fail('Проверьте номер телефона.', tel.i);
      var addr = mail.i.value.trim();
      if (via === 'mail' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(addr)) return fail('Проверьте адрес почты.', mail.i);
      if (!box.checked) return fail('Отметьте, что вы согласны с договором.');
      b.disabled = true;
      rpc('lk_code', { fio: name, phone: tel.i.value, sha: sha, via: via === 'mail' ? addr : via }, 1).then(function (r) {
        b.disabled = false;
        if (r.err === 'wait') return st.at && st.via === via && (via !== 'mail' || st.mail === addr) ? step2() : fail('Код уже отправлен. Новый можно запросить через ' + r.sec + ' с.');
        if (r.err === 'signed') return start();
        if (r.err) return fail({ fio: 'Впишите фамилию, имя и отчество буквами, без цифр.', phone: 'Проверьте номер телефона.', mail: 'Проверьте адрес почты: латинские буквы, без пробелов.', nomail: 'По этому договору код приходит только в MAX или Telegram.', many: 'Слишком много запросов. Попробуйте через час или напишите нам.', draft: 'Договор сейчас правится. Напишите нам, и мы скажем, когда он будет готов.', text: 'Текст договора обновился. Перезагрузите страницу и прочитайте новую редакцию.' }[r.err] || 'Не получилось. Попробуйте ещё раз.', { fio: fio.i, phone: tel.i, mail: mail.i }[r.err]);
        st = { fio: name, tel: tel.i.value, mail: addr, agree: true, at: Date.now(), via: via, ch: r.ch, tag: r.tag };
        keep(st); step2();
      }, function () { b.disabled = false; fail('Нет связи. Проверьте интернет и нажмите ещё раз.'); });
    }
    function step2() {
      one.hidden = true; two.hidden = false; two.textContent = '';
      var code = field(st.ch === 'mail' ? 'Код из письма' : 'Код из сообщения', { inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: 6, pattern: '[0-9]*' });
      code.i.classList.add('code'); code.box.classList.add('step');
      var bad = el('p', 'err'); bad.hidden = true; bad.setAttribute('role', 'alert');
      var go = btn('Подписать договор', 'btn', function () {
        var c = code.i.value.replace(/\D/g, '');
        bad.hidden = true;
        if (c.length !== 6) { bad.textContent = 'В коде шесть цифр.'; bad.hidden = false; return code.i.focus(); }
        go.disabled = true;
        rpc('lk_sign', { code: c }, 2).then(function (r) {
          go.disabled = false;
          if (r.err) {
            bad.textContent = { code: r.left ? 'Код не подошёл. Проверьте цифры, осталось попыток: ' + r.left + '.' : 'Код не подошёл. Запросите новый.', old: 'Код ещё не запрошен или устарел. Запросите новый.', tries: 'Попытки закончились. Запросите новый код.', text: 'Текст договора обновился. Перезагрузите страницу.' }[r.err] || 'Не получилось. Попробуйте ещё раз.';
            bad.hidden = false; code.i.select(); return;
          }
          keep(null); show(r, true);
        }, function () { go.disabled = false; bad.textContent = 'Нет связи. Проверьте интернет и нажмите ещё раз.'; bad.hidden = false; });
      });
      code.i.addEventListener('keydown', function (e) { if (e.key === 'Enter') go.click(); });
      if (st.tag) {
        two.append(el('p', '', 'Откройте бота «Истока» и нажмите «Начать»: он сразу пришлёт код.'), el('div', 'row step', ['max', 'tg'].map(function (c) {
          var a = el('a', 'btn line', 'Открыть ' + NAME[c]); a.href = BOT[c] + '?start=' + st.tag; a.target = '_blank'; a.rel = 'noopener'; return a;
        })));
      } else if (st.ch === 'mail') two.append(el('p', '', 'Отправили письмо с кодом на ' + st.mail + '. Код действует 15 минут. Если письма нет, проверьте папку «Спам».'));
      else two.append(el('p', '', 'Код отправлен в ваш чат с «Истоком» в ' + NAME[st.ch] + '. Он действует 15 минут.'));
      var again = btn('Код не пришёл', 'txt', function () {
        again.replaceWith(el('div', 'row', [
          !st.tag && btn('Отправить ещё раз', 'txt', function () { back(); send(st.via, ask); }),
          btn(st.tag ? 'Запросить заново' : st.ch === 'mail' ? 'Получить в MAX или Telegram' : 'Получить в другом мессенджере', 'txt', function () { back(); way1(false); send('link', ask); }),
          view.mail && st.ch !== 'mail' && btn('Получить на почту', 'txt', function () { back(); way1(true); mail.i.focus(); }),
          btn(st.ch === 'mail' ? 'Исправить имя, телефон или почту' : 'Исправить имя или телефон', 'txt', back)
        ]));
      });
      two.append(code.box, bad, el('div', 'row', go), el('div', 'step', again));
      two.append(el('small', '', st.fio + ', ' + st.tel + '. Никому не сообщайте код: ввод кода и есть ваша подпись.'));
      if (!st.tag) code.i.focus({ preventScroll: true });
    }
    function back() { two.hidden = true; one.hidden = false; }
    if (view.st === 'draft') { [fio.i, tel.i, mail.i, box, ask, other].forEach(function (x) { x.disabled = true; }); }
    else if (st.at && Date.now() - st.at < 14 * 60000) step2();
    return side;
  }
  function signedSide(fresh) {
    var s = view.sign;
    return el('div', '', [el('h3', '', 'Заказчик'), hand(s.fio, fresh), el('small', '', 'Подписано ' + moment(s.at) + ' кодом, отправленным ' + to(s.ch) + (s.mail ? ' ' + s.mail : '') + '. Телефон ' + s.phone + '.')]);
  }
  function facts() {
    var s = view.sign;
    return el('dl', 'facts', [['Подписан', moment(s.at)], ['Способ', 'одноразовый код, отправлен ' + to(s.ch)], ['Номер подписи', s.id], ['Контрольная сумма текста (SHA-256)', view.sha]]
      .map(function (f) { return el('div', '', [el('dt', '', f[0]), el('dd', '', f[1])]); }));
  }

  /* ---------- счёт ---------- */
  function purpose(p) { return 'Договор ' + view.n + ' от ' + view.date.split('-').reverse().join('.') + ', счёт ' + view.n + '-' + p.n + '. Без НДС'; }
  function bill(p) {
    var o = view.org, why = purpose(p);
    var rows = [['Получатель', o.name], ['ИНН', o.inn], ['Расчётный счёт', o.acc], ['Банк', o.bank], ['БИК', o.bic], ['Корреспондентский счёт', o.corr], ['Назначение платежа', why]];
    var rq = el('dl', 'rq', rows.map(function (r) {
      var b = btn('Копировать', 'txt', function () { copy(r[1], b, 'Копировать'); });
      b.setAttribute('aria-label', 'Копировать: ' + r[0]);
      return el('div', '', [el('dt', '', r[0]), el('dd', '', r[1]), b]);
    }));
    var told = el('p', '', 'Отметку получили. Когда деньги придут на счёт, здесь появится «оплачен». Банковский перевод идёт до трёх рабочих дней.');
    var paid = btn('Перевод сделан', 'btn', function () {
      paid.disabled = true;
      rpc('lk_paid', { n: p.n }, 2).then(show, function () { paid.disabled = false; hint.textContent = 'Нет связи. Нажмите ещё раз чуть позже.'; });
    });
    var hint = el('p', '', 'Нажмите после перевода: мы проверим поступление и отметим счёт оплаченным.' + (p.n === 1 && !view.started ? ' С этого дня пойдёт срок исследования.' : ''));
    var pic = bankQr(o, why, p.sum), here = draw(location.href, 'M', 'QR-код: открыть этот счёт на телефоне');
    var bank = pic && el('details', 'bankqr', [el('summary', '', 'Код для приложения банка'), el('div', '', [pic, el('div', '', [
      el('p', '', 'В приложении банка выберите «Оплата по QR» и наведите на этот код или откройте его из галереи. Реквизиты и сумма заполнятся сами. Обычная камера его не понимает.'), saveQr(pic, p)])])]);
    return el('section', 'sheet noprint', el('div', 'bill', [
      el('div', '', [el('h2', '', 'Счёт № ' + view.n + '-' + p.n), el('p', 'sum num', rub(p.sum)), el('p', 'muted', 'Платёж ' + p.n + ' из ' + view.pays.length + (p.due ? ', оплатить до ' + day(p.due) : '')),
        rq, el('p', 'muted fee', 'Некоторые банки берут за перевод по реквизитам около 1\u00a0%. Комиссию видно до подтверждения.'), bank, el('div', 'pay', p.told ? told : [paid, hint])]),
      here && el('div', 'qr', [here, el('p', '', 'Наведите камеру телефона, и этот счёт откроется на нём. Там удобно скопировать реквизиты.')])
    ]));
  }
  /* Код с реквизитами по ГОСТ Р 56042: его читают только приложения банков. Камера айфона принимает БИК
     за номер телефона и предлагает позвонить, поэтому код спрятан, а на виду ссылка на этот же счёт. */
  function bankQr(o, why, sum) {
    return draw(['ST00012', 'Name=' + o.name.replace('Индивидуальный предприниматель', 'ИП'), 'PersonalAcc=' + o.acc, 'BankName=' + o.bank, 'BIC=' + o.bic, 'CorrespAcc=' + o.corr, 'PayeeINN=' + o.inn, 'Sum=' + Math.round(sum * 100), 'Purpose=' + why].join('|'), 'L', 'QR-код с реквизитами для приложения банка');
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
  function saveQr(img, p) {
    var a = el('a', 'txt', 'Сохранить QR-код'); a.href = img.src; a.download = 'istok-schet-' + view.n + '-' + p.n + '.png';
    return el('p', '', a);
  }

  /* ---------- ход работы ---------- */
  function mb(n) { return n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' КБ' : (n / 1048576).toFixed(1).replace('.', ',').replace(',0', '') + ' МБ'; }
  /* Ссылка на файл живёт час, поэтому берём её в момент нажатия. Открываем в этой же вкладке: новую после ответа сети браузер телефона не даст. */
  function report(r) {
    var bad = el('span', 's bad'); bad.hidden = true; bad.setAttribute('role', 'alert');
    var b = btn('Открыть' + (r.size ? ', ' + mb(r.size) : ''), 'btn line file', function () {
      b.disabled = true; bad.hidden = true;
      fetch(FILE, { method: 'POST', body: JSON.stringify({ k: KEY, r: r.file, quiet: QUIET }) }).then(function (x) { return x.json(); }).then(function (x) {
        if (!x.url) throw new Error('file');
        b.disabled = false; location.href = x.url;
      }).catch(function () { b.disabled = false; bad.textContent = 'Файл не открылся. Попробуйте ещё раз или напишите нам, пришлём его в чат.'; bad.hidden = false; });
    });
    b.setAttribute('aria-label', 'Открыть: ' + r.t);
    return el('div', '', [b, bad]);
  }
  function way() {
    var items = [], now = new Date().toISOString().slice(0, 10);
    view.pays.forEach(function (p, i) {
      items.push({ k: i * 2, cls: p.paid ? 'ok' : p.open ? 'now' : '', d: p.due ? day(p.due) : p.n === 1 ? (p.paid && view.started ? day(view.started) : 'сейчас') : p.when,
        b: 'Счёт № ' + view.n + '-' + p.n + ', ' + rub(p.sum), s: p.paid ? 'оплачен' : p.open ? (p.told ? 'ждём поступления' : 'ждёт оплаты') : 'откроется к этому дню' });
    });
    view.reps.forEach(function (r, i) {
      items.push({ k: i * 2 + 1, cls: r.done ? 'ok' : '', d: r.done ? day(r.done) : r.due ? 'до ' + day(r.due) : 'через ' + ['месяц', '2 месяца', '3 месяца', '4 месяца', '5 месяцев', '6 месяцев'][i],
        b: r.t, t: r.d, s: r.file ? '' : r.done ? 'отправлен вам в чат' : '', f: r.file && report(r) });
    });
    items.sort(function (a, b) { return a.k - b.k; });
    return el('section', 'sheet noprint', [el('h2', '', 'Ход работы'),
      view.now && !view.reps.every(function (r) { return r.done; }) ? el('p', 'now-line', [el('b', '', 'Сейчас'), view.now]) : null,
      !view.started ? el('p', 'muted', 'Срок пойдёт со дня первого платежа, тогда здесь появятся точные даты.') : null,
      el('ol', 'way', items.map(function (i) {
        return el('li', i.cls, [el('span', 'd', i.d), el('div', '', [el('b', '', i.b), i.t && el('span', 's', i.t), i.s && el('span', 's st', i.s), i.f])]);
      }))]);
  }
  function fullDoc(open, fresh) {
    var d = el('details', 'full'); d.open = open;
    d.append(el('summary', '', [el('h2', '', 'Договор № ' + view.n), el('span', '', 'Открыть')]), doc(), el('div', 'sides', [bureauSide(), signedSide(fresh)]), facts(),
      el('p', 'noprint step row', btn('Распечатать или сохранить в PDF', 'btn line', function () { d.open = true; window.print(); })));
    return el('section', 'sheet', d);
  }

  /* ---------- состояния ---------- */
  function show(v, fresh) {
    if (!v || v.err) return oops(v && v.err === 'no' ? 'no' : 'net');
    view = v;
    if (dockWatch) { dockWatch.disconnect(); dockWatch = null; }
    var who = v.name ? v.name + ', ' : '', n = document.getElementById('bar-n'), kids;
    n.textContent = 'Договор № ' + v.n;
    if (v.st === 'signed') {
      var due = v.pays.find(function (p) { return p.open; }), all = v.pays.every(function (p) { return p.paid; });
      var h = fresh ? 'Договор подписан' : due ? [el('span', 'num', 'Счёт № ' + v.n + '-' + due.n), due.told ? ': ждём ваш перевод' : ' ждёт оплаты'] : all ? (v.reps.length && v.reps.every(function (r) { return r.done; }) ? 'Исследование завершено' : 'Все счета оплачены') : 'Исследование идёт';
      var lead = fresh ? 'Копия с листом подписания придёт вам ' + to(v.sign.ch) + '. Осталось оплатить первый счёт.'
        : due ? v.title + '. Ниже реквизиты, ход работы и подписанный договор.' : v.title + '. Здесь видно, чем мы заняты, что готово и что дальше.';
      kids = [top(h, lead, demoNote()), due ? bill(due) : null, way(), fullDoc(false, false)];
    } else {
      kids = [top(who ? who + 'это ваш договор' : 'Ваш договор', v.title + '. Прочитайте его и подпишите внизу кодом из мессенджера' + (v.mail ? ' или письма' : '') + ', печатать ничего не нужно. После подписи на этой же странице откроется счёт.', demoNote()), brief()];
      var sides = el('div', 'sides', [bureauSide(), signSide()]);
      kids.push(el('section', 'sheet', [doc(), sides]));
      if (v.st === 'issued') {
        var dock = el('div', 'dock', btn('Перейти к подписи', 'btn lamp', function () { sides.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); }));
        kids.push(dock);
        if (window.IntersectionObserver) { dockWatch = new IntersectionObserver(function (e) { dock.classList.toggle('off', e[0].isIntersecting || e[0].boundingClientRect.top < 0); }); dockWatch.observe(sides); }
      }
    }
    app.textContent = '';
    kids.forEach(function (k) { if (k) app.append(k); });
    if (fresh) window.scrollTo(0, 0);
  }
  function oops(kind) {
    var w = { key: ['Кабинет открывается по личной ссылке', 'Она в сообщении, которое мы вам прислали. Если не можете её найти, напишите нам, пришлём ещё раз.'],
      no: ['По этой ссылке договора нет', 'Возможно, она скопировалась не полностью или мы прислали вам новую. Напишите нам, и мы разберёмся.'],
      net: ['Договор не загрузился', 'Так бывает из-за провайдера или VPN. Попробуйте ещё раз, переключитесь с Wi-Fi на мобильный интернет или наоборот. Не поможет, напишите нам: пришлём договор в чат.'] }[kind];
    view = null; app.textContent = '';
    var acts = ['max', 'tg'].map(function (c) { var a = el('a', 'btn line', 'Написать в ' + NAME[c]); a.href = BOT[c]; a.target = '_blank'; a.rel = 'noopener'; return a; });
    if (kind === 'net') acts.unshift(btn('Попробовать ещё раз', 'btn', start));
    app.append(top('Личный кабинет'), el('section', 'sheet oops', [el('h2', '', w[0]), el('p', 'step', w[1]), el('div', '', acts)]));
  }
  function start() {
    if (!KEY) return oops('key');
    app.textContent = ''; app.append(el('div', 'wait', el('p', '', 'Открываю договор…')));
    rpc('lk_open', { quiet: QUIET }, 3).then(function (v) {
      if (v.err) return oops(v.err === 'no' ? 'no' : 'net');
      return loadText(v).then(function () { show(v); });
    }).catch(function () { oops('net'); });
  }
  window.addEventListener('hashchange', function () { location.reload(); });
  /* вернулись из мессенджера или банка: статус мог измениться */
  document.addEventListener('visibilitychange', function () {
    if (document.hidden || !view || view.st !== 'signed') return;
    rpc('lk_open', { quiet: true }, 1).then(function (v) { if (!v.err && JSON.stringify(v) !== JSON.stringify(view)) show(v); }, function () {});
  });
  start();
})();
