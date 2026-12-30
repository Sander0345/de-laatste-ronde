'use strict';
// A single synchronous write commits all game data before a state is broadcast.
const prefix='dlr.monsters.2.';
let closing=false,owner=false,gameId='',saveError=false,waitAll=true,frozen=null,heartbeat=0,
 revealTask,hostRetryTask,lastTick=0,pending=null,templateName=quizTemplate.naam;
const keyFor=code=>'host.'+code;
function getLocal(k){
 for(const type of ['localStorage','sessionStorage']){
  try{const item=window[type].getItem(prefix+k);if(item)return JSON.parse(item)}catch{}
 }
 return null
}
function putLocal(k,value){
 const s=JSON.stringify(value);
 try{localStorage.setItem(prefix+k,s);return true}catch{}
 try{sessionStorage.setItem(prefix+k,s)}catch{}
 return false
}
function clearLocal(k){
 for(const t of ['localStorage','sessionStorage'])try{window[t].removeItem(prefix+k)}catch{}
}
function readRoom(code){
 if(!/^\d{6}$/.test(code))return null;
 const x=getLocal(keyFor(code));
 if(!x||x.room!==code||!x.gameId||!Array.isArray(x.players)||!x.players.length||x.players.length>24||
  !Array.isArray(x.questions)||!x.questions.length||!x.questions.every(validQuestion)||!x.questions[x.idx]||
  !['lobby','intro','opening','break','ask','reveal','board','final'].includes(x.phase))return null;
 return x
}
function savedRooms(){
 const codes=new Set();
 for(const t of ['localStorage','sessionStorage']){
  try{for(let i=0;i<window[t].length;i++){
   const k=window[t].key(i);
   if(k?.startsWith(prefix+'host.'))codes.add(k.slice(-6))
  }}catch{}
 }
 return [...codes].map(readRoom).filter(Boolean).sort((a,b)=>b.at-a.at)
}
function position(x){
 const n=x.idx+1,part={lobby:'Lobby',opening:'Opening',break:'Pauze na vraag '+n,intro:'Intro ronde '+(roundNumber(x.questions,x.idx)+1),ask:'Vraag '+n+' van '+x.questions.length,reveal:'Antwoord '+n+' van '+x.questions.length,board:'Tussenstand',final:'Eindstand'};
 return part[x.phase]||'Pauze'
}
function remember(){
 if(role!=='host'||!owner||!room)return;
 const at=Date.now();
 const data={at,sipStart,closing,roomSecret,room,gameId,phase,seq,idx,questions,templateName,seconds,waitAll,speak,sips,sound,voiceId,pace,
  slide,individualRanks:true,showPaused,slideSeconds,sipCount,remainingMs:showDue?Math.max(0,showDue-at):remainingMs,left:frozen??(ends?Math.max(0,ends-at):null),
  players:players.map(({id,name,color,look,behind,score,totalSips,pick,delta,token,voteNo})=>
   ({id,name,color,look,behind,score,totalSips,pick,delta,token,voteNo}))};
 lastTick=at;
 if(!putLocal(keyFor(room),data)&&!saveError){saveError=true;message('Opslaan lukt niet blijvend. Laat dit tabblad open.')}
}
function hostHistory(){
 try{history.replaceState({dlrHost:room},'',location.pathname+location.search)}catch{}
}
function resume(code){
 const x=readRoom(code);if(!x){home();message('Er is geen opgeslagen kamer op dit apparaat.');return}
 reset();role='host';room=x.room;roomSecret=x.roomSecret||'';gameId=x.gameId;reopen=true;seq=x.seq;idx=x.idx;phase=x.phase;
 questions=x.questions;templateName=x.templateName||quizTemplate.naam;seconds=x.seconds;waitAll=x.waitAll!==false;
 speak=x.speak;sips=x.sips;sound=x.sound;voiceId=x.voiceId||'';pace=x.pace||1;
 players=x.players.map(p=>({...p,online:false,conn:null}));roster=players.map(({name,color,look,behind})=>({name,color,look,behind}));
 closing=!!x.closing;frozen=x.left;slide=x.slide||0;showPaused=!!x.showPaused;slideSeconds=x.slideSeconds??3;sipCount=x.sipCount??3;remainingMs=x.remainingMs??null;
 if(onBoard(phase)&&!x.individualRanks){
  slide=boardStep(ceremony(live()),slide);remainingMs=null
 }
 sipStart=x.sipStart||0;
 if(players.some(p=>p.token&&p.totalSips==null)){
  // Rooms from the previous release stored points but no per-question history.
  const counted=idx+Number(onBoard(phase)||phase==='reveal'&&slide===revealEnd());
  const amounts=new Set(questions.slice(0,counted).map(q=>sips?(q.s??sipCount):0));
  if(amounts.size>1)sipStart=counted;
  for(const p of players)p.totalSips=p.token&&!sipStart?Math.max(0,counted-p.score/100)*([...amounts][0]||0):0
 }
 hostHistory();bindHost()
}
function restoreButton(){
 const x=savedRooms()[0];if(!x)return '';
 return `<button type="button" class="continue" data-a="resume" data-id="${x.room}">${icon('again')} Hervat spel · ${position(x)}</button>`
}
function openHost(){
 const saved=savedRooms();
 if(!saved.length)return host();
 modal('Verder spelen?',`<p>Open een bewaarde kamer. Spelers met de quiz nog open verbinden vanzelf.</p>
 ${saved.map(x=>`<div class="saveRow"><div><h3>${x.room}</h3>${position(x)} · ${x.players.filter(p=>p.token).length} speler${x.players.filter(p=>p.token).length===1?'':'s'}</div>
 ${btn('resume','Hervat','primary small',`data-id="${x.room}"`)}
 ${btn('discard','Wis','small',`data-id="${x.room}"`)}</div>`).join('')}
 <div class="actions">${btn('newHost','Nieuwe kamer')}</div>`)
}
function pauseTime(){
 if(ends){frozen=Math.max(0,ends-Date.now());ends=0}
 clearTimeout(revealTask);stopShow();remember()
}
function thawTime(){
 if(frozen!==null&&phase==='ask'){ends=Date.now()+frozen;frozen=null}
}
function pauseRoom(){
 if(role!=='host')return;
 pauseTime();home()
}
function endRoom(){
 if(role!=='host')return;
 for(const [conn] of connections)send(conn,{t:'ended'});
 clearLocal(keyFor(room));owner=false;
 const old=peer;peer=null;home();setTimeout(()=>old?.destroy(),220)
}
function clientSave(){
 if(role!=='player'||!token)return;
 putLocal('seat.'+room,{gameId,token,pending,invitation,relay:!!link?.isRelay})
}
function trackAnswer(i){
 if(!last||last.phase!=='ask'||last.locked||(last.secs&&clientUntil<=Date.now()))return;
 if((pending?.i??last.pick)===i)return;
 pending={rev:last.rev,i,num:Math.max(last.num||0,pending?.num||0)+1};clientSave();
 if(link?.open)send(link,{t:'answer',...pending});else if(!joining)dial();
 markChoice(i,'Je keuze wordt verzonden…')
}
function markChoice(i,text){
 stage.querySelectorAll('.answer').forEach((el,k)=>{
  el.classList.toggle('selected',k===i);el.setAttribute('aria-pressed',String(k===i))
 });
 const status=$('#pickStatus');if(status)status.textContent=text
}
function acknowledge(d){
 if(!pending||!d.ready)return;
 if(d.phase==='ask'&&pending.rev===d.rev&&!d.locked&&pending.num>(d.num||0)){
  send(link,{t:'answer',...pending});return
 }
 pending=null;clientSave()
}
function checkReveal(){
 clearTimeout(revealTask);
 if(!isHost()||phase!=='ask'||!ready||!live().length||live().some(p=>p.pick<0))return;
 if(!closing){
  closing=true;ends=Date.now()+3000;
  if(dlg.open&&dlg.querySelector('[data-a="forceReveal"]'))dlg.close()
 }
 const revision=seq;
 function lock(){
  if(!isHost()||!ready||phase!=='ask'||seq!==revision||!closing)return;
  if(ends>Date.now()){revealTask=setTimeout(lock,ends-Date.now());return}
  next()
 }
 revealTask=setTimeout(lock,Math.max(0,ends-Date.now()))
}
function pendingList(v){
 if(v.phase!=='ask'||!v.waitAll)return '';
 const remaining=v.list.filter(p=>!p.answered);
 if(!remaining.length)return '';
 if(!isHost())return v.pick>=0?`<p class="light">Nog ${remaining.length} te gaan.</p>`:'';
 const names=remaining.map(p=>esc(p.name)+(p.online?'':' (offline)')).join(', ');
 return `<div class="pending" role="status">Wachten op ${names}</div>`
}
function preserve(){
 if(role==='host')remember()
}
window.addEventListener('pagehide',()=>{
 if(role==='host'){pauseTime();relayHost?.destroy();relayHost=null}
 if(role==='host'||role==='player'){
  const p=peer;peer=null;link=null;ready=false;joining=false;
  clearTimeout(reTimer);clearTimeout(connectTimer);clearTimeout(hostRetryTask);
  connections.clear();players.forEach(p=>{p.online=false;p.conn=null});p?.destroy()
 }
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)preserve()});

