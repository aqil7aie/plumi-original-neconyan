/* © 2026 Pluniala · t.me/pluni_tavo · Все права защищены / All rights reserved · см. LICENSE.txt */	
/* Плуми — маскот плагина: девочка с пучками и блокнотом (кадры нарисованы автором, ui/img). 
   Позы: pl-write (шуршит), pl-look (всё записала), pl-rest (отдыхает), pl-err (запуталась);	
   pl-calm — без движения (старые плашки); pl-turn — второй запрос, пишет быстрее.	
   Кадры: write1/write2 — пишет; smile/happy — довольна; sleep/yawn — спит/зевает; huh/xx — растеряна/«><». */ 
(function () { 
  var base = '/plugins/plumi.blocks/ui/';	
  try {	
    var s = document.currentScript && document.currentScript.src;	
    if (s) base = s.replace(/[^/]*$/, ''); 
  } catch (e) {} 
  // поза → кадры; новые позы (0.8.81) двигаются как одна из четырёх основных (ANIM) 
  var POSE = { write: ['write1', 'write2'], look: ['smile', 'happy'], rest: ['sleep', 'yawn'], err: ['huh', 'xx'],	
    turn: ['peek', 'write2'], love: ['happy', 'love'], calm: ['smile', 'wink'], idea: ['idea', 'smile'], alarm: ['wow', 'oops'],	
    miss: ['oops', 'think'], ask: ['think', 'wow'], wait: ['peek', 'smile'], dizzy: ['dizzy', 'xx'] };	
  var ANIM = { turn: 'write', love: 'look', calm: 'look', idea: 'look', alarm: 'err', miss: 'err', ask: 'look', wait: 'look', dizzy: 'err' };	
  globalThis.__PLUMI_HTML = function (pose, extra) { 
    var fr = POSE[pose] || POSE.look;	
    var an = ANIM[pose] || (POSE[pose] ? pose : 'look'); 
    return '<span class="pl pl-' + an + (an !== pose ? ' pl-p-' + pose : '') + (extra ? ' ' + extra : '') + '" aria-hidden="true"><span class="pl-fig">' +	
      fr.map(function (n, i) { return '<img class="pl-f pl-f' + (i + 1) + '" src="' + base + 'img/' + n + '.webp" alt="" draggable="false" decoding="async">'; }).join('') + 
      '</span></span>'; 
  }; 
  globalThis.__PLUMI_SVG = globalThis.__PLUMI_HTML; 
})(); 
