'use strict';
const $=s=>document.querySelector(s), stage=$('#stage'), dlg=$('#dlg');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn=(a,t,cl='',extra='')=>`<button type="button" class="btn ${cl}" data-a="${a}" ${extra}>${t}</button>`;
const sq=(a,i,t)=>`<button type="button" class="square" data-a="${a}" title="${t}" aria-label="${t}">${icon(i)}</button>`;
const tag=t=>`<div class="tag">${t}</div>`;
const actor=p=>`<div class="actor">${badge(p)}</div>`;
function rosterDefault(){
 const partners={Anna:'Sander',Iris:'Sam'};
 return activeNames.map(name=>{
  const portrait=portraitNames.indexOf(name);
  return {name,color:portrait%8,look:100+portrait,behind:partners[name]?activeNames.indexOf(partners[name]):null}
 })
}
let roster=rosterDefault(),questions=defaultQuestions(),seconds=25,speak=!!window.speechSynthesis,sips=true,sound=true;
let role='home',peer=null,link=null,room='',connections=new Map(),players=[],phase='lobby',idx=0,ends=0,seq=0;
let me=-1,last=null,clientUntil=0,joining=false,retry=0,reTimer,connectTimer,toastTimer,ready=false,hostTry=0;
let ac,slotDraft,questionDraft,slotEdit,editIndex,token='',reopen=false,roomLink='',qrMarkup='';
const isHost=()=>role==='host'||role==='demo';
const live=()=>players.filter(p=>p.token);
const rand=n=>crypto.getRandomValues(new Uint32Array(1))[0]%n;
const key=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
const peerName=code=>'dlr-nye26-'+code;

function message(text){const e=$('#toast');e.textContent=text;clearTimeout(toastTimer);toastTimer=setTimeout(()=>e.textContent='',3600)}
function tone(notes=[410,580]){
 if(!sound)return;
 try{
 ac ||= new (window.AudioContext||window.webkitAudioContext)();
 if(ac.state==='suspended')ac.resume();
 notes.forEach((f,i)=>{
 const osc=ac.createOscillator(),gain=ac.createGain(),t=ac.currentTime+i*.088;
 osc.type='triangle';osc.frequency.value=f;osc.connect(gain);gain.connect(ac.destination);
 gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.125,t+.01);gain.gain.exponentialRampToValueAtTime(.0001,t+.16);osc.start(t);osc.stop(t+.18)
 });
 }catch{}
}

function modal(title,content){
 dlg.innerHTML=sq('close','cross','Sluiten')+`<h2 id="modalHeading">${title}</h2>`+content;
 if(!dlg.open)dlg.showModal();dlg.scrollTop=0
}
function controls(){
 $('#nav').innerHTML=role==='home'?'':sq('back','back',isHost()?'Spel verlaten':'Terug');
 $('#controls').innerHTML=sq('sound',sound?'sound':'silent',sound?'Geluid uit':'Geluid aan')+((document.fullscreenEnabled||document.webkitFullscreenEnabled)?sq('full','full','Volledig scherm'):'')
}
function page(content,theme=0,v=null){
 document.body.className=role==='home'?'home':'';document.body.dataset.theme=theme;
 controls();stage.innerHTML=content;project(v);
}
function reset(){
 closePicture();
 resetShow();clearTimeout(revealTask);clearTimeout(hostRetryTask);
 owner=false;saveError=false;gameId='';frozen=null;pending=null;seq=0;closing=false;
 pendingShow='';loadRevision++;
 if(history.state?.dlrHost||history.state?.dlrCover)try{history.replaceState(null,'',location.pathname+location.search)}catch{}
 role='home';resetRoutes();clearTimeout(reTimer);clearTimeout(connectTimer);quiet();
 let old=peer;peer=null;link=null;connections.clear();if(old)old.destroy();
 players=[];phase='lobby';idx=0;ends=0;me=-1;retry=0;last=null;joining=false;room='';token='';ready=false;reopen=false;hostTry=0;
 if(dlg.open)dlg.close();message('');
 if(location.hash)try{history.replaceState(null,'',location.pathname+location.search)}catch{}
}
function home(){
 reset();page(titleArt()+`<div class="doors">
 <button class="choice" data-a="join">${device(true)}<span><span class="type">Meespelen</span><small>Op je telefoon</small></span></button>
 <button class="choice" data-a="host">${device(false)}<span><span class="type">Quiz hosten</span><small>Op het grote scherm</small></span></button></div>
 ${restoreButton()}<div class="homeLinks">${importButton()}<button class="rules" data-a="help">${icon('help')} <span>Spelregels</span></button></div>`)
}
function rules(){
 modal('Zo speel je mee',`<p>Open <b>Quiz hosten</b> op de laptop en sluit die aan op de tv. Pas in de lobby de namen en vragen aan.</p>
 <p>Scan de QR-code met je telefoon of kies <b>Meespelen</b> en vul de zes cijfers in. Tik op je eigen poppetje. Eén telefoon per speler.</p>
 <p>De host start de ronde. Tik je antwoord aan. Als iedereen heeft gekozen, heb je nog drie seconden om te wisselen. Goed is 100 punten. Bij een fout antwoord of geen antwoord geeft het spel aan hoeveel slokken. Je kunt dit uitzetten. Water telt ook.</p>
 <p>Na elke ronde zie je de stand. De hoogste score wint. Bij gelijke scores deel je de plek.</p>
 <p class="note">Standaard wachten we op iedereen. De laptop bewaart het spel in deze browser. Na een onderbreking kies je Hervat spel. Laat op elke telefoon de quiz open. PeerJS verbindt apparaten rechtstreeks. Met de QR-code of speellink is er bij verbindingsproblemen een extra route via de publieke testserver van EMQX. Spelberichten worden daarvoor op je apparaat versleuteld. Bewaar de QR-code binnen je groep.</p>
 <div class="actions">${btn('demo','Test in je eentje','primary')}${btn('close','Duidelijk')}</div>`)
}
function manual(error=''){
 reset();role='manual';page(`<form id="enter" class="box panel stack speech"><h2>Meespelen</h2><label for="code">Vul de kamercode op het scherm in.</label>
 <input id="code" class="code" aria-label="Kamercode" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" placeholder="000000" autocomplete="off" required>
 ${error?`<p role="alert" class="warn">${esc(error)}</p>`:''}
 <button class="btn primary">Kies je poppetje ${icon('next')}</button></form>`)
}
function setupPlayers(){players=roster.map((p,id)=>({...p,id,token:'',online:false,score:0,totalSips:0,pick:-1,delta:0,conn:null}))}
function host(demo=false){
 if(demo&&role==='home'){roster=rosterDefault();questions=defaultQuestions();templateName=savedDeck()?.name||quizTemplate.naam}
 reset();role=demo?'demo':'host';
 if(!demo){
  roster=rosterDefault();
  questions=defaultQuestions();templateName=savedDeck()?.name||quizTemplate.naam;waitAll=true;
  gameId=key()
 }
 setupPlayers();
 if(demo){
 players.forEach((p,i)=>{p.token='test'+i;p.online=true});me=0;ready=true;phase='intro';return update()
 }
 do{room=String(100000+rand(900000))}while(readRoom(room));bindHost()
}
function bindHost(){
 if(role!=='host')return;
 clearTimeout(hostRetryTask);
 if(!owner)page(`<h2 class="light">${reopen?'Kamer '+room+' hervatten…':'Kamer openen…'}</h2>${actor(roster[0])}${reopen?'<p class="light">De spelers verbinden zo vanzelf.</p>':btn('demo','Eerst even testen')}`);
 let p;try{p=peer=new Peer(peerName(room),{secure:true,debug:0})}catch{return hostFailure()}
 clearTimeout(connectTimer);
 connectTimer=setTimeout(()=>{if(peer===p&&!p.open)hostFailure()},14000);
 p.on('open',()=>{
  if(p!==peer)return;
  clearTimeout(connectTimer);clearTimeout(hostRetryTask);ready=true;hostTry=0;
  owner=true;reopen=true;hostHistory();thawTime();
  let pub='';
  if(window.nacl&&window.Paho){
   pub=hex(relayKeys().publicKey);
   if(!relayHost)relayHost=new RelayHost()
  }
  roomLink=location.href.split(/[?#]/)[0]+'?v=7.6'+fragment(room,pub);
  const qr=qrcode(0,'M');qr.addData(roomLink);qr.make();qrMarkup=qr.createSvgTag(5,20);
  update()
 });
 p.on('connection',c=>{
  if(p!==peer){c.close();return}
  c.on('error',()=>depart(c));c.on('close',()=>depart(c));
  c.on('open',()=>{
   if(peer!==p||connections.size>=40){c.close();return}
   connections.set(c,-1);c.seenAt=Date.now();
  });
  c.on('data',d=>{if(p===peer&&connections.has(c)){c.seenAt=Date.now();inbox(c,d)}});
 });
 p.on('disconnected',()=>{
  if(p!==peer)return;
  clearTimeout(connectTimer);clearTimeout(hostRetryTask);
  ready=false;pauseTime();if(owner)update();
  hostRetryTask=setTimeout(()=>{
   if(peer!==p||p.open)return;
   try{if(p.destroyed)return hostFailure();p.reconnect();
    connectTimer=setTimeout(()=>{if(peer===p&&!p.open)hostFailure()},9000)
   }catch{hostFailure()}
  },1400)
 });
 p.on('error',e=>{
  if(p!==peer)return;
  if(e.type==='unavailable-id'&&!reopen&&hostTry++<3){
   peer=null;p.destroy();do{room=String(100000+rand(900000))}while(readRoom(room));bindHost();return
  }
  if(['peer-unavailable','webrtc','connection-closed'].includes(e.type))return;
  if(p.destroyed||!p.open||['network','socket-error','socket-closed'].includes(e.type))hostFailure(e.type)
 })
}
function hostFailure(reason){
 if(role!=='host')return;
 ready=false;clearTimeout(connectTimer);clearTimeout(hostRetryTask);pauseTime();
 const p=peer;peer=null;relayHost?.destroy();relayHost=null;connections.clear();
 players.forEach(p=>{p.online=false;p.conn=null});p?.destroy();
 if(reopen){
  hostTry++;page(`<div class="box panel stack"><h2>Kamer ${room}</h2><p>${reason==='unavailable-id'?'De kamer is nog in gebruik. Sluit het andere hosttabblad als dat nog openstaat.':'We herstellen de verbinding. Je voortgang blijft bewaard.'}</p><p>We proberen het vanzelf opnieuw.</p>${btn('retryHost','Nu verbinden','primary')}${btn('pause','Terug naar start','small')}</div>`);
  hostRetryTask=setTimeout(bindHost,Math.min(8000,1000*hostTry+rand(400)));return
 }
 page(`<div class="box panel stack"><h2>Geen verbinding</h2><p>Het openen van de kamer lukt niet. Controleer je internet of probeer een ander netwerk.</p>
 ${btn('newHost','Opnieuw proberen','primary')}${btn('demo','Speel een testquiz')}</div>`)
}
function send(c,data){if(c?.open)try{c.send(data)}catch{}}
function depart(c){
 const p=players[connections.get(c)];connections.delete(c);
 if(p&&p.conn===c){p.online=false;p.conn=null;update()}
}
function inbox(c,d){
 if(!d||typeof d!=='object')return;
 const id=connections.get(c);
 if(d.t==='ping'){send(c,{t:'pong'});return}
 if(d.t==='identify'){send(c,{t:'identity',gameId});return}
 if(d.t==='hello'&&id===-1){
 const old=players.find(p=>p.token&&p.token===d.token);
 if(old)return assign(c,old);
 return offer(c)
 }
 if(d.t==='claim'&&id===-1&&Number.isInteger(d.id)){
 const p=players[d.id];
 if(phase!=='lobby'||!p||d.rev!==seq||p.token){offer(c,'Al gekozen of gewijzigd. Kies opnieuw.');return}
 p.token=key();tone([370,553,740]);assign(c,p);return
 }
 const p=players[id];if(!p||p.conn!==c)return;
 if(d.t==='release'&&phase==='lobby'){
 p.token='';p.online=false;p.conn=null;connections.set(c,-1);send(c,{t:'released'});update()
 }
 if(d.t==='answer'){
  if(d.rev===seq&&ready&&phase==='ask'&&(!ends||Date.now()<ends)&&
    (d.num==null||(Number.isSafeInteger(d.num)&&d.num>(p.voteNo||0))))answer(p,d.i,d.num);
  else send(c,view(id))
 }
}
function assign(c,p){
 if(p.conn&&p.conn!==c){const old=p.conn;connections.delete(old);send(old,{t:'taken'});setTimeout(()=>old.close(),180)}
 connections.set(c,p.id);p.conn=c;p.online=true;
 send(c,{t:'assigned',id:p.id,token:p.token});update()
}
function offer(c,error=''){
 send(c,{t:'roster',protocol:3,rev:seq,error,started:phase!=='lobby',slots:players.map(({name,color,look,id,token})=>({name,color,look,id,busy:!!token}))})
}
function view(id){
 const q=questions[idx],p=players[id],reveal=phase==='reveal',asking=phase==='ask';
 const list=live().map(({name,color,look,id,online,score,totalSips,pick,delta,behind})=>({name,color,look,id,online,score,totalSips,behind,answered:pick>=0,delta:reveal?delta:0}));
 const acts=onBoard(phase)?ceremony(list):null;
 // v5 phones still use slide to identify the score group.
 const groupSlide=acts?(acts[slide]?.group??acts[acts.length-1].group+1):slide;
 return {t:'view',rev:seq,phase,idx,total:questions.length,list,id,round:roundNumber(questions,idx),rounds:roundNumber(questions,questions.length-1)+1,endRound:roundEnds(questions,idx),hasOpening:!!openingPages().length,hasBreak:!!q.after?.length,secs:closing?3:waitAll?0:seconds,closing,num:p?.voteNo||0,slide:groupSlide,boardStep:acts?slide:undefined,waitAll,ready,sips,sipStart,
 left:asking&&ends?Math.max(0,ends-Date.now()):0,
 pick:p?.pick??-1,locked:!ready||!asking||!!ends&&Date.now()>=ends,
 question:asking||reveal?{q:q.q,a:q.a,faces:!!q.faces}:null,
 result:reveal?revealData():null}
}
function update(){
 if(!isHost())return;
 scheduleShow();checkReveal();remember();
 for(const [conn,id] of connections){if(id===-1)offer(conn);else send(conn,view(id))}
 render(view(me))
}
function startGame(){
 if(role==='host'&&(!players.some(p=>p.online)||live().some(p=>!p.online)))return;
 for(const p of players){p.pick=-1;p.score=0;p.totalSips=0;p.delta=0;}
 sipStart=0;idx=0;phase='intro';seq++;ends=0;tone([330,494,660,880]);update()
}
function next(force=false){
 if(!isHost()||!ready)return;
 if(phase==='ask'&&!force&&waitAll&&live().some(p=>p.pick<0))return;
 if(phase==='reveal'&&slide<revealEnd())return;
 if(onBoard(phase)&&slide<ceremony(live()).length)return;
 if(closing&&ends>Date.now())return;
 const previous=slide,q=questions[idx];
 quiet();resetShow();clearTimeout(revealTask);closing=false;
 if(phase==='lobby')return checkBeforePlay(questions,()=>{if(phase==='lobby'&&ready)startGame()});
 if(phase==='intro'&&idx===0&&openingPages().length){phase='opening';seq++;update();return}
 if(phase==='reveal'&&q.after?.length){phase='break';seq++;update();return}
 if(phase==='opening'&&previous+1<openingPages().length||phase==='break'&&previous+1<q.after.length){
  slide=previous+1;seq++;update();return
 }
 if(phase==='reveal'||phase==='break'){
  if(roundEnds(questions,idx)){
   phase=idx===questions.length-1?'final':'board';seq++;tone([196,147,98]);update();return
  }
  idx++;phase='intro'
 }
 if(phase==='intro'||phase==='opening'){
 phase='ask';seq++;players.forEach(p=>{p.pick=-1;p.voteNo=0;p.delta=0});
 ends=!waitAll&&seconds?Date.now()+seconds*1000:0;
 if(role==='demo')live().slice(1).forEach(p=>p.pick=rand(questions[idx].a.length));
 say(questions[idx].spoken||questions[idx].q);update();return
 }
 if(phase==='ask'){
 phase='reveal';ends=0;seq++;
 tone([325,409]);update();return
 }
 if(phase==='board'){idx++;seq++;phase='intro';update();return}
 if(phase==='final'){if(role==='demo')return home();phase='lobby';idx=0;sipStart=0;seq++;players.forEach(p=>{p.score=0;p.totalSips=0;p.pick=-1});update()}
}
function answer(p,i,num){
 if(phase!=='ask'||!ready||!Number.isInteger(i)||i<0||i>=questions[idx].a.length||ends&&Date.now()>=ends)return;
 p.voteNo=num??(p.voteNo||0)+1;p.pick=i;update()
}

function join(code,pub=''){
 reset();role='player';room=code;
 const prior=getLocal('seat.'+code);
 token=prior?.token||'';gameId=prior?.gameId||'';pending=prior?.pending||null;
 invitation=pub||prior?.invitation||'';
 tryRelay=!!invitation&&(!!prior?.relay||new URLSearchParams(location.search).get('net')==='relay');
 try{history.replaceState(null,'',fragment(room,invitation))}catch{}
 dial()
}
let handshakeTimer;
function dial(){
 if(role!=='player'||joining)return;
 joining=true;clearTimeout(reTimer);clearTimeout(connectTimer);
 let old=peer;peer=null;link=null;old?.destroy();
 if(!last&&!retry)page(`<h2 class="light">Even verbinden…</h2>${actor(roster[3])}${tag('Kamer '+room)}<p class="light" id="connecting">We zoeken de host.</p>${btn('join','Andere code','small')}`);
 let p;try{
  p=peer=tryRelay&&invitation?new RelayGuest(invitation):new Peer({secure:true,debug:0})
 }catch{return lost()}
 if($('#connecting'))$('#connecting').textContent=tryRelay?'Via de extra 5G-route…':'Rechtstreeks verbinden…';
 connectTimer=setTimeout(()=>{if(peer===p&&joining)lost()},p.isRelay?9000:invitation?3500:7500);
 p.on('error',()=>{if(peer===p&&!link?.open)lost()});
 p.on('open',()=>{
 if(p!==peer||link)return;
 let c;try{c=link=p.connect(peerName(room),{reliable:true,serialization:'json'})}catch{return lost()}
 if(!c)return lost();
 if($('#connecting'))$('#connecting').textContent=p.isRelay?'Via de extra 5G-route…':'Verbinding maken met kamer '+room+'…';
 c.on('open',()=>{
  heartbeat=Date.now();send(c,{t:'identify'});
  clearTimeout(handshakeTimer);
  handshakeTimer=setTimeout(()=>{
   if(peer===p&&joining&&link===c&&c.open)send(c,{t:'hello',token:''})
  },1800)
 });
 c.on('data',d=>{
 if(peer!==p||!d||c!==link)return;
 heartbeat=Date.now();
 if(d.t==='pong')return;
 if(d.t==='hostPause'||d.t==='rejoin'){lost(true);return}
 clearTimeout(handshakeTimer);
 if(d.t==='identity'){
  if(gameId&&gameId!==d.gameId){token='';pending=null;clearLocal('seat.'+room)}
  gameId=d.gameId;send(c,{t:'hello',token});return
 }
 if(d.t==='ended'){clearLocal('seat.'+room);home();message('De host heeft de kamer gesloten.');return}
 joining=false;retry=0;clearTimeout(connectTimer);
 if(d.t==='assigned'){me=d.id;token=d.token;clientSave();if(!last)tone([440,660]);return}
 if(d.t==='released'){token='';pending=null;clearLocal('seat.'+room);me=-1;return}
 if(d.t==='taken'){manual('Je poppetje zit al op een ander tabblad.');return}
 if(d.t==='roster'){
 if(d.protocol==null){manual('Deze kamer draait nog op de oude versie. Start een nieuwe kamer op de bijgewerkte site.');return}
 last=d;me=-1;choose(d);return
 }
 if(d.t==='view'){
 if(d.ready==null){manual('De host gebruikt een oude versie. Open een nieuwe kamer met de bijgewerkte quiz.');return}
 acknowledge(d);
 if(d.result?.done&&d.result.k!==null&&!last?.result?.done)tone(right(d.result,d.pick)?[440,660,880]:[250,175]);
 const same=last?.phase==='ask'&&d.phase==='ask'&&last.rev===d.rev&&last.ready===d.ready&&!!$('#pickStatus');
 const until=d.left?Date.now()+d.left:0;
 clientUntil=same&&d.closing&&last.closing&&clientUntil?Math.min(clientUntil,until):until;
 last=d;
 if(same){
  markChoice(pending?.i??d.pick,pickMessage(d));$('#waiting').innerHTML=pendingList(d);
  const el=$('#clock');el.hidden=!d.secs;el.classList.toggle('countdown',!!d.closing);
  $('.meter').style.visibility=d.secs?'visible':'hidden';
  stage.querySelectorAll('.answer').forEach(b=>b.disabled=d.locked);tick()
 }else render(d)
 }
 });
 c.on('close',()=>{if(peer===p)lost()});c.on('error',()=>{if(peer===p)lost()})
 })
}
function lost(resumeRelay=false){
 if(role!=='player')return;
 clearTimeout(connectTimer);clearTimeout(reTimer);joining=false;
 const p=peer;peer=null;link=null;p?.destroy();
 if(invitation&&!p?.isRelay){
  tryRelay=true;
  const note=$('#connecting');if(note)note.textContent='Overschakelen naar de 5G-route…';
  reTimer=setTimeout(dial,60);return
 }
 tryRelay=resumeRelay&&!!invitation;
 if(token||last||gameId||retry<1){
 retry++;
 if(retry===1||!$('#rejoining'))page(`<div class="stack" id="rejoining">${tag('Kamer '+room)}${actor(last?.list?.find(p=>p.id===me)||roster[0])}<h2 class="light">Even geduld…</h2><p class="light">We zoeken de host. Je doet vanzelf weer mee zodra de kamer terug is.</p>${btn('retry','Nu verbinden','small')}</div>`);
 reTimer=setTimeout(dial,Math.min(6500,750*Math.pow(1.6,Math.min(5,retry-1)))+rand(450));return
 }
 page(`<div class="box panel stack"><h2>Kamer ${esc(room)}</h2><p>Geen contact met de host. Controleer of de kamer open is. Gebruik op 5G de nieuwe QR-code of de gekopieerde speellink.</p>${btn('retry','Opnieuw verbinden','primary')}${btn('join','Andere code')}</div>`)
}
function choose(v){
 if(v.started){page(`<div class="box stack"><h2>Al begonnen</h2><p>De kamer gaat na dit potje weer open.</p>${btn('home','Terug')}</div>`);return}
 page(`${tag('Kamer <b>'+room+'</b>'+(link?.isRelay?' · via 5G-route':''))}<h2 class="light">Wie ben jij?</h2>
 <p class="light">Tik op je eigen poppetje.</p><div class="roster ${v.slots.length>=9?'portraitGrid':''}">${v.slots.map((p)=>`<button class="cast" style="--card:${paperFor(p)}" data-a="claim" data-id="${p.id}" ${p.busy?'disabled':''}>${badge(p)}<span class="type chosen">${esc(p.name)}</span>${p.busy?'<small>Bezet</small>':''}</button>`).join('')}</div>
 ${v.slots.every(p=>p.busy)?'<p class="light">Alle poppetjes zijn bezet. Vraag de host om er een toe te voegen.</p>':''}`);
 if(v.error)message(v.error)
}
function lineup(list,free=false){
 return `<div class="lineup">${list.map(p=>`<div class="member ${p.online?'':'off'}">${badge(p)}${tag(esc(p.name))}${p.online?'':free?btn('free','Vrijgeven','small',`data-id="${p.id}"`):'<small class="light">Offline</small>'}</div>`).join('')}</div>`
}
function lobby(v){
 const n=v.list.filter(p=>p.online).length;
 return `<div class="lobby"><div class="box stack">
 <h3>Scan en speel mee</h3><div class="qr" role="img" aria-label="QR-code voor kamer ${room}">${qrMarkup}</div>
 <p>Of vul de kamercode in op</p><div class="url">${esc(location.host+location.pathname)}</div>
 <div class="codeBig">${room.slice(0,3)} ${room.slice(3)}</div>
 ${btn('copy',icon('copy')+' Kopieer speellink','small')}
 <span id="routeState" class="note">${esc(relayState||'Extra verbinding starten…')}</span>
 ${relayHost?`<a class="testNet" target="_blank" rel="noopener noreferrer" href="${esc(roomLink.replace('#','&net=relay#'))}">Test de 5G-route</a>`:''}</div>
 <div class="stack">${tag(ready?'In de lobby':'Verbinding herstellen…')}
 <h2 class="light">${n?n+' speler'+(n===1?'':'s')+' klaar':'Wie doet er mee?'}</h2>
 ${v.list.length?lineup(v.list,true):`${actor(roster[0])}<p class="light">Scan de code en kies je eigen poppetje.</p>`}
 <div class="actions">${btn('roster',icon('edit')+' Spelers','small')}${btn('questions',questions.length+' vragen','small')}${btn('settings','Spelopties','small')}</div>
 <div class="actions">${importButton()}</div>
 <div class="actions">${btn('next',icon('play')+' Start de quiz','primary',n===v.list.length&&n&&ready?'':'disabled')}${!v.list.length?btn('test','Test solo','small'):''}</div></div></div>`
}

function quiz(v,mine){
 if(v.result)return revealScreen(v,mine);
 const canPick=mine&&!v.locked,count=v.list.filter(p=>p.answered).length;
 return `<div class="row">${tag('Vraag <b>'+(v.idx+1)+'</b> / '+v.total)}
 ${mine?tag(esc(mine.name)+' · '+mine.score+' pt'):tag(count+' / '+v.list.length+' geantwoord')}
 <span class="tag ${v.closing?'countdown':''}" id="clock" ${v.secs?'':'hidden'}></span></div>
 <div class="box speech question">${esc(v.question.q)}</div>
 <div class="meter" style="visibility:${v.secs?'visible':'hidden'}"><div id="bar"></div></div>
 <div class="answers ${v.question.a.length>4?'many':''} ${v.question.faces?'faceAnswers':''}">${v.question.a.map((a,i)=>{
 const marked=(pending?.i??v.pick)===i;
 return `<button data-a="answer" data-id="${i}" style="--swatch:var(--${['red','blue','yellow','purple'][i%4]})" aria-pressed="${marked}" class="answer ${marked?'selected':''}" ${canPick?'':'disabled'}><span class="type">${'ABCDEFGHIJK'[i]}</span>${v.question.faces?badge({look:100+i,name:a}):''}<span>${esc(a)}</span></button>`
 }).join('')}</div>
 ${mine?`<p class="light" id="pickStatus">${pickMessage(v)}</p>`:''}
 <div id="waiting">${pendingList(v)}</div>
 ${isHost()&&!v.closing?`<div class="row">${speak?btn('repeat',icon('sound')+' Herhaal','small'):''}${!v.waitAll?btn('next','Toon antwoord '+icon('next'),'primary'):role==='host'&&count<v.list.length?btn('forceAsk','Toch onthullen','small'):''}</div>`:''}`
}
function pickMessage(v){
 if(!v.ready)return 'Verbinding herstellen…';
 if(v.locked)return 'Antwoorden gesloten.';
 if(pending)return 'Je keuze wordt verzonden…';
 return v.pick>=0?'Je kunt je keuze nog wijzigen.':'Kies één antwoord.'
}
function render(v){
 const mine=v.list.find(p=>p.id===v.id);
 const demo=role==='demo'&&v.phase==='intro'?tag('Testspel · Jij bent <b>'+esc(mine.name)+'</b>'):'';
 let out;
 if(v.phase==='lobby'){
 out=isHost()?lobby(v):mine?`${tag('Kamer '+room)}${actor(mine)}<h2 class="light">Hoi ${esc(mine.name)}!</h2><p class="light">Je zit erin. Wacht tot de host begint.</p>${lineup(v.list)}${btn('release','Ander poppetje kiezen','small')}`:''
 }else if(v.phase==='intro')out=intro(v);
 else if(v.phase==='opening'||v.phase==='break')out=sceneScreen(v);
 else if(v.phase==='board'||v.phase==='final')out=rank(v);
 else out=quiz(v,mine);
 page(demo+(!v.ready?'<p class="tag">Verbinding herstellen…</p>':'')+out,v.phase==='lobby'?0:(v.round+1)%3,v);tick();
 if(onBoard(v.phase))runCounters();
 if(!v.ready)stage.querySelectorAll('button').forEach(b=>b.disabled=true)
}
function tick(){
 const clock=$('#clock');if(!clock||clock.hidden)return;
 const left=isHost()&&frozen!==null?frozen:Math.max(0,(isHost()?ends:clientUntil)-Date.now());
 const closingNow=isHost()?closing:last.closing;
 const n=Math.ceil(left/1000);let t=closingNow?(n?'Vast over '+n+'…':'Antwoorden vast!'):n?n+' sec':'Tijd om!';
 if(clock.textContent!==t)clock.textContent=t;
 $('#bar').style.transform='scaleX('+Math.min(1,left/((closingNow?3:isHost()?seconds:last.secs)*1000))+')';
 if(!left){document.querySelectorAll('.answer').forEach(e=>e.disabled=true);if($('#pickStatus'))$('#pickStatus').textContent='Antwoorden gesloten.'}
}
setInterval(tick,80);
setInterval(()=>{if(role==='host'&&owner&&(ends||showDue)&&Date.now()-lastTick>=800)remember()},1000);

function settings(){
 modal('Spelopties',`<form id="options">
 <label class="narrow"><input type="checkbox" name="wait" ${waitAll?'checked':''}>Wacht op iedereen</label>
 <p class="note">Zonder tijdslimiet. Na de laatste stem heb je nog drie seconden om te wijzigen. Daarna zie je elk antwoord om de beurt. De host kan eerder onthullen.</p>
 <label id="timeField" ${waitAll?'hidden':''}>Tijd per vraag<select name="time">${[15,25,40,60,0].map(n=>`<option value="${n}" ${seconds===n?'selected':''}>${n?n+' seconden':'Handmatig'}</option>`).join('')}</select></label>
 <div class="optionGrid"><label>Per antwoord<select name="slides">${[2,3,5,0].map(n=>`<option value="${n}" ${slideSeconds===n?'selected':''}>${n?n+' seconden':'Handmatig'}</option>`).join('')}</select></label>
 <label>Per fout antwoord<select name="sips">${[0,1,2,3,4,5].map(n=>`<option value="${n}" ${(sips?sipCount:0)===n?'selected':''}>${n===0?'Slokken uit':n===1?'1 slok':n+' slokken'}</option>`).join('')}</select></label></div>
 ${voiceFields()}
 <div class="actions"><button class="btn primary">Opslaan</button></div></form>`)
}
function rosterEditor(){
 modal('Wie spelen mee?',`<p>Tik op een poppetje om het aan te passen. Kies bij een partner achter welke OG de aanhangwagen rijdt.</p>
 <form id="people">${slotDraft.map((p,i)=>`<div class="editrow"><button type="button" aria-label="Poppetje ${i+1} aanpassen" data-a="look" data-id="${i}">${badge(p)}</button><input aria-label="Naam ${i+1}" required maxlength="16" name="person" value="${esc(p.name)}">
 <select aria-label="Aanhang van, speler ${i+1}" name="behind"><option value="">OG</option>${slotDraft.map((other,j)=>i===j?'':`<option value="${j}" ${p.behind===j?'selected':''}>Aanhang van ${esc(other.name)||('speler '+(j+1))}</option>`).join('')}</select>${!players[i]?.token&&i>=lastOccupied()+1&&slotDraft.length>1?sq('removePerson','cross','Verwijder speler').replace('data-a=',`data-id="${i}" data-a=`):''}</div>`).join('')}
 <p id="error" class="warn" role="alert"></p><div class="actions">${slotDraft.length<24?btn('addPerson',icon('plus')+' Speler','small'):''}<button class="btn primary">Opslaan</button></div></form>`)
}
function lastOccupied(){return players.reduce((k,p,i)=>p.token?i:k,-1)}
function readDraft(){
 dlg.querySelectorAll('input[name=person]').forEach((input,i)=>slotDraft[i].name=input.value.trim());
 dlg.querySelectorAll('select[name=behind]').forEach((el,i)=>slotDraft[i].behind=el.value===''?null:Number(el.value))
}
document.addEventListener('change',e=>{
 if(e.target.name==='wait')$('#timeField').hidden=e.target.checked;
 if(e.target.name==='person'){
  readDraft();dlg.querySelectorAll('select[name=behind] option:not([value=""])').forEach(o=>o.textContent='Aanhang van '+slotDraft[o.value].name)
 }
});
function styleEditor(){
 const p=slotDraft[slotEdit];
 modal('Kies een poppetje',`<div class="stack"><h3>${esc(p.name)}</h3>
 <div class="faceChoices">${activeNames.map(name=>{const i=portraitNames.indexOf(name);return `<button type="button" aria-label="${name}" title="${name}" style="--card:${castColors[i]}" aria-pressed="${p.look===100+i}" data-a="face" data-id="${i}">${badge({look:100+i})}</button>`}).join('')}</div>
 ${portraitOf(p)?btn('lookNext','Eigen monster maken','small'):`${actor(p)}<div class="row">${btn('color','Andere vorm','small')}${btn('lookNext','Ander gezicht','small')}</div>`}
 ${btn('rosterBack','Klaar','primary')}</div>`)
}
function saveRoster(){
 readDraft();
 if(slotDraft.some(p=>!p.name)||new Set(slotDraft.map(p=>p.name.toLowerCase())).size!==slotDraft.length){$('#error').textContent='Geef elk poppetje een eigen naam.';return}
 if(players.some((p,i)=>p.token&&slotDraft[i]?.original!==i)){$('#error').textContent='Er heeft net iemand gekozen. Open Spelers opnieuw.';return}
 const tails=slotDraft.filter(p=>p.behind!=null);
 if(tails.some(p=>!slotDraft[p.behind]||slotDraft[p.behind].behind!=null)||new Set(tails.map(p=>p.behind)).size!==tails.length){
  $('#error').textContent='Kies per partner één andere OG. Er past één aanhangwagen achter elke OG.';return
 }
 roster=slotDraft.map(({name,color,look,behind})=>({name,color,look,behind}));
 players=roster.map((p,id)=>({...{token:'',online:false,score:0,totalSips:0,pick:-1,delta:0,conn:null},...players[id],...p,id}));
 seq++;dlg.close();update()
}
function questionsEditor(){
 modal('Quizvragen',`<p>${esc(quizTitle(templateName))}. Aanpassingen blijven bewaard bij deze kamer op dit apparaat.</p>
 <div class="actions">${btn('newQ',icon('plus')+' Eigen vraag','primary small')}${btn('resetQ','Standaardset terug','small')}${importButton()}</div>
 <ol>${questions.map((q,i)=>`<li><button type="button" style="text-align:left;padding:9px" data-a="editQ" data-id="${i}">${icon('edit')} ${q.k===null?'Nog open · ':''}${esc(q.q)}</button></li>`).join('')}</ol>
 <div class="actions">${btn('close','Klaar','primary')}</div>`)
}
function questionEditor(i){
 editIndex=i;questionDraft=questions[i]||{q:'',a:['','','',''],k:0,s:null,j:''};
 const q=questionDraft;
 modal('Vraag '+(i+1),`<form id="questionEdit"><label>De vraag<textarea name="q" rows="2" required maxlength="320">${esc(q.q)}</textarea></label>
 <p>Vink elk goed antwoord aan. Spelers kiezen één optie. Laat alles leeg om zonder punten en slokken te spelen.</p>
 ${q.a.map((a,n)=>`<label class="narrow"><input type="checkbox" name="k" value="${n}" ${right(q,n)?'checked':''}>${'ABCDEFGHIJK'[n]}<input name="a" maxlength="180" required value="${esc(a)}"></label>`).join('')}
 <label>Grap of uitleg na het antwoord<input name="j" maxlength="320" value="${esc(q.j)}"></label>
 <label>Bij een fout antwoord<select name="s"><option value="">Zoals in spelopties</option>${['Geen slok','1 slok','2 slokken','3 slokken','4 slokken','5 slokken'].map((t,n)=>`<option value="${n}" ${q.s===n?'selected':''}>${t}</option>`).join('')}</select></label>
 <p id="error" class="warn" role="alert"></p>
 <div class="actions">${questions[i]&&questions.length>1?btn('deleteQ','Verwijderen','small danger'):''}${btn('questions','Annuleren','small')}<button class="btn primary">Opslaan</button></div></form>`)
}
function confirmAction(title,text,a,yes){
 modal(title,`<p>${text}</p><div class="actions">${btn('close','Annuleren')}${btn(a,yes,'primary')}</div>`)
}
function leave(){
 if(role==='host'&&owner)modal('Even stoppen?',`<p>Kamer ${room} staat op ${position({phase,idx,questions})}. Na een pauze kun je hier met dezelfde browser verder.</p><div class="actions">${btn('pause','Bewaar en pauzeer','primary')}${btn('confirmEnd','Spel beëindigen','small danger')}${btn('close','Terug','small')}</div>`);
 else if(role==='player'&&me!==-1)confirmAction('Uit het spel?','In de lobby komt je plek weer vrij. Tijdens de quiz kun je met dezelfde telefoon en code terugkomen.','exit','Verlaten');
 else home()
}
document.addEventListener('submit',e=>{
 e.preventDefault();const f=new FormData(e.target);
 if(e.target.id==='enter'){const s=$('#code').value.trim();if(/^[0-9]{6}$/.test(s))join(s);return}
 if(!isHost()||phase!=='lobby')return;
 if(e.target.id==='options'){
 quiet();seconds=Number(f.get('time'));waitAll=f.has('wait');slideSeconds=Number(f.get('slides'));
 sipCount=Number(f.get('sips'));sips=sipCount>0;
 speak=f.has('speak');if(speak)sound=true;voiceId=f.get('voice')||'';pace=Number(f.get('pace'))||1;dlg.close();update()
 }
 if(e.target.id==='people')saveRoster();
 if(e.target.id==='questionEdit'){
 const q=f.get('q').trim(),a=f.getAll('a').map(t=>t.trim());
 if(!q||a.includes('')||new Set(a.map(t=>t.toLowerCase())).size!==a.length){$('#error').textContent='Vul de vraag in en geef verschillende antwoorden.';return}
 const good=f.getAll('k').map(Number);
 questions[editIndex]={...questionDraft,q,a,k:good[0]??null,all:good.length===a.length,also:good.slice(1),s:f.get('s')===''?null:Number(f.get('s')),j:f.get('j').trim(),spoken:questionDraft.q===q?questionDraft.spoken:''};update();questionsEditor()
 }
});
document.addEventListener('input',e=>{if(e.target.id==='code')e.target.value=e.target.value.replace(/[^0-9]/g,'').slice(0,6)});
document.addEventListener('click',async e=>{
 const el=e.target.closest('button[data-a]');if(!el||el.disabled)return;
 const a=el.dataset.a,i=Number(el.dataset.id);
 if(a!=='sound'&&a!=='next')tone([440]);
 switch(a){
 case 'close':if($('#options'))quiet();dlg.close();break;
 case 'help':rules();break;
 case 'back':leave();break;
 case 'home':home();break;
 case 'exit':if(last?.phase==='lobby')send(link,{t:'release'});home();break;
 case 'sound':sound=!sound;if(!sound){quiet();const video=$('#projector video');if(video)video.muted=true}else tone();controls();preserve();break;
 case 'full':try{
 if(document.fullscreenElement||document.webkitFullscreenElement)await (document.exitFullscreen||document.webkitExitFullscreen).call(document);
 else{const root=document.documentElement;await (root.requestFullscreen||root.webkitRequestFullscreen).call(root)}
 }catch{message('Volledig scherm is niet beschikbaar.')}break;
 case 'join':manual();$('#code')?.focus();break;
 case 'retry':retry=0;joining=false;dial();break;
 case 'host':if(dlg.open)dlg.close();openHost();break;
 case 'presentation':deckDialog();break;
 case 'coverBack':home();break;
 case 'browse':$('#deckFile').click();break;
 case 'zoom':zoomPhoto();break;
 case 'nextPhoto':nextPhoto();break;
 case 'videoSound':videoSound();break;
 case 'testMedia':mediaTest();break;
 case 'retryPack':loadPrivateShow();break;
 case 'newHost':host();break;
 case 'resume':resume(String(i));break;
 case 'discard':confirmAction('Kamer '+i+' wissen?','De opgeslagen vragen, antwoorden en scores van deze kamer vervallen.','discardOK','Wissen');dlg.querySelector('[data-a="discardOK"]').dataset.id=i;break;
 case 'discardOK':clearLocal(keyFor(String(i)));home();break;
 case 'pause':pauseRoom();break;
 case 'confirmEnd':confirmAction('Kamer sluiten?','De spelers worden losgekoppeld. De opgeslagen stand en eigen vragen van deze kamer vervallen.','end','Spel beëindigen');break;
 case 'end':endRoom();break;
 case 'retryHost':if(!peer)bindHost();break;
 case 'preview':{
 const f=new FormData($('#options'));
 say('O jee, we zijn de aanhang vergeten! Zijn jullie klaar voor de eerste vraag?',true,f.get('voice'),Number(f.get('pace')));break
 }
 case 'repeat':say(questions[idx].spoken||questions[idx].q);break;
 case 'forceAsk':confirmAction('Nu al onthullen?','Wie nog niet heeft geantwoord, krijgt geen punten voor deze vraag.','forceReveal','Toch onthullen');break;
 case 'forceReveal':dlg.close();if(phase==='ask')next(true);break;
 case 'slide':advanceSlide();break;
 case 'priorPlayer':if(onBoard(phase))previousPlayer();break;
 case 'againBoard':if(onBoard(phase))moveBoard(0);break;
 case 'skipBoard':if(onBoard(phase))advanceSlide(true);break;
 case 'finishReveal':advanceSlide(true);break;
 case 'hold':
  if(onBoard(phase))toggleBoardPause();
  else if(phase==='reveal'){stopShow();showPaused=!showPaused;update()}
  break;
 case 'test':if(!live().length)confirmAction('Testquiz starten?','Je speelt tegen de andere poppetjes. Na de test open je een nieuwe kamer met een andere code.','demo','Test starten');break;
 case 'demo':checkBeforePlay(role==='home'?defaultQuestions():questions,()=>host(true));break;
 case 'copy':try{await navigator.clipboard.writeText(roomLink);message('Speellink gekopieerd.')}catch{modal('Speellink',`<input readonly value="${esc(roomLink)}">`);dlg.querySelector('input').select()}break;
 case 'claim':if(link?.open){el.disabled=true;send(link,{t:'claim',id:i,rev:last.rev})}else lost();break;
 case 'release':send(link,{t:'release'});break;
 case 'free':if(phase==='lobby'&&players[i]&&!players[i].online){players[i].token='';update()}break;
 case 'settings':settings();break;
 case 'roster':slotDraft=roster.map((p,original)=>({...p,original}));rosterEditor();break;
 case 'look':readDraft();slotEdit=i;styleEditor();break;
 case 'face':if(activeNames.includes(portraitNames[i]))slotDraft[slotEdit].look=100+i;styleEditor();break;
 case 'lookNext':slotDraft[slotEdit].look=portraitOf(slotDraft[slotEdit])?0:(slotDraft[slotEdit].look+1)%8;styleEditor();break;
 case 'color':slotDraft[slotEdit].color=(slotDraft[slotEdit].color+1)%8;styleEditor();break;
 case 'rosterBack':rosterEditor();break;
 case 'addPerson':readDraft();slotDraft.push({name:'',color:slotDraft.length%8,look:(slotDraft.length+1)%8});rosterEditor();dlg.querySelectorAll('input[name=person]')[slotDraft.length-1].focus();break;
 case 'removePerson':readDraft();if(!players[i]?.token&&i>lastOccupied()){
  slotDraft.splice(i,1);slotDraft.forEach(p=>{if(p.behind===i)p.behind=null;else if(p.behind>i)p.behind--})
 }rosterEditor();break;
 case 'questions':questionsEditor();break;
 case 'editQ':questionEditor(i);break;
 case 'newQ':questionEditor(questions.length);break;
 case 'resetQ':confirmAction('Standaardset terug?','Je eigen vragen worden vervangen door de standaardvragen.','resetOK','Terugzetten');break;
 case 'resetOK':questions=defaultQuestions();templateName=savedDeck()?.name||quizTemplate.naam;update();questionsEditor();break;
 case 'deleteQ':confirmAction('Vraag verwijderen?',esc(questions[editIndex].q),'deleteOK','Verwijderen');break;
 case 'deleteOK':questions.splice(editIndex,1);update();questionsEditor();break;
 case 'answer':if(role==='demo')answer(players[me],i);else if(role==='player')trackAnswer(i);break;
 case 'next':next();break
 }
});

function wake(){
 if(document.hidden)return;
 if(role==='player'&&!joining){
  if(!link?.open)dial();else send(link,{t:'ping'})
 }
 if(role==='host'){
  if(!peer&&reopen){const saved=readRoom(room);if(saved)resume(room);else home()}
  else if(peer?.disconnected&&!peer.destroyed)try{peer.reconnect()}catch{}
 }
}
setInterval(()=>{
 const now=Date.now();
 if(role==='host'&&owner){
  for(const [conn] of connections){
   if(now-conn.seenAt>30000){depart(conn);conn.close()}
  }
 }
 if(role==='player'&&link?.open&&!joining){
  if(now-heartbeat>10000&&!document.hidden)lost();
  else send(link,{t:'ping'})
 }
},3000);
document.addEventListener('visibilitychange',wake);window.addEventListener('online',wake);
window.addEventListener('pageshow',e=>{if(e.persisted)wake()});
$('#deckFile').addEventListener('change',e=>{const file=e.target.files[0];e.target.value='';importDeck(file)});
decorate();
window.addEventListener('hashchange',()=>{
 if(location.hash.startsWith('#host=')&&role==='home')loadPrivateShow()
});
const invited=location.hash.match(/^#([0-9]{6})(?:[.]([0-9a-f]{64}))?$/);
if(location.hash.startsWith('#host='))loadPrivateShow();
else if(invited)join(invited[1],invited[2]);
else if(history.state?.dlrHost&&readRoom(history.state.dlrHost))resume(history.state.dlrHost);
else if(history.state?.dlrCover&&history.state.dlrCover===savedDeck()?.id)privateCover(savedDeck(),true);
else home();
