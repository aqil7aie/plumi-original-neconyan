/* © 2026 Pluniala · t.me/pluni_tavo · Все права защищены / All rights reserved · см. LICENSE.txt */	
/* Плуми · хранительница мира — точка входа. 
   Tavo присылает события чата сюда; панель Плуми (фрагмент чата) живёт в том же окне	
   и забирает их из «почтового ящика». Пока панель не открылась, письма копятся (не больше 50). */	
(function () { 
  var INBOX = '__plumiInbox'; 
  var LIMIT = 50;	
  var PREPARE_WAIT = 8000;	
  var box = globalThis[INBOX] || (globalThis[INBOX] = { letters: [], reader: null, waiting: [] });	

  // Панели нужен только короткий слепок события, без текста сообщений. 
  function slim(ev) { 
    ev = ev || {}; 
    var msg = ev.message, err = ev.error;	
    return {	
      type: ev.type, chatId: ev.chatId, source: ev.source, change: ev.change, partial: ev.partial,	
      message: msg ? { id: msg.id, role: msg.role } : null,	
      error: err ? { code: err.code, message: err.message } : null, 
    };	
  } 
  function post(kind, ev) {	
    var letter = slim(ev); 
    if (typeof box.reader === 'function') { 
      // ошибка панели не должна вылетать в обработчик событий Tavo 
      try { return Promise.resolve(box.reader(kind, letter)).catch(function () {}); } catch (e) { return Promise.resolve(); } 
    } 
    box.letters.push({ kind: kind, ev: letter });	
    while (box.letters.length > LIMIT) box.letters.shift();	
    return Promise.resolve(); 
  }	
  // Ждём, пока панель начнёт читать письма, но не дольше ms. Если панель однажды так и не поднялась,	
  // дальше ждём всего секунду — иначе каждая генерация стояла бы по 8 секунд. Поднимется — снова ждём как обычно. 
  var SHORT_WAIT = 1000; 
  function readerOnline(ms) { 
    if (typeof box.reader === 'function') { box.missed = false; return Promise.resolve(true); }	
    if (box.missed) ms = Math.min(ms, SHORT_WAIT);	
    return new Promise(function (answer) {	
      var settled = false; 
      function finish(v) { if (!settled) { settled = true; answer(v); } }	
      var cb = function () { clearTimeout(guard); box.missed = false; finish(true); }; 
      var guard = setTimeout(function () {	
        var i = box.waiting.indexOf(cb); 
        if (i >= 0) box.waiting.splice(i, 1);	
        box.missed = true;	
        finish(false); 
      }, ms);	
      box.waiting.push(cb);	
    });	
  } 

  var PASS_THROUGH = ['generation:success', 'generation:cancelled', 'generation:error', 'message:deleted', 'message:added', 'message:updated']; 
  PASS_THROUGH.forEach(function (kind) {	
    tavo.plugin.on(kind, function (ev) { post(kind, ev); });	
  }); 

  // «Плуми» в боковом меню Tavo — открыть панель (или включить Плуми в чате, где она выключена).	
  tavo.plugin.onSidebarAction('plumi-open', function () { post('ui:open', {}); }); 
  // «Плуми» в меню «+» у поля ввода — то же самое 
  // 0.0.43: одна кнопка: записи последнего ответа, если они есть, иначе панель	
  tavo.plugin.onInputAction('plumi-open-input', function () { post('ui:smart', {}); }); 

  // Значок Плуми в полосе кнопок под последним ответом: сводка по этому ответу.	
  // Обработчик возвращается сразу: пока он не вернулся, Tavo держит всю полосу кнопок выключенной.	
  tavo.plugin.onLastMessageAction('plumi-records-last', function (at) { 
    // 0.0.45: то же поведение, что у кнопки в меню «+»: есть записи — записи, нет — панель 
    post('ui:smart', { message: { id: at && at.messageId, role: at && at.role } }); 
  }); 

  // Перед генерацией Tavo ждёт, пока Плуми соберёт рассказчику состояние блоков.	
  // Шпаргалка кладётся прямо в запрос (event.addContext) — другого пути в Плуми 1.12 нет. 
  function addCtx(ev, res) {	
    var ctx = res && res.ctx ? res.ctx : null;	
    // панель не успела или не ответила — уходит шпаргалка прошлого хода этого же чата 
    if (!ctx && box.ctx && String(box.ctx.chatId) === String(ev.chatId)) ctx = box.ctx;	
    if (!ctx || !ctx.parts) return;	
    var sent = 0; 
    box.ctxErr = ''; 
    ctx.parts.forEach(function (p) { 
      if (!p || typeof p.text !== 'string' || !p.text.trim()) return;	
      try {	
        ev.addContext({ text: p.text, role: 'system', position: { type: 'atDepth', depth: Math.max(0, p.depth | 0) } }); 
        sent++; 
      } catch (e) { box.ctxErr = String((e && e.message) || e); } 
    }); 
    box.ctxSent = { at: Date.now(), n: sent, stale: !(res && res.ctx) };	
  } 
  tavo.plugin.on('generation:prepare', function (ev) {	
    return readerOnline(PREPARE_WAIT).then(function (online) {	
      if (!online) return null;	
      var timeout = new Promise(function (done) { setTimeout(function () { done(null); }, PREPARE_WAIT); });	
      return Promise.race([post('generation:prepare', ev), timeout]);	
    }).then(function (res) { addCtx(ev, res); }).catch(function () {}); 
  }); 
})(); 
