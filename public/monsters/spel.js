'use strict';
const $=s=>document.querySelector(s), stage=$('#stage'), dlg=$('#dlg');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn=(a,t,cl='',extra='')=>`<button type="button" class="btn ${cl}" data-a="${a}" ${extra}>${t}</button>`;
const sq=(a,i,t)=>`<button type="button" class="square" data-a="${a}" title="${t}" aria-label="${t}">${icon(i)}</button>`;
const tag=t=>`<div class="tag">${t}</div>`;
const actor=p=>`<div class="actor">${badge(p)}</div>`;
const rosterDefault=()=>testNames.map((name,i)=>({name,color:i,look:i}));
let roster=rosterDefault(),questions=defaultQuestions(),seconds=25,speak=false,sips=true,sound=true;
let role='home',peer=null,link=null,room='',connections=new Map(),players=[],phase='lobby',idx=0,ends=0,seq=0;
let me=-1,last=null,clientUntil=0,joining=false,retry=0,reTimer,connectTimer,toastTimer,ready=false,hostTry=0;
let ac,slotDraft,questionDraft,slotEdit,editIndex,token='',reopen=false,roomLink='',qrMarkup='';
const isHost=()=>role==='host'||role==='demo';
const live=()=>players.filter(p=>p.token);
const rand=n=>crypto.getRandomValues(new Uint32Array(1))[0]%n;
const key=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
const peerName=code=>'dlr-nye26-'+code;
const storage=(k,fallback)=>{try{return sessionStorage.getItem('dlr26.'+k)||fallback}catch{return fallback}};
function save(k,v){try{sessionStorage.setItem('dlr26.'+k,v)}catch{}}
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
function quiet(){if('speechSynthesis' in window)window.speechSynthesis.cancel()}
function say(t){quiet();if(speak&&sound&&window.speechSynthesis){const u=new SpeechSynthesisUtterance(t);u.lang='nl-NL';u.rate=.98;window.speechSynthesis.speak(u)}}
function modal(title,content){
 dlg.innerHTML=sq('close','cross','Sluiten')+`<h2 id="modalHeading">${title}</h2>`+content;
 if(!dlg.open)dlg.showModal();dlg.scrollTop=0
}
function controls(){
 $('#nav').innerHTML=role==='home'?'':sq('back','back',isHost()?'Spel verlaten':'Terug');
 $('#controls').innerHTML=sq('sound',sound?'sound':'silent',sound?'Geluid uit':'Geluid aan')+((document.fullscreenEnabled||document.webkitFullscreenEnabled)?sq('full','full','Volledig scherm'):'')
}
function page(content,theme=0){
 document.body.className=role==='home'?'home':'';document.body.dataset.theme=theme;
 controls();stage.innerHTML=content;
}
function reset(){
 role='home';clearTimeout(reTimer);clearTimeout(connectTimer);quiet();
 let old=peer;peer=null;link=null;connections.clear();if(old)old.destroy();
 players=[];phase='lobby';idx=0;ends=0;me=-1;retry=0;last=null;joining=false;room='';token='';ready=false;reopen=false;hostTry=0;
 if(dlg.open)dlg.close();message('');
 if(location.hash)try{history.replaceState(null,'',location.pathname+location.search)}catch{}
}
function home(){
 reset();page(titleArt()+`<div class="doors">
 <button class="choice" data-a="join">${device(true)}<span><span class="type">Meespelen</span><small>Op je telefoon</small></span></button>
 <button class="choice" data-a="host">${device(false)}<span><span class="type">Quiz hosten</span><small>Op het grote scherm</small></span></button></div>
 <button class="rules" data-a="help">${icon('help')} <span>Spelregels</span></button>`)
}
function rules(){
 modal('Zo speel je mee',`<p>Open <b>Quiz hosten</b> op de laptop en sluit die aan op de tv. Pas in de lobby de namen en vragen aan.</p>
 <p>Scan de QR-code met je telefoon of kies <b>Meespelen</b> en vul de zes cijfers in. Tik op je eigen monster. Eén telefoon per speler.</p>
 <p>De host start de ronde. Tik bij elke vraag één antwoord aan. Goed is 100 punten. Bij een fout antwoord of geen antwoord geeft het spel aan hoeveel slokken. Je kunt dit uitzetten. Water telt ook.</p>
 <p>Na elke vier vragen zie je de stand. De hoogste score wint. Bij gelijke scores deel je de plek.</p>
 <p class="note">De laptop bewaart de scores zolang het tabblad openstaat. PeerJS helpt de apparaten verbinding maken. Bewaar de QR-code binnen je groep.</p>
 <div class="actions">${btn('demo','Test in je eentje','primary')}${btn('close','Duidelijk')}</div>`)
}
function manual(error=''){
 reset();role='manual';page(`<form id="enter" class="box panel stack speech"><h2>Meespelen</h2><label for="code">Vul de kamercode op het scherm in.</label>
 <input id="code" class="code" aria-label="Kamercode" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" placeholder="000000" autocomplete="off" required>
 ${error?`<p role="alert" class="warn">${esc(error)}</p>`:''}
 <button class="btn primary">Kies je monster ${icon('next')}</button></form>`)
}
function setupPlayers(){players=roster.map((p,id)=>({...p,id,token:'',online:false,score:0,pick:-1,delta:0,conn:null}))}
function host(demo=false){
 reset();role=demo?'demo':'host';setupPlayers();
 if(demo){
 players.slice(0,4).forEach((p,i)=>{p.token='test'+i;p.online=true});me=0;ready=true;phase='intro';return update()
 }
 room=String(100000+rand(900000));bindHost()
}
function bindHost(){
 const saved=phase!=='lobby'||live().length>0;
 if(!saved)page(`<h2 class="light">Kamer openen…</h2>${actor(roster[1])}${btn('demo','Eerst even testen')}`);
 let p;try{p=peer=new Peer(peerName(room),{secure:true,debug:0})}catch{return hostFailure()}
 clearTimeout(connectTimer);
 connectTimer=setTimeout(()=>{if(peer===p&&!p.open)hostFailure()},14000);
 p.on('open',()=>{
 if(p!==peer)return;
 clearTimeout(connectTimer);ready=true;hostTry=0;
 roomLink=location.href.split(/[?#]/)[0]+'#'+room;
 const qr=qrcode(0,'M');qr.addData(roomLink);qr.make();qrMarkup=qr.createSvgTag(5,20);
 update()
 });
 p.on('connection',c=>{
 if(p!==peer){c.close();return}
 c.on('error',()=>depart(c));c.on('close',()=>depart(c));
 c.on('open',()=>{
 if(peer!==p||connections.size>=40){c.close();return}
 connections.set(c,-1);
 });
 c.on('data',d=>{if(p===peer&&connections.has(c))inbox(c,d)});
 });
 p.on('disconnected',()=>{
 if(p!==peer)return;
 ready=false;update();message('Kamer opnieuw verbinden…');
 clearTimeout(reTimer);reTimer=setTimeout(()=>{if(peer===p&&p.disconnected&&!p.destroyed){try{p.reconnect()}catch{hostFailure()}}},1600)
 });
 p.on('error',e=>{
 if(p!==peer)return;
 if(e.type==='unavailable-id'&&!saved&&hostTry++<3){
 peer=null;p.destroy();room=String(100000+rand(900000));bindHost();return
 }
 if(['peer-unavailable','webrtc','connection-closed'].includes(e.type))return;
 if(p.destroyed||!p.open&&!saved)hostFailure()
 })
}
function hostFailure(){
 if(role!=='host')return;
 ready=false;clearTimeout(connectTimer);clearTimeout(reTimer);
 if(live().length||phase!=='lobby'){message('De kamer is tijdelijk niet bereikbaar. Controleer je internet.');return}
 let p=peer;peer=null;p?.destroy();
 page(`<div class="box panel stack"><h2>Geen verbinding</h2><p>Het openen van de kamer lukt niet. Controleer je internet of probeer een ander netwerk.</p>
 ${btn('host','Opnieuw proberen','primary')}${btn('demo','Speel een testquiz')}</div>`)
}
function send(c,data){if(c?.open)try{c.send(data)}catch{}}
function depart(c){
 const p=players[connections.get(c)];connections.delete(c);
 if(p&&p.conn===c){p.online=false;p.conn=null;update()}
}
function inbox(c,d){
 if(!d||typeof d!=='object')return;
 const id=connections.get(c);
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
 if(d.t==='answer'&&d.rev===seq)answer(p,d.i)
}
function assign(c,p){
 if(p.conn&&p.conn!==c){const old=p.conn;connections.delete(old);send(old,{t:'taken'});setTimeout(()=>old.close(),180)}
 connections.set(c,p.id);p.conn=c;p.online=true;
 send(c,{t:'assigned',id:p.id,token:p.token});update()
}
function offer(c,error=''){
 send(c,{t:'roster',rev:seq,error,started:phase!=='lobby',slots:players.map(({name,color,look,id,token})=>({name,color,look,id,busy:!!token}))})
}
function view(id){
 const q=questions[idx],p=players[id],reveal=phase==='reveal',asking=phase==='ask';
 const list=live().map(({name,color,look,id,online,score,pick,delta})=>({name,color,look,id,online,score,answered:pick>=0,delta:reveal?delta:0}));
 return {t:'view',rev:seq,phase,idx,total:questions.length,list,id,round:Math.floor(idx/4),secs:seconds,
 left:asking&&ends?Math.max(0,ends-Date.now()):0,
 pick:p?.pick??-1,locked:!asking||!!ends&&Date.now()>=ends,
 question:asking||reveal?{q:q.q,a:q.a}:null,
 result:reveal?{k:q.k,j:q.j,s:sips?q.s:0,counts:q.a.map((_,i)=>live().filter(x=>x.pick===i).length)}:null}
}
function update(){
 if(!isHost())return;
 for(const [conn,id] of connections){if(id===-1)offer(conn);else send(conn,view(id))}
 render(view(me))
}
function startGame(){
 if(role==='host'&&!players.some(p=>p.online))return;
 for(const p of players){p.pick=-1;p.score=0;p.delta=0;if(!p.online&&phase==='lobby')p.token=''}
 idx=0;phase='intro';seq++;ends=0;tone([330,494,660,880]);update()
}
function next(){
 if(!isHost())return;
 quiet();
 if(phase==='lobby')return startGame();
 if(phase==='intro'||phase==='reveal'&&(idx+1)%4!==0&&idx+1<questions.length){
 if(phase==='reveal')idx++;
 phase='ask';seq++;players.forEach(p=>{p.pick=-1;p.delta=0});
 ends=seconds?Date.now()+seconds*1000:0;
 if(role==='demo')live().slice(1).forEach(p=>p.pick=rand(4));
 say(questions[idx].q);update();return
 }
 if(phase==='ask'){
 phase='reveal';ends=0;seq++;
 for(const p of live()){p.delta=p.pick===questions[idx].k?100:0;p.score+=p.delta}
 tone([392,523,659]);update();return
 }
 if(phase==='reveal'){
 phase=idx===questions.length-1?'final':'board';seq++;tone([330,440,554,660,880]);update();return
 }
 if(phase==='board'){idx++;seq++;phase='intro';update();return}
 if(phase==='final'){if(role==='demo')return home();phase='lobby';idx=0;seq++;players.forEach(p=>{p.score=0;p.pick=-1});update()}
}
function answer(p,i){
 if(phase!=='ask'||p.pick>=0||!Number.isInteger(i)||i<0||i>3||ends&&Date.now()>=ends)return;
 p.pick=i;update()
}

function join(code){
 reset();role='player';room=code;token=storage(code,'');
 try{history.replaceState(null,'','#'+room)}catch{}
 dial()
}
function dial(){
 if(role!=='player'||joining)return;
 joining=true;clearTimeout(reTimer);clearTimeout(connectTimer);
 let old=peer;peer=null;link=null;old?.destroy();
 if(!last||retry>0)page(`<h2 class="light">${retry?'Opnieuw verbinden…':'Even verbinden…'}</h2>${actor(roster[3])}${tag('Kamer '+room)}`);
 let p;try{p=peer=new Peer({secure:true,debug:0})}catch{return lost()}
 connectTimer=setTimeout(()=>{if(peer===p&&joining)lost()},14000);
 p.on('error',()=>{if(peer===p&&!link?.open)lost()});
 p.on('open',()=>{
 if(p!==peer||link)return;
 const c=link=p.connect(peerName(room),{reliable:true,serialization:'json'});
 c.on('open',()=>send(c,{t:'hello',token}));
 c.on('data',d=>{
 if(peer!==p||!d||c!==link)return;
 joining=false;retry=0;clearTimeout(connectTimer);
 if(d.t==='assigned'){me=d.id;token=d.token;save(room,token);tone([440,660]);return}
 if(d.t==='released'){token='';save(room,'');me=-1;return}
 if(d.t==='taken'){manual('Je monster zit al op een ander tabblad.');return}
 if(d.t==='roster'){last=d;me=-1;choose(d);return}
 if(d.t==='view'){
 if(d.phase==='reveal'&&last?.phase!=='reveal')tone(d.pick===d.result.k?[440,660,880]:[250,175]);
 clientUntil=d.left?Date.now()+d.left:0;
 last=d;render(d)
 }
 });
 c.on('close',()=>{if(peer===p)lost()});c.on('error',()=>{if(peer===p)lost()})
 })
}
function lost(){
 if(role!=='player')return;
 clearTimeout(connectTimer);clearTimeout(reTimer);joining=false;
 const p=peer;peer=null;link=null;p?.destroy();
 if(token&&retry++<3){
 message('Je verbinding viel weg. Even geduld…');reTimer=setTimeout(dial,1100*retry);return
 }
 page(`<div class="box panel stack"><h2>Kamer ${esc(room)}</h2><p>Geen contact met de host. Controleer de code en probeer hetzelfde wifi-netwerk als de laptop.</p>${btn('retry','Opnieuw verbinden','primary')}${btn('join','Andere code')}</div>`)
}
function choose(v){
 if(v.started){page(`<div class="box stack"><h2>Al begonnen</h2><p>De kamer gaat na dit potje weer open.</p>${btn('home','Terug')}</div>`);return}
 page(`${tag('Kamer <b>'+room+'</b>')}<h2 class="light">Wie ben jij?</h2>
 <p class="light">Tik op je eigen monster.</p><div class="roster">${v.slots.map((p)=>`<button class="cast" data-a="claim" data-id="${p.id}" ${p.busy?'disabled':''}>${badge(p)}<span class="type chosen">${esc(p.name)}</span>${p.busy?'<small>Bezet</small>':''}</button>`).join('')}</div>
 ${v.slots.every(p=>p.busy)?'<p class="light">Alle monsters zijn bezet. Vraag de host om er een toe te voegen.</p>':''}`);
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
 ${btn('copy',icon('copy')+' Kopieer speellink','small')}</div>
 <div class="stack">${tag(ready?'In de lobby':'Verbinding herstellen…')}
 <h2 class="light">${n?n+' speler'+(n===1?'':'s')+' klaar':'Wie doet er mee?'}</h2>
 ${v.list.length?lineup(v.list,true):`${actor(roster[0])}<p class="light">Scan de code en kies je eigen monster.</p>`}
 <div class="actions">${btn('roster',icon('edit')+' Spelers','small')}${btn('questions',questions.length+' vragen','small')}${btn('settings','Spelopties','small')}</div>
 <div class="actions">${btn('next',icon('play')+' Start de quiz','primary',n?'':'disabled')}${!v.list.length?btn('test','Test solo','small'):''}</div></div></div>`
}
function intro(v){
 const [title,,a,,b]=stories[v.round%stories.length];
 const pair=[v.list[v.round*2%v.list.length],v.list[(v.round*2+1)%v.list.length]];
 if(pair[0]===pair[1])pair[1]={...rosterDefault()[(pair[0].look+1)%8],name:'De quizmaster'};
 return `${tag('Ronde '+(v.round+1)+' van '+Math.ceil(v.total/4))}<h2 class="light">${title}</h2><div class="scene">
 ${[a,b].map((t,i)=>`<div class="stack"><div class="box speech">${esc(t)}</div>${badge(pair[i])}${tag(esc(pair[i].name))}</div>`).join('')}</div>
 ${isHost()?btn('next','Naar de vragen '+icon('next'),'primary'):'<p class="light">Kijk naar het grote scherm.</p>'}`
}
function rank(v){
 const order=[...v.list].sort((a,b)=>b.score-a.score);let pos=0;
 const top=order.filter(p=>p.score===order[0].score);
 const finale=v.phase==='final';
 return `${tag(finale?'Eindstand':'Na ronde '+(v.round+1))}
 <h2 class="light">${finale?top.length>1?'Gedeelde winst!':esc(order[0].name)+' wint!':'Tussenstand'}</h2>
 <div class="ranking">${order.map((p,i)=>{
 if(!i||p.score!==order[i-1].score)pos=i+1;
 return `<div class="box score"><span class="type">${pos}.</span>${badge(p)}<span>${esc(p.name)}${v.id===p.id?' (jij)':''}</span><strong>${p.score} pt</strong></div>`
 }).join('')}</div>
 ${isHost()?btn('next',finale?(role==='demo'?'Terug naar start':'Terug naar lobby'):'Volgende ronde '+icon('next'),'primary'):''}`
}
function quiz(v,mine){
 const r=v.result,show=!!r,canPick=mine&&!show&&v.pick<0&&!v.locked;
 const good=r&&v.pick===r.k,count=v.list.filter(p=>p.answered).length;
 const word=n=>n===1?'1 slok':n+' slokken';
 const no=v.list.filter(p=>!p.delta);
 const penalty=!r?.s?'':mine?good?'':' · '+word(r.s):no.length?' · '+no.map(p=>esc(p.name)).join(', ')+', '+word(r.s):' · Iedereen goed!';
 const endRound=(v.idx+1)%4===0||v.idx===v.total-1;
 const ahead=show?(endRound?(v.idx===v.total-1?'Eindstand':'Tussenstand'):'Volgende vraag'):'Toon antwoord';
 return `<div class="row">${tag('Vraag <b>'+(v.idx+1)+'</b> / '+v.total)}
 ${mine?tag(esc(mine.name)+' · '+mine.score+' pt'):tag(count+' / '+v.list.length+' geantwoord')}
 ${!show&&v.secs?'<span class="tag" id="clock"></span>':''}</div>
 <div class="box speech question">${esc(v.question.q)}</div>
 ${!show&&v.secs?'<div class="meter"><div id="bar"></div></div>':''}
 <div class="answers">${v.question.a.map((a,i)=>{
 const marked=v.pick===i,cls=show?(r.k===i?'right':marked?'wrong':''):marked?'selected':'';
 return `<button data-a="answer" data-id="${i}" style="--swatch:var(--${['red','blue','yellow','purple'][i]})" class="answer ${cls}" ${canPick?'':'disabled'}><span class="type">${'ABCD'[i]}</span><span>${esc(a)}</span>${marked?'<small>Jij</small>':show&&!mine?`<small>${r.counts[i]} ×</small>`:''}${show&&r.k===i?icon('ok'):''}</button>`
 }).join('')}</div>
 ${show?`<div class="result">${mine?(good?'Goed! +100 punten':v.pick<0?'Te laat!':'Helaas!'):'Goed antwoord, '+'ABCD'[r.k]}${penalty}</div>${r.j?`<p class="light">${esc(r.j)}</p>`:''}`:
 mine?`<p class="light" id="pickStatus">${v.pick>=0?'Antwoord vastgelegd.':v.locked?'De tijd is om.':'Kies één antwoord.'}</p>`:''}
 ${isHost()?btn('next',ahead+' '+icon('next'),'primary'):''}`
}
function render(v){
 const mine=v.list.find(p=>p.id===v.id);
 const demo=role==='demo'?tag('Testspel · Jij bent <b>'+esc(mine.name)+'</b>'):'';
 let out;
 if(v.phase==='lobby'){
 out=isHost()?lobby(v):mine?`${tag('Kamer '+room)}${actor(mine)}<h2 class="light">Hoi ${esc(mine.name)}!</h2><p class="light">Je zit erin. Wacht tot de host begint.</p>${lineup(v.list)}${btn('release','Ander monster kiezen','small')}`:''
 }else if(v.phase==='intro')out=intro(v);
 else if(v.phase==='board'||v.phase==='final')out=rank(v);
 else out=quiz(v,mine);
 page(demo+out,v.phase==='lobby'?0:(v.round+1)%3);tick()
}
function tick(){
 const clock=$('#clock');if(!clock)return;
 const left=Math.max(0,(isHost()?ends:clientUntil)-Date.now());
 const n=Math.ceil(left/1000);let t=n?n+' sec':'Tijd om!';
 if(clock.textContent!==t)clock.textContent=t;
 $('#bar').style.transform='scaleX('+Math.min(1,left/((isHost()?seconds:last.secs)*1000))+')';
 if(!left){document.querySelectorAll('.answer').forEach(e=>e.disabled=true);if($('#pickStatus')&&(isHost()?players[me]?.pick:last?.pick)<0)$('#pickStatus').textContent='De tijd is om.'}
}
setInterval(tick,180);

function settings(){
 modal('Spelopties',`<form id="options"><label>Tijd per vraag<select name="time">${[15,25,40,60,0].map(n=>`<option value="${n}" ${seconds===n?'selected':''}>${n?n+' seconden':'Geen tijdslimiet'}</option>`).join('')}</select></label>
 <label class="narrow"><input type="checkbox" name="sips" ${sips?'checked':''}>Slokken tonen bij een fout antwoord</label>
 <label class="narrow"><input type="checkbox" name="speak" ${speak?'checked':''} ${window.speechSynthesis?'':'disabled'}>Vragen voorlezen op de laptop</label>
 <p class="note">De host klikt door naar het antwoord en de volgende vraag. De instellingen en je eigen vragen blijven in dit tabblad.</p>
 <div class="actions"><button class="btn primary">Opslaan</button></div></form>`)
}
function rosterEditor(){
 modal('Wie spelen mee?',`<p>Vul de namen in en tik op een monster om het aan te passen. Je kunt maximaal 24 spelers toevoegen.</p>
 <form id="people">${slotDraft.map((p,i)=>`<div class="editrow"><button type="button" aria-label="Monster ${i+1} aanpassen" data-a="look" data-id="${i}">${badge(p)}</button><input aria-label="Naam ${i+1}" required maxlength="16" name="person" value="${esc(p.name)}">${!players[i]?.token&&i>=lastOccupied()+1&&slotDraft.length>1?sq('removePerson','cross','Verwijder speler').replace('data-a=',`data-id="${i}" data-a=`):''}</div>`).join('')}
 <p id="error" class="warn" role="alert"></p><div class="actions">${slotDraft.length<24?btn('addPerson',icon('plus')+' Speler','small'):''}<button class="btn primary">Opslaan</button></div></form>`)
}
function lastOccupied(){return players.reduce((k,p,i)=>p.token?i:k,-1)}
function readDraft(){dlg.querySelectorAll('input[name=person]').forEach((input,i)=>slotDraft[i].name=input.value.trim())}
function styleEditor(){
 const p=slotDraft[slotEdit];
 modal('Maak je monster',`<div class="stack"><h3>${esc(p.name)}</h3>${actor(p)}<div class="row">${btn('color','Andere vorm','small')}${btn('lookNext','Ander gezicht','small')}</div>${btn('rosterBack','Klaar','primary')}</div>`)
}
function saveRoster(){
 readDraft();
 if(slotDraft.some(p=>!p.name)||new Set(slotDraft.map(p=>p.name.toLowerCase())).size!==slotDraft.length){$('#error').textContent='Geef elk monster een eigen naam.';return}
 if(players.some((p,i)=>p.token&&slotDraft[i]?.original!==i)){$('#error').textContent='Er heeft net iemand gekozen. Open Spelers opnieuw.';return}
 roster=slotDraft.map(({name,color,look})=>({name,color,look}));
 players=roster.map((p,id)=>({...{token:'',online:false,score:0,pick:-1,delta:0,conn:null},...players[id],...p,id}));
 seq++;dlg.close();update()
}
function questionsEditor(){
 modal('Quizvragen',`<p>De voorbeeldvragen kun je vervangen. Je eigen vragen blijven op dit apparaat totdat je het tabblad vernieuwt of sluit.</p>
 <div class="actions">${btn('newQ',icon('plus')+' Eigen vraag','primary small')}${btn('resetQ','Voorbeelden terug','small')}</div>
 <ol>${questions.map((q,i)=>`<li><button type="button" style="text-align:left;padding:9px" data-a="editQ" data-id="${i}">${icon('edit')} ${esc(q.q)}</button></li>`).join('')}</ol>
 <div class="actions">${btn('close','Klaar','primary')}</div>`)
}
function questionEditor(i){
 editIndex=i;questionDraft=questions[i]||{q:'',a:['','','',''],k:0,s:1,j:''};
 const q=questionDraft;
 modal('Vraag '+(i+1),`<form id="questionEdit"><label>De vraag<textarea name="q" rows="2" required maxlength="180">${esc(q.q)}</textarea></label>
 <p>Vink het juiste antwoord aan.</p>
 ${q.a.map((a,n)=>`<label class="narrow"><input type="radio" name="k" value="${n}" ${q.k===n?'checked':''}>${'ABCD'[n]}<input name="a" maxlength="80" required value="${esc(a)}"></label>`).join('')}
 <label>Grap of uitleg na het antwoord<input name="j" maxlength="154" value="${esc(q.j)}"></label>
 <label>Bij een fout antwoord<select name="s">${['Geen slok','1 slok','2 slokken'].map((t,n)=>`<option value="${n}" ${q.s===n?'selected':''}>${t}</option>`).join('')}</select></label>
 <p id="error" class="warn" role="alert"></p>
 <div class="actions">${questions[i]&&questions.length>1?btn('deleteQ','Verwijderen','small danger'):''}${btn('questions','Annuleren','small')}<button class="btn primary">Opslaan</button></div></form>`)
}
function confirmAction(title,text,a,yes){
 modal(title,`<p>${text}</p><div class="actions">${btn('close','Annuleren')}${btn(a,yes,'primary')}</div>`)
}
function leave(){
 if(role==='host'&&live().length)confirmAction('Kamer sluiten?','Iedereen verliest de verbinding en de scores vervallen.','home','Kamer sluiten');
 else if(role==='player'&&me!==-1)confirmAction('Uit het spel?','In de lobby komt je plek weer vrij. Tijdens de quiz kun je met dezelfde telefoon en code terugkomen.','exit','Verlaten');
 else home()
}
document.addEventListener('submit',e=>{
 e.preventDefault();const f=new FormData(e.target);
 if(e.target.id==='enter'){const s=$('#code').value.trim();if(/^[0-9]{6}$/.test(s))join(s);return}
 if(!isHost()||phase!=='lobby')return;
 if(e.target.id==='options'){seconds=Number(f.get('time'));sips=f.has('sips');speak=f.has('speak');if(speak)sound=true;dlg.close();update()}
 if(e.target.id==='people')saveRoster();
 if(e.target.id==='questionEdit'){
 const q=f.get('q').trim(),a=f.getAll('a').map(t=>t.trim());
 if(!q||a.includes('')||new Set(a.map(t=>t.toLowerCase())).size!==4){$('#error').textContent='Vul een vraag en vier verschillende antwoorden in.';return}
 questions[editIndex]={q,a,k:Number(f.get('k')),s:Number(f.get('s')),j:f.get('j').trim()};update();questionsEditor()
 }
});
document.addEventListener('input',e=>{if(e.target.id==='code')e.target.value=e.target.value.replace(/[^0-9]/g,'').slice(0,6)});
document.addEventListener('click',async e=>{
 const el=e.target.closest('button[data-a]');if(!el||el.disabled)return;
 const a=el.dataset.a,i=Number(el.dataset.id);
 if(a!=='sound'&&a!=='next')tone([440]);
 switch(a){
 case 'close':dlg.close();break;
 case 'help':rules();break;
 case 'back':leave();break;
 case 'home':home();break;
 case 'exit':if(last?.phase==='lobby')send(link,{t:'release'});home();break;
 case 'sound':sound=!sound;if(!sound)quiet();else tone();controls();break;
 case 'full':try{
 if(document.fullscreenElement||document.webkitFullscreenElement)await (document.exitFullscreen||document.webkitExitFullscreen).call(document);
 else{const root=document.documentElement;await (root.requestFullscreen||root.webkitRequestFullscreen).call(root)}
 }catch{message('Volledig scherm is niet beschikbaar.')}break;
 case 'join':manual();$('#code')?.focus();break;
 case 'retry':retry=0;dial();break;
 case 'host':host();break;
 case 'test':if(!live().length)confirmAction('Testquiz starten?','Je speelt tegen drie testspelers. Na de test open je een nieuwe kamer met een andere code.','demo','Test starten');break;
 case 'demo':host(true);break;
 case 'copy':try{await navigator.clipboard.writeText(roomLink);message('Speellink gekopieerd.')}catch{modal('Speellink',`<input readonly value="${esc(roomLink)}">`);dlg.querySelector('input').select()}break;
 case 'claim':if(link?.open){el.disabled=true;send(link,{t:'claim',id:i,rev:last.rev})}else lost();break;
 case 'release':send(link,{t:'release'});break;
 case 'free':if(phase==='lobby'&&players[i]&&!players[i].online){players[i].token='';update()}break;
 case 'settings':settings();break;
 case 'roster':slotDraft=roster.map((p,original)=>({...p,original}));rosterEditor();break;
 case 'look':readDraft();slotEdit=i;styleEditor();break;
 case 'lookNext':slotDraft[slotEdit].look=(slotDraft[slotEdit].look+1)%8;styleEditor();break;
 case 'color':slotDraft[slotEdit].color=(slotDraft[slotEdit].color+1)%8;styleEditor();break;
 case 'rosterBack':rosterEditor();break;
 case 'addPerson':readDraft();slotDraft.push({name:'',color:slotDraft.length%8,look:(slotDraft.length+1)%8});rosterEditor();dlg.querySelectorAll('input[name=person]')[slotDraft.length-1].focus();break;
 case 'removePerson':readDraft();if(!players[i]?.token&&i>lastOccupied())slotDraft.splice(i,1);rosterEditor();break;
 case 'questions':questionsEditor();break;
 case 'editQ':questionEditor(i);break;
 case 'newQ':questionEditor(questions.length);break;
 case 'resetQ':confirmAction('Voorbeelden terug?','Je eigen vragen worden vervangen door de twaalf voorbeeldvragen.','resetOK','Terugzetten');break;
 case 'resetOK':questions=defaultQuestions();update();questionsEditor();break;
 case 'deleteQ':confirmAction('Vraag verwijderen?',esc(questions[editIndex].q),'deleteOK','Verwijderen');break;
 case 'deleteOK':questions.splice(editIndex,1);update();questionsEditor();break;
 case 'answer':if(role==='demo')answer(players[me],i);else if(role==='player'&&link?.open){send(link,{t:'answer',i,rev:last.rev});stage.querySelectorAll('.answer').forEach(b=>b.disabled=true)}break;
 case 'next':next();break
 }
});
window.addEventListener('beforeunload',e=>{if(role==='host'&&live().length){e.preventDefault();e.returnValue=''}});
window.addEventListener('pagehide',()=>{if(role==='player'){peer?.destroy()}});
function wake(){
 if(document.hidden)return;
 if(role==='player'&&!joining&&!link?.open){retry=0;dial()}
 if(role==='host'&&peer?.disconnected&&!peer.destroyed)try{peer.reconnect()}catch{}
}
document.addEventListener('visibilitychange',wake);window.addEventListener('online',wake);
window.addEventListener('pageshow',e=>{if(e.persisted)wake()});
decorate();
if(/^#[0-9]{6}$/.test(location.hash))join(location.hash.slice(1));else home();
