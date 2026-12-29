/* © 2026 Pluniala · t.me/pluni_tavo · Все права защищены / All rights reserved · см. LICENSE.txt */	
/* Плуми · хранительница мира — строка Плуми под ответом персонажа: Плуми в кольце и что нового; нажатие открывает записи.
   Свёрнута — одна строка; развёрнута — что изменилось, новые лица, зацепка этого ответа. 
   Читает свою карточку plumi_card_<id>, которую пишет панель; просьбы к панели кладёт в plumi_ask. */
(function () {	
  'use strict';
  var CHECK_EVERY = 1000;	
  var root = document.getElementById('pblk-mes');
  // 0.11.24: страховка высоты. Окошко под ответом подгоняет по высоте сам Tavo, но на айфоне рядом с другим плагином под тем же 
  // ответом («Картинки») оно оставалось ниже содержимого: значки второй строки срезаны, открытый блок не виден, сверху ложится
  // картинка соседа. Если содержимое выше окошка — окошко дотягивается до него; если окошко не обрезано, ничего не трогается. 
  // Заодно снимается «залипшая» анимация появления у пузыря ответа (она держит старую высоту) — только когда она уже не идёт.
  var selfFitT = 0, selfFitSet = false, selfFitMin = '', selfFitOld = '';	
  function selfFit() {
    selfFitT = 0;	
    try {
      var fe = window.frameElement; if (!fe || !root) return;	
      var need = Math.ceil(Math.max(root.getBoundingClientRect().bottom, 1));
      // 0.11.25: высоту (height) окошка Плуми больше не трогает совсем — её ставит Tavo, и два хозяина одной высоты дёргали экран. 
      // Плуми задаёт только нижнюю границу (min-height): окошко не может стать ниже содержимого, а всё остальное решает Tavo.
      var want = need + 'px'; 
      if (selfFitMin !== want) {
        var wasMin = selfFitMin; 
        fe.style.minHeight = want; selfFitMin = want;
        // 0.11.33: блок свернули — содержимое стало ниже. Если высота окошка осталась равной нашей прежней нижней границе, значит	
        // Tavo померил её, пока граница ещё действовала, и под блоком висит пустое место. Такую высоту опускаем до содержимого.
        // Любую другую высоту (её выбрал сам Tavo) не трогаем.	
        try { if (wasMin && parseFloat(wasMin) > need + 1 && Math.abs(parseFloat(fe.style.height || '0') - parseFloat(wasMin)) <= 1) fe.style.height = want; } catch (e3) {}
      }	
      if (selfFitSet) { try { if (fe.style.height === selfFitOld) fe.style.height = ''; } catch (e2) {} selfFitSet = false; }
      var b = fe.parentElement, n = 0;	
      while (b && n < 16 && !(b.classList && b.classList.contains('tav-bubble'))) { b = b.parentElement; n++; }
      if (b && b.classList && (b.classList.contains('tav-bubble-appear') || b.classList.contains('tav-bubble-regeneration-morph')) && typeof b.getAnimations === 'function' && !b.getAnimations().length 
          && b.getBoundingClientRect().bottom < fe.getBoundingClientRect().bottom - 1) {
        b.classList.remove('tav-bubble-appear'); b.classList.remove('tav-bubble-regeneration-morph');	
        ['--regeneration-from-width', '--regeneration-from-height', '--regeneration-to-width', '--regeneration-to-height', '--appear-to-height'].forEach(function (v) { try { b.style.removeProperty(v); } catch (e1) {} });
      } 
    } catch (e) {}
  }	
  // сжатие — сразу, без задержки: чем раньше опустится нижняя граница, тем меньше шанс, что Tavo померит высоту по старой
  function selfFitSoon() { try { var fe0 = window.frameElement; if (fe0 && root && selfFitMin && Math.ceil(root.getBoundingClientRect().bottom) < parseFloat(selfFitMin) - 1) { if (selfFitT) { clearTimeout(selfFitT); selfFitT = 0; } selfFit(); return; } } catch (e) {} if (selfFitT) return; selfFitT = setTimeout(selfFit, 60); } 
  try { if (root && typeof ResizeObserver === 'function') new ResizeObserver(selfFitSoon).observe(root); } catch (e) {}
  try { window.addEventListener('resize', selfFitSoon); } catch (e) {} 
  // Плуми выключена или строки нет — под ответом не должно оставаться пустого места. Окошко Tavo подстраивается
  // под высоту строки, но высоту 0 не принимает и остаётся при своих стандартных ~150px (та самая «дырка»). 
  // Поэтому пустая строка — 1px без полей: окошко сжимается до него, и этого пикселя не видно.
  var empty = false; 
  function gap(off) {
    empty = off; 
    try {
      [document.documentElement, document.body].forEach(function (n) { if (!n) return; n.style.margin = off ? '0' : ''; n.style.padding = off ? '0' : ''; n.style.minHeight = ''; n.style.height = off ? '1px' : ''; n.style.overflow = off ? 'hidden' : ''; });	
      root.style.margin = off ? '0' : ''; root.style.height = off ? '1px' : ''; root.style.overflow = off ? 'hidden' : '';
    } catch (e) {}	
  }
  gap(true); 
  // Язык строки — как у панели: она кладёт его в карточку (lang). Перевод — ui/i18n.js.
  // Словарь грузится только для английской строки: русской он не нужен (~450 КБ под каждым ответом).	
  var I18N = globalThis.__PLUMI_I18N || null, i18nLoading = false;
  if (I18N) I18N.watch(root);	
  // Словарь уже загружен в окне чата (панель Плуми по-английски) — строка берёт перевод оттуда, а не грузит
  // свои ~700 КБ под каждым ответом: так английский чат открывается быстрее и ест меньше памяти. 
  function parentI18n() {
    try { 
      var P = window.parent && window.parent !== window ? window.parent.__PLUMI_I18N : null;
      if (!P || P.stub || typeof P.tr !== 'function' || (P.lang && P.lang() !== 'en')) return null; 
      var on = true, CYR = /[А-Яа-яЁё]/, SKIP = 'textarea,script,style,[contenteditable],[data-no-tr]', ATTRS = ['placeholder', 'title', 'aria-label'];
      var skipped = function (n) { var e = n.nodeType === 1 ? n : n.parentElement; return !e || !!(e.closest && e.closest(SKIP)); };	
      var trText = function (n) { if (!on || skipped(n) || !CYR.test(n.nodeValue)) return; var t = P.tr(n.nodeValue); if (t !== n.nodeValue) n.nodeValue = t; };
      var trAttrs = function (e) { if (!on || (e.closest && e.closest('[contenteditable],[data-no-tr]'))) return; ATTRS.forEach(function (a) { var v = e.getAttribute(a); if (v && CYR.test(v)) { var t = P.tr(v); if (t !== v) e.setAttribute(a, t); } }); };	
      var trTree = function (r) {
        if (!r) return r;	
        if (r.nodeType === 3) { trText(r); return r; }
        if (r.nodeType !== 1 && r.nodeType !== 11) return r; 
        if (r.nodeType === 1) trAttrs(r);
        var w = document.createTreeWalker(r, 5), n;	
        while ((n = w.nextNode())) { if (n.nodeType === 3) trText(n); else trAttrs(n); }
        return r; 
      };
      var seen = new WeakSet();	
      return { tr: function (x) { return on ? P.tr(x) : x; }, trTree: trTree, setLang: function (l) { on = l === 'en'; return on ? 'en' : 'ru'; }, lang: function () { return on ? 'en' : 'ru'; },
        watch: function (r) { 
          if (!r || seen.has(r)) return r; seen.add(r); trTree(r);
          new MutationObserver(function (list) { list.forEach(function (m) { if (m.type === 'childList') m.addedNodes.forEach(trTree); else if (m.type === 'characterData') trText(m.target); else if (m.type === 'attributes') trAttrs(m.target); }); })	
            .observe(r, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
          return r;	
        } };
    } catch (e) { return null; } 
  }
  function needI18n(tries) {	
    if (I18N || (i18nLoading && !tries)) return;
    var shared = parentI18n();	
    if (shared) { I18N = shared; I18N.watch(root); i18nLoading = false; if (tries && view) draw(view); return; }
    // окно чата ещё грузит словарь (панель стартует одновременно со строками) — подождать его до ~4 с	
    // панель могла ещё не стартовать: ждём её ~2 с, а если она уже грузит словарь — до ~4 с
    var reach = false, wants = false; 
    try { reach = !!(window.parent && window.parent !== window && window.parent.document); wants = reach && window.parent.__plumiI18nWanted === true; } catch (e) {}
    var limit = wants ? 26 : reach && (!window.parent || window.parent.__plumiI18nWanted !== false) ? 14 : 0; 
    if ((tries | 0) < limit) { i18nLoading = true; setTimeout(function () { needI18n((tries | 0) + 1); }, 150); return; }
    i18nLoading = true;	
    var sc = document.createElement('script');
    sc.src = '/plugins/plumi.blocks/ui/i18n.js?v=0.13.7'; // версия в адресе — чтобы после обновления не брался старый словарь из кэша	
    sc.onload = function () { I18N = globalThis.__PLUMI_I18N || null; if (I18N) { I18N.watch(root); if (view) draw(view); } };
    document.head.append(sc); 
  }
  var id = null, open = false, view = null;	
  var touchedAt = 0, bornAt = Date.now();
  try { document.addEventListener('pointerdown', function () { touchedAt = Date.now(); }, true); } catch (e) {} 
  // Что уже нарисовано и ждём ли своего разбора после «Перечитать ответ».
  var shown = { stamp: undefined, json: '' }, waitRun = { since: 0, stamp: null }; 

  // Переменные чата: строка читает свой вид и оставляет панели просьбы (одна на ответ).
  var chatVars = {	
    read: function (name) { try { return tavo.get(name); } catch (_) { return undefined; } },
    write: function (name, value) { try { tavo.set(name, value); return true; } catch (_) { return false; } }, 
  };
  // Каждая просьба — своя запись «id ответа#метка». Раньше у ответа было одно место, и несколько нажатий подряд	
  // (быстрее, чем панель их забирает) затирали друг друга: доходило только последнее. Старые записи (дольше
  // двух минут) убираются здесь же, чтобы переменная не росла.	
  function ask(op, args) {
    var box = Object.assign({}, chatVars.read('plumi_ask') || {}), now = Date.now(), n = Math.random().toString(36).slice(2, 10); 
    Object.keys(box).forEach(function (k) { var c = box[k]; if (!c || typeof c !== 'object' || !(now - Number(c.t) < 120000)) delete box[k]; });
    box[String(id) + '#' + n] = { op: op, args: args || [], t: now, n: n }; 
    chatVars.write('plumi_ask', box);
    // 0.10.62: разбудить панель сразу — ей не нужно часто опрашивать Tavo 
    try { var P = window.parent && window.parent !== window ? window.parent : null, hub = P && P.__plumiStripHub; if (hub && typeof hub.wake === 'function') hub.wake(); } catch (e) {}
  } 
  function el(tag, cls, text) {
    var n = document.createElement(tag);	
    if (cls) n.className = cls;
    if (text != null) n.textContent = text; 
    return n;
  }	
  function button(cls, content, title, onclick) {
    var b = el('button', cls);	
    if (content && content.nodeType) b.append(content); else if (content != null) b.textContent = content;
    b.type = 'button'; 
    if (title) { b.title = title; b.setAttribute('aria-label', title); }
    b.addEventListener('click', function (e) { e.stopPropagation(); onclick(e); });	
    return b;
  }	
  // Векторные значки: символы шрифта в кружках садятся криво, svg — ровно по центру.
  // 0.10.62: тонкие значки (Lucide, ISC: https://lucide.dev/license), цвета текста 
  var ICON = {
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>', 
    right: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>', "pencil": "<path d=\"M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z\"/><path d=\"m15 5 4 4\"/>","x": "<path d=\"M18 6 6 18\"/><path d=\"m6 6 12 12\"/>", "check": "<path d=\"M20 6 9 17l-5-5\"/>", "clock": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 6v6l4 2\"/>", "alert": "<path d=\"m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3\"/><path d=\"M12 9v4\"/><path d=\"M12 17h.01\"/>", "refresh": "<path d=\"M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8\"/><path d=\"M21 3v5h-5\"/><path d=\"M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16\"/><path d=\"M8 16H3v5\"/>", "down": "<path d=\"m6 9 6 6 6-6\"/>", "up": "<path d=\"m18 15-6-6-6 6\"/>", "plus": "<path d=\"M5 12h14\"/><path d=\"M12 5v14\"/>", "notes": "<path d=\"M2 6h4\"/><path d=\"M2 10h4\"/><path d=\"M2 14h4\"/><path d=\"M2 18h4\"/><rect width=\"16\" height=\"20\" x=\"4\" y=\"2\" rx=\"2\"/><path d=\"M9.5 8h5\"/><path d=\"M9.5 12H16\"/><path d=\"M9.5 16H14\"/>", "right": "<path d=\"m9 18 6-6-6-6\"/>", "menu": "<path d=\"M4 5h16\"/><path d=\"M4 12h16\"/><path d=\"M4 19h16\"/>", "users": "<path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\"/><path d=\"M16 3.128a4 4 0 0 1 0 7.744\"/><path d=\"M22 21v-2a4 4 0 0 0-3-3.87\"/><circle cx=\"9\" cy=\"7\" r=\"4\"/>", "pin": "<path d=\"M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0\"/><circle cx=\"12\" cy=\"10\" r=\"3\"/>", "lock": "<rect width=\"18\" height=\"11\" x=\"3\" y=\"11\" rx=\"2\" ry=\"2\"/><path d=\"M7 11V7a5 5 0 0 1 10 0v4\"/>", "list": "<path d=\"M3 5h.01\"/><path d=\"M3 12h.01\"/><path d=\"M3 19h.01\"/><path d=\"M8 5h13\"/><path d=\"M8 12h13\"/><path d=\"M8 19h13\"/>", "book": "<path d=\"M12 5v16\"/><path d=\"M20.001 19A2 2 0 0022 17V5a2 2 0 00-1.999-2L16 3.002A5 5 0 0012 5a5 5 0 00-4-2H4a2 2 0 00-2 2v12a2 2 0 001.999 2H8a5 5 0 014 2 5 5 0 014-2z\"/>"};
  function seenNotes() { try { return localStorage.getItem('pblk_seen_notes') === '1'; } catch (e) { return true; } } 
  function markNotes() { try { localStorage.setItem('pblk_seen_notes', '1'); } catch (e) {} var hEl = document.querySelector('.pblk-first-hint'); if (hEl) hEl.remove(); }
  var IC_SEED = 'm' + Math.random().toString(36).slice(2, 6), IC_N = 0;	
  function bic(name, size) { var sp = ic(name, size); sp.classList.add('pblk-under-ic'); return sp; }
  function ic(name, size) {	
    // 0.10.62: плюс — ровный кружок с плюсом, как в панели
    if (name === 'plus') { var pl = el('span', 'pblk-plus'); pl.setAttribute('aria-hidden', 'true'); var z = Math.max(14, Math.min(22, (size || 16) + 2)); pl.innerHTML = '<svg class="pblk-ln" viewBox="0 0 24 24" width="' + z + '" height="' + z + '" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICON.plus + '</svg>'; return pl; } 
    var sp = el('span', 'pblk-ic');
    var n = size || 18; 
    sp.innerHTML = '<svg class="pblk-ln" viewBox="0 0 24 24" width="' + n + '" height="' + n + '" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICON[name] || '') + '</svg>';
    return sp; 
  }
  function withLabel(iconName, text) { 
    var f = document.createDocumentFragment();
    f.append(ic(iconName, 16), el('span', 'pblk-btn-l', text));	
    var wrap = el('span', 'pblk-btn-in');
    wrap.append(f); 
    return wrap;
  }	
  // Ошибка провайдера → короткая подпись по-человечески и подсказка, что делать.
  function errInfo(t, own) {
    t = String(t || '');
    var raw = t, msg = '';
    var j = t.indexOf('{');
    if (j >= 0) {
      try {
        var o = JSON.parse(t.slice(j)), e = o.error || o;
        msg = typeof e === 'string' ? e : e.message || '';
        raw = (t.slice(0, j).trim() + '\n' + JSON.stringify(o, null, 2)).trim();
      } catch (x) {}
    }
    var all = t + ' ' + msg;
    // 0.12.8: где менять — в подключении Плуми или в подключении чата в Tavo, смотря через что Плуми читала
    var R = [
      [/insufficient|not enough quota|pre-consume|billing|credit|balance|payment|\b402\b/i, 'закончились деньги у провайдера', own ? 'У подключения Плуми на счету не хватает денег на запрос. Ждать бесполезно: пополни баланс у провайдера или выбери другую модель в «Настройки → Подключение».' : 'Плуми читает через подключение этого чата в Tavo, и на его счету не хватает денег. Пополни баланс у провайдера или смени подключение в Tavo.'],
      [/quota|exhaust/i, 'закончился лимит у провайдера', own ? 'У подключения Плуми закончился лимит. Подожди или выбери другую модель в «Настройки → Подключение».' : 'Плуми читает через подключение этого чата в Tavo, и у него закончился лимит. Подожди или смени подключение в Tavo.'],
      [/\b429\b|rate.?limit|too many requests/i, 'провайдер просит подождать', 'Слишком много запросов подряд. Через минуту — «Повторить».'],
      [/\b40[13]\b|unauthori|invalid.{0,12}key|api key|forbidden|permission/i, 'провайдер не принял ключ', own ? 'Стоит проверить ключ API и доступ к модели в «Настройки → Подключение».' : 'Стоит проверить ключ API и доступ к модели в подключении этого чата в Tavo.'],
      [/context|too long|maximum.{0,20}tokens|token limit|max_tokens|prompt is too long/i, 'запрос не влез в модель', 'Запрос длиннее, чем принимает модель. Поможет меньше прошлых сообщений («Настройки → Чтение и записи»), деление запроса или меньше блоков.'],
      [/\b404\b|model.{0,30}(not found|does not exist)|no such model/i, 'модель не найдена', own ? 'Провайдер не знает эту модель. Стоит проверить её в «Настройки → Подключение».' : 'Провайдер не знает эту модель. Стоит проверить модель в подключении этого чата в Tavo.'],
      [/отказалась разбирать|\brefused\b/i, 'модель отказалась', own ? 'Модель не стала разбирать ответ (так бывает со строгими моделями и откровенными сценами). Поможет другая модель в «Настройки → Подключение».' : 'Модель не стала разбирать ответ (так бывает со строгими моделями и откровенными сценами). Поможет другая модель в Tavo или своё подключение Плуми — «Настройки → Подключение».'],
      [/safety|content.?filter|blocked|refus|moderation|prohibited/i, 'провайдер отказался отвечать', own ? 'Сработал фильтр провайдера. Можно повторить или сменить модель в «Настройки → Подключение».' : 'Сработал фильтр провайдера. Можно повторить или сменить модель в Tavo.'],
      [/timeout|timed out|abort/i, 'провайдер долго не отвечал', 'Ответа не дождались. «Повторить» — ещё раз.'],
      [/\b5\d\d\b|overload|unavailable|bad gateway|internal server/i, 'сервер провайдера не отвечает', 'У провайдера сбой или перегрузка. Повтори чуть позже.'],
      [/network|failed to fetch|connection|ECONN|offline/i, 'нет связи с провайдером', 'Интернет на месте? Тогда — «Повторить».'],
      [/empty|пуст/i, 'модель вернула пустой ответ', own ? '«Повторить» — ещё раз. Если повторяется — стоит попробовать другую модель в «Настройки → Подключение».' : '«Повторить» — ещё раз. Если повторяется — стоит попробовать другую модель в Tavo.'],
    ];
    for (var i = 0; i < R.length; i++) if (R[i][0].test(all)) return { short: R[i][1], hint: R[i][2], raw: raw };
    return { short: t ? 'не получилось разобрать ответ' : 'не получилось разобрать', hint: t ? '«Повторить» — ещё раз. Полный текст ошибки ниже.' : '', raw: raw };
  }
  function plural(n, a, b, c) { 
    var x = Math.abs(n) % 100, y = x % 10;
    if (x > 10 && x < 20) return c; 
    if (y > 1 && y < 5) return b;
    if (y === 1) return a;	
    return c;
  } 
  // «Перечитать ответ»: сразу рисуем «шуршит» и запоминаем отметку панели, с которой начали ждать.
  // 0.0.51: отметка «есть новое» — своя запись в plumi_cards и общий вид; plumi_rev панель больше не пишет	
  function stampNow() { var ix = chatVars.read('plumi_cards'), lk = chatVars.read('plumi_look'); return (ix && ix[id] != null ? String(ix[id]) : '') + '|' + (lk ? JSON.stringify(lk) : ''); }
  function run() { waitRun = { since: Date.now(), stamp: stampNow() }; shown.json = ''; ask('run'); draw({ s: 'busy' }); }	

  // Плуми: один и тот же узел, пока поза не сменилась, — чтобы анимация не начиналась заново.
  var ava = null, avaKey = '';	
  function plumi(pose, calm, turn) {
    var key = pose + (calm ? ':calm' : '') + (turn ? ':turn' : ''); 
    if (ava && avaKey === key) return ava;
    ava = el('span', 'pblk-sec-ava'); 
    ava.innerHTML = globalThis.__PLUMI_HTML ? globalThis.__PLUMI_HTML(pose, [calm ? 'pl-calm' : '', turn ? 'pl-turn' : ''].filter(Boolean).join(' ')) : '';
    avaKey = key;	
    return ava;
  }	

  var lastTheme = 'plumtea', lastPal = 'plumtea', lastRing = 'rainbow', waitTick = null;
  var bulkTick = null; 
  var BULK_LINES = {
    start: ["Так… где тут начало? А почему сразу свадьба?!", "Ой, тут столько букв! А картинки будут?", "Так-так… кто тут главный? Кроме меня, конечно.", "Погодите, я ещё первую страничку не дочитала!", "Где-то здесь должна быть завязка… Нашла! Нет, это носок.", "Так, сначала все были незнакомы… записываю!", "Ух ты, сколько имён! Надеюсь, никто не однофамилец.", "Мне понадобится больше чернил. И печенька."],	
    startBig: ["Шестьсот сообщений?! Мне бы блокнотик побольше…"],
    middle: ["Подождите… они же ещё вчера друг друга ненавидели?", "Ага! Вот откуда у него этот шрам!", "Так, а кто кому обещал не рассказывать?..", "Кажется, кто-то тут врёт. Запишу карандашиком.", "Ой, а про этот поцелуй мне никто не говорил!", "Секретик сюда… секретик туда… главное не перепутать.", "Почему у этого человека три имени?", "Так, а кто вообще знает, что они знакомы?", "О! Нашла пропавшего родственника. Он всё это время был в третьей главе.", "А вот тут отношения стали теплее… или это просто отопление включили?", "Минуточку! Этот ключ уже кому-то отдавали!", "Ой, тут целая семья! Достаю цветные карандаши.", "Он сказал «навсегда»… проверим, сколько продержался.", "Так, у нас три тайны, два свидетеля и один подозрительный бутерброд.", "Это не сплетни! Это исторические документы!", "Ага-а-а! Кто-то тут кое-что скрывает!", "Вот тут он соврал. А здесь ещё раз. Ой.", "Соединяю ниточкой… Ой, это не те люди!", "Кто забрал меч? Он же лежал на столе!", "Хм… этот человек ушёл три главы назад. Почему он опять здесь?", "Никому не скажу… кроме своего блокнотика.", "Интересно, а эта дверь всё ещё заперта?", "А вот это знать может только один человек. Подчёркиваю!", "У него алиби. У неё алиби. А у меня чернильное пятно.", "Я сейчас кое-что поняла… но сначала допишу дату!", "Ой, чернильница капнула на портрет… сделаю вид, что это родинка.", "Кажется, где-то я уже видела это место…", "О нет! Это же самый важный секрет!", "Кажется, я не дособирала судоку.", "Записываю, кто кому что обещал. Ох уж эти обещания.", "Переворачиваю страницу… а тут ещё три персонажа!", "Подчёркиваю дату. Дважды. На всякий случай.", "Хм, этот человек тут уже был — или это его брат?", "Клею закладку: тут что-то важное.", "Шшш… кто-то шепчется в соседней комнате.", "Пишу на полях: не забыть про день рождения!", "Рисую стрелочку от одной тайны к другой."],	
    big: ["Мои странички начинают подозрительно хрустеть…", "Я уже знаю тут всех! Кроме вот этого. Ты кто?", "Стоп. А когда они успели переехать?!", "Они снова поссорились? Я же только помирила стрелочки!", "Нашла старое обещание! Оно ещё действительно?", "Так, кто-то сменил работу… а мне сказать?!", "Кажется, эта история длиннее моей косички.", "У меня закончились розовые закладки. Это плохой знак.", "Ещё одна тайна?! Да у меня кармашки закончились!", "Тут столько родственников, что я случайно нарисовала паутину.", "Почему никто не сообщил, что уже наступила зима?!", "Ой, кажется, я записала бывшего в родственники…", "Так, эту историю я знаю! Хотя нет, тут другой дракон.", "Шестьсот сообщений, а посуду так никто и не помыл."],
    end: ["Так-так, осталось сложить всё по полочкам!", "Не дышите! Я раскладываю секретики!", "Каждому человеку по анкетке, каждой тайне по замочку!", "А теперь проверим, не потеряла ли я кого-нибудь…", "Ой! Нашла ещё одну незакрытую историю под ковриком!", "Так, последний листочек… наверное.", "Всё почти готово! Только шрам обратно приклею.", "Ещё чуть-чуть, и я буду знать этот мир лучше местного почтальона!", "Кажется, все на своих местах. А где моя печенька?", "Уф! Столько чужих жизней в одном маленьком блокноте!"], 
    notebook: ["Не переживай, блокнотик. Мы справимся. Наверное.", "Держись, блокнотик, ещё пара страничек.", "Тише, блокнотик, я считаю.", "Блокнотик, ты же не обидишься, если я тут капну?", "Блокнотик, это между нами. Договорились?"],
    rare: { secrets: "Я ничего не видела. Ничего не слышала. И вообще я цветочек.", history: "Они знакомы уже столько лет… А я только пришла. 🥺", people: "Столько людей! Можно я всем раздам бейджики?" },	
  };
  // Фон полоски: картинка лежит в переменной чата; перечитывается только когда сменился её отпечаток в карточке. 
  var bgShown = null;
  function stripBg(key) {	
    if (key === bgShown) return;
    bgShown = key;	
    var bg = key ? chatVars.read('plumi_stripbg') : null;
    var ok = !!(bg && typeof bg.pic === 'string' && /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+\/=]+$/.test(bg.pic)); 
    root.classList.toggle('has-bgimg', ok);
    if (ok) { 
      var d = Number(bg.dim); d = d >= 0.2 && d <= 0.95 ? d : 0.6;
      // коротким адресом blob:, а не строкой data: на сотню килобайт в стиле (её разбор тянет пересчёт стилей всей строки)	
      var u = bg.pic;
      try { var mm = /^data:(image\/(?:webp|jpeg|png));base64,(.*)$/.exec(bg.pic); if (mm) { var bin = atob(mm[2]), arr = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i); if (stripBg.url) URL.revokeObjectURL(stripBg.url); u = stripBg.url = URL.createObjectURL(new Blob([arr], { type: mm[1] })); } } catch (e) { u = bg.pic; } 
      root.style.setProperty('--pb-bgimg', 'url("' + u + '")');
      root.style.setProperty('--pb-bgdim', Math.round(d * 100) + '%');	
    } else { root.style.removeProperty('--pb-bgimg'); root.style.removeProperty('--pb-bgdim'); }
  } 
  function draw(v) {
    // 0.0.50: общий вид (тема, палитра, значки, язык, кольцо, фон) панель кладёт одной переменной на все строки 
    if (v && typeof v === 'object') { var L = chatVars.read('plumi_look'); if (L && typeof L === 'object') v = Object.assign({}, v, L); }
    view = v;	
    if (v && v.lang === 'en' && !I18N) needI18n();
    if (I18N && v && v.lang) I18N.setLang(v.lang); 
    // Пока Плуми шуршит, строка не становится ниже, чем была: иначе чат Tavo прыгает вверх-вниз
    // (блоки под плашкой на время разбора пропадают, подписи меняют длину). Высота отпускается, когда разбор готов.	
    var prevH = root.hidden || empty ? 0 : root.offsetHeight;
    var hold = !!(v && v.s === 'busy' && prevH > 0);	
    root.style.minHeight = hold ? Math.max(prevH, parseFloat(root.style.minHeight) || 0) + 'px' : '';
    root.replaceChildren();	
    // Плуми выключена в этом чате — строки нет совсем. Ни одного блока не выбрано — у последнего ответа она спит и просит настроить.
    if (!v || v.s === 'gone' || (v.s === 'off' && !v.last)) { root.hidden = false; root.style.minHeight = ''; gap(true); return; }	
    root.hidden = false; gap(false);
    if (v.th) lastTheme = v.th; 
    if (v.pal) lastPal = v.pal;
    if (v.icn) root.setAttribute('data-icons', v.icn);	
    root.setAttribute('data-theme', lastTheme);
    root.setAttribute('data-pal', lastPal);	
    stripBg(v.bgv || '');
    // Хроника: Плуми в кольце, строка «когда и что нового» и тонкая линия времени. Нажатие открывает записи.	
    var row = el('div', 'pblk-ch is-' + v.s + (v.last ? '' : ' is-old'));
    if (v.ring === 'soft') v.ring = 'silver'; 
    var ring = el('span', 'pblk-ring r-' + (v.ring || lastRing));
    if (v.ring) lastRing = v.ring; 
    var props = (v.faces ? v.faces.length : 0) + (v.places ? v.places.length : 0) + (v.facts ? v.facts.length : 0) + (v.profs ? v.profs.length : 0) + (v.chats ? v.chats.length : 0);
    if (v.s === 'done' && (v.n || props) && v.last) ring.classList.add('is-glow'); 
    var inner = el('span', 'pblk-ring-in');
    var st, title, bits = []; 
    clearInterval(bulkTick); bulkTick = null;
    // «Атака знаниями»: вместо блоков — Плуми с блокнотиком, прогресс и забавные строчки 
    if (v.s === 'bulk') {
      var poses = ['write', 'think', 'turn', 'wow', 'idea', 'look', 'oops', 'love'];	
      var bi = Math.max(1, v.i | 0), bn = Math.max(bi, v.n | 0);
      row.classList.add('pblk-bulk-row');	
      ring.classList.add('is-spin');
      inner.append(plumi(poses[(bi - 1) % poses.length], false, bi % 2 === 0)); 
      ring.append(inner);
      var bm = el('span', 'pblk-ch-meta');	
      bm.append(el('b', 'pblk-ch-t', 'Плуми собирает блокнотик'), el('small', 'pblk-ch-s', 'кусок ' + bi + ' из ' + bn));
      row.append(ring, bm);	
      var stop = button('pblk-ch-go is-ghost', v.stop ? 'Остановлю…' : 'Остановить', '', function () { stop.textContent = 'Остановлю…'; ask('bulkStop'); });
      row.append(stop); 
      root.append(row);
      var box = el('div', 'pblk-bulk-prog'); 
      var bar = el('div', 'pblk-bulk-bar'), fill = el('i', 'pblk-bulk-fill');
      fill.style.width = Math.round((bi - 1) / bn * 100) + '%'; 
      bar.append(fill, el('span', 'pblk-bulk-pct', Math.round((bi - 1) / bn * 100) + '%'));
      var line = el('div', 'pblk-bulk-say');	
      // что говорит Плуми — по стадии: начало, середина (на огромной истории — свои строчки), конец;
      // иногда — с блокнотиком; редкие — только про то, что она правда нашла (main присылает v.rare)	
      var fr = (bi - 1) / bn, L = BULK_LINES;
      var pool = bi === 1 || fr < 0.2 ? L.start.concat(v.big ? L.startBig : []) : bi === bn || fr >= 0.8 ? L.end : L.middle.concat(v.big ? L.big : []);	
      var rare = (v.rare || []).map(function (k) { return L.rare[k]; }).filter(Boolean), lastLine = '';
      function pick() { 
        var r = Math.random();
        if (rare.length && r < 0.1) return rare[Math.floor(Math.random() * rare.length)];	
        if (r < 0.25) return L.notebook[Math.floor(Math.random() * L.notebook.length)];
        return pool[Math.floor(Math.random() * pool.length)]; 
      }
      function say() { var s = pick(), n = 0; while (s === lastLine && n++ < 5) s = pick(); lastLine = s; line.classList.remove('is-in'); void line.offsetWidth; line.textContent = s; line.classList.add('is-in'); }	
      say();
      bulkTick = setInterval(say, 4200); 
      box.append(bar, line);
      root.append(box);	
      return;
    }	
    // собрала — Плуми сонно потягивается, несколько секунд, потом обычная строка
    if (v.s === 'bulkdone') { 
      row.classList.add('pblk-bulk-row');
      inner.append(plumi('rest', true));	
      ring.append(inner);
      var dm = el('span', 'pblk-ch-meta');	
      dm.append(el('b', 'pblk-ch-t', 'Блокнотик собран!'), el('small', 'pblk-ch-s pblk-bulk-done', v.line || ''));
      row.append(ring, dm);	
      root.append(row);
      var sb = el('div', 'pblk-bulk-prog pblk-bulk-sum'); 
      var st0 = v.stats || {}, chips = el('div', 'pblk-bulk-chips');
      [['users', 'люди', st0.people], ['pin', 'места', st0.places], ['lock', 'тайны', st0.secrets], ['list', 'дела и планы', st0.deeds]].forEach(function (c) { 
        if (!c[2]) return;
        var chip = el('span', 'pblk-bulk-chip');	
        chip.append(ic(c[0], 14), el('span', '', c[1]), el('b', '', String(c[2])));
        chips.append(chip);	
      });
      if (chips.children.length) sb.append(el('div', 'pblk-bulk-sumh', 'Вот что я записала:'), chips); 
      var acts2 = el('div', 'pblk-bulk-acts');
      acts2.append(button('pblk-up-add', 'Посмотреть, что я собрала', '', function () { ask('bulkOpen'); }), button('pblk-bulk-ok', 'Хорошо', '', function () { ask('bulkSeen'); }));	
      sb.append(acts2);
      root.append(sb); 
      return;
    } 
    if (v.s === 'busy') {
      var second = v.stage && /^2/.test(v.stage);	
      st = plumi(second ? 'turn' : 'write', false, second);
      title = 'Плуми шуршит…'; 
      bits.push(second ? 'переворачивает страницу' : v.stage ? 'записывает мир' : 'читает ответ');
      ring.classList.add('is-spin');	
    } else if (v.s === 'off') {
      st = plumi('rest', false); 
      title = 'Плуми ждёт настройки';
      bits.push('выбрать блоки — и я начну записывать');	
    } else if (v.s === 'none' && v.until && v.until > Date.now() - 5000) {
      // авторазбор с задержкой: отсчёт до начала, «Прочитать» — сразу	
      st = plumi('wait', false);
      title = 'Плуми скоро прочитает';	
      var left = Math.ceil((v.until - Date.now()) / 1000);
      bits.push(left > 0 ? 'через ' + left + ' с' : 'сейчас начнёт');	
      clearTimeout(waitTick);
      waitTick = setTimeout(function () { if (view === v) draw(v); }, 1000);	
    } else if (v.s === 'none' && v.edited) {
      st = plumi('ask', false); 
      title = 'Ответ изменён';
      bits.push(v.last ? 'записи от прежнего текста — перечитать?' : 'записи от прежнего текста');	
    } else if (v.s === 'none') {
      st = plumi('rest', !v.last);	
      title = 'Плуми отдыхает';
      bits.push('ответ ещё не прочитан');	
    } else if (v.s === 'err') {
      var ei = errInfo(v.err, v.own); 
      // ошибка: перегрузка/лимит/сеть — Плуми «кружится», остальное — растеряна
      st = plumi(/429|rate|limit|overload|timeout|network|сеть|лимит|перегруж|долго/i.test(String(v.err || '') + ' ' + ei.short) ? 'dizzy' : 'err', false);	
      title = 'Плуми запуталась';
      bits.push(ei.short); 
      row.classList.add('is-link');
    } else { 
      // поза по тому, что вышло: пропустила блоки / тревога / предложения / много нового / без перемен
      var mood = v.miss && v.miss.length ? 'miss' : v.foreign ? 'ask' : v.alarm ? 'alarm' : props ? 'idea' : v.n >= 4 ? 'love' : v.n ? 'look' : 'calm'; 
      st = plumi(v.last ? mood : 'look', !v.last);
      title = 'Плуми записала';	
      if (v.time) bits.push(v.time);
      bits.push(v.n ? v.n + ' ' + plural(v.n, 'новое', 'новых', 'новых') : v.miss ? 'записано не всё' : 'без перемен');	
      if (props) bits.push(props + ' ' + plural(props, 'предложение', 'предложения', 'предложений'));
      if (v.hooks && v.hooks.length) bits.push('зацепка'); 
      (v.extra || []).forEach(function (w) { bits.push(w === 'параллельные сцены' ? 'сцены' : w); });
    } 
    inner.append(st);
    ring.append(inner); 
    var meta = el('span', 'pblk-ch-meta');
    var sm = el('small', 'pblk-ch-s'); 
    if (v.s === 'done' && v.alarm) {
      var al = el('span', 'pblk-ch-bit pblk-ch-alarm');	
      al.append(el('i', 'pblk-ch-alarm-i', '!'), document.createTextNode(v.alarm === 1 ? 'показатель падает' : 'показатели падают: ' + v.alarm));
      sm.append(al); 
    }
    if (v.s === 'done' && v.move) {	
      var mv = el('span', 'pblk-ch-bit pblk-ch-alarm');
      mv.append(el('i', 'pblk-ch-alarm-i', '!'), document.createTextNode(v.move === 1 ? 'ответ решил за героиню' : 'ответ решил за героиню: ' + v.move));	
      sm.append(mv);
    }	
    // «·» живёт в начале следующего кусочка: при переносе строка не кончается висящей точкой
    bits.forEach(function (b, i) { if (i) sm.append(document.createTextNode(' ')); sm.append(el('span', 'pblk-ch-bit' + (i ? ' is-sep' : ''), b)); }); 
    meta.append(el('b', 'pblk-ch-t', title), sm);
    row.append(ring, meta, el('span', 'pblk-ch-line'));	
    var canNotes = v.s === 'done' || (v.s === 'busy' && v.rows && v.rows.length);
    if (v.s === 'off') row.append(button('pblk-ch-go', 'Настроить', '', function () { ask('setup'); }));	
    if (v.s === 'none' || v.s === 'err') row.append(button('pblk-ch-go', v.s === 'err' ? 'Повторить' : v.edited ? 'Перечитать' : 'Прочитать', '', run));
    // ↻ и ☰ — в одной группе: на узком экране она встаёт столбиком, и подписи хватает места 
    var acts = el('span', 'pblk-ch-acts');
    // ↻ перечитать — с подтверждением: первое нажатие спрашивает, второе — перечитывает (от случайного касания) 
    if (v.s === 'done') {
      var rr = button('pblk-ch-icon', ic('refresh', 17), 'Перечитать ответ', function () {	
        if (!rr.classList.contains('is-ask')) {
          rr.classList.add('is-ask'); rr.replaceChildren(el('span', '', 'Перечитать?')); rr.setAttribute('aria-label', 'Точно перечитать ответ?');	
          clearTimeout(rr._t); rr._t = setTimeout(function () { rr.classList.remove('is-ask'); rr.replaceChildren(ic('refresh', 17)); rr.setAttribute('aria-label', 'Перечитать ответ'); }, 4000);
          return; 
        }
        clearTimeout(rr._t); run();	
      });
      acts.append(rr);	
    }
    // ☰ — сразу в панель Плуми (блоки, настройки), не через записи.	
    acts.append(button('pblk-ch-icon pblk-ch-menu', ic('menu', 19), 'Панель Плуми: блоки и настройки', function () { ask('panel'); }));
    row.append(acts);	
    if (canNotes) {
      row.classList.add('is-link'); 
      row.setAttribute('role', 'button');
      row.tabIndex = 0;	
      row.addEventListener('click', function () { ask('open'); });
      row.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ask('open'); } });	
    }
    root.append(row);	
    // После перерыва: «Ранее в истории» — что было с героиней, без того, что случилось за кадром
    if (v.recap && v.last && v.s === 'done') {	
      var rc = el('div', 'pblk-under-chips pblk-recap-chip');
      var rcf = document.createDocumentFragment(); rcf.append(bic('book', 16, '📖 '), el('span', '', 'Ранее в истории'));	
      rc.append(button('pblk-under-chip on', rcf, 'Что было с героиней до перерыва', function (e) { if (e) e.stopPropagation(); ask('recap'); }));
      root.append(rc); 
    }
    // Задуманное: сюжет свернул или закончилось — нажатие открывает «Сюжет → Задуманное» 
    if (v.arc && v.last) {
      var ac = el('div', 'pblk-under-chips pblk-recap-chip'); 
      ac.append(button('pblk-under-chip on', '🧭 ' + v.arc.t, '', function (e) { if (e) e.stopPropagation(); ask('arc'); }));
      root.append(ac);	
    }
    // Первый раз: подсказка, что строка открывает записи (пропадает после первого открытия) 
    if (canNotes && v.s === 'done' && v.last && !v.nohint && !seenNotes()) {
      var hint = el('div', 'pblk-first-hint');	
      hint.append(el('span', 'pblk-first-arrow', '↑'), el('span', '', 'Нажатие на эту строку открывает записи Плуми: что изменилось, люди, места, дела.'));
      hint.addEventListener('click', function (e) { e.stopPropagation(); markNotes(); ask('open'); }); 
      root.append(hint);
      row.addEventListener('click', markNotes); 
    }
    // Ошибка: подпись короткая, по нажатию на строку — что делать и полный текст ошибки (его можно выделить и скопировать). 
    if (v.s === 'err') {
      var eKey = 'e:' + id, eOpen = underOpen()[eKey] === 1; 
      var tgl = function () { var m = underOpen(); m[eKey] = eOpen ? 0 : 1; openMem = m; try { localStorage.setItem('pblk_under_open', JSON.stringify(m)); } catch (e) {} draw(view); };
      row.setAttribute('role', 'button'); row.tabIndex = 0; row.setAttribute('aria-expanded', eOpen ? 'true' : 'false'); 
      row.addEventListener('click', tgl);
      row.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tgl(); } });	
      sm.append(document.createTextNode(' '), (function () { var mo = el('span', 'pblk-ch-bit pblk-ch-more is-sep', eOpen ? 'скрыть' : 'подробнее'); mo.append(ic(eOpen ? 'up' : 'down', 12)); return mo; })());
      if (eOpen) {	
        var eb = el('div', 'pblk-err-b');
        if (ei.hint) eb.append(el('div', 'pblk-err-hint', ei.hint)); 
        if (v.err) {
          eb.append(el('div', 'pblk-err-l', 'Текст ошибки'));	
          eb.append(el('pre', 'pblk-err-raw', ei.raw));
          var cp = button('pblk-under-chip pblk-err-copy', 'Скопировать', '', function (e) {	
            e.stopPropagation();
            var done = function () { cp.textContent = 'Скопировано'; setTimeout(function () { cp.textContent = 'Скопировать'; }, 1500); }; 
            try { navigator.clipboard.writeText(String(v.err)).then(done, function () {}); } catch (x) {}
          }); 
        } 
        // 0.0.46: две ссылки под ошибкой — простое объяснение в справочнике и подробности хода в Журнале
        var links = el('div', 'pblk-err-links');	
        links.append(button('pblk-under-chip pblk-err-link', 'Что это значит', '', function (e) { e.stopPropagation(); ask('errhelp', [String(v.err || '').slice(0, 300)]); }));
        links.append(button('pblk-under-chip pblk-err-link', 'В журнал', '', function (e) { e.stopPropagation(); ask('tolog'); }));	
        if (typeof cp !== 'undefined' && cp && v.err) links.append(cp);
        eb.append(links);
        root.append(eb);	
      }
    } 
    // Стоппер: ответ похож на отказ, ошибку или обрыв — Плуми его сама не читала и историю не двигала.
    if (v.stop) {	
      var sr = el('div', 'pblk-miss pblk-foreign pblk-stop');
      var si = el('span', 'pblk-miss-ic'); si.append(ic('alert', 15)); 
      var stt = el('span', 'pblk-miss-t');
      stt.append(el('b', '', 'Плуми в замешательстве'), el('small', '', v.stop + '. История стоит, зацепки в очереди. Свайпни — или прочитай всё равно.'));	
      var sa = el('span', 'pblk-foreign-acts');
      sa.append( 
        button('pblk-miss-b', 'Прочитать всё равно', 'Прочитать этот ответ', function () { ask('stopRead'); sr.classList.add('is-busy'); }),
        button('pblk-miss-b is-ghost', 'Это нормальный ответ', 'Прочитать и больше не останавливаться на таком в этом чате', function () { ask('stopOk'); sr.classList.add('is-busy'); }));	
      sr.append(si, stt, sa);
      root.append(sr);	
    }
    // Модель пропустила блоки — тихая строка с кнопкой «Дописать» (один запрос только на пропущенное). 
    if (v.s === 'done' && v.miss && v.miss.length) {
      var mr = el('div', 'pblk-miss');	
      var mt = el('span', 'pblk-miss-t');
      mt.append(el('b', '', v.missBusy ? 'Плуми дописывает…' : v.broken ? 'Кажется, у Плуми кончились чернила' : 'Плуми пропустила'), el('small', '', v.broken ? ['оборвались: ' + (v.brokenN || []).join(', '), (v.missN || []).length ? 'пропущены: ' + v.missN.join(', ') : ''].filter(Boolean).join(' · ') : v.miss.join(', ')));	
      var mi = el('span', 'pblk-miss-ic'); mi.append(ic('alert', 15));
      var mbIn = el('span', 'pblk-btn-in'); 
      if (!v.missBusy) mbIn.append(ic('refresh', 14));
      mbIn.append(el('span', '', v.missBusy ? 'пишет…' : 'Дописать'));	
      var mb = button('pblk-miss-b' + (v.missBusy ? ' is-busy' : ''), mbIn, 'Дописать пропущенные блоки', function () { if (v.missBusy) return; ask('missing'); mb.classList.add('is-busy'); });
      mr.append(mi, mt, mb); 
      root.append(mr);
    }	
    // Включили новый блок, а ответ уже прочитан: Плуми замечает и предлагает записать его сразу.
    if (v.s === 'done' && v.fresh && v.fresh.length) {	
      var nr = el('div', 'pblk-miss pblk-foreign pblk-fresh');
      var ni = el('span', 'pblk-miss-ic'); ni.append(ic('plus', 15)); 
      var nt = el('span', 'pblk-miss-t');
      nt.append(el('b', '', v.freshBusy ? 'Плуми записывает…' : 'Плуми заметила: ' + v.fresh.join(', ')), el('small', '', v.fresh.length > 1 ? 'Новые блоки. Записать их для этого ответа сейчас, разово или начать со следующего?' : 'Новый блок. Записать его для этого ответа сейчас, разово или начать со следующего?'));	
      var na = el('span', 'pblk-foreign-acts');
      if (!v.freshBusy) { 
        na.append(
          button('pblk-miss-b', 'Сейчас', 'Записать для этого ответа', function () { ask('fresh', ['now']); nr.classList.add('is-busy'); }), 
          button('pblk-miss-b is-ghost', 'Разово', 'Записать сейчас и выключить', function () { ask('fresh', ['once']); nr.classList.add('is-busy'); }),
          button('pblk-miss-b is-ghost', 'Со следующего', 'Начать со следующего ответа', function () { ask('fresh', ['later']); nr.remove(); }));	
      }
      nr.append(ni, nt, na); 
      root.append(nr);
    }	
    // В ответе рассказчика нашлись блоки-трекеры: учитывать их или пропускать (выбор — на этот чат).
    if (v.s === 'done' && v.foreign) {	
      var fr = el('div', 'pblk-miss pblk-foreign');
      var fi = el('span', 'pblk-miss-ic'); fi.append(ic('alert', 15));	
      var ft = el('span', 'pblk-miss-t');
      ft.append(el('b', '', 'В ответе есть блоки-трекеры'), el('small', '', 'Плуми их пока пропустила. Учитывать при записи или пропускать? Выбор запомнится для этого чата.'));	
      var fa = el('span', 'pblk-foreign-acts');
      var fRead = button('pblk-miss-b', 'Учитывать', 'Учитывать блоки из ответа рассказчика', function () { ask('foreign', ['read']); fr.remove(); });	
      var fSkip = button('pblk-miss-b is-ghost', 'Пропускать', 'Пропускать блоки из ответа рассказчика', function () { ask('foreign', ['skip']); fr.remove(); });
      fa.append(fRead, fSkip); 
      fr.append(fi, ft, fa);
      root.append(fr); 
    }
    // «Карты»: стол — обычный блок в ленте, первым (чтобы не листать). Пока идёт партия — открыт сам. 
    var uList = v.s === 'done' && v.under && v.under.length ? v.under.slice() : [];
    if (v.cg) { var cgX = { k: 'cards', rk: 'cards', w: '', tn: v.cg.tn | 0, i: v.cg.i || '', ih: v.cg.ih || '', t: v.cg.t || 'Карты', html: v.cg.html || '', cg: 1 }; uList.unshift(cgX); } 
    if (uList.length) root.append(underBox(uList, v));
    else if (v.dice) { var bar = el('div', 'pblk-under-chips pblk-dice-bar'); bar.append(diceChip(v.dice, v.ul)); root.append(bar); }	
  }
  // 🎲 у последнего ответа: бросок d20 на следующий ход игрока. Число прячется до ответа.	
  function diceChip(d, ul) {
    var who = d.user || '{{user}}'; 
    var used = !d.ready && d.used ? (d.used | 0) : 0;
    var lbl = d.ready ? 'готов' : used ? String(used) : ''; 
    var dcc = document.createDocumentFragment();
    if (d.ih) { var di = el('span', 'pblk-under-ic'); di.append(safeFrag(d.ih)); dcc.append(di); if (lbl) dcc.append(el('span', '', lbl)); }	
    else dcc.append(document.createTextNode('🎲' + (lbl ? ' ' + lbl : '')));
    var c = button('pblk-under-chip pblk-dice-chip' + (d.ready ? ' on' : '') + (used ? ' is-used' : '') + ((ul === 'icons' || ul === 'bare') && d.ih ? ' is-ic-only' + (lbl ? ' has-lbl' : '') : ''), dcc, '', function (e) { 
      e.stopPropagation();
      ask('dice'); 
      c.disabled = true;
      setTimeout(function () { c.disabled = false; }, 3000); 
    });
    c.title = d.ready ? 'Бросок готов: следующий ход решит кубик. Нажатие — отменить.' : used ? 'Этот ответ решил бросок: ' + used + '. Нажатие — бросить на следующий ход.' : 'Нажатие перед отправкой хода: получится ли у ' + who + ' задуманное в следующем ответе, решит d20. Число будет видно после ответа в блоке «Бросок d20».';	
    c.setAttribute('aria-label', c.title);
    return c;	
  }

  // HTML блоков приходит из переменной чата: перед вставкой — через неактивный <template> и чистку 
  // (скрипты, фреймы, обработчики on…, javascript:-ссылки), даже если его собрала сама Плуми.
  var BAD_TAGS = 'script,iframe,object,embed,link,meta,base,frame,frameset,form,portal,animate,set,animatemotion,animatetransform,handler,listener'; 
  function cleanNode(root) {
    root.querySelectorAll(BAD_TAGS).forEach(function (n) { n.remove(); }); 
    root.querySelectorAll('*').forEach(function (n) {
      [].slice.call(n.attributes).forEach(function (a) { 
        var nm = a.name.toLowerCase(), v = String(a.value || '').replace(/[\s\u0000-\u001f]+/g, '').toLowerCase();
        if (nm.indexOf('on') === 0 || nm === 'srcdoc' || ((nm === 'href' || nm === 'src' || nm === 'xlink:href' || nm === 'action' || nm === 'formaction' || nm === 'poster' || nm === 'background') && /^(javascript|vbscript|data:text\/html)/.test(v))) n.removeAttribute(a.name); 
      });
      if (n.tagName === 'TEMPLATE') cleanNode(n.content); 
    });
  }	
  // ── Судоку в «Что видно»: играется прямо здесь. Проверка — по правилам (строка, столбец, квадрат 3×3),
  // так что любое верное решение засчитывается. Ход сохраняется в этом браузере.	
  var SDK = (function () {
    function key(g) { return 'pblk_sdk_' + g.getAttribute('data-sdk'); } 
    function load(g) { try { return localStorage.getItem(key(g)) || ''; } catch (e) { return ''; } }
    function save(g, v) { try { localStorage.setItem(key(g), v); } catch (e) {} } 
    function cells(g) { return [].slice.call(g.querySelectorAll('.pblk-sdk-c')); }
    function vals(g) { return cells(g).map(function (c) { return c.textContent.trim() || '0'; }); }	
    function peer(i, j) { var r = Math.floor(i / 9), c = i % 9, r2 = Math.floor(j / 9), c2 = j % 9; return r === r2 || c === c2 || (Math.floor(r / 3) === Math.floor(r2 / 3) && Math.floor(c / 3) === Math.floor(c2 / 3)); }
    function check(g) { 
      var v = vals(g), bad = {}, full = true, sol = g.getAttribute('data-sol') || '', cs = cells(g);
      for (var i = 0; i < 81; i++) { 
        if (v[i] === '0') { full = false; continue; }
        // известно решение — неверная цифра краснеет сразу, даже без повтора в строке 
        if (sol.length === 81 && !cs[i].classList.contains('is-giv') && v[i] !== sol[i]) bad[i] = 1;
        for (var j = i + 1; j < 81; j++) if (v[j] === v[i] && peer(i, j)) { if (!cs[i].classList.contains('is-giv')) bad[i] = 1; if (!cs[j].classList.contains('is-giv')) bad[j] = 1; }	
      }
      cs.forEach(function (x, i) { x.classList.toggle('is-bad', !!bad[i]); });	
      var done = full && !Object.keys(bad).length;
      var w = g.closest ? g.closest('.pblk-sdk-w') : null; 
      if (w) w.classList.toggle('is-done', done);
      return done;	
    }
    function mark(g, sel) {	
      var v = vals(g), n = sel >= 0 ? v[sel] : '0';
      cells(g).forEach(function (x, i) { 
        x.classList.toggle('is-sel', i === sel);
        x.classList.toggle('is-peer', sel >= 0 && i !== sel && peer(i, sel));	
        x.classList.toggle('is-same', sel >= 0 && n !== '0' && i !== sel && v[i] === n);
      }); 
      g.setAttribute('data-sel', String(sel));
    }	
    function restore(root) {
      if (!root || !root.querySelectorAll) return;	
      [].slice.call(root.querySelectorAll('.pblk-sdk[data-sdk]')).forEach(function (g) {
        var s = load(g); 
        if (s.length === 81) cells(g).forEach(function (x, i) { if (!x.classList.contains('is-giv')) x.textContent = s[i] === '0' ? '' : s[i]; });
        check(g); 
      });
    }	
    function click(e) {
      var t = e.target && e.target.closest ? e.target.closest('.pblk-sdk-c, .pblk-sdk-n') : null;	
      var w = t && t.closest('.pblk-sdk-w');
      if (!w) return false;	
      e.stopPropagation();
      var g = w.querySelector('.pblk-sdk'); 
      if (t.classList.contains('pblk-sdk-c')) { mark(g, +t.getAttribute('data-i')); return true; }
      var sel = +(g.getAttribute('data-sel') || -1), cs = cells(g); 
      if (sel < 0 || !cs[sel] || cs[sel].classList.contains('is-giv') || w.classList.contains('is-done')) return true;
      var n = t.getAttribute('data-n'); 
      cs[sel].textContent = n === '0' ? '' : n;
      check(g); mark(g, sel);	
      save(g, vals(g).join(''));
      return true;	
    }
    return { restore: restore, click: click };	
  })();
  // 0.0.85: «Зрители» — сердечко. Что в любимых, панель кладёт в общий вид (fv); нажатие видно сразу,
  // пока панель не записала (локальная отметка живёт до минуты или пока общий вид с ней не совпадёт).
  var FAV_LOCAL = {};
  function favPaint(root) {
    if (!root || !root.querySelectorAll) return;
    var fv = view && Array.isArray(view.fv) ? view.fv : [];
    [].slice.call(root.querySelectorAll('[data-fan-like]')).forEach(function (b) {
      var k = b.getAttribute('data-fan-like'), loc = FAV_LOCAL[k], inFv = fv.indexOf(k) >= 0;
      if (loc && (loc.on === inFv || Date.now() - loc.t > 60000)) { delete FAV_LOCAL[k]; loc = null; }
      var on = loc ? loc.on : inFv, n = parseInt(b.getAttribute('data-n'), 10) || 0;
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
      var sp = b.querySelector('span:last-child'); if (sp) sp.textContent = String(n + (on ? 1 : 0));
    });
  }
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-fan-like]') : null;
    if (!b) return;
    e.stopPropagation(); e.preventDefault();
    var k = b.getAttribute('data-fan-like'), on = !b.classList.contains('on');
    FAV_LOCAL[k] = { on: on, t: Date.now() };
    favPaint(b.closest('#pblk-mes') || document);
    ask('fanLike', [k, on, b.getAttribute('data-fan-name') || '', b.getAttribute('data-fan-t') || '']);
  }, true);
  function safeFrag(html) {	
    var t = document.createElement('template');
    t.innerHTML = String(html || ''); 
    cleanNode(t.content);
    SDK.restore(t.content);	
    favPaint(t.content);
    return t.content;
  } 
  // Блоки под плашкой: ряд кнопок-названий (переносится на новые строки, ничего не обрезается) и под ним открытый блок.
  // Какой блок открыт у этого ответа — помнится в этом браузере; «—» значит всё свёрнуто.	
  // Что раскрыто под строкой. Копия в памяти — на случай, когда хранилище браузера недоступно.
  var openMem = {}; 
  // Общие для всех ответов привычки: кнопки блоков одной лентой или все сразу; открытый блок — в рамке или во всю высоту.
  var prefMem = {}; 
  function pref(k) { try { var v = localStorage.getItem('pblk_under_' + k); if (v != null) return v === '1'; } catch (e) {} return !!prefMem[k]; }
  function setPref(k, on) { prefMem[k] = !!on; try { localStorage.setItem('pblk_under_' + k, on ? '1' : '0'); } catch (e) {} } 
  function underOpen() { try { var m = JSON.parse(localStorage.getItem('pblk_under_open') || 'null'); if (m) { openMem = m; return Object.assign({}, m); } } catch (e) {} return Object.assign({}, openMem); }
  function setUnderOpen(key) { 
    try {
      var m = underOpen(); 
      m[String(id)] = key;
      var keys = Object.keys(m); if (keys.length > 200) keys.slice(0, keys.length - 200).forEach(function (k) { delete m[k]; });	
      openMem = m;
      localStorage.setItem('pblk_under_open', JSON.stringify(m));	
    } catch (e) {}
  } 
  var onFold = null, railHook = null;
  window.addEventListener('resize', function () { if (railHook) railHook(); });	
  function underCard(x) {
    var host = el('div', 'pblk-under-c');	
    // ↻ — переписать только этот блок. Блок, от которого считается следующий ответ, — по второму нажатию.
    if (x.k && x.k !== '_more' && x.k !== '_spoil' && x.k !== 'dice' && !x.cg) { 
      var armed = false;
      var rg = button('pblk-under-regen', ic('refresh', 14), x.g ? 'Перегенерировать блок (двойное нажатие: от него считается следующий ответ)' : 'Перегенерировать только этот блок', function (e) { 
        e.stopPropagation();
        if (x.g && !armed) { armed = true; rg.classList.add('is-armed'); rgT.textContent = 'ещё раз'; setTimeout(function () { armed = false; rg.classList.remove('is-armed'); rgT.textContent = 'перегенерировать'; }, 4000); return; } 
        ask('regen', [String(x.rk || x.k)]);
        rg.disabled = true; rg.classList.add('is-busy'); rgT.textContent = 'Плуми переписывает…';	
        // запасной выход: если панель так и не ответила, кнопка оживает сама
        setTimeout(function () { if (rg.isConnected && rg.disabled && !x.b) { rg.disabled = false; rg.classList.remove('is-busy'); rgT.textContent = 'перегенерировать'; } }, 90000);	
      });
      var rgT = el('span', '', x.b ? 'Плуми переписывает…' : 'перегенерировать');	
      rg.append(rgT);
      if (x.b) { rg.disabled = true; rg.classList.add('is-busy'); } 
    }
    // «Карты»: вместо «перегенерировать» — «обновить»: стол заново по чату, без запроса к модели; другие блоки не трогаются	
    if (x.cg) {
      var rg = button('pblk-under-regen', ic('refresh', 14), 'Пересчитать карты по чату. Запроса к модели нет, остальные блоки не меняются.', function (e) { 
        e.stopPropagation(); ask('cg', ['resync']);
        rg.disabled = true; rg.classList.add('is-busy'); setTimeout(function () { if (rg.isConnected) { rg.disabled = false; rg.classList.remove('is-busy'); } }, 2500);	
      });
      rg.append(el('span', '', 'обновить')); 
    }
    // блоки из полей (состояние, показатели…) правятся прямо отсюда: откроются записи с полями для правки	
    var fe = x.fe ? button('pblk-under-regen pblk-under-edit', ic('notes', 14), 'Поправить поля этого блока', function (e) { e.stopPropagation(); ask('fieldEdit', x.w && String(x.k).indexOf('§') >= 0 ? [String(x.rk || x.k), String(x.w)] : [String(x.rk || x.k)]); }) : null;
    if (fe) fe.append(el('span', '', 'поправить'));	
    var foot = el('div', 'pblk-under-foot');
    // «Свернуть» внизу: после долгого блока не листать обратно вверх — блок закрывается, строка Плуми снова перед глазами 
    var fold = button('pblk-under-fold', withLabel('up', 'Свернуть'), 'Свернуть блок и вернуться к строке Плуми', function () { if (onFold) onFold(); });
    var full = button('pblk-under-full', '', '', function () { setPref('full', !pref('full')); draw(view); });	
    full.hidden = true;
    foot.append(fold, el('span', 'pblk-under-sp'), full);	
    if (fe) foot.append(fe);
    if (rg) foot.append(rg);	
    // 0.10.62 (по просьбе автора): своей прокрутки у открытого блока больше нет — он показывается целиком, и палец на блоке листает чат.
    // Раньше блок выше 460 px листался сам в себе и не отпускал чат: приходилось листать у самого края. 
    var scroll = el('div', 'pblk-under-scroll is-full');
    scroll.append(safeFrag(x.html)); 
    host.append(scroll, foot);
    // высокий блок — в рамке со своей прокруткой; кнопка «во всю высоту» появляется, только когда есть что разворачивать	
    requestAnimationFrame(function () {
      return; // кнопка «В рамку / Целиком» больше не нужна	
      var tall = false;
      if (!tall) return; 
      full.hidden = false;
      full.replaceChildren(withLabel(pref('full') ? 'up' : 'down', pref('full') ? 'В рамку' : 'Целиком'));	
      full.title = pref('full') ? 'Снова в рамку со своей прокруткой' : 'Показать блок целиком, без прокрутки внутри';
    }); 
    // свои блоки с HTML: тень собирается здесь
    host.querySelectorAll('template[data-pblk-shadow]').forEach(function (t) { 
      var p = t.parentNode;
      try { var rt = p.attachShadow({ mode: 'open' }); rt.append(t.content.cloneNode(true)); t.remove(); } catch (e) { p.append(t.content.cloneNode(true)); t.remove(); }	
    });
    return host; 
  }
  // Предложения Плуми у этого ответа (новые лица и места) — первыми над блоками: занести или «не надо» прямо здесь.	
  // Прошедшие планы: по времени истории час плана прошёл, а строка висит. Состоялось / Сорвалось / Перенести.
  function plansBox(v) {	
    var list = v.plans || [];
    if (!list.length) return null; 
    var box = el('div', 'pblk-under-props pblk-under-plans');
    list.forEach(function (pl) { 
      var row = el('div', 'pblk-up-row is-plan');
      var tx = el('div', 'pblk-up-tx'); 
      tx.append(el('span', 'pblk-up-k', 'план прошёл'), el('b', '', pl.what));
      var sub = [pl.when, pl.who].filter(Boolean).join(' · '); 
      if (sub) tx.append(el('small', '', sub));
      var acts = el('div', 'pblk-up-acts');	
      function done(text) { row.classList.add('is-done'); acts.replaceChildren(el('span', 'pblk-up-done', text)); }
      var raw = String(pl.raw || ''); 
      function plain() {
        acts.replaceChildren(	
          button('pblk-up-add', withLabel('check', 'Состоялось'), '', function () { ask('planDone', [raw]); done('состоялось'); }),
          button('pblk-up-add', withLabel('x', 'Сорвалось'), '', function () { ask('planFail', [raw]); done('сорвалось'); }),	
          button('pblk-up-add', withLabel('clock', 'Перенести'), '', moveForm),
          // 0.10.62: не помнишь — решит Плуми (по хронике: было — «состоялось», нет следа — «прошло») 
          button('pblk-up-add pblk-up-ghost', 'Не знаю', 'Пусть решит Плуми', function () { ask('planGuess', [raw]); done('решит Плуми'); }));
      }	
      function moveForm() {
        var inp = el('input', 'pblk-up-in');	
        inp.type = 'text'; inp.placeholder = 'на когда: 16 марта, 19:00'; inp.setAttribute('aria-label', 'Новое время плана');
        var go = function () { var t = inp.value.trim(); if (!t) { inp.focus(); return; } ask('planMove', [raw, t]); done('перенесено: ' + t.slice(0, 40)); }; 
        inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
        acts.replaceChildren(inp, button('pblk-up-add', 'OK', '', go), button('pblk-up-add pblk-up-ghost', 'Отмена', '', plain)); 
        setTimeout(function () { try { inp.focus(); } catch (e) {} }, 30);
      } 
      plain();
      row.append(tx, acts);	
      box.append(row);
    });	
    return box;
  } 
  function roadMin(m) { m = m | 0; return m < 60 ? m + ' мин' : Math.floor(m / 60) + ' ч' + (m % 60 ? ' ' + (m % 60) + ' мин' : ''); }
  function propsBox(v) { 
    var items = (v.faces || []).map(function (x) { return { kind: 'лицо', add: 'addPerson', drop: 'dismiss', addText: 'В знакомые', x: x }; })
      .concat((v.places || []).map(function (x) { return { kind: 'место', add: 'addPlace', drop: 'dismissPlace', addText: 'В места', x: x }; })) 
      .concat((v.facts || []).map(function (f) { return { kind: 'важное', add: 'addFact', drop: 'dismissFact', addText: 'Запомнить', fact: f, x: { name: f.who + (f.when ? ' · ' + f.when : ''), note: f.what } }; }))
      .concat((v.profs || []).map(function (f) { return { kind: f.isPlace ? 'место' : 'анкета', addText: f.field === 'place' ? 'В места' : 'Дописать', prof: f, x: { name: f.who + ' · ' + f.label, note: f.what } }; })) 
      .concat((v.things || []).map(function (t) { return { kind: 'вещь', addText: t.upd ? 'Дописать' : 'В вещи', thing: t, x: { name: t.owner + ' · ' + t.name, note: [t.kind, t.note].filter(Boolean).join(' · ') } }; }))
      .concat((v.chats || []).map(function (c) { return { kind: 'чат', add: 'addChat', drop: 'dismissChat', addText: 'В чаты', chat: c, x: { name: c.name, note: c.note } }; }))	
      .concat((v.roads || []).map(function (r) { return { kind: 'дорога', addText: 'Запомнить', road: r, x: { name: r.a + ' → ' + r.b, note: r.note || roadMin(r.min) } }; }));
    if (!items.length) return null; 
    var box = el('div', 'pblk-under-props');
    // свёрнуто в одну строку «＋ N предложений», раскрывается по нажатию (помнится в этом браузере)	
    var openKey = 'p:' + id, isOpen = underOpen()[openKey] === 1;
    var hf = document.createDocumentFragment();	
    hf.append(ic('plus', 15), document.createTextNode('Плуми: ' + items.length + ' ' + plural(items.length, 'предложение', 'предложения', 'предложений')), ic(isOpen ? 'up' : 'down', 12));
    var head = button('pblk-up-head', hf, '', function () {	
      var m = underOpen(); m[openKey] = isOpen ? 0 : 1; openMem = m; try { localStorage.setItem('pblk_under_open', JSON.stringify(m)); } catch (e) {}
      draw(view);	
    });
    // «Добавить все» — принять всё предложенное, не читая	
    var nAll = items.length;
    var top = el('div', 'pblk-up-top'); top.append(head); 
    var allB = null;
    if (isOpen && nAll > 1) { 
      allB = button('pblk-up-all', withLabel('plus', 'Добавить все'), 'Добавить все предложения: ' + nAll, function () {
        ask('addAll', []); 
        box.querySelectorAll('.pblk-up-row').forEach(function (rw) { if (!rw.classList.contains('is-done')) { rw.classList.add('is-done'); rw.querySelectorAll('button').forEach(function (b) { b.remove(); }); rw.append(el('span', 'pblk-up-done', 'добавлено')); } });
        allB.remove();	
      });
      // 0.0.73: «Добавить все» — небольшой кнопкой справа в шапке	
    }
    if (allB) top.append(allB);	
    box.append(top);
    if (!isOpen) { box.classList.add('is-closed'); return box; } 
    var more = items.length > 4 ? items.length - 3 : 0;
    if (more) items = items.slice(0, 3);	
    items.forEach(function (it) {
      var row = el('div', 'pblk-up-row'); 
      var tx = el('div', 'pblk-up-tx');
      tx.append(el('span', 'pblk-up-k', it.kind), el('b', '', it.x.name)); 
      // роль у места модель иногда оставляет по-английски: в русском интерфейсе показываем по-русски
      var noteShow = it.x.note; 
      if (noteShow && !(I18N && I18N.lang && I18N.lang() === 'en')) noteShow = String(noteShow).split(' · ').map(function (s) { var i = ['home', 'work', 'owns', 'often visits', 'hides there'].indexOf(s.trim().toLowerCase()); return i < 0 ? s : ['дом', 'работа', 'владеет', 'часто бывает', 'прячется'][i]; }).join(' · ');
      if (noteShow) tx.append(el('small', '', noteShow)); 
      if (String(noteShow || '').length <= 34 && String(it.x.name || '').length <= 18) row.classList.add('is-short'); // короткое: ＋ и × рядом, чтобы под текстом не оставалось пустоты
      function done(text) { row.classList.add('is-done'); row.querySelectorAll('button').forEach(function (b) { b.remove(); }); row.append(el('span', 'pblk-up-done', text)); }	
      var f = it.fact, pf = it.prof;
      var add = button('pblk-ch-icon pblk-up-add', ic('plus', 16), it.addText + ': ' + it.x.name, function () { 
        if (pf) { ask('addProf', [String(pf.who), String(pf.field), String(pf.what)]); done('дописано'); return; }
        if (it.road) { ask('addRoad', [String(it.road.a), String(it.road.b), String(it.road.min | 0)]); done('запомнено'); return; }	
        if (it.thing) { ask('addThing', [String(it.thing.owner), String(it.thing.name)]); done('добавлено'); return; }
        if (f) ask('addFact', [String(f.who), String(f.what), String(f.when || '')].concat(f.parts ? [JSON.stringify(f.parts)] : []));	
        else if (it.chat) ask('addChat', [String(it.chat.name), it.chat.kind === 'group' ? 'group' : 'dm', String(it.chat.members || '')]);
        else ask(it.add, [String(it.x.name), String(it.x.note || '')]);	
        done(f ? 'запомнено' : 'добавлено');
      }); 
      var drop = button('pblk-ch-icon pblk-up-x', ic('x', 15), pf ? 'Не дописывать' : f ? 'Не запоминать' : 'Не предлагать: ' + it.x.name, function () {
        if (pf) { ask('dismissProf', [String(pf.who), String(pf.field), String(pf.what)]); done('не дописывать'); return; } 
        if (it.road) { ask('dismissRoad', [String(it.road.a), String(it.road.b)]); done('не предлагать'); return; }
        if (it.thing) { ask('dismissThing', [String(it.thing.owner), String(it.thing.name)]); done('не предлагать'); return; }	
        if (f) ask('dismissFact', [String(f.who), String(f.what)].concat(f.parts ? [JSON.stringify(f.parts)] : []));
        else ask(it.drop, [String(it.x.name)]);	
        done(f ? 'не запоминать' : 'не предлагать');
      }); 
      var acts = el('div', 'pblk-up-acts'); acts.append(add, drop);
      row.append(tx, acts);	
      box.append(row);
    });	
    if (more) box.append(button('pblk-up-more', 'и ещё ' + more + ' — в записях', '', function () { ask('open'); }));
    return box; 
  }
  // «Между людьми»: что сдвинул этот ответ — свёрнутой строкой, как предложения; отсюда же открываются «Связи»	
  function btwBox(v) {
    var ls = v.btw || []; 
    if (!ls.length) return null;
    var box = el('div', 'pblk-under-props pblk-under-btw');	
    var openKey = 'b:' + id, isOpen = underOpen()[openKey] === 1;
    var hf = document.createDocumentFragment();	
    hf.append(ic('users', 15), document.createTextNode('Между людьми: ' + ls.length + ' ' + plural(ls.length, 'перемена', 'перемены', 'перемен')), ic(isOpen ? 'up' : 'down', 12));
    var head = button('pblk-up-head', hf, '', function () { 
      var m = underOpen(); m[openKey] = isOpen ? 0 : 1; openMem = m; try { localStorage.setItem('pblk_under_open', JSON.stringify(m)); } catch (e) {}
      draw(view); 
    });
    var top = el('div', 'pblk-up-top'); top.append(head);	
    box.append(top);
    if (!isOpen) { box.classList.add('is-closed'); return box; } 
    function tags(list) { var w = el('span', 'pblk-ub-tags'); list.forEach(function (x) { var t = el('span', 'pblk-ub-tag', x.t); t.style.setProperty('--c', x.c); w.append(t); }); return w; }
    // 0.10.68: без одинокой стрелки между столбиками плашек — «было» тихой строкой, «стало» плашками;	
    // переход к паре — маленькой кнопкой в строке с именами, а не большим кругом сбоку
    ls.forEach(function (c) { 
      var row = el('div', 'pblk-ub-row');
      var hd = el('div', 'pblk-ub-h'); 
      var nm = el('b', 'pblk-ub-n'); nm.append(document.createTextNode(c.a), el('span', 'pblk-ub-to', '→'), document.createTextNode(c.b));
      hd.append(nm, button('pblk-ch-icon pblk-ub-go', ic('right', 14), 'Открыть пару: ' + c.a + ' — ' + c.b, function () { ask('ties', [String(c.a), String(c.b)]); }),	
        button('pblk-ch-icon pblk-ub-go', ic('pencil', 14), 'Поправить запись: ' + c.a + ' → ' + c.b, function () { ask('ties', [String(c.a), String(c.b), 'edit']); }));
      row.append(hd); 
      if (c.was && c.was.length) { var was = el('div', 'pblk-ub-was'); was.append(el('span', 'pblk-ub-k', 'было'), el('span', 'pblk-ub-wt', c.was.map(function (x) { return x.t; }).join(', '))); row.append(was); }
      var now = el('div', 'pblk-ub-now'); now.append(el('span', 'pblk-ub-k', c.first && !(c.was && c.was.length) ? 'впервые' : 'стало'), tags(c.now)); row.append(now);	
      if (c.on) row.append(el('small', 'pblk-ub-on', c.on));
      box.append(row);	
    });
    box.append(button('pblk-up-more', 'Открыть связи', '', function () { ask('ties', []); }));	
    return box;
  }	
  // Полные стили панели нужны рамке только для блоков под ответом: подгружаются, когда они есть.
  function ensurePanelCss() { 
    if (document.querySelector('link[data-pblk-panel]')) return null;
    var l = document.createElement('link');	
    l.rel = 'stylesheet'; l.href = '/plugins/plumi.blocks/ui/panel.css'; l.setAttribute('data-pblk-panel', '1');
    var core = document.querySelector('link[href$="/ui/frame.css"]');	
    if (core && core.parentNode) core.parentNode.insertBefore(l, core.nextSibling); else document.head.append(l);
    return l;	
  }
  function underBox(list, v) { 
    var saved = underOpen()[String(id)];
    // у старых ответов блоки по умолчанию свёрнуты: меньше разметки и стилей в каждой рамке; открытый тобой — помнится 
    var cur = saved === '—' ? null : list.some(function (x) { return x.k === saved; }) ? saved : v && v.last ? (list[0].k === 'cards' && !(v.cg && v.cg.on) ? (list[1] ? list[1].k : null) : list[0].k) : null;
    var box = el('div', 'pblk-under'); 
    var chips = el('div', 'pblk-under-chips');
    chips.setAttribute('role', 'tablist'); 
    // много блоков: одной лентой, которая листается вбок, и кнопка «все N» — показать их все сразу рядами
    var bar = el('div', 'pblk-under-bar'); 
    var allB = button('pblk-under-chip pblk-under-all', '', '', function () { setPref('wrap', !pref('wrap')); paint(); });
    bar.append(chips, allB);	
    chips.addEventListener('scroll', railEdge, { passive: true });
    chips.addEventListener('wheel', function (e) {	
      if (pref('wrap') || chips.scrollWidth <= chips.clientWidth + 2 || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      chips.scrollLeft += e.deltaY; e.preventDefault(); 
    }, { passive: false });
    function railEdge() {	
      var over = !pref('wrap') && chips.scrollWidth > chips.clientWidth + 2;
      bar.classList.toggle('is-over', over);	
      bar.classList.toggle('at-start', chips.scrollLeft <= 2);
      bar.classList.toggle('at-end', chips.scrollLeft + chips.clientWidth >= chips.scrollWidth - 2); 
      return over;
    } 
    railHook = function () { var over = railEdge(); if (!pref('wrap')) { allB.hidden = !over; allB.replaceChildren(withLabel('down', 'все ' + list.length)); } };
    var body = el('div', 'pblk-under-b'); 
    onFold = function () {
      cur = null; setUnderOpen('—'); paint();	
      try { (box.closest('#pblk-mes') || box).scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) {}
    };	
    function paint() {
      var wrap = pref('wrap');	
      bar.classList.toggle('is-wrap', wrap);
      chips.replaceChildren(); 
      list.forEach(function (x) {
        var on = x.k === cur;	
        // значок блока: линией (готовый svg от панели) или эмодзи
        var cc = document.createDocumentFragment(); 
        // «только значки»: у закрытых блоков — один значок, у открытого — значок и название
        var icOnly = !!(v && x.ih && (v.ul === 'bare' || v.ul === 'icons' && !on));	
        // «только значки»: у блока, который ведётся по людям, под значком — чьё это (имя), иначе два сердечка не различить
        // чьё: панель присылает имя (x.w) — и для отношений (ключ «блок@имя»), и для блоков «для кого» (ключ «блок§имя») 
        var whoOf = typeof x.w === 'string' && x.w ? x.w : String(x.k || '').indexOf('§') >= 0 ? String(x.k).split('§').slice(1).join('§') : String(x.k || '').indexOf('@') > 0 ? String(x.k).slice(String(x.k).indexOf('@') + 1) : '';
        var whoLbl = icOnly && whoOf ? whoOf.trim().split(/\s+/)[0] : '';	
        if (x.ih) { var ii = el('span', 'pblk-under-ic'); ii.append(safeFrag(x.ih)); cc.append(ii); if (!icOnly) cc.append(el('span', 'pblk-under-t', x.t)); else if (whoLbl) { var wl = el('span', 'pblk-under-who', whoLbl); wl.setAttribute('data-no-tr', '1'); wl.setAttribute('lang', /[А-Яа-яЁё]/.test(whoLbl) ? 'ru' : 'en'); cc.append(wl); } }
        else cc.append(el('span', 'pblk-under-t', (x.i ? x.i + ' ' : '') + x.t));	
        var c = button('pblk-under-chip' + (on ? ' on' : '') + (icOnly ? ' is-ic-only' + (whoLbl ? ' has-who' : '') : '') + (x.ih ? ' has-dot pblk-tn-' + (x.tn | 0) : ''), cc, icOnly ? x.t : '', function (e) {
          e.stopPropagation(); 
          cur = on ? null : x.k;
          setUnderOpen(cur || '—');	
          paint();
        });	
        c.title = (on ? 'Свернуть' : 'Показать') + ': ' + x.t;
        if (icOnly) c.setAttribute('aria-label', x.t);	
        c.setAttribute('role', 'tab');
        c.setAttribute('aria-selected', on ? 'true' : 'false'); 
        chips.append(c);
      }); 
      // 🎲 не в конце ленты, а первым: при многих блоках он уезжал за правый край и казался пропавшим
      var oldDice = bar.querySelector(':scope > .pblk-dice-chip');	
      if (oldDice) oldDice.remove();
      if (v && v.dice) {	
        var dc = diceChip(v.dice, v && v.ul);
        if (wrap) chips.prepend(dc); else { dc.classList.add('is-pinned'); bar.insertBefore(dc, chips); } 
      }
      chips.append(button('pblk-under-chip pblk-under-pick', ic('plus', 15), 'Какие блоки показывать под ответом', function (e) { e.stopPropagation(); ask('under'); }));	
      requestAnimationFrame(function () {
        var over = railEdge(); 
        allB.hidden = !(over || wrap);
        allB.replaceChildren(withLabel(wrap ? 'up' : 'down', wrap ? 'одной лентой' : 'все ' + list.length)); 
        allB.title = wrap ? 'Снова одной лентой' : 'Показать все блоки рядами';
        // в ленте открытый блок всегда виден	
        var on = chips.querySelector('.pblk-under-chip.on');
        // место открытого блока в ленте — от её начала (слева может стоять закреплённый кубик) 
        var oL = on ? on.getBoundingClientRect().left - chips.getBoundingClientRect().left + chips.scrollLeft : 0;
        if (over && on && (oL < chips.scrollLeft || oL + on.offsetWidth > chips.scrollLeft + chips.clientWidth)) chips.scrollLeft = list[0].k === 'cards' && oL >= chips.scrollLeft ? Math.max(0, oL + on.offsetWidth - chips.clientWidth + 8) : Math.max(0, oL - 24); // «Карты» стоят первыми: лента сдвигается ровно настолько, чтобы открытый блок был виден	
        railEdge();
      }); 
      body.replaceChildren();
      var x = list.find(function (y) { return y.k === cur; });	
      body.hidden = !x;
      // полные стили панели нужны только раскрытому блоку — грузятся, когда он впервые открыт	
      if (x) {
        // стили грузятся при первом раскрытии: блок ждёт их невидимым, а не мелькает без оформления	
        var css = ensurePanelCss(), card = underCard(x);
        if (css) { card.style.visibility = 'hidden'; var show = function () { card.style.visibility = ''; }; css.addEventListener('load', show); css.addEventListener('error', show); setTimeout(show, 1500); }	
        body.append(card);
      }	
      fitSoon();
    } 
    // Ссылки внутри блоков (поиск трека): строка стоит в своём фрейме, и обычная ссылка оттуда часто не открывается.
    // Пробуем открыть её из окна приложения, иначе просим панель.	
    body.addEventListener('click', function (e) {
      var a = e.target && e.target.closest ? e.target.closest('a[data-pblk-link]') : null;	
      if (!a || !body.contains(a)) return;
      e.preventDefault();	
      e.stopPropagation();
      var url = a.href, w = null, opened = false; 
      // 0.11.12: открывается только поиск трека на известных сервисах — ссылка из чужого шаблона блока наружу не уведёт
      if (!/^https:\/\/(?:music\.youtube\.com\/search\?q=|open\.spotify\.com\/search\/)/.test(url)) return;	
      // Одна попытка на нажатие. Tavo сам открывает ссылку, но возвращает пустое окно — раньше это принималось
      // за «не открылось», и ссылка открывалась ещё раз (две вкладки). Следующий способ — только если прежний упал. 
      try { w = window.top.open(url, '_blank'); opened = true; } catch (_) {}
      if (!opened) try { w = window.open(url, '_blank'); opened = true; } catch (_) {} 
      if (w) { try { w.opener = null; } catch (_) {} }
      if (!opened) ask('link', [a.getAttribute('data-pblk-link') || '', a.getAttribute('data-q') || '']); 
    });
    // «Карты»: выбор карты — здесь, сам ход уходит панели (правила проверяет она)	
    var cgSel = null, cgAtt = null, cgEnd = 0;
    body.addEventListener('click', function (e) {	
      var t = e.target && e.target.closest ? e.target.closest('[data-cg], [data-cg-card], [data-cg-att], [data-cg-go], [data-cg-act], [data-cg-pick]') : null;
      var boxC = t && t.closest('.pblk-cgr'); 
      if (!t || !boxC || !body.contains(t)) return;
      e.stopPropagation(); 
      var role = boxC.getAttribute('data-cg-role') || '', go = boxC.querySelector('[data-cg-go]'), idle = boxC.querySelector('[data-cg-idle]');
      function send(args) { boxC.classList.add('is-busy'); ask('cg', args); setTimeout(function () { if (boxC.isConnected) boxC.classList.remove('is-busy'); }, 1500); } 
      function sync() {
        boxC.querySelectorAll('[data-cg-card]').forEach(function (n) { n.classList.toggle('is-sel', n.getAttribute('data-cg-card') === cgSel); }); 
        boxC.querySelectorAll('.pblk-cg-pair').forEach(function (n) { var a = n.querySelector('[data-cg-att]'); n.classList.toggle('is-sel', !!a && a.getAttribute('data-cg-att') === cgAtt); });
        if (!go) return;	
        var n = cgSel ? boxC.querySelector('[data-cg-card="' + cgSel + '"]') : null, ok = n ? (n.getAttribute('data-cg-ok') || '').split(',').filter(Boolean) : [];
        var kind = ok.indexOf('attack') >= 0 ? 'attack' : ok.indexOf('beat') >= 0 ? 'beat' : ok.indexOf('throw') >= 0 ? 'throw' : ''; 
        go.classList.toggle('is-hid', !kind);
        if (idle) idle.hidden = !!kind;	
        if (kind) { go.setAttribute('data-cg-kind', kind); go.textContent = (boxC.getAttribute('data-cg-l-' + kind) || '') + (n.getAttribute('aria-label') || cgSel); }
        fitSoon();	
      }
      if (t.hasAttribute('data-cg')) { ask('cards'); return; }	
      if (t.hasAttribute('data-cg-pick')) { var pk = t.getAttribute('data-cg-pick').split('|'); send([pk[0], pk[1], '']); return; }
      if (t.hasAttribute('data-cg-card')) { 
        var c = t.getAttribute('data-cg-card');
        if (!(t.getAttribute('data-cg-ok') || '')) { cgSel = null; sync(); return; }	
        cgSel = cgSel === c ? null : c;
        // отбой: если выбранная цель этой картой не бьётся — цель снимается, панель сама возьмёт подходящую	
        if (cgSel && cgAtt && (t.getAttribute('data-cg-beats') || '').split(' ').indexOf(cgAtt) < 0) cgAtt = null;
        sync(); return; 
      }
      if (t.hasAttribute('data-cg-att')) { var a0 = t.getAttribute('data-cg-att'); cgAtt = cgAtt === a0 ? null : a0; sync(); return; } 
      if (t.hasAttribute('data-cg-go')) { if (cgSel) { send([t.getAttribute('data-cg-kind') || '', cgSel, role === 'def' ? cgAtt || '' : '']); cgSel = null; cgAtt = null; sync(); } return; }
      var act = t.getAttribute('data-cg-act');	
      if (act === 'end') {
        if (!cgEnd) { cgEnd = 1; t.textContent = t.getAttribute('data-cg-sure') || ''; setTimeout(function () { cgEnd = 0; if (t.isConnected) t.textContent = t.getAttribute('data-cg-label') || ''; }, 4000); return; }	
        cgEnd = 0; send(['end']); return;
      } 
      if (act === 'fix-take' || act === 'fix-pass') { send([act, t.getAttribute('data-cg-who') || '']); return; }
      if (act) send([act]);	
    });
    // судоку в «Что видно» — играется прямо под ответом	
    body.addEventListener('click', function (e) { SDK.click(e); }, true);
    // «ещё / свернуть» у длинной тайны — прямо здесь, без панели.	
    body.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-pblk-tgl]') : null;	
      if (!b || !body.contains(b)) return;
      e.stopPropagation(); 
      var card = b.closest('.pblk-sc');
      if (!card) return;	
      var o = card.classList.toggle('is-open');
      b.textContent = o ? 'свернуть' : 'ещё';	
      b.setAttribute('aria-expanded', o ? 'true' : 'false');
      fitSoon();	
    });
    // Кнопки внутри блоков (например, «В очередь» у события из подсказок) — просьба к панели.	
    body.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-pblk-ask]') : null;	
      if (!b || !body.contains(b)) return;
      e.stopPropagation(); 
      var op = b.getAttribute('data-pblk-ask');
      // Тайны: ✎ — открыть записи на этой тайне, ✕ — удалить (второе нажатие подтверждает). 
      if (op === 'secEdit' || op === 'secDel') {
        var sk = String(b.getAttribute('data-key') || 'secrets').slice(0, 80), sl = String(b.getAttribute('data-arg') || ''); 
        var lab = b.querySelector('span:last-child');
        if (op === 'secEdit') { ask('secEdit', [sk, sl]); return; }	
        if (b.disabled) return;
        if (!b.classList.contains('is-armed')) { 
          b.classList.add('is-armed');
          if (lab) lab.textContent = 'Точно удалить?';	
          setTimeout(function () { if (!b.disabled) { b.classList.remove('is-armed'); if (lab) lab.textContent = 'Удалить'; } }, 4000);
          return; 
        }
        ask('secDel', [sk, sl]); 
        b.disabled = true;
        if (lab) lab.textContent = 'удаляю…'; 
        return;
      } 
      // ПлуБум: лайк — панель заводит человека и решает, напишет ли он
      if (op === 'pbLike') { 
        if (b.disabled) return;
        ask('pbLike', [String(b.getAttribute('data-arg') || '')]);	
        b.disabled = true; b.classList.add('is-sent');
        if (b.lastChild) b.lastChild.textContent = 'отправлено';	
        return;
      } 
      if (op === 'input') {
        var txt = String(b.getAttribute('data-arg') || '');	
        try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).catch(function () {}); } catch (x) {}
        if (b.disabled) return;	
        ask('input', [txt]);
        b.disabled = true; 
        b.lastChild.textContent = 'готово';
        setTimeout(function () { b.disabled = false; }, 3000); 
        return;
      } 
      if (op === 'turn') {
        if (b.disabled) return;	
        ask('turn', [String(b.getAttribute('data-arg') || '')]);
        b.disabled = true;	
        var tl = b.lastChild, was = tl.textContent;
        tl.textContent = 'Плуми пишет…';	
        setTimeout(function () { b.disabled = false; tl.textContent = was; }, 20000);
        return; 
      }
      if (op !== 'hook') return;	
      ask('hook', [String(b.getAttribute('data-arg') || '')]);
      b.disabled = true; 
      b.lastChild.textContent = 'в очереди';
    });	
    paint();
    var props = v ? propsBox(v) : null; 
    if (props) box.append(props);
    var btwB = v ? btwBox(v) : null;	
    if (btwB) box.append(btwB);
    var plans = v ? plansBox(v) : null;	
    if (plans) box.append(plans);
    box.append(bar, body); 
    return box;
  }	

  // «День, дата» — одной строкой; не влезает — короткий день («СБ, 14 марта»), всё ещё нет — переносится.
  function fitDates() {	
    try {
      root.querySelectorAll('.pblk-date-l').forEach(function (l) { 
        var host = l.closest('.pblk-date, .pblk-tc-date') || l;
        host.classList.remove('is-short', 'is-wrap');	
        if (!l.clientWidth || l.scrollWidth <= l.clientWidth + 1) return;
        host.classList.add('is-short'); 
        if (l.scrollWidth > l.clientWidth + 1) host.classList.add('is-wrap');
      });	
    } catch (e) {}
  }	
  var fitT = null;
  function fitSoon() { if (fitT) cancelAnimationFrame(fitT); fitT = requestAnimationFrame(function () { fitT = null; fitDates(); }); } 
  try { window.addEventListener('resize', fitSoon); } catch (e) {}

  // Раз в секунду: если панель что-то опубликовала (вырос plumi_rev), перечитать свой вид.	
  // После «Перечитать ответ» держим «шуршит», пока не придёт новое, но не дольше 15 секунд.
  function refresh() { 
    // свёрнутое приложение или чат не на экране — не дёргаем Tavo зря
    try { if (document.hidden) return; } catch (e) {} 
    var stamp = stampNow();
    var waiting = waitRun.since > 0;	
    var tooLong = waiting && Date.now() - waitRun.since > 15000;
    if (waiting && !tooLong && stamp === waitRun.stamp) return; 
    if (!waiting && stamp === shown.stamp) return;
    shown.stamp = stamp;	
    var next = chatVars.read('plumi_card_' + id) || null;
    var json = JSON.stringify([next, chatVars.read('plumi_look') || null]);	
    if (json === shown.json && !tooLong) return;
    shown.json = json;	
    waitRun = { since: 0, stamp: null };
    draw(next);	
  }

  // Панель в этом же окне чата зовёт строку, когда записала новые карточки (тогда частый опрос не нужен).	
  var hubbed = false;
  function joinHub() { 
    try {
      var P = window.parent && window.parent !== window ? window.parent : null, hub = P && P.__plumiStripHub; 
      if (!hub || !Array.isArray(hub.subs)) return false;
      // 0.11.49: id — чтобы панель знала, какие строки на экране, и старые дописывала, когда до них долистают 
      var me = { win: window, id: id, alive: function () { return !!(root && root.isConnected); },
        // tavo в окошке может узнать о записи чуть позже панели — перечитываем сразу и ещё раз чуть погодя 
        ping: function () { setTimeout(refresh, 60); setTimeout(refresh, 700); } };
      hub.subs.push(me);	
      window.addEventListener('pagehide', function () { var i = hub.subs.indexOf(me); if (i >= 0) hub.subs.splice(i, 1); });
      return true;	
    } catch (e) { return false; }
  } 
  // Строка узнаёт, под каким ответом она стоит, и дальше сверяется с панелью.
  async function boot() { 
    var mine = await tavo.message.current();
    if (!mine || mine.id == null) return;	
    id = mine.id;
    hubbed = joinHub(); 
    // Проверка файлов из Журнала Плуми: один раз отвечает, видит ли строка под ответом tavo.file.
    try { 
      var fq = tavo.get('pblk_ftest_req'), fa = tavo.get('pblk_ftest_mes');
      if (fq && fq.t && !(fa && fa.t === fq.t)) { 
        var fo = { t: fq.t, has: !!(tavo.file && typeof tavo.file.load === 'function') };
        tavo.set('pblk_ftest_mes', fo);	
        if (fo.has) {
          // три способа назвать файл: имя в области чата, полный путь, имя без области — какой сработал, тот и запоминается	
          var ftries = [['name+scope', function () { return tavo.file.load(fq.name, { scope: 'chat' }); }], ['path', function () { return tavo.file.load(fq.path || ('files/chat/' + fq.name)); }], ['name', function () { return tavo.file.load(fq.name); }]];
          fo.ok = false; 
          for (var fi = 0; fi < ftries.length && !fo.ok; fi++) {
            try { var ftxt = await ftries[fi][1](); if (ftxt === fq.text) { fo.ok = true; fo.how = ftries[fi][0]; fo.err = ''; } else if (!fo.got) fo.got = ftries[fi][0] + ': ' + (ftxt == null ? 'null' : typeof ftxt + ' ' + String(ftxt).length + ' зн.'); } 
            catch (fe) { if (!fo.err) fo.err = ftries[fi][0] + ': ' + String((fe && (fe.code || fe.message)) || fe).slice(0, 120); }
          } 
          tavo.set('pblk_ftest_mes', fo);
        } 
      }
    } catch (_) {} 
    refresh();
    // Опрос: последний ответ и всё, где что-то идёт (нажата кнопка, ждём разбор), — раз в секунду; 
    // остальные строки — раз в 6 секунд: их записи меняются редко, а телефон не просыпается зря.
    (function tick() {	
      // новая строка (ещё без записи) и последний ответ спрашивают часто; старые ответы — раз в 6 с
      // 0.10.61: строка без карточки спрашивает часто только первые 20 с (раньше — 3 минуты, и так каждая строка	
      // в открытом чате). Если панель сама зовёт строки, опрос — редкий запасной: раз в 4 с у живых, раз в 15 с у старых.
      var fast = (view && (view.last || view.s === 'busy')) || (!view && Date.now() - bornAt < 20000) || waitRun.since > 0 || Date.now() - touchedAt < 60000; 
      var every = hubbed ? (waitRun.since > 0 ? CHECK_EVERY : fast ? 4000 : 15000) : (fast ? CHECK_EVERY : 6000);
      setTimeout(function () { refresh(); tick(); }, every); 
    })();
  }	
  boot().catch(function (e) { console.warn('[pblk] строка под ответом не стартовала', e); });

  // колесо мыши листает ряд кнопок-блоков вбок (Tavo на компьютере) 
  try { document.addEventListener('wheel', function (e) {
    if (e.ctrlKey || e.deltaX || !e.deltaY) return; 
    var el = e.target && e.target.closest ? e.target.closest('.pblk-under-chips') : null;
    if (!el || el.scrollWidth <= el.clientWidth + 1) return; 
    var b = el.scrollLeft; el.scrollLeft += e.deltaY; if (el.scrollLeft !== b) e.preventDefault();
  }, { passive: false }); } catch (e) {}	
})();
