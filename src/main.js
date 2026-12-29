import {unlockAudio,playCue,stopAudio} from './show-audio.js'
import {names,questions,kinds,game,addPlayer,rank,advance,submit,eligible,submitted,view,shuffle} from './game.js'
import {connect,random,alphabet} from './link.js'
import QR from 'qrcode-generator'
import portraits from './portraits.js'
const $=s=>document.querySelector(s),root=$('#screen'),dialog=$('dialog')
const esc=v=>String(v??'').replace(/[<>"'&]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const paths={
 sound:'<path d="M11 4 5 9H2v6h3l6 5zM15 8q4 4 0 8M18 5q7 7 0 14"/>',
 mute:'<path d="M11 4 5 9H2v6h3l6 5zM16 9l6 6M22 9l-6 6"/>',
 full:'<path d="M3 9V4h6m6 0h6v5M3 15v5h6m6 0h6v-5"/>',
 close:'<path d="M5 5l14 14m0-14L5 19"/>',
 next:'<path d="M4 12h16m-7-7 7 7-7 7"/>',
 back:'<path d="M20 12H4m7-7-7 7 7 7"/>',
 tv:'<rect x="2" y="5" width="20" height="13" rx="3"/><path d="M8 21h8M9 10l2 2-2 2m4 0h2"/>',
 play:'<path fill="currentColor" d="m7 4 13 8-13 8z"/>',
 help:'<circle cx="12" cy="12" r="9.5"/><path d="M9 9a3 3 0 1 1 4.7 2.45Q12 12 12 14m0 3h.01"/>',
 key:'<rect x="3" y="3" width="18" height="18" rx="4"/><path stroke-width="2.6" d="M8 8h.1M12 8h.1M16 8h.1M8 12h.1M12 12h.1M16 12h.1M8 16h.1M12 16h.1M16 16h.1"/>',
 check:'<path d="m4 12 5 5L20 6"/>',
 gear:'<path d="M4 7h8m4 0h4M4 17h3m4 0h9"/><circle cx="14" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
 crown:'<path d="M5 18 2 6l6 5 4-8 4 8 6-5-3 12zM6 21h12"/>',
 mic:'<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0m-7 7v4"/>',
 redo:'<path d="M3 4v6h6M3 10a9 9 0 1 1 1 7"/>'
}
const icon=n=>`<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[n]}</svg>`
const img=(i,cls='')=>`<img draggable="false" alt="" class="puppet ${cls}" src="${portraits[i]}">`
const btn=(a,t,cls='gold',extra='')=>`<button class="${cls}" data-a="${a}" ${extra}>${t}</button>`
const circle=(a,i,t)=>btn(a,icon(i),'circle',`title="${t}" aria-label="${t}"`)
const go=t=>t+icon('next')
const label=t=>`<div class="label">${t}</div>`
const logo=`<h1 class="logo" aria-label="De Laatste Ronde"><span>De Laatste</span><strong>Ronde</strong></h1>`
const codeText=c=>c.slice(0,3)+' '+c.slice(3)
const secretKey=c=>'dlr:player:'+c
function read(key,def){try{return JSON.parse(localStorage.getItem(key))??def}catch{return def}}
function save(key,v){try{localStorage.setItem(key,JSON.stringify(v));return true}catch{return false}}
function notify(message){
 $('#toast').textContent=message
 $('#toast').hidden=false
 clearTimeout(notify.timeout)
 notify.timeout=setTimeout(()=>$('#toast').hidden=true,3600)
}
let mode='home',muted=read('dlr:muted',false),g=null,code='',user=null,pipe=null,phone=null,secret='',demo=false,closeNet=null
let contacts=new Map(),session=new Map(),lastSeen=0,netMessage='',trying=false,retry,waiting,watch,timeout,autoTick,freeze=0
let draft=null,sketch=null,bots=[],qr='',custom=read('dlr:questions',[]),lastSpeak='',speakTimer
const isFile=location.protocol==='file:'
const attr=t=>esc(t)
const link=location.href.split(/[?#]/)[0]
const cue=type=>{if(!muted)playCue(type)}
const stop=()=>{clearTimeout(speakTimer);window.speechSynthesis?.cancel();stopAudio()}
function say(t,delay=0){
 lastSpeak=t
 if(!g?.voices||muted||!window.speechSynthesis)return
 clearTimeout(speakTimer)
 speechSynthesis.cancel()
 speakTimer=setTimeout(()=>{
 const u=new SpeechSynthesisUtterance(t);u.lang='nl-NL';u.rate=1
 const voice=speechSynthesis.getVoices().find(v=>v.lang.toLowerCase()==='nl-nl')
 if(voice)u.voice=voice
 speechSynthesis.speak(u)
 },delay)
}
function top(){
 $('#tools').innerHTML=`<div>${mode==='home'?btn('help',icon('help')+'<span>Speluitleg</span>','glass help'):circle('back','back',g?'Spel verlaten':'Terug')}</div>
 <div>${g&&!demo&&g.phase==='lobby'?btn('settings',icon('gear')+'<span>Instellingen</span>','glass help'):''}
 ${circle('sound',muted?'mute':'sound',muted?'Geluid aan':'Geluid uit')}
 ${document.fullscreenEnabled||document.webkitFullscreenEnabled?circle('full','full','Volledig scherm'):''}</div>`
}
function page(kind,html){
 document.body.dataset.page=kind
 top()
 root.innerHTML=html
 window.scrollTo(0,0)
}
function modal(markup,cls=''){
 dialog.className=cls
 dialog.innerHTML=circle('dismiss','close','Sluiten')+markup
 if(!dialog.open)dialog.showModal()
}
function help(start=false){
 modal(`<h2>Zo speel je</h2>
 <ol><li>Kies <b>Spel hosten</b> op de laptop en zet het beeld op de tv.</li>
 <li>Scan met je telefoon de QR-code. Vul de zes tekens in en kies je poppetje.</li>
 <li>De host start de show. Beantwoord vragen, teken en stem op jullie beste grappen.</li></ol>
 <p>Een goed antwoord of een ontvangen stem levert 100 punten op. Bij ‘Wie van ons?’ scoor je als je de populairste naam koos. De laatste vraag telt dubbel.</p>
 <p>De slokken zijn voor de lol. Water telt ook. De host kan ze uitzetten.</p>
 ${start?btn('demo',icon('play')+'Proefspelen','blue wide'):btn('dismiss','Begrepen','gold wide')}`)
}
function home(error=''){
 mode='home';demo=false;g=null;phone=null;lastSpeak='';netMessage='';freeze=0
 page('home',`<section class="start">
 <div class="poster">${logo}<div class="ribbon">Oudjaarsquiz 2026</div></div>
 <form id="enter" class="controls">
 <label class="codebox">${icon('key')}<input id="code" aria-label="Kamercode" placeholder="Kamercode" value="${esc(code)}" spellcheck="false" autocomplete="off" autocapitalize="characters" maxlength="9" enterkeyhint="go"></label>
 <div class="warning" role="alert">${esc(error)}</div>
 <button class="gold" type="submit">${go('Meespelen')}</button>
 <div class="or">of</div>
 ${btn('host',icon('tv')+'Spel hosten','blue','type="button"')}
 </form></section>
 <div class="demoLink">${btn('demo',icon('play')+'Proefspelen','link')}</div>`)
 const input=$('#code')
 input.oninput=()=>{input.value=input.value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6);$('.warning').textContent=''}
 $('#enter').onsubmit=e=>{
  e.preventDefault();code=input.value.trim().toUpperCase()
  if(code.length!==6||![...code].every(c=>alphabet.includes(c))){
   $('.warning').textContent='Vul de zes tekens van de tv in.';input.focus();return
  }
  unlockAudio()
  secret=read(secretKey(code),'')||random(30)
  join()
 }
}
function loading(msg){
 page('loading',`<div class="center"><div class="loader"></div><h2>${msg}</h2>${btn('back','Annuleren','link')}</div>`)
}
function clearTimers(){
 clearTimeout(retry);clearTimeout(timeout);clearInterval(watch);clearTimeout(waiting)
 bots.forEach(clearTimeout);bots=[];stop()
}
function exit(clearId=true){
 if(!g&&pipe&&clearId)pipe.send({type:'leave'})
 if(g)for(const l of contacts.keys())l.send({type:'closed'})
 if(clearId&&!g&&user!=null)save(secretKey(code),'')
 clearTimers();closeNet?.();closeNet=null
 pipe=null;phone=null;user=null;draft=null;sketch=null;contacts.clear();session.clear()
 code='';trying=false
 home()
}
function makeQr(){
 if(isFile)return ''
 const q=QR(0,'M');q.addData(link);q.make()
 return q.createSvgTag({cellSize:6,margin:22,scalable:true})
}
function makeDeck(){
 const deck=[...custom,...questions]
 return deck.map(q=>{
  if(q.type!=='quiz')return q
  const indices=shuffle([0,1,2,3])
  return {...q,options:indices.map(i=>q.options[i]),key:indices.indexOf(q.key)}
 })
}
function host(test=false){
 demo=test;mode='host';code=test?'':random(6)
 g=game(makeDeck())
 g.sips=read('dlr:sips',true);g.voices=read('dlr:voices',true);g.duration=read('dlr:duration',1)
 if(test){
  for(const id of [0,1,2,5])addPlayer(g,id)
  user=0;run();return
 }
 qr=makeQr()
 loading('Kamer maken…')
 closeNet=connect({host:true,code,ready(){
  cue('join');renderHost()
  watch=setInterval(()=>{
   for(const [l,c] of contacts){
    if(Date.now()-c.seen>24000)lost(l)
    else l.send({type:'ping'})
   }
  },4000)
 },receive:onPhone,down:lost,fail(message){
  clearTimers();code='';closeNet=null;home(message)
 },status(message){netMessage=message;if($('#net'))$('#net').textContent=message}})
}
function lost(l){
 const c=contacts.get(l)
 if(!c)return
 contacts.delete(l)
 const p=g.players.find(x=>x.id===c.id)
 if(p){p.online=false;refresh()}
}
function tell(l){
 const c=contacts.get(l)
 if(!c)return
 if(c.id==null)l.send({type:'names',taken:g.players.map(p=>p.id),locked:g.phase!=='lobby'})
 else l.send({type:'view',data:view(g,c.id)})
}
function refresh(){
 for(const l of contacts.keys())tell(l)
 if(g.phase==='lobby')renderHost()
 else updateCount()
}
function onPhone(l,m){
 if(!m||typeof m!=='object')return
 if(m.type==='hello'&&m.code===code&&typeof m.secret==='string'&&/^[A-Z2-9]{30}$/.test(m.secret)){
  const id=session.get(m.secret)??null
  if((id===null&&g.phase!=='lobby')||contacts.size>=36){l.send({type:'locked'});return}
  for(const [other,c] of contacts)if(c.secret===m.secret&&l!==other){contacts.delete(other);other.send({type:'replaced'})}
  contacts.set(l,{id,secret:m.secret,seen:Date.now()})
  const p=g.players.find(x=>x.id===id)
  if(p){p.online=true;refresh()}else tell(l)
  return
 }
 const c=contacts.get(l)
 if(!c)return
 c.seen=Date.now()
 if(m.type==='pick'&&c.id==null){
  if(addPlayer(g,m.id)){
   session.set(c.secret,m.id);c.id=m.id;cue('join');refresh()
  }else tell(l)
 }else if(m.type==='answer'&&c.id!=null){
  submit(g,c.id,m.step,m.value)
  tell(l);updateCount()
 }else if(m.type==='leave'){
  if(g.phase==='lobby'&&c.id!=null)remove(c.id)
  else lost(l)
 }else if(m.type==='ping')l.send({type:'pong'})
}
function remove(id){
 if(g.phase!=='lobby')return
 g.players=g.players.filter(p=>p.id!==id)
 for(const [k,v] of session)if(v===id)session.delete(k)
 for(const [l,c] of contacts)if(c.id===id){l.send({type:'removed'});contacts.delete(l)}
 refresh()
}
function join(reconnecting=false){
 mode='phone';trying=true;closeNet?.();clearTimeout(waiting);clearInterval(watch);clearTimeout(retry)
 loading(reconnecting?'Opnieuw verbinden…':'Kamer zoeken…')
 const fail=msg=>{
  closeNet?.();clearInterval(watch);clearTimeout(waiting);pipe=null;trying=false
  if(user!=null){
   page('loading',`<div class="center"><h2>Even geen verbinding</h2><p>${esc(msg)}</p>${btn('retry','Opnieuw verbinden')}<p>Je plek blijft bewaard.</p></div>`)
   retry=setTimeout(()=>join(true),4000)
  }else {closeNet=null;home(msg)}
 }
 closeNet=connect({host:false,code,ready(l){
  pipe=l;lastSeen=Date.now()
  pipe.send({type:'hello',code,secret})
  watch=setInterval(()=>{
   if(Date.now()-lastSeen>17000)fail('De tv reageert niet.')
   else pipe?.send({type:'ping'})
  },4200)
  waiting=setTimeout(()=>fail('De tv reageert niet.'),8000)
 },receive(l,m){
  lastSeen=Date.now()
  if(!m)return
  if(m.type==='ping'){pipe?.send({type:'pong'});return}
  if(m.type==='pong')return
  trying=false;clearTimeout(waiting)
  if(['locked','closed','removed','replaced'].includes(m.type)){
   const txt={locked:'Het spel is al begonnen.',closed:'De host heeft de kamer gesloten.',removed:'Je plek is vrijgegeven.',replaced:'Je speelt nu in een ander venster.'}
   exit(false);$('.warning').textContent=txt[m.type];return
  }
  if(m.type==='names'){
   if(m.locked){exit(false);$('.warning').textContent='Het spel is al begonnen.';return}
   page('names',`<section class="center choose">${label('Kamer '+codeText(code))}<h2>Wie ben jij?</h2>
    <div class="cast">${names.map((n,id)=>btn('pick',img(id)+`<b>${n}</b><small>${m.taken.includes(id)?'Bezet':''}</small>`,'card',`data-id="${id}" ${m.taken.includes(id)?'disabled':''}`)).join('')}</div>
   ${m.taken.length===names.length?'<p>De kamer is vol.</p>':''}</section>`)
  }
  if(m.type==='view'){
   const v=m.data
   const same=phone&&v.step===phone.step&&v.sent===phone.sent&&v.phase===phone.phase
   user=v.id;save(secretKey(code),secret);phone=v
   if(!same){draft=null;sketch=null}
   if(same&&$('#composer')&&!$('#composer').inert){phone.ends=v.remaining?Date.now()+v.remaining:0;return}
   if(v.phase==='lobby'&&!same)cue('join')
   phone.ends=v.remaining?Date.now()+v.remaining:0
   renderPhone()
  }
 },down(){},fail,status(){}})
}
window.addEventListener('beforeunload',e=>{if(g&&!demo&&g.players.length){e.preventDefault();e.returnValue=true}})
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden&&mode==='phone'&&user!=null&&!trying&&Date.now()-lastSeen>15000)join(true)
})
function renderHost(){
 const count=g.players.filter(p=>p.online).length
 const state=view(g,demo?0:null)
 const {phase,q,round,total}=state
 if(phase==='lobby'){
  page('lobby',`<section class="center lobby">
  ${label('De Laatste Ronde')}<h2>Wie doet er mee?</h2>
  <div class="invite">
  ${qr?`<div class="qr">${qr}</div>`:''}
  <div><p>${qr?'Scan de QR-code en vul de code in':'Open dit bestand op je telefoon en vul de code in'}</p><div class="room">${codeText(code)}</div>
  <b class="url">${qr?esc(link.replace(/^https?:\/\//,'').replace(/\/$/,'')):'Iedereen heeft hetzelfde bestand nodig.'}</b></div></div>
  <p id="net" role="status">${esc(netMessage)}</p>
  <div class="roll">${g.players.map(p=>btn('kick',img(p.id)+`<span>${names[p.id]}</span>${p.online?'':'<small>Offline</small>'}`,'person '+(p.online?'':'offline'),`data-id="${p.id}" title="Plek vrijgeven"`)).join('')}
  ${Array.from({length:8-g.players.length},()=>'<div class="slot">?</div>').join('')}</div>
  <p class="summary">${count?count+' van 8 spelers':'Wachten op spelers…'} &nbsp; · &nbsp; ${total} vragen</p>
  ${btn('next',icon('play')+'Start de show','gold',count?'':'disabled')}
  </section>`)
  return
 }
 if(phase==='intro'||phase==='break'){
  const intro=phase==='intro',clip=state.clip
  const scene=intro?`<div class="reel">
   <div class="take take1">${label('31 december 2026')}<h2>Dit jaar vergeten we nooit.</h2></div>
   <div class="take take2"><h2>Al doen we wel ons best.</h2><div class="lineup">${g.players.map((p,i)=>`<div style="--i:${i}">${img(p.id)}<b>${names[p.id]}</b></div>`).join('')}</div></div>
   <div class="take take3">${logo}</div>
  </div>`:`<div class="broadcast">${label(clip.lines[0])}${img(clip.who,'star')}<h2>${clip.lines[1]}</h2><p class="punch">${clip.lines[2]}</p></div>`
  page('movie',`<section class="center movie">${scene}${btn('next',go('Overslaan'),'glass skip')}</section>`)
  return
 }
 if(phase==='final'){page('final',finale(state,true));burst();return}
 if(phase==='result'){page('result',result(state,true));if(g.rows.some(r=>r.points))burst(45);return}
 const vote=phase==='vote'
 const hint=vote?'Kies je favoriet. Je eigen inzending telt niet mee.':
 q.type==='quiz'?`Goed antwoord +${round===total-1?200:100} punten${q.sips?'  ·  Fout '+sip(q.sips):''}`:
 q.type==='pick'?'Kies de naam die volgens jou de meeste stemmen krijgt.':
 q.type==='draw'?'Teken op je telefoon. Straks kiest de groep de winnaar.':'Schrijf een antwoord. Straks stemmen jullie anoniem.'
 page('round',`<section class="center round">
 ${header(state)}<h2 class="question">${esc(q.text)}</h2>
 <p class="hint">${hint}</p>
 ${demo?(state.sent?`<div class="sent">${icon('check')} Ingestuurd</div>`:composer(state)):vote?entries(state,false):q.type==='quiz'?options(q,false):`<div class="lineup">${g.players.map((p,i)=>`<div class="checkin" data-id="${p.id}" style="--i:${i}">${img(p.id)}<b>${names[p.id]}</b></div>`).join('')}</div>`}
 <div class="hostbar"><b id="count"></b>
 ${g.voices&&window.speechSynthesis?circle('read','mic','Nog eens voorlezen'):''}
 ${btn('more','+15 s','glass small')}
 ${btn('next',go(!vote&&['write','draw'].includes(q.type)?'Naar stemmen':'Uitslag'),'gold small')}</div>
 </section>`)
 if(demo)bindComposer()
 updateCount();clock()
}
function updateCount(){
 if(!$('#count'))return
 let answered=0,total=0
 for(const p of g.players){
  if(eligible(g,p.id)&&(p.online||submitted(g,p.id))){total++;if(submitted(g,p.id))answered++}
  const avatar=$('.checkin[data-id="'+p.id+'"]')
  if(avatar)avatar.classList.toggle('done',submitted(g,p.id))
 }
 $('#count').textContent=answered+' / '+total+(g.phase==='vote'?' stemmen':' binnen')
}
function header(s){
 return `<div class="meta">${label((demo?'Proefspel  ·  ':'')+(s.phase==='vote'?kinds.vote:kinds[s.q.type])+'  ·  '+(s.round+1)+' / '+s.total)}<div id="clock"></div></div><div class="timeline"><div id="bar"></div></div>`
}
const sip=n=>n+(n===1?' slok':' slokken')
function options(q,interactive){
 return `<div class="answers">${q.options.map((o,i)=>`<button class="choice c${i}" ${interactive?'data-a="answer" data-id="'+i+'"':'disabled'}><span>${'ABCD'[i]}</span>${esc(o)}</button>`).join('')}</div>`
}
const art=v=>`<img class="drawing" src="${esc(v)}" alt="Ingestuurde tekening">`
function entries(s,player){
 return `<div class="entries ${s.q.type}">${s.entries.map((e,i)=>btn('answer',`<span class="num">${'ABCDEFGH'[i]}${e.mine?' · Jij':''}</span>${s.q.type==='draw'?art(e.value):esc(e.value)}`,'entry',`data-id="${i}" ${player&&!e.mine?'':'disabled'}`)).join('')}</div>`
}
function composer(s){
 let html=''
 if(!s.can)html='<p>Wacht op de andere stemmen.</p>'
 else if(s.phase==='vote')html=entries(s,true)
 else if(s.q.type==='quiz')html=options(s.q,true)
 else if(s.q.type==='pick')html=`<div class="cast">${s.players.map(p=>btn('answer',img(p.id)+names[p.id],'card',`data-id="${p.id}"`)).join('')}</div>`
 else if(s.q.type==='write')html=`<textarea maxlength="100" placeholder="Typ hier je antwoord…" aria-label="Jouw antwoord">${esc(draft)}</textarea><div class="writebar"><span id="chars">${draft?.length||0} / 100</span>${btn('write',go('Insturen'),'gold small')}</div>`
 else html=`<div class="pad"><canvas width="540" height="360" aria-label="Teken hier"></canvas>
 <div class="paint">${['#171833','#fa3553','#3371ef','#16a674','#ffad00','#ffffff'].map((c,i)=>btn('ink','','ink '+(!i?'active':''),`aria-label="${['Zwart','Rood','Blauw','Groen','Oranje','Gummen'][i]}" data-color="${c}" style="background:${c}"`)).join('')}${circle('undo','redo','Ongedaan maken')}</div>
 ${btn('draw',go('Insturen'),'gold small')}</div>`
 return `<div id="composer">${html}</div>`
}
function bindComposer(){
 if($('textarea'))$('textarea').oninput=e=>{draft=e.target.value;$('#chars').textContent=draft.length+' / 100'}
 const canvas=$('canvas')
 if(!canvas)return
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 ctx.fillStyle='white';ctx.fillRect(0,0,540,360);ctx.lineJoin='round';ctx.lineCap='round'
 let drawings=sketch?.history||[],active=null
 if(sketch?.image)ctx.putImageData(sketch.image,0,0)
 const point=e=>{
  const r=canvas.getBoundingClientRect()
  return [(e.clientX-r.left)*540/r.width,(e.clientY-r.top)*360/r.height]
 }
 canvas.onpointerdown=e=>{
  if(active!==null)return
  active=e.pointerId;canvas.setPointerCapture(active)
  drawings.push(ctx.getImageData(0,0,540,360));if(drawings.length>22)drawings.shift()
  ctx.strokeStyle=$('.ink.active').dataset.color;ctx.lineWidth=ctx.strokeStyle==='#ffffff'?24:7
  ctx.beginPath();const [x,y]=point(e);ctx.moveTo(x,y);ctx.lineTo(x+.1,y);ctx.stroke()
 }
 canvas.onpointermove=e=>{if(active===e.pointerId){ctx.lineTo(...point(e));ctx.stroke()}}
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=()=>{active=null;sketch={image:ctx.getImageData(0,0,540,360),history:drawings}}
 canvas.undo=()=>{if(drawings.length){ctx.putImageData(drawings.pop(),0,0);sketch={image:ctx.getImageData(0,0,540,360),history:drawings}}}
}
function scoreboard(s){
 return `<div class="ranking">${rank(s).map((p,i,all)=>`<div class="row ${p.id===user?'own':''}"><span>${all.findIndex(v=>v.score===p.score)+1}</span>${img(p.id)}<b>${names[p.id]}</b><strong>${p.score} pt</strong></div>`).join('')}</div>`
}
function result(s,tv){
 const {rows,q}=s,quiz=q.type==='quiz',pick=q.type==='pick',draw=q.type==='draw'
 const best=rows[0].votes,top=rows.filter(r=>r.votes===best&&best)
 const winner=top.map(r=>names[r.id]).join(' & ')
 const answer=quiz?q.options[q.key]:winner||'Geen stemmen!'
 const mine=rows.find(p=>p.id===user)
 const main=quiz?esc(q.why):pick?'Iedereen die de populairste naam koos, krijgt 100 punten.':'Elke ontvangen stem levert 100 punten op.'
 const feedback=mine?`<div class="personal">${mine.points?'+'+mine.points+' punten':mine.sips?'Fout. '+sip(mine.sips)+' voor jou.':mine.value===undefined?'Geen antwoord ingestuurd':'Deze keer 0 punten'} &nbsp; · &nbsp; ${mine.score} pt totaal</div>`:''
 const cards=quiz||pick?`<div class="results">${rows.map(r=>`<div class="row">${img(r.id)}<b>${names[r.id]}</b>${pick?`<span>${r.votes}×</span>`:r.sips?`<span>${sip(r.sips)}</span>`:''}<strong class="${r.points?'yes':''}">${r.points?'+'+r.points:r.value===undefined?'–':'0'}</strong></div>`).join('')}</div>`:
 `<div class="entries ${q.type}">${rows.filter(r=>r.value!==undefined).map(r=>`<div class="entry"><span class="num">${names[r.id]} · ${r.votes}×</span>${draw?art(r.value):esc(r.value)}</div>`).join('')}</div>`
 return `<section class="center reveal">${label(quiz?'Het juiste antwoord':pick?'De groep kiest':'De meeste stemmen')}<h2>${esc(answer)}</h2><p class="hint">${main}</p>
 ${feedback}${cards}
 ${tv?`<div class="hostbar">${btn('stand',icon('crown')+'Stand','glass small')}${btn('next',go(s.round===s.total-1?'Eindstand':'Verder'),'gold small')}</div>`:'<p>Kijk naar de tv voor de volgende ronde.</p>'}
 </section>`
}
function winners(s){
 const byScore=rank(s)
 return byScore.filter(p=>p.score===byScore[0].score)
}
function finale(s,tv){
 const best=winners(s)
 return `<section class="center finale">${label(best.length===1?'De winnaar van 2026':'Gedeelde eerste plek')}
 <h2>${best.map(p=>names[p.id]).join(' & ')}!</h2>
 ${scoreboard(s)}
 ${tv?btn(demo?'exit':'next',demo?'Terug naar start':go('Nog een potje')):'<p>Gelukkig nieuwjaar!</p>'}</section>`
}
function renderPhone(){
 const s=phone,p=s.players.find(x=>x.id===user)
 if(s.phase==='final'){page('phone',finale(s,false));burst(38);return}
 if(s.phase==='result'){page('phone',result(s,false));if(s.rows.some(r=>r.id===user&&r.points))cue('answer');return}
 if(['intro','lobby','break'].includes(s.phase)){
  page('phone',`<section class="center standby">${label('Kamer '+codeText(code))}${img(user,'star')}
  <h2>${s.phase==='lobby'?'Je zit erin, '+names[user]+'!':'Kijk naar de tv!'}</h2><p>${s.phase==='lobby'?'Wacht tot de host de show start.':names[user]+' · '+p.score+' punten'}</p>
  ${s.phase==='lobby'?btn('back','Andere naam kiezen','link'):''}</section>`)
  return
 }
 page('phone',`<section class="center control">${header(s)}<h2>${s.phase==='vote'?'Stem op je favoriet':esc(s.q.text)}</h2>
 ${s.phase==='vote'?`<p class="hint">${esc(s.q.text)}</p>`:''}
 ${s.sent?`<div class="standby">${img(user,'star')}<h3>${s.phase==='vote'?'Stem geteld!':'Ingestuurd!'}</h3><p>Kijk naar de tv.</p></div>`:composer(s)}
 <div class="signature">${names[user]} &nbsp; · &nbsp; ${p.score} pt</div></section>`)
 bindComposer();clock()
}

function settings(){
 modal(`<h2>Instellingen</h2>
 <label class="pref">Slokken bij fout antwoord<input type="checkbox" id="sips" ${g.sips?'checked':''}></label>
 <label class="pref">Nederlands voorlezen<input type="checkbox" id="voices" ${g.voices?'checked':''} ${window.speechSynthesis?'':'disabled'}></label>
 <label class="pref">Bedenktijd<select id="duration">${[.5,1,1.5,2].map((x,i)=>`<option value="${x}" ${x===g.duration?'selected':''}>${['Kort','Normaal','Lang','Dubbel'][i]}</option>`).join('')}</select></label>
 <h3>Eigen vragen</h3><p>Je eigen vragen komen eerst. Ze blijven in deze browser op de host. Voeg ze toe voordat je het scherm deelt.</p>
 ${custom.map((q,i)=>`<div class="pref">${esc(q.text)}${btn('delete','Wis','link',`data-id="${i}"`)}</div>`).join('')}
 ${btn('add','+ Vraag toevoegen','blue wide')}
 ${btn('dismiss','Klaar','gold wide')}`)
 for(const key of ['sips','voices','duration'])$('#'+key).onchange=e=>{
  g[key]=key==='duration'?Number(e.target.value):e.target.checked;save('dlr:'+key,g[key])
 }
}
function edit(){
 modal(`<h2>Nieuwe vraag</h2>
 <form id="newQ"><textarea required name="text" maxlength="160" placeholder="Wat zei iemand dit jaar?" aria-label="Vraag"></textarea>
 ${['Goed antwoord','Fout antwoord 1','Fout antwoord 2','Fout antwoord 3'].map((name,i)=>`<input type="text" name="o${i}" required maxlength="54" placeholder="${name}" aria-label="${name}">`).join('')}
 <input name="why" maxlength="150" type="text" placeholder="Uitleg of grap bij de uitslag" aria-label="Uitleg">
 <label class="pref">Slokken bij fout<select name="sips"><option>1</option><option>2</option><option>0</option></select></label>
 <p id="issue" role="alert"></p>
 <button type="submit" class="gold wide">Opslaan</button></form>`)
 $('#newQ').onsubmit=e=>{
  e.preventDefault();const f=new FormData(e.target)
  const options=[0,1,2,3].map(i=>f.get('o'+i).trim()),text=f.get('text').trim()
  if(!text||options.some(v=>!v)||new Set(options).size!==4){$('#issue').textContent='Vul een vraag en vier verschillende antwoorden in.';return}
  custom.push({type:'quiz',text,options,key:0,sips:Number(f.get('sips')),why:f.get('why').trim()})
  changeDeck()
 }
}
function changeDeck(){
 if(!save('dlr:questions',custom))notify('Alleen dit spel bewaard.')
 g.deck=makeDeck();renderHost();settings()
}
function burst(n=80){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
 for(let i=0;i<n;i++){
  const a=document.createElement('i');a.className='foil'
  a.style.cssText='left:'+Math.random()*100+'%;background:'+['#ff4a96','#ffe265','#40f9ff','#a191fc','#fff'][i%5]+';animation-duration:'+(1.6+Math.random()*2)+'s;animation-delay:'+Math.random()*.7+'s'
  document.body.append(a);setTimeout(()=>a.remove(),4600)
 }
}
function botDraw(id){
 const c=document.createElement('canvas'),x=c.getContext('2d')
 c.width=420;c.height=280
 x.fillStyle='white';x.fillRect(0,0,420,280);x.lineWidth=7;x.lineCap='round';x.strokeStyle='#2a285c'
 function line(...arr){x.beginPath();arr.forEach(([a,b])=>x.lineTo(a,b));x.stroke()}
 function dot(a,b,r,color){x.fillStyle=color;x.beginPath();x.arc(a,b,r,0,7);x.fill();x.stroke()}
 x.save();x.translate(210,130);x.rotate((id-2)*.17)
 dot(0,0,78,['#fece71','#ff9d66','#f8c083'][id%3])
 for(let i of [-1,1]){dot(30*i,-20,22,'white');dot(30*i+id*1.6,-21,6,'#2a285c');line([i*80,14],[i*120,0],[i*144,-50])}
 if(id===1)dot(0,32,14,'#f64a65');else line([-34,26],[0,19+id*6],[34,23])
 x.restore()
 x.strokeStyle=id===2?'#ff477a':'#368be6'
 for(let i=0;i<5;i++)line([10+80*i,240],[50+80*i,226],[90+80*i,240])
 return c.toDataURL('image/png')
}
function botMoves(){
 if(!['ask','vote'].includes(g.phase))return
 const q=g.deck[g.round],step=g.step
 g.players.slice(1).forEach(({id},i)=>bots.push(setTimeout(()=>{
  let val
  if(g.phase==='vote')val=shuffle(g.entries.map((e,j)=>e.id===id?null:j).filter(j=>j!==null))[0]
  else if(q.type==='quiz')val=(q.key+(i===1?2:0))%4
  else if(q.type==='pick')val=i===1?0:1
  else if(q.type==='draw')val=botDraw(id)
  else val=q.examples[i]
  submit(g,id,step,val);updateCount()
 },850+i*650)))
}
function run(){
 if(!g)return
 clearTimeout(timeout);bots.forEach(clearTimeout);bots=[];stop();lastSpeak='';draft=null;sketch=null
 if(g.phase==='final'&&demo)return exit()
 if(g.phase==='final')for(const [sec,id] of session)if(!g.players.find(p=>p.id===id)?.online)session.delete(sec)
 advance(g)
 autoTick=0
 if(demo)botMoves()
 renderHost()
 for(const l of contacts.keys())tell(l)
 const q=g.deck[g.round]
 switch(g.phase){
  case 'intro':cue('intro');break
  case 'break':cue('interlude');say(g.clip.lines.join('. '),350);break
  case 'ask':cue('start');say(q.text,450);break
  case 'vote':cue('start');say('Stem op je favoriet.',450);break
  case 'result':cue('reveal');if(q.type==='quiz')say('Het juiste antwoord is '+q.options[q.key]+'. '+q.why,850);break
  case 'final':cue('final');break
 }
 schedule()
}
function schedule(){
 clearTimeout(timeout)
 if(g.ends)timeout=setTimeout(()=>{if(dialog.open)dialog.close();run()},Math.max(0,g.ends-Date.now())+20)
}
function clock(){
 const c=$('#clock'),s=g||phone
 if(!c||!s)return
 const ms=Math.max(0,s.ends-Date.now()),sec=Math.ceil(ms/1000)
 c.textContent=sec+' s';c.classList.toggle('urgent',sec<=5)
 $('#bar').style.width=Math.min(100,ms/(s.time*10))+'%'
 if(g&&autoTick!==sec&&sec<=5&&sec>0){autoTick=sec;cue('tick')}
}
setInterval(clock,180)
function answer(value){
 if($('#composer')?.inert)return
 if(demo){
  if(submit(g,0,g.step,value)){cue('answer');renderHost()}
  else notify('Kies een geldig antwoord.')
 }else if(pipe&&phone){
  $('#composer').inert=true;cue('answer');pipe.send({type:'answer',step:phone.step,value})
  clearTimeout(waiting);waiting=setTimeout(()=>join(true),9500)
 }
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-a]')
 if(!b||b.disabled)return
 const a=b.dataset.a,id=Number(b.dataset.id)
 unlockAudio()
 if(dialog.open&&!['add','delete','settings'].includes(a))dialog.close()
 switch(a){
  case 'help':help();break
  case 'demo':host(true);break
  case 'host':host();break
  case 'sound':muted=!muted;save('dlr:muted',muted);if(muted)stop();else cue('join');top();break
  case 'full':
   try{
    if(document.fullscreenElement||document.webkitFullscreenElement)(document.exitFullscreen||document.webkitExitFullscreen).call(document)?.catch(()=>{})
    else (document.documentElement.requestFullscreen||document.documentElement.webkitRequestFullscreen).call(document.documentElement)?.catch(()=>notify('Volledig scherm is niet beschikbaar.'))
   }catch{notify('Volledig scherm is niet beschikbaar.')}
   break
  case 'retry':join(true);break
  case 'back':
   if((g&&(g.phase!=='lobby'||g.players.length))||(!g&&user!=null&&phone?.phase!=='lobby')){
    modal(`<h2>${g?'Spel afsluiten?':'Spel verlaten?'}</h2><p>${demo?'Je proefspel stopt.':g?'De kamer sluit voor iedereen. De stand gaat verloren.':'Je kunt met dezelfde code terugkomen op deze telefoon.'}</p>${btn('exit','Ja, afsluiten','blue wide')}${btn('dismiss','Doorspelen','gold wide')}`)
   }else exit()
   break
  case 'exit':exit(!!g||phone?.phase==='lobby');break
  case 'kick':modal(`<h2>${names[id]} verwijderen?</h2><p>De naam komt weer vrij.</p>${btn('remove','Plek vrijgeven','gold wide',`data-id="${id}"`)}`);break
  case 'remove':remove(id);break
  case 'next':
   if(Date.now()>freeze){freeze=Date.now()+320;run()}
   break
  case 'stand':modal('<h2>Tussenstand</h2>'+scoreboard(g));break
  case 'read':if(muted){muted=false;top()}say(lastSpeak||g.deck[g.round].text);break
  case 'more':g.ends+=15000;g.time+=15;schedule();refresh();clock();break
  case 'pick':pipe?.send({type:'pick',id});break
  case 'answer':answer(id);break
  case 'write':if(!draft?.trim())notify('Typ eerst je antwoord.');else answer(draft.trim());break
  case 'draw':
   if(!sketch?.history?.length)notify('Maak eerst een tekening.')
   else answer($('canvas').toDataURL('image/jpeg',.78))
   break
  case 'ink':$('.ink.active')?.classList.remove('active');b.classList.add('active');break
  case 'undo':$('canvas').undo();break
  case 'settings':settings();break
  case 'add':edit();break
  case 'delete':custom.splice(id,1);changeDeck();break
 }
})
dialog.addEventListener('click',e=>{if(e.target===dialog&&e.clientX<dialog.getBoundingClientRect().left)dialog.close()})
home()

