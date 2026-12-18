/* Manoir de Malfarat — scripts du site (FR et EN).
   Tarifs et saison : à modifier ici uniquement. */
(function(){
  var CONFIG={
    email:'lemanoirdemalfarat@gmail.com',
    phone:'+33 6 73 70 90 14',
    season:{from:[4,28],to:[10,4]},          /* [mois, jour] : du 28 avril au 4 octobre */
    rooms:{double:{p:95,beds:0},suite:{p:125,beds:2}},
    bed:50,                                    /* lit simple, par nuit, petit déjeuner compris */
    gps:'46.17433674912655, 4.1675053651123335'
  };
  var T=window.MALFARAT_T, L=document.documentElement.lang==='en'?'en-GB':'fr-FR';
  var reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function $(id){return document.getElementById(id)}

  /* navigation */
  var nav=$('nav');
  addEventListener('scroll',function(){nav.classList.toggle('scrolled',scrollY>20)},{passive:true});
  var burger=$('burger'),menu=$('menu');
  burger.addEventListener('click',function(){var o=menu.classList.toggle('open');burger.setAttribute('aria-expanded',o)});
  menu.querySelectorAll('a').forEach(function(a){a.addEventListener('click',function(){menu.classList.remove('open');burger.setAttribute('aria-expanded',false)})});

  /* copier (adresse mail, GPS) */
  document.querySelectorAll('[data-copy]').forEach(function(b){
    b.addEventListener('click',function(){
      var v=b.getAttribute('data-copy'),lbl=b.textContent;
      function done(){b.textContent=T.copied;setTimeout(function(){b.textContent=lbl},2200)}
      if(navigator.clipboard){navigator.clipboard.writeText(v).then(done,function(){prompt('',v)})}else{prompt('',v)}
    });
  });

  var today=new Date();today.setHours(0,0,0,0);
  function seasonOf(y){return [new Date(y,CONFIG.season.from[0]-1,CONFIG.season.from[1]),new Date(y,CONFIG.season.to[0]-1,CONFIG.season.to[1])]}
  function longDate(d,opt){return d.toLocaleDateString(L,opt||{day:'numeric',month:'long'})}

  if(!$('accueil')) return;   /* pages secondaires : rien d'autre à faire */

  /* diaporama d'accueil */
  var slides=[].slice.call(document.querySelectorAll('.hero .slide')),dots=[].slice.call(document.querySelectorAll('#dots button')),cur=0,timer;
  function show(i){slides[cur].classList.remove('on');dots[cur].classList.remove('on');cur=i;slides[cur].classList.add('on');dots[cur].classList.add('on')}
  function auto(){clearInterval(timer);if(!reduce)timer=setInterval(function(){show((cur+1)%slides.length)},6500)}
  dots.forEach(function(d,i){d.addEventListener('click',function(){show(i);auto()})});auto();

  /* ouvert / réouverture */
  var s=seasonOf(today.getFullYear());
  if(today>=s[0]&&today<=s[1]) $('chipTxt').textContent=T.openUntil.replace('%d',longDate(s[1]));
  else{var ny=today>s[1]?today.getFullYear()+1:today.getFullYear();$('chipTxt').textContent=T.reopen.replace('%d',longDate(seasonOf(ny)[0],{day:'numeric',month:'long',year:'numeric'}))}

  /* prochain marché du mercredi */
  var dd=(3-today.getDay()+7)%7,wed=new Date(today);wed.setDate(today.getDate()+dd);
  $('wedTag').textContent=dd===0?T.wedToday:T.wedNext.replace('%d',longDate(wed));

  /* apparitions au défilement */
  var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}})},{threshold:.15});
  document.querySelectorAll('.reveal,#dist').forEach(function(el){io.observe(el)});

  /* galeries des chambres */
  document.querySelectorAll('[data-gal]').forEach(function(g){
    var imgs=[].slice.call(g.querySelectorAll('img')),th=g.querySelector('.thumbs'),k=0;
    imgs.forEach(function(im,i){var b=document.createElement('button');b.type='button';b.style.backgroundImage='url('+im.getAttribute('src').replace('/img/','/img/mini/')+')';b.setAttribute('aria-label',T.photo+' '+(i+1));if(!i)b.classList.add('on');
      b.addEventListener('click',function(){go(i)});th.appendChild(b)});
    var bs=[].slice.call(th.children);
    function go(i){imgs[k].classList.remove('on');bs[k].classList.remove('on');k=i;imgs[k].classList.add('on');bs[k].classList.add('on')}
    /* défilement : 6 à 7 s par photo (retours de M. Veau des 17 et 18/12) ; un clic sur une vignette relance l'attente */
    var tm,DELAI=6000;
    function auto(){clearInterval(tm);if(!reduce)tm=setInterval(function(){if(!document.hidden)go((k+1)%imgs.length)},DELAI+Math.random()*1000)}
    bs.forEach(function(b){b.addEventListener('click',auto)});auto();
  });

  /* le menu suit la section affichée (Accueil, Le Manoir, Les Chambres, Réservations) */
  var liens=[].slice.call(menu.querySelectorAll('a[href^="#"]')),cibles=liens.map(function(a){return document.querySelector(a.getAttribute('href'))});
  function suivre(){var h=nav.offsetHeight+40,j=0;cibles.forEach(function(c,i){if(c&&c.getBoundingClientRect().top<=h)j=i});
    if(innerHeight+scrollY>=document.documentElement.scrollHeight-4)j=cibles.length-1;
    liens.forEach(function(a,i){a.classList.toggle('on',i===j);if(i===j)a.setAttribute('aria-current','true');else a.removeAttribute('aria-current')})}
  addEventListener('scroll',suivre,{passive:true});addEventListener('hashchange',suivre);suivre();

  /* galerie + agrandissement */
  var G=[].slice.call(document.querySelectorAll('#strip button'));
  var lb=$('lb'),lbi=lb.querySelector('img'),li=0;
  function open(i){li=i;var im=G[i].querySelector('img');lbi.src=im.getAttribute('src');lbi.alt=im.alt;lb.classList.add('on');lb.querySelector('.x').focus()}
  function close(){lb.classList.remove('on');G[li].focus()}
  G.forEach(function(b,i){b.addEventListener('click',function(){open(i)})});
  lb.querySelector('.x').onclick=close;
  lb.querySelector('.p').onclick=function(){open((li-1+G.length)%G.length)};
  lb.querySelector('.n').onclick=function(){open((li+1)%G.length)};
  lb.addEventListener('click',function(e){if(e.target===lb)close()});
  addEventListener('keydown',function(e){if(!lb.classList.contains('on'))return;if(e.key==='Escape')close();if(e.key==='ArrowRight')lb.querySelector('.n').click();if(e.key==='ArrowLeft')lb.querySelector('.p').click()});

  /* léger effet de profondeur */
  var px=$('parallax');
  if(!reduce) addEventListener('scroll',function(){var r=px.parentNode.getBoundingClientRect();if(r.bottom>0&&r.top<innerHeight){px.style.transform='translateY('+(r.top*-0.12)+'px)'}},{passive:true});

  /* ===== MODULE : DATES, CHAMBRE ET PRIX ===== */
  var dIn=$('dIn'),dOut=$('dOut'),warn=$('warn'),bedsO=$('beds'),bM=$('bMinus'),bP=$('bPlus'),beds=0;
  var linesEl=$('lines'),totalEl=$('total'),seasonEl=$('season'),askEl=$('ask'),goBtn=$('go'),okEl=$('ok');
  function iso(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
  function parse(v){if(!v)return null;var a=v.split('-');return new Date(+a[0],a[1]-1,+a[2])}
  function day(d){return d.toLocaleDateString(L,{weekday:'short',day:'numeric',month:'long'})}
  function eur(n){return n.toLocaleString(L)+' €'}
  function plural(n,w){return n+' '+(n>1?w[1]:w[0])}

  /* dates proposées par défaut : le prochain week-end de saison, 2 nuits */
  var y=today.getFullYear(),ss=seasonOf(y);if(today>ss[1]){y++;ss=seasonOf(y)}
  var start=today<ss[0]?new Date(ss[0]):new Date(today);
  while(start.getDay()!==5)start.setDate(start.getDate()+1);
  var end=new Date(start);end.setDate(end.getDate()+2);
  dIn.value=iso(start);dOut.value=iso(end);dIn.min=iso(today);

  T.months.forEach(function(m,i){var e=document.createElement('i');e.textContent=m;if(i>=CONFIG.season.from[0]-1&&i<=CONFIG.season.to[0]-1)e.classList.add('open');seasonEl.appendChild(e)});
  function room(){return document.querySelector('input[name=room]:checked').value}
  function anim(to){var from=parseInt(totalEl.dataset.v||0,10);totalEl.dataset.v=to;if(reduce){totalEl.textContent=eur(to);return}
    var t0=performance.now();(function f(t){var k=Math.min(1,(t-t0)/600),e=1-Math.pow(1-k,3);totalEl.textContent=eur(Math.round(from+(to-from)*e));if(k<1)requestAnimationFrame(f)})(t0)}
  var state={};
  function calc(){
    var id=room(),r=CONFIG.rooms[id],name=T.rooms[id];
    if(beds>r.beds)beds=r.beds;
    bedsO.textContent=beds;bM.disabled=beds<=0;bP.disabled=beds>=r.beds;
    $('stepBeds').style.opacity=r.beds?1:.45;
    $('bedsHelp').textContent=r.beds?T.bedsSuite:T.bedsDouble;
    var a=parse(dIn.value),b=parse(dOut.value);
    if(a){var nb=new Date(a);nb.setDate(nb.getDate()+1);dOut.min=iso(nb)}
    linesEl.innerHTML='';
    [].forEach.call(seasonEl.children,function(e){e.classList.remove('sel')});
    if(!a||!b||b<=a){warn.textContent=T.badDates;warn.classList.add('on');totalEl.textContent='—';totalEl.dataset.v=0;state={};return}
    var n=Math.round((b-a)/864e5),sA=seasonOf(a.getFullYear());
    var out=a<sA[0]||b>sA[1];
    warn.textContent=out?T.offSeason:'';warn.classList.toggle('on',out);
    var mEnd=b.getFullYear()>a.getFullYear()?11:b.getMonth();
    for(var m=a.getMonth();m<=mEnd;m++)seasonEl.children[m].classList.add('sel');
    var rp=r.p*n,ex=beds*CONFIG.bed*n;
    var rows=[[day(a)+' → '+day(b),plural(n,T.night)],[name+' · '+r.p+' € × '+n,eur(rp)]];
    if(beds)rows.push([plural(beds,T.bed)+' · '+CONFIG.bed+' € × '+n,eur(ex)]);
    rows.push([T.breakfast,T.included]);
    rows.forEach(function(l){var li=document.createElement('li'),x=document.createElement('span'),z=document.createElement('span');x.textContent=l[0];z.textContent=l[1];li.appendChild(x);li.appendChild(z);linesEl.appendChild(li)});
    anim(rp+ex);
    state={a:a,b:b,n:n,name:name,beds:beds,total:rp+ex};
  }
  [dIn,dOut].forEach(function(i){i.addEventListener('change',function(){var a=parse(dIn.value),b=parse(dOut.value);if(this===dIn&&a&&(!b||b<=a)){var nb=new Date(a);nb.setDate(nb.getDate()+2);dOut.value=iso(nb)}calc()})});
  document.querySelectorAll('input[name=room]').forEach(function(r){r.addEventListener('change',calc)});
  bM.onclick=function(){beds=Math.max(0,beds-1);calc()};bP.onclick=function(){beds++;calc()};
  document.querySelectorAll('[data-pick]').forEach(function(a){a.addEventListener('click',function(){document.querySelector('input[name=room][value='+a.dataset.pick+']').checked=true;calc()})});
  function request(){
    var nom=$('nom').value.trim(),mail=$('mail').value.trim(),msg=$('msg').value.trim();
    return T.mail.body
      .replace('%in',day(state.a)).replace('%out',day(state.b)).replace('%n',plural(state.n,T.night))
      .replace('%room',state.name+(state.beds?' + '+plural(state.beds,T.bed):''))
      .replace('%total',eur(state.total))
      .replace('%msg',msg?msg+'\n\n':'')
      .replace('%sign',(nom||'')+(mail?'\n'+mail:''));
  }
  goBtn.addEventListener('click',function(){
    if(!askEl.classList.contains('on')){askEl.classList.add('on');goBtn.textContent=T.send;$('nom').focus();return}
    if(!state.n){dIn.focus();return}
    var subject=T.mail.subject.replace('%room',state.name).replace('%in',day(state.a));
    location.href='mailto:'+CONFIG.email+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(request());
    okEl.classList.add('on');
    $('copyReq').hidden=false;
  });
  $('copyReq').addEventListener('click',function(){
    var b=this,lbl=b.textContent;
    if(navigator.clipboard)navigator.clipboard.writeText(request()).then(function(){b.textContent=T.copied;setTimeout(function(){b.textContent=lbl},2200)});
  });
  calc();
})();
