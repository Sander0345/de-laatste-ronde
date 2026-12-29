'use strict';
let sipCount=3,slideSeconds=3,slide=0,showTask,showDue=0,remainingMs=null,showPaused=false;
function stopShow(){
 if(showDue)remainingMs=Math.max(0,showDue-Date.now());
 clearTimeout(showTask);showDue=0
}
function resetShow(){
 stopShow();slide=0;remainingMs=null;showPaused=false
}
function pairings(list){
 // Only players present in this game appear on stage.
 const linked=list.filter(p=>p.behind!=null&&list.some(o=>o.id===p.behind&&o.behind==null));
 return list.filter(p=>!linked.includes(p)).map(p=>({p,mate:linked.find(m=>m.behind===p.id)}))
}
function firstAct(){return idx===0&&pairings(live()).some(x=>x.mate)}
function revealEnd(){return live().some(p=>p.pick===-1)?5:4}
function stepDuration(){
 if(phase==='intro'&&firstAct())return [2800,2300,3000][slide]||0;
 if(phase==='reveal'&&slide<revealEnd())return slideSeconds*1000;
 return 0
}
function scheduleShow(){
 if(!isHost()||!ready||showPaused||showDue||!stepDuration())return;
 const delay=remainingMs??stepDuration();remainingMs=null;showDue=Date.now()+delay;
 showTask=setTimeout(()=>{if(ready&&isHost())advanceSlide()},delay)
}
function advanceSlide(finish=false){
 if(!isHost()||!ready)return;
 if(phase==='intro'&&firstAct()&&slide<3){
  stopShow();remainingMs=null;slide++;
  if(slide===1&&sound)say('O jee... We zijn de aanhang vergeten!',true);
  if(slide===2)tone([155,185,225,270,330,415]);
  if(slide===3)tone([510,695]);update();return
 }
 if(phase!=='reveal'||slide>=revealEnd())return;
 stopShow();remainingMs=null;slide=finish?revealEnd():slide+1;
 if(slide===revealEnd()){
  for(const p of live()){p.delta=p.pick===questions[idx].k?100:0;p.score+=p.delta}
  tone([392,523,659,784])
 }else tone([340+slide*65,435+slide*65]);
 update()
}
function wagon(p,i){
 return `<div class="wagon" style="--delay:${i*.12}s">
 <div class="rider">${badge(p)}</div>
 <svg class="trailer" aria-hidden="true" viewBox="0 0 192 92" fill="#ffda44" stroke="#13121b" stroke-width="5" stroke-linejoin="round">
 <path d="M1 56H51L43 62H1Z" fill="#d2c4cd"/><circle cx="7" cy="58" r="5" fill="#ff9546"/>
 <path d="M28 15L186 11L178 62L34 64Z"/><path fill="#f3a625" stroke="none" d="M36 50L177 42L175 59L38 61Z"/>
 <path d="M25 14L25 5L189 3L189 13Z" fill="#fff3c0"/><path d="M47 16L50 57M161 13L158 58M35 37L183 34" stroke-width="3"/>
 <path d="M94 41Q81 29 92 25Q100 21 106 29Q113 18 123 26Q132 36 107 51Z" fill="#ff6374" stroke-width="3.5"/>
 <path d="M174 22H185V42H174Z" fill="#ff6673"/>
 ${[68,145].map(x=>`<g class="tyre"><circle cx="${x}" cy="68" r="20" fill="#343247"/><circle cx="${x}" cy="68" r="11" fill="#f5eee3" stroke-width="3"/><path d="M${x-8} 68h16M${x} 60v16" stroke-width="3"/></g>`).join('')}
 </svg>${tag(esc(p.name))}</div>`
}
function intro(v){
 const groups=pairings(v.list),special=v.idx===0&&groups.some(g=>g.mate);
 const step=special?v.slide:3,arrival=step>=2;
 const title=!special?(v.idx===0?'De vriendengroep':'Ronde '+(v.round+1)):['De OG’s','O jee…','De aanhang vergeten!','Nu zijn we compleet!'][step];
 return `${tag('Ronde '+(v.round+1)+' van '+Math.ceil(v.total/4))}
 <h2 class="light showTitle">${title}</h2>
 <div class="gang ${step===2?'drive':''}" style="--size:${Math.max(1,v.list.length)}">
 ${groups.map(({p,mate},i)=>`<div class="couple">
 <div class="original">${badge(p)}${tag(esc(p.name))}</div>
 ${mate&&arrival?wagon(mate,i):''}</div>`).join('')}</div>
 ${isHost()?btn('next',step<3?'Intro overslaan':'Naar de vragen '+icon('next'),step<3?'small':'primary'):'<p class="light">Kijk naar het grote scherm.</p>'}`
}
function revealData(){
 const q=questions[idx],end=revealEnd(),done=slide===end;
 const groups=Array.from({length:end},(_,i)=>i>slide?null:live().filter(p=>p.pick===(i===4?-1:i)).map(p=>p.id));
 return {groups,done,k:done?q.k:null,j:done?q.j:'',s:done&&sips?(q.s??sipCount):0,paused:showPaused,seconds:slideSeconds}
}
function nameFlag(p,i){
 return `<span class="flag" style="--swatch:${skins[p.color%8][0]};--n:${Math.min(i,8)}">${badge(p)}<span>${esc(p.name)}</span></span>`
}
function revealScreen(v,mine){
 const r=v.result,done=r.done,endRound=(v.idx+1)%4===0||v.idx===v.total-1;
 const ahead=endRound?(v.idx===v.total-1?'Eindstand':'Tussenstand'):'Volgende vraag';
 const word=r.s===1?'1 slok':r.s+' slokken';
 const blocks=r.groups.map((ids,i)=>{
  const good=done&&r.k===i,wrong=done&&!good;
  const votes=(ids||[]).map(id=>v.list.find(p=>p.id===id)).filter(Boolean);
  const title=i===4?'Geen antwoord':v.question.a[i];
  const count=ids?ids.length+(ids.length===1?' speler':' spelers'):'';
  const foot=ids?.length&&done?(good?'+100 punten'+(r.s?' · Vrijuit!':''):r.s?word:'0 punten'):'';
  return `<div class="voteCard ${ids?'':'covered'} ${done?(good?'correct':'miss'):i===v.slide?'spotlight':''} ${i===4?'absent':''}">
  <div class="voters">${votes.map(nameFlag).join('')}</div>
  <div class="votePaper"><div class="vTop"><strong class="type">${'ABCD–'[i]}</strong><span>${esc(title)}</span>${good?icon('ok'):''}</div>
  <div class="vBase"><span>${count}</span>${foot?`<span class="verdict ${wrong?'penalty':''}">${foot}</span>`:''}</div></div></div>`
 }).join('');
 const win=v.pick===r.k;
 const my=done&&mine?`<div role="status" class="personal ${win?'won':'missed'}">
  ${badge(mine)}<div><div class="myName">${esc(mine.name)}</div>
  <div class="type">${win?'+100 punten':r.s?word:'0 punten'}</div>
  ${win&&r.s?'<div>Je gaat vrijuit!</div>':''}</div></div>`:'';
 const controls=done?btn('next',ahead+' '+icon('next'),'primary'):`${r.seconds?btn('hold',r.paused?'Verder':'Pauze','small'):''}${btn('slide',v.slide===r.groups.length-1?'Toon uitslag':'Volgend antwoord','primary small')}${v.slide<r.groups.length-1?btn('finishReveal','Direct naar uitslag','small'):''}`;
 return `<section class="revealStage">
 <div class="row">${tag('Vraag <b>'+(v.idx+1)+'</b> / '+v.total)}${done?'':tag(v.slide===4?'Geen antwoord':'Antwoord <b>'+'ABCD'[v.slide]+'</b>')}</div>
 ${my}<h2 class="light recapQ">${esc(v.question.q)}</h2>
 <div class="recapGrid ${v.list.length>10?'crowded':''}">${blocks}</div>
 
 ${isHost()&&done&&r.j?`<p class="light recapNote">${esc(r.j)}</p>`:''}
 ${isHost()?`<div class="actions">${controls}</div>`:''}</section>`
}
