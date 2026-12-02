/* Exámenes de gramática: preguntas mezcladas de varios temas, sin decir de qué tema es cada una.
   Usa los mismos datos (assets/data/*.js) y el mismo corrector (GRAM.check) que las páginas de cada tema.
   mode 'clase'  -> solo temas con dado:true en topics.js (clase + extra + PAU)
   mode 'custom' -> el alumno elige temas, tipo de ejercicios, número de preguntas y tiempo */
(function(){
'use strict';
var G=window.GRAM, U=G.u, esc=U.esc, ls=U.ls;
var SECS=[['clase','De clase'],['extra','Extra'],['evau','PAU']];
var NS=[10,20,30,40,50], TIMES=[0,10,20,30,45,60];
function jget(k){try{return JSON.parse(ls(k)||'null')}catch(e){return null}}
function jset(k,v){ls(k,JSON.stringify(v))}
function jdel(k){try{localStorage.removeItem(k)}catch(e){}}
function topic(id){return G.topics.filter(function(t){return t.id===id})[0]}
function shuffle(a){for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),x=a[i];a[i]=a[j];a[j]=x}return a}
function item(r){var d=G.data[r.t];return d&&d[r.s]&&d[r.s][r.i]}
function full(it,a){return a.charAt(0)==='='?a.slice(1):(it.s?it.s+' ':'')+a}
function shown(it,a){a=a.trim();if(!it.s||a.toLowerCase().indexOf(it.s.toLowerCase())===0)return a;return it.s+' '+a}
function fmtT(s){s=Math.max(0,Math.ceil(s));return Math.floor(s/60)+':'+('0'+s%60).slice(-2)}

/* banco de preguntas para una configuración (sin repetir frases iguales) */
function pools(cfg){
  var out={},seen={};
  cfg.topics.forEach(function(id){
    var d=G.data[id]; if(!d)return; var p=[];
    cfg.secs.forEach(function(s){(d[s]||[]).forEach(function(it,i){
      var k=(it.q+'|'+it.s).toLowerCase(); if(seen[k])return; seen[k]=1; p.push({t:id,s:s,i:i});
    })});
    if(p.length)out[id]=p;
  });
  return out;
}
function available(cfg){var p=pools(cfg),n=0;for(var k in p)n+=p[k].length;return n}
/* reparto equilibrado entre los temas elegidos y orden al azar */
function draw(cfg){
  var p=pools(cfg),ids=Object.keys(p),pick=[];
  ids.forEach(function(id){shuffle(p[id])});
  while(pick.length<cfg.n){
    var live=shuffle(ids.filter(function(id){return p[id].length})); if(!live.length)break;
    for(var j=0;j<live.length&&pick.length<cfg.n;j++)pick.push(p[live[j]].pop());
  }
  return shuffle(pick);
}

G.initExam=function(mode){
  var app=document.getElementById('app'), CL=mode==='clase';
  var RUN='gr-exrun-'+mode, REC='gr-ex-'+mode, CFG='gr-excfg-'+mode;
  var dados=G.topics.filter(function(t){return t.dado}).map(function(t){return t.id});
  var timer=null;
  /* cada pantalla estrena contenedor, para que no se acumulen los manejadores de eventos */
  function shell(inner){var n=app.cloneNode(false);app.parentNode.replaceChild(n,app);app=n;app.innerHTML=U.bar('')+'<main class="wrap exam">'+inner+'</main>';U.wireBar()}
  function title(){return CL?'🎯 Examen de lo dado en clase':'🧪 Examen personalizable'}

  /* ---------- configuración ---------- */
  function config(){
    var c=jget(CFG)||{}, run=jget(RUN);
    var selT=CL?dados:(c.topics||dados), selS=CL?['clase','extra','evau']:(c.secs||['clase','extra','evau']);
    var n=c.n||20, lim=c.lim||0;
    var h='<div class="thead"><div class="k">Gramática · examen</div><h1>'+title()+'</h1></div>';
    if(run&&!run.done)h+='<div class="box tip xresume"><b>Tienes un examen a medias</b> ('+run.qs.length+' preguntas). <button type="button" class="btn sm" id="resume">Seguir con él</button> <button type="button" class="btn ghost sm" id="discard">Descartarlo</button></div>';
    else if(run&&run.done)h+='<p><button type="button" class="btn ghost sm" id="seelast">Ver la corrección del último examen</button></p>';
    h+='<div class="box">';
    if(CL){
      h+='<p>Preguntas al azar de los temas ya dados en clase, mezcladas y <b>sin decir de qué tema es cada una</b>. Salen ejercicios <b>de clase, extra y de PAU</b>.</p><div class="xchips">'+dados.map(function(id){var t=topic(id);return '<span class="xchip">'+t.n+'. '+esc(t.title)+'</span>'}).join('')+'</div>';
    }else{
      h+='<fieldset class="xf"><legend>Temas</legend><div class="xquick"><button type="button" class="btn ghost sm" data-q="all">Todos</button><button type="button" class="btn ghost sm" data-q="none">Ninguno</button><button type="button" class="btn ghost sm" data-q="dado">Solo lo dado en clase</button></div><div class="xgrid">';
      G.topics.forEach(function(t){if(!G.data[t.id])return;h+='<label class="xck"><input type="checkbox" name="tp" value="'+t.id+'"'+(selT.indexOf(t.id)>=0?' checked':'')+'> <span>'+t.n+'. '+esc(t.title)+(t.dado?' <small class="dado">dado</small>':'')+'</span></label>'});
      h+='</div></fieldset><fieldset class="xf"><legend>De dónde salen las preguntas</legend><div class="xrow">';
      SECS.forEach(function(s){h+='<label class="xck"><input type="checkbox" name="sc" value="'+s[0]+'"'+(selS.indexOf(s[0])>=0?' checked':'')+'> <span>'+(s[0]==='clase'?'Ejercicios de clase':s[0]==='extra'?'Ejercicios extra':'Ejercicios de PAU')+'</span></label>'});
      h+='</div></fieldset>';
    }
    h+='<fieldset class="xf"><legend>Número de preguntas</legend><div class="xrow">';
    NS.forEach(function(x){h+='<label class="xck"><input type="radio" name="nn" value="'+x+'"'+(x===n?' checked':'')+'> <span>'+x+'</span></label>'});
    h+='</div></fieldset><fieldset class="xf"><legend>Tiempo límite</legend><div class="xrow">';
    TIMES.forEach(function(x){h+='<label class="xck"><input type="radio" name="tl" value="'+x+'"'+(x===lim?' checked':'')+'> <span>'+(x?x+' min':'Sin límite')+'</span></label>'});
    h+='</div></fieldset><p class="muted small" id="avail" aria-live="polite"></p><p><button type="button" class="btn big" id="go">Empezar el examen</button></p></div>';
    h+='<section class="box tip"><h3>Cómo funciona</h3><ul style="margin:6px 0;padding-left:1.2rem"><li>No se ve ninguna solución hasta que pulsas <b>«Corregir examen»</b> al final.</li><li>Al corregir verás la nota, la respuesta buena de cada fallo, <b>de qué tema era</b> cada pregunta y un resumen por temas con enlace para repasar.</li><li>Se corrige igual que en cada tema: da igual mayúsculas, punto final y contracciones. Si el corrector no reconoce una respuesta que está bien, usa <b>«Cuenta como buena»</b> (se puede quitar).</li><li>Se guardan tu última nota y la mejor (solo en este navegador). Si cierras la página a medias, el examen te espera.</li></ul></section>';
    shell(h);
    function cur(){
      var g=function(n){return [].map.call(app.querySelectorAll('input[name='+n+']:checked'),function(x){return x.value})};
      return {topics:CL?dados.slice():g('tp'),secs:CL?['clase','extra','evau']:g('sc'),n:+g('nn')[0],lim:+g('tl')[0]};
    }
    function upd(){
      var c=cur(),a=available(c),el=document.getElementById('avail');
      if(!c.topics.length){el.textContent='Elige al menos un tema.';return}
      if(!c.secs.length){el.textContent='Elige al menos un tipo de ejercicios.';return}
      el.textContent='Hay '+a+' preguntas distintas con esta selección'+(a<c.n?': el examen tendrá '+a+'.':'.');
    }
    app.addEventListener('change',upd);
    app.querySelectorAll('[data-q]').forEach(function(b){b.addEventListener('click',function(){var q=b.getAttribute('data-q');app.querySelectorAll('input[name=tp]').forEach(function(x){x.checked=q==='all'||(q==='dado'&&dados.indexOf(x.value)>=0)});upd()})});
    upd();
    document.getElementById('go').addEventListener('click',function(){
      var c=cur(); if(!c.topics.length){alert('Elige al menos un tema.');return} if(!c.secs.length){alert('Elige al menos un tipo de ejercicios (de clase, extra o PAU).');return}
      if(run&&!run.done&&!confirm('Tienes un examen a medias. ¿Lo descartas y empiezas otro?'))return;
      jset(CFG,c); start(c);
    });
    var b;
    if((b=document.getElementById('resume')))b.addEventListener('click',function(){exam(run)});
    if((b=document.getElementById('discard')))b.addEventListener('click',function(){jdel(RUN);config()});
    if((b=document.getElementById('seelast')))b.addEventListener('click',function(){results(run)});
    window.scrollTo(0,0);
  }
  function start(c){
    if(CL)c.topics=dados.slice(); /* el examen de clase nunca saca otros temas */
    var qs=draw(c); if(!qs.length){alert('No hay preguntas con esta selección.');return}
    var run={cfg:c,qs:qs,ans:qs.map(function(){return ''}),ov:[],t0:Date.now(),lim:c.lim||0,done:false};
    jset(RUN,run); exam(run);
  }

  /* ---------- examen ---------- */
  function exam(run){
    run.qs=run.qs.filter(function(r){return !!item(r)});
    var N=run.qs.length;
    var h='<div class="thead"><div class="k">Gramática · examen</div><h1>'+title()+'</h1></div>';
    h+='<div class="box tip"><p>Reescribe cada frase <b>sin cambiar su significado</b>, empezando por las palabras que se dan. Si una parte de la frase está <mark class="hl">resaltada</mark>, escribe la <b>pregunta</b> cuya respuesta es esa parte. Cuando acabes, pulsa <b>«Corregir examen»</b>.</p></div>';
    h+='<div class="sbar xbar"><span class="sc" id="xprog"></span>'+(run.lim?'<span class="xtime" id="xtime" aria-live="off"></span>':'')+'<button type="button" class="btn sm" data-x="fin">Corregir examen</button></div><ol class="qs" id="xqs">';
    run.qs.forEach(function(r,k){
      var it=item(r);
      h+='<li class="q"><div class="qn">'+(k+1)+'</div><div class="qb"><div class="orig">'+U.marked(it.q)+'</div><div class="ans">'+(it.s?'<span class="start">'+esc(it.s)+'</span>':'')+'<input type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Respuesta '+(k+1)+'" placeholder="'+(it.s?'sigue la frase…':'escribe la frase completa…')+'" value="'+esc(run.ans[k]||'')+'"></div></div></li>';
    });
    h+='</ol><p class="xend"><button type="button" class="btn big" data-x="fin">Corregir examen</button> <button type="button" class="btn ghost sm" data-x="quit">Abandonar este examen</button></p>';
    shell(h);
    /* la barra de progreso y reloj se queda pegada justo debajo de la cabecera (que en móvil ocupa más) */
    var hb=app.querySelector('.bar'),xb=app.querySelector('.xbar'),pin=function(){xb.style.top=(hb?hb.offsetHeight:0)+'px'};pin();window.addEventListener('resize',pin);
    var inputs=[].slice.call(app.querySelectorAll('#xqs input'));
    function prog(){var a=run.ans.filter(function(x){return x.trim()}).length;document.getElementById('xprog').textContent='Respondidas '+a+' de '+N}
    inputs.forEach(function(inp,k){
      inp.addEventListener('input',function(){run.ans[k]=inp.value;jset(RUN,run);prog()});
      inp.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();if(inputs[k+1])inputs[k+1].focus()}});
    });
    app.addEventListener('click',function(e){
      var b=e.target.closest('[data-x]'); if(!b)return; var x=b.getAttribute('data-x');
      if(x==='fin'){var blank=run.ans.filter(function(a){return !a.trim()}).length;if(blank&&!confirm('Te quedan '+blank+' sin contestar (contarán como fallo). ¿Corregir ya?'))return;finish(run)}
      if(x==='quit'&&confirm('¿Abandonar este examen? No se guardará nota.')){stop();jdel(RUN);config()}
    });
    prog();
    if(run.lim){
      var tick=function(){var left=run.lim*60-(Date.now()-run.t0)/1000,el=document.getElementById('xtime');if(!el)return;
        el.textContent='⏱ '+fmtT(left);el.classList.toggle('low',left<60);
        if(left<=0){stop();alert('Se ha acabado el tiempo. Se corrige el examen con lo que has escrito.');finish(run)}};
      stop(); timer=setInterval(tick,500); tick();
    }
    window.scrollTo(0,0);
  }
  function stop(){if(timer){clearInterval(timer);timer=null}}

  /* ---------- corrección ---------- */
  function grade(run){
    var res=run.qs.map(function(r,k){var it=item(r),a=run.ans[k]||'',c=G.check(it,a);
      return {it:it,r:r,a:a,c:c,ok:c.r==='ok'||run.ov.indexOf(k)>=0,own:c.r==='no'&&run.ov.indexOf(k)>=0}});
    var ok=res.filter(function(x){return x.ok}).length;
    return {res:res,ok:ok,pct:Math.round(100*ok/run.qs.length)};
  }
  function save(run,pct){
    var r=jget(REC)||{n:0,b:0};
    if(run.b0===undefined){run.b0=r.n?r.b:0;r.n++}
    r.l=pct;r.b=Math.max(run.b0,pct);r.d=new Date().toISOString().slice(0,10);
    jset(REC,r);jset(RUN,run);return r;
  }
  function finish(run){
    stop(); run.done=true; run.tf=Date.now();
    var g=grade(run); save(run,g.pct); results(run);
  }
  function results(run){
    stop();
    var N=run.qs.length, filt='all';
    var h='<div class="thead"><div class="k">Gramática · examen corregido</div><h1>'+title()+'</h1></div><div class="xscore" id="xscore"></div><section><h2>Por temas</h2><div class="tw" style="margin-top:8px"><table class="t xsum" id="xsum"></table></div></section>';
    h+='<section><h2>Pregunta a pregunta</h2><div class="sbar" style="margin-top:8px"><div class="filt" role="group" aria-label="Filtrar"><button type="button" data-f="all" aria-pressed="true">Todas</button><button type="button" data-f="no" aria-pressed="false">Solo los fallos</button></div></div><ol class="qs" id="xres" style="margin-top:10px"></ol></section>';
    h+='<p class="xend"><button type="button" class="btn big" data-x="again">Otro examen '+(CL?'de lo dado en clase':'con la misma configuración')+'</button> '+(CL?'':'<button type="button" class="btn ghost" data-x="cfg">Cambiar la configuración</button> ')+'<a class="btn ghost" href="index.html">Volver a gramática</a></p>';
    shell(h);
    var ol=document.getElementById('xres');
    run.qs.forEach(function(r,k){var li=U.el('li','q');li.id='xr'+k;ol.appendChild(li)});
    function paintItem(k,x){
      var li=document.getElementById('xr'+k), it=x.it, t=topic(x.r.t), sec=SECS.filter(function(s){return s[0]===x.r.s})[0][1];
      li.className='q '+(x.ok?'ok':'no')+(filt==='no'&&x.ok?' hid':'');
      li.style.setProperty('--h',t.h);
      var tag='<div class="xtag"><a class="src" href="'+t.id+'.html#'+x.r.s+'">'+t.n+'. '+esc(t.title)+'</a> <span class="src '+(x.r.s==='evau'?'':'nu')+'">'+sec+(x.r.s==='evau'&&it.e?' · '+esc(it.e):'')+'</span></div>';
      var yours='<div class="xyours"><span class="muted small">Tu respuesta:</span> '+(x.a.trim()?esc(shown(it,x.a)):'<i class="muted">(en blanco)</i>')+'</div>';
      var model='<div class="model"><b>Respuesta correcta:</b> '+esc(full(it,it.a[0]))+'</div>'+(it.a.length>1?'<div class="note" style="margin-top:2px">Otras formas válidas: '+it.a.slice(1,4).map(function(a){return '<i>'+esc(full(it,a))+'</i>'}).join(' · ')+'</div>':'');
      var fb;
      if(x.c.r==='ok')fb='<span class="v g">✔ Bien</span>'+(it.n?'<div class="note">'+esc(it.n)+'</div>':'');
      else if(x.own)fb='<span class="v g">✔ Cuenta como buena</span>'+model+'<div class="self"><button type="button" class="btn ghost sm" data-o="'+k+'">Quitar «cuenta como buena»</button></div>';
      else if(x.c.r==='empty')fb='<span class="v b">✘ Sin contestar</span>'+model+(it.n?'<div class="note">'+esc(it.n)+'</div>':'')+(G.data[x.r.t].rule?'<div class="rule">'+G.data[x.r.t].rule+'</div>':'');
      else{var df=U.renderDiff(x.c);fb='<span class="v b">✘ Mal</span><div class="diff">'+df.html+'</div>'+(df.msg?'<div>'+df.msg+'</div>':'')+model+(it.n?'<div class="note">'+esc(it.n)+'</div>':'')+(G.data[x.r.t].rule?'<div class="rule">'+G.data[x.r.t].rule+'</div>':'')+'<div class="self"><button type="button" class="btn ghost sm" data-o="'+k+'">Cuenta como buena</button></div>'}
      li.innerHTML='<div class="qn">'+(k+1)+'</div><div class="qb">'+tag+'<div class="orig">'+U.marked(it.q)+'</div>'+yours+'<div class="fb">'+fb+'</div></div>';
    }
    function paintAll(){
      var g=grade(run), rec=save(run,g.pct), blank=g.res.filter(function(x){return x.c.r==='empty'}).length;
      var nota=(Math.round(g.ok*100/N)/10).toLocaleString('es-ES');
      document.getElementById('xscore').innerHTML='<div class="xbig'+(g.pct>=50?' pass':' fail')+'"><span class="xn">'+nota+'</span><span class="xd">/ 10</span></div><div class="xinfo"><p><b>'+g.ok+' bien</b> · <b>'+(N-g.ok)+' mal</b>'+(blank?' (de ellas '+blank+' en blanco)':'')+' · '+N+' preguntas · '+g.pct+' %</p><p class="muted small">Última nota: '+rec.l+' % · Mejor: '+rec.b+' % · '+rec.n+(rec.n===1?' examen hecho':' exámenes hechos')+(run.lim?' · Tiempo usado: '+fmtT(Math.min(run.lim*60,((run.tf||Date.now())-run.t0)/1000))+' de '+run.lim+':00':'')+'</p></div>';
      var by={},order=[];
      g.res.forEach(function(x){if(!by[x.r.t]){by[x.r.t]={ok:0,n:0};order.push(x.r.t)}by[x.r.t].n++;if(x.ok)by[x.r.t].ok++});
      order.sort(function(a,b){return topic(a).n-topic(b).n});
      var th='<tr><th>Tema</th><th>Aciertos</th><th></th></tr>';
      order.forEach(function(id){var t=topic(id),b=by[id],p=Math.round(100*b.ok/b.n);
        th+='<tr style="--h:'+t.h+'"><td>'+t.n+'. '+t.icon+' '+esc(t.title)+'</td><td><b>'+b.ok+' / '+b.n+'</b><div class="meter xm"><i style="width:'+p+'%"></i></div></td><td><a href="'+t.id+'.html">'+(b.ok<b.n?'Repasar →':'Ver tema →')+'</a></td></tr>'});
      document.getElementById('xsum').innerHTML=th;
      g.res.forEach(function(x,k){paintItem(k,x)});
    }
    app.addEventListener('click',function(e){
      var b=e.target.closest('button'); if(!b)return;
      var o=b.getAttribute('data-o'); if(o!==null){o=+o;var i=run.ov.indexOf(o);if(i>=0)run.ov.splice(i,1);else run.ov.push(o);paintAll();return}
      var f=b.getAttribute('data-f'); if(f){filt=f;app.querySelectorAll('[data-f]').forEach(function(y){y.setAttribute('aria-pressed',y===b)});paintAll();return}
      var x=b.getAttribute('data-x');
      if(x==='again')start(jget(CFG)||run.cfg);
      if(x==='cfg')config();
    });
    paintAll();
    window.scrollTo(0,0);
  }

  /* ---------- arranque ---------- */
  var run=jget(RUN);
  if(run&&!run.done&&run.qs&&run.qs.length){
    if(run.lim&&Date.now()-run.t0>run.lim*60000){finish(run);return}
    exam(run);
  } else config();
};
})();
