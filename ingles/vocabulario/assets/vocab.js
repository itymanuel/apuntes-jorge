(function(){
'use strict';
var V=window.VOC, CATS=window.VOC_CATS, W=window.VW={};
var MODES={
 enes:{id:'enes',file:'en-es.html',t:'Inglés → Español',i:'🇬🇧',h:215,q:'Traduce al español',d:'Te sale la palabra o expresión en inglés y escribes su significado en español.',ph:'significado en español…'},
 esen:{id:'esen',file:'es-en.html',t:'Español → Inglés',i:'🇪🇸',h:150,q:'Escríbelo en inglés',d:'Te sale en español y escribes la palabra o expresión en inglés. Valen también los sinónimos entre paréntesis.',ph:'in English…'},
 def:{id:'def',file:'definiciones.html',t:'Sinónimos en inglés',i:'💬',h:28,q:'Explícalo en inglés (sinónimo)',d:'Te sale la palabra en inglés y escribes su significado con otras palabras en inglés: los sinónimos entre paréntesis.',ph:'synonym or meaning in English…'}
};
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function ls(k,v){try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch(e){return null}}
function el(t,c,h){var e=document.createElement(t);if(c)e.className=c;if(h!=null)e.innerHTML=h;return e}
(function(){var th=ls('vo-theme');if(th)document.documentElement.setAttribute('data-theme',th)})();
function toggleTheme(){var cur=document.documentElement.getAttribute('data-theme');if(!cur)cur=matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light';var n=cur==='dark'?'light':'dark';document.documentElement.setAttribute('data-theme',n);ls('vo-theme',n)}
/* ---- normalizacion ---- */
function strip(s){return s.normalize('NFD').replace(/[̀-ͯ]/g,'')}
function nEn(s){
  s=String(s).toLowerCase().replace(/[’‘´`]/g,"'").replace(/[^a-z0-9' ]+/g,' ').replace(/\s+/g,' ').trim();
  return s.replace(/^(to|a|an|the)\s+/,'').replace(/^(to|a|an|the)\s+/,'');
}
function nEs(s){
  s=strip(String(s).toLowerCase()).replace(/o\/a(?=\s|$)/g,'o').replace(/[^a-z0-9ñ ]+/g,' ').replace(/\s+/g,' ').trim();
  return s.replace(/^(un|una|el|la|los|las|unos|unas)\s+/,'');
}
function genders(s){ /* "duro/a" -> duro, dura */
  var m=s.match(/(\S*)o\/a(?=\s|$)/);
  if(!m)return [s];
  return [s.replace(/o\/a(?=\s|$)/,'o'),s.replace(/o\/a(?=\s|$)/,'a')];
}
function lev(a,b){var m=a.length,n=b.length,d=[],i,j;for(i=0;i<=m;i++){d[i]=[i]}for(j=1;j<=n;j++)d[0][j]=j;for(i=1;i<=m;i++)for(j=1;j<=n;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));return d[m][n]}
/* ---- datos derivados ---- */
var ITEMS=V.map(function(r,i){
  var synL=r[2]?r[2].split('|'):[], es=r[3].split('|'), head=r[1];
  var headAlts=head.split(/\s+\/\s+|\s+vs\.?\s+/);
  var esAcc=[]; es.forEach(function(e){genders(e).forEach(function(g){esAcc.push(nEs(g))})});
  var enAcc=[nEn(head)]; headAlts.concat(synL).forEach(function(e){enAcc.push(nEn(e))});
  var esShow=es.map(function(e){return e.replace(/o\/a(?=\s|$)/,'o/a')});
  return {id:i,cat:r[0],en:head,syn:synL,es:es,esShow:esShow,esAcc:esAcc,enAcc:enAcc,defAcc:synL.map(nEn)};
});
VW.items=ITEMS;
function modeItems(mode){return mode==='def'?ITEMS.filter(function(x){return x.syn.length}):ITEMS}
function accepted(it,mode){return mode==='enes'?it.esAcc:(mode==='esen'?it.enAcc:it.defAcc)}
function normFor(mode,s){return mode==='enes'?nEs(s):nEn(s)}
VW.grade=function(it,mode,typed){
  var t=normFor(mode,typed); if(!t)return 'empty';
  var acc=accepted(it,mode);
  if(acc.indexOf(t)>=0)return 'ok';
  var near=acc.some(function(a){return t.length>=4&&a.length>=5&&lev(t,a)<=1});
  return near?'near':'no';
};
function modelText(it,mode){
  if(mode==='enes')return it.esShow.join(' · ');
  if(mode==='esen'){return it.en+(it.syn.length?'  (o: '+it.syn.join(', ')+')':'')}
  return it.syn.join(' · ');
}
function promptText(it,mode){
  if(mode==='esen')return it.esShow.join(' / ');
  return it.en;
}
/* ---- estadisticas ---- */
function stats(){try{return JSON.parse(ls('vo-stats')||'{}')}catch(e){return {}}}
function setStat(id,mode,ok){var s=stats();s[id]=s[id]||{};s[id][mode]=ok?1:0;ls('vo-stats',JSON.stringify(s))}
/* ---- esqueleto ---- */
function bar(cur){
  var h='<header class="bar"><div class="bar-in"><a class="brand" href="index.html">📚 Vocabulario</a><nav class="nav"><a href="../index.html">← Inglés</a>';
  h+='<a href="lista.html"'+(cur==='lista'?' aria-current="page"':'')+'>Lista</a>';
  Object.keys(MODES).forEach(function(k){h+='<a href="'+MODES[k].file+'"'+(cur===k?' aria-current="page"':'')+'>'+MODES[k].t+'</a>'});
  return h+'</nav><button type="button" class="ib" id="themebtn" aria-label="Cambiar tema claro u oscuro" title="Claro / oscuro">🌓</button></div></header>';
}
function wire(){var b=document.getElementById('themebtn');if(b)b.addEventListener('click',toggleTheme)}
/* ---- portada ---- */
VW.initIndex=function(){
  var st=stats(), mastered=function(m){var n=0;modeItems(m).forEach(function(it){if(st[it.id]&&st[it.id][m]===1)n++});return n};
  var h=bar('')+'<main class="wrap"><div class="hero"><h1>Vocabulario</h1><p>Palabras y expresiones de clase: <b>'+ITEMS.filter(function(x){return x.cat==='n'}).length+' sustantivos</b>, <b>'+ITEMS.filter(function(x){return x.cat==='v'}).length+' verbos</b> y <b>'+ITEMS.filter(function(x){return x.cat==='a'}).length+' adjetivos</b>. Estudia la lista y practica con el ejercicio que prefieras.</p></div><section><div class="tiles big" id="tiles"></div></section>';
  h+='<section class="box tip"><h3>Cómo se corrige</h3><ul style="margin:6px 0;padding-left:1.2rem"><li>Da igual mayúsculas, las tildes y el artículo (<i>un / una / a / the</i>) o el <i>to</i> de los verbos.</li><li>Los <b>sinónimos entre paréntesis</b> valen como respuesta en los ejercicios en inglés.</li><li>Si una palabra tiene varias traducciones (<i>vencer; batir</i>), vale cualquiera de ellas.</li><li>Si tu respuesta es correcta y la página no la reconoce, pulsa <b>«Mi respuesta es válida»</b>.</li><li>Lo que aciertas y fallas se guarda <b>solo en este navegador</b>.</li></ul><p style="margin-top:8px"><button class="btn ghost sm" id="reset" type="button">Borrar mi progreso</button></p></section></main>';
  document.getElementById('app').innerHTML=h; wire();
  var tiles=document.getElementById('tiles');
  function tile(href,i,t,d,hue,foot){var a=el('a','tile');a.href=href;a.style.setProperty('--h',hue);a.innerHTML='<h3>'+i+' '+t+'</h3><p>'+d+'</p><div class="cnt">'+foot+'</div>';tiles.appendChild(a)}
  tile('lista.html','📖','Lista de estudio','Todo el vocabulario ordenado por categoría, con buscador y modo para tapar la traducción.',270,ITEMS.length+' entradas');
  Object.keys(MODES).forEach(function(k){var m=MODES[k],tot=modeItems(k).length;tile(m.file,m.i,m.t,m.d,m.h,mastered(k)+' acertadas de '+tot)});
  document.getElementById('reset').addEventListener('click',function(){if(confirm('¿Borrar todo el progreso de vocabulario en este navegador?')){ls('vo-stats','{}');location.reload()}});
};
/* ---- lista ---- */
VW.initLista=function(){
  var st=stats(), f={cat:'all',q:'',hide:''};
  var h=bar('lista')+'<main class="wrap"><div class="thead"><div class="k">Lista de estudio</div><h1>📖 Vocabulario</h1></div><div class="sbar tools"><input id="q" type="search" placeholder="Buscar en inglés o español…" aria-label="Buscar"><div class="filt" id="fc" role="group" aria-label="Categoría"><button type="button" data-c="all" aria-pressed="true">Todo</button>';
  Object.keys(CATS).forEach(function(k){h+='<button type="button" data-c="'+k+'" aria-pressed="false">'+CATS[k].t+'</button>'});
  h+='</div><div class="filt" id="fh" role="group" aria-label="Tapar"><button type="button" data-h="" aria-pressed="true">Ver todo</button><button type="button" data-h="es" aria-pressed="false">Tapar español</button><button type="button" data-h="en" aria-pressed="false">Tapar inglés</button></div></div><div id="list"></div><p class="small muted" id="cnt"></p></main>';
  document.getElementById('app').innerHTML=h; wire();
  var list=document.getElementById('list');
  function dots(it){var s=st[it.id]||{};return ['enes','esen','def'].map(function(m){if(m==='def'&&!it.syn.length)return '';var v=s[m];return '<span class="dot '+(v===1?'g':(v===0?'b':''))+'" title="'+MODES[m].t+': '+(v===1?'acertada':(v===0?'fallada':'sin practicar'))+'"></span>'}).join('')}
  function render(){
    var q=strip(f.q.toLowerCase()), out='', n=0;
    ['n','v','a'].forEach(function(c){
      if(f.cat!=='all'&&f.cat!==c)return;
      var rows=ITEMS.filter(function(it){return it.cat===c&&(!q||strip((it.en+' '+it.syn.join(' ')+' '+it.es.join(' ')).toLowerCase()).indexOf(q)>=0)});
      if(!rows.length)return; n+=rows.length;
      out+='<section class="sec" style="--h:'+CATS[c].h+'"><h2>'+CATS[c].i+' '+CATS[c].t+' <span class="pill cl">'+CATS[c].s+' · '+rows.length+'</span></h2><div class="vl">';
      rows.forEach(function(it){
        out+='<div class="vr"><div class="ven'+(f.hide==='en'?' cov':'')+'"><b>'+esc(it.en)+'</b>'+(it.syn.length?' <span class="syn">('+esc(it.syn.join(', '))+')</span>':'')+'</div><div class="ves'+(f.hide==='es'?' cov':'')+'">'+esc(it.esShow.join(' · '))+'</div><div class="dots">'+dots(it)+'</div></div>';
      });
      out+='</div></section>';
    });
    list.innerHTML=out||'<p class="muted">No hay resultados.</p>';
    document.getElementById('cnt').textContent=n+' entradas';
  }
  render();
  document.getElementById('q').addEventListener('input',function(e){f.q=e.target.value;render()});
  document.getElementById('fc').addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;f.cat=b.dataset.c;Array.prototype.forEach.call(this.children,function(x){x.setAttribute('aria-pressed',x===b)});render()});
  document.getElementById('fh').addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;f.hide=b.dataset.h;Array.prototype.forEach.call(this.children,function(x){x.setAttribute('aria-pressed',x===b)});render()});
  list.addEventListener('click',function(e){var c=e.target.closest('.cov');if(c)c.classList.remove('cov')});
};
/* ---- ejercicio ---- */
function shuffle(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=a[i];a[i]=a[j];a[j]=t}return a}
VW.initQuiz=function(mode){
  var M=MODES[mode], app=document.getElementById('app');
  document.documentElement.style.setProperty('--h',M.h);
  var pool=modeItems(mode), queue=[], pos=0, res=[], cur=null, ans=false;
  var h=bar(mode)+'<main class="wrap"><div class="thead"><div class="k">Ejercicio</div><h1>'+M.i+' '+M.t+'</h1><p class="muted" style="margin-top:6px">'+M.d+'</p></div><div id="stage"></div></main>';
  app.innerHTML=h; wire();
  var stage=document.getElementById('stage');
  function setup(){
    var st=stats(), nFail=pool.filter(function(it){return st[it.id]&&st[it.id][mode]===0}).length, nNew=pool.filter(function(it){return !(st[it.id]&&st[it.id][mode]!==undefined)}).length;
    var s='<section class="box setup"><h3>Configura la ronda</h3><div class="field"><span class="k">Categorías</span><div class="radios">';
    Object.keys(CATS).forEach(function(k){var n=pool.filter(function(it){return it.cat===k}).length;if(n)s+='<label><input type="checkbox" name="cat" value="'+k+'" checked> '+CATS[k].t+' <span class="muted small">('+n+')</span></label>'});
    s+='</div></div><div class="field"><span class="k">Qué palabras</span><div class="radios"><label><input type="radio" name="which" value="all" checked> Todas</label><label><input type="radio" name="which" value="fail"'+(nFail?'':' disabled')+'> Las que he fallado <span class="muted small">('+nFail+')</span></label><label><input type="radio" name="which" value="new"'+(nNew?'':' disabled')+'> Las que aún no he hecho <span class="muted small">('+nNew+')</span></label></div></div>';
    s+='<div class="field"><span class="k">Cuántas</span><div class="radios"><label><input type="radio" name="len" value="10" checked> 10</label><label><input type="radio" name="len" value="20"> 20</label><label><input type="radio" name="len" value="0"> Todas</label></div></div><p style="margin-top:8px"><button class="btn" id="go" type="button">Empezar</button></p></section>';
    stage.innerHTML=s;
    document.getElementById('go').addEventListener('click',function(){
      var cats=Array.prototype.map.call(stage.querySelectorAll('input[name=cat]:checked'),function(x){return x.value});
      var which=stage.querySelector('input[name=which]:checked').value, len=+stage.querySelector('input[name=len]:checked').value, st2=stats();
      var p=pool.filter(function(it){if(cats.indexOf(it.cat)<0)return false;var v=st2[it.id]&&st2[it.id][mode];if(which==='fail')return v===0;if(which==='new')return v===undefined;return true});
      if(!p.length){alert('No hay palabras con esas opciones.');return}
      start(shuffle(p).slice(0,len||p.length));
    });
  }
  function start(q){queue=q;pos=0;res=[];ask()}
  function ask(){
    if(pos>=queue.length)return finish();
    cur=queue[pos]; ans=false;
    var hint=(mode==='enes'&&cur.syn.length)?'<button type="button" class="btn ghost sm" id="hint">💡 Pista</button>':'';
    stage.innerHTML='<div class="sbar"><span class="sc">'+(pos+1)+' / '+queue.length+'</span><div class="sp meter"><i style="width:'+Math.round(100*pos/queue.length)+'%"></i></div><span class="small muted">✔ '+res.filter(function(r){return r.ok}).length+' · ✘ '+res.filter(function(r){return !r.ok}).length+'</span></div>'+
    '<div class="qcard"><div class="k">'+M.q+' · '+CATS[cur.cat].t.toLowerCase()+'</div><div class="qbig'+(mode==='esen'?' es':'')+'">'+esc(promptText(cur,mode))+'</div><div id="hintbox"></div><div class="ans"><input type="text" id="inp" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="'+M.ph+'" aria-label="Respuesta"><button type="button" class="btn" id="chk">Comprobar</button>'+hint+'<button type="button" class="btn ghost" id="dk">No lo sé</button></div><div class="fb" id="fb" aria-live="polite"></div><div id="nx"></div></div>';
    var inp=document.getElementById('inp'); inp.focus();
    document.getElementById('chk').addEventListener('click',check);
    document.getElementById('dk').addEventListener('click',function(){if(!ans)reveal(false,'idk')});
    var hb=document.getElementById('hint'); if(hb)hb.addEventListener('click',function(){document.getElementById('hintbox').innerHTML='<div class="note">Sinónimo en inglés: <i>'+esc(cur.syn.join(', '))+'</i></div>'});
  }
  function check(){
    if(ans){next();return}
    var inp=document.getElementById('inp'), g=VW.grade(cur,mode,inp.value);
    if(g==='empty'){document.getElementById('fb').innerHTML='<span class="v w">Escribe tu respuesta primero</span>';return}
    reveal(g==='ok',g,inp.value);
  }
  function others(){
    if(mode==='enes'&&cur.es.length>1)return '<div class="note">Todas las traducciones: '+esc(cur.esShow.join(' · '))+'</div>';
    if(mode==='esen'&&cur.syn.length)return '<div class="note">También vale un sinónimo: '+esc(cur.syn.join(', '))+'</div>';
    if(mode==='def'&&cur.syn.length>1)return '<div class="note">Valen: '+esc(cur.syn.join(' · '))+'</div>';
    return '';
  }
  function reveal(ok,kind,typed){
    ans=true; var fb=document.getElementById('fb'), rec={it:cur,ok:ok,typed:typed||''};
    res[pos]=rec; setStat(cur.id,mode,ok);
    var model='<div class="model"><b>Respuesta:</b> '+esc(modelText(cur,mode))+'</div>';
    if(ok)fb.innerHTML='<span class="v g">✔ ¡Correcto!</span>'+others();
    else{
      fb.innerHTML=(kind==='near'?'<span class="v w">Casi — revisa la ortografía</span>':(kind==='idk'?'<span class="v w">Anótala para repasarla</span>':'<span class="v b">✘ No es esa</span>'))+(typed?' <span class="muted">Escribiste: <i>'+esc(typed)+'</i></span>':'')+model+(mode==='enes'?'<div class="note">En inglés: '+esc(cur.en)+(cur.syn.length?' ('+esc(cur.syn.join(', '))+')':'')+'</div>':'')+
      (kind==='idk'?'':'<div class="self"><button type="button" class="btn ghost sm" id="own">Mi respuesta es válida</button></div>');
      var ob=document.getElementById('own'); if(ob)ob.addEventListener('click',function(){rec.ok=true;setStat(cur.id,mode,true);fb.innerHTML='<span class="v g">✔ Marcada como válida</span>'+model;redoCount()});
    }
    document.getElementById('nx').innerHTML='<p style="margin-top:10px"><button type="button" class="btn" id="next">'+(pos+1>=queue.length?'Ver resultado':'Siguiente →')+'</button></p>';
    document.getElementById('next').addEventListener('click',next);
    document.getElementById('chk').textContent='Siguiente';
    var nb=document.getElementById('next'); nb.focus();
  }
  function redoCount(){var s=document.querySelector('.sbar .small');if(s)s.innerHTML='✔ '+res.filter(function(r){return r&&r.ok}).length+' · ✘ '+res.filter(function(r){return r&&!r.ok}).length}
  function next(){pos++;ask()}
  function finish(){
    var ok=res.filter(function(r){return r.ok}).length, bad=res.filter(function(r){return !r.ok});
    var s='<section class="box tip"><h2>🏁 Resultado</h2><p class="big" style="margin-top:6px"><b>'+ok+' de '+res.length+'</b> ('+Math.round(100*ok/res.length)+'%)</p><div class="meter" style="margin:8px 0"><i style="width:'+Math.round(100*ok/res.length)+'%"></i></div>';
    if(bad.length){s+='<h3 style="margin-top:10px">Para repasar</h3><ul class="redo">'+bad.map(function(r){return '<li><b>'+esc(mode==='esen'?r.it.esShow.join(' / '):r.it.en)+'</b> → '+esc(modelText(r.it,mode))+(r.typed?' <span class="muted small">(escribiste: '+esc(r.typed)+')</span>':'')+'</li>'}).join('')+'</ul>'}
    else s+='<p>¡Ronda perfecta! 🎉</p>';
    s+='<p style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap">'+(bad.length?'<button class="btn" id="again">Repetir las falladas</button>':'')+'<button class="btn ghost" id="new">Nueva ronda</button></p></section>';
    stage.innerHTML=s;
    var ag=document.getElementById('again'); if(ag)ag.addEventListener('click',function(){start(shuffle(bad.map(function(r){return r.it})))});
    document.getElementById('new').addEventListener('click',setup);
  }
  stage.addEventListener('keydown',function(e){if(e.key==='Enter'&&e.target.id==='inp'){e.preventDefault();check()}});
  setup();
};
})();
