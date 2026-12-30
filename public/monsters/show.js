'use strict';
let sipStart=0,sipCount=3,slideSeconds=3,slide=0,showTask,showDue=0,remainingMs=null,showPaused=false;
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
function right(q,pick){return pick>=0&&q.k!==null&&!!(q.all||pick===q.k||q.also?.includes(pick))}
function revealEnd(){return questions[idx].a.length+Number(live().some(p=>p.pick===-1))}
function stepDuration(){
 if(onBoard(phase))return ceremony(live())[slide]?.ms||0;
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
 if(onBoard(phase)){
  moveBoard(finish?ceremony(live()).length:slide+1);return
 }
 if(phase==='intro'&&firstAct()&&slide<3){
  stopShow();remainingMs=null;slide++;
  if(slide===1&&sound)say('O jee... We zijn de aanhang vergeten!',true);
  if(slide===2)tone([155,185,225,270,330,415]);
  if(slide===3)tone([510,695]);update();return
 }
 if(phase!=='reveal'||slide>=revealEnd())return;
 stopShow();remainingMs=null;slide=finish?revealEnd():slide+1;
 if(slide===revealEnd()){
  for(const p of live()){p.delta=right(questions[idx],p.pick)?100:0;p.score+=p.delta;
   p.totalSips=(p.totalSips||0)+(!p.delta&&sips&&questions[idx].k!==null?(questions[idx].s??sipCount):0)
  }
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
 return `${tag('Ronde '+(v.round+1)+' van '+(v.rounds??Math.ceil(v.total/4)))}
 <h2 class="light showTitle">${title}</h2>
 <div class="gang ${step===2?'drive':''}" style="--size:${Math.max(1,v.list.length)}">
 ${groups.map(({p,mate},i)=>`<div class="couple">
 <div class="original">${badge(p)}${tag(esc(p.name))}</div>
 ${mate&&arrival?wagon(mate,i):''}</div>`).join('')}</div>
 ${isHost()?btn('next',step<3?'Intro overslaan':(v.idx===0&&v.hasOpening?'Start de show':'Naar de vragen')+' '+icon('next'),step<3?'small':'primary'):'<p class="light">Kijk naar het grote scherm.</p>'}`
}
function revealData(){
 const q=questions[idx],end=revealEnd(),done=slide===end;
 const groups=Array.from({length:end},(_,i)=>i>slide?null:live().filter(p=>p.pick===(i===q.a.length?-1:i)).map(p=>p.id));
 return {groups,done,k:done?q.k:null,all:done&&!!q.all,also:done?q.also:undefined,j:done?q.j:'',s:done&&q.k!==null&&sips?(q.s??sipCount):0,paused:showPaused,seconds:slideSeconds}
}
function nameFlag(p,i){
 return `<span class="flag" style="--swatch:${paperFor(p)};--n:${Math.min(i,8)}">${badge(p)}<span>${esc(p.name)}</span></span>`
}
function revealScreen(v,mine){
 const r=v.result,done=r.done,neutral=done&&r.k===null,endRound=v.endRound??((v.idx+1)%4===0||v.idx===v.total-1);
 const ahead=v.hasBreak?'Tussendoor':endRound?(v.idx===v.total-1?'Eindstand':'Tussenstand'):'Volgende vraag';
 const word=r.s===1?'1 slok':r.s+' slokken';
 const blocks=r.groups.map((ids,i)=>{
  const absent=i===v.question.a.length;
  const good=done&&!absent&&right(r,i),wrong=done&&!neutral&&!good;
  const votes=(ids||[]).map(id=>v.list.find(p=>p.id===id)).filter(Boolean);
  const title=absent?'Geen antwoord':v.question.a[i];
  const count=ids?ids.length+(ids.length===1?' speler':' spelers'):'';
  const foot=ids?.length&&done&&!neutral?(good?'+100 punten'+(r.s?' · Vrijuit!':''):r.s?word:'0 punten'):'';
  return `<div class="voteCard ${ids?'':'covered'} ${done?(neutral?'':good?'correct':'miss'):i===v.slide?'spotlight':''} ${absent?'absent':''}">
  <div class="voters">${votes.map(nameFlag).join('')}</div>
  <div class="votePaper"><div class="vTop"><strong class="type">${absent?'–':'ABCDEFGHIJK'[i]}</strong><span>${esc(title)}</span>${good?icon('ok'):''}</div>
  <div class="vBase"><span>${count}</span>${foot?`<span class="verdict ${wrong?'penalty':''}">${foot}</span>`:''}</div></div></div>`
 }).join('');
 const win=right(r,v.pick);
 const my=neutral?'<p class="tag">Voor de lol · Geen punten of slokken</p>':done&&mine?`<div role="status" class="personal ${win?'won':'missed'}">
  ${badge(mine)}<div><div class="myName">${esc(mine.name)}</div>
  <div class="type">${win?'+100 punten':r.s?word:'0 punten'}</div>
  ${win&&r.s?'<div>Je gaat vrijuit!</div>':''}</div></div>`:'';
 const controls=done?btn('next',ahead+' '+icon('next'),'primary'):`${r.seconds?btn('hold',r.paused?'Verder':'Pauze','small'):''}${btn('slide',v.slide===r.groups.length-1?'Toon uitslag':'Volgend antwoord','primary small')}${v.slide<r.groups.length-1?btn('finishReveal','Direct naar uitslag','small'):''}`;
 return `<section class="revealStage">
 <div class="row">${tag('Vraag <b>'+(v.idx+1)+'</b> / '+v.total)}${done?'':tag(v.slide===v.question.a.length?'Geen antwoord':'Antwoord <b>'+'ABCDEFGHIJK'[v.slide]+'</b>')}</div>
 ${my}<h2 class="light recapQ">${esc(v.question.q)}</h2>
 <div class="recapGrid ${v.question.a.length>4?'many':''} ${v.question.faces?'faceGrid':''} ${v.list.length>10?'crowded':''}">${blocks}</div>
 
 ${isHost()&&done&&r.j?`<p class="light recapNote">${esc(r.j)}</p>`:''}
 ${isHost()?`<div class="actions">${controls}</div>`:''}</section>`
}

const onBoard=part=>part==='board'||part==='final';
function scores(list){
 const sorted=[...list].sort((a,b)=>b.score-a.score);
 const places=[];
 sorted.forEach((p,i)=>{
  if(!i||p.score!==sorted[i-1].score)places.push({pos:i+1,score:p.score,people:[]});
  places[places.length-1].people.push(p)
 });
 return places
}
// The host advances one player at a time. Ties keep their competition rank.
function ceremony(list){
 const places=scores(list).reverse();
 if(!places.length)return [];
 const order=[{scene:'start',ms:2400,group:0}];
 places.forEach(({people,pos},i)=>{
  const won=pos===1;
  if(won)order.push({scene:'drum',ms:2700,group:i+1});
  for(const person of people){
   order.push({scene:won?'win':'place',person,pos,tied:people.length>1,ms:won?6000:5000,group:i+(won?2:1)})
  }
 });
 return order
}
// Before v6 a saved room and its clients counted groups instead of players.
function boardStep(acts,group){
 const index=acts.findIndex(a=>a.group===group);
 return index<0?acts.length:index
}
function boardControls(acts){
 if(!isHost())return '';
 const last=slide===acts.length-1;
 return `<div class="actions boardControls">
 ${btn('priorPlayer',icon('back')+' Vorige','small',slide<2?'disabled':'')}
 ${btn('hold',showPaused?'Hervat':'Pauze','small')}
 ${btn('slide',(last?'Hele stand':'Volgende')+' '+icon('next'),'primary small')}
 ${last?'':btn('skipBoard','Toon hele stand','small skipStand')}</div>`
}
function moveBoard(target){
 const acts=ceremony(live());
 if(!isHost()||!ready||!onBoard(phase)||target<0||target>acts.length)return;
 stopShow();remainingMs=null;slide=target;
 if(slide===0||slide===acts.length)showPaused=false;
 ceremonyCue(acts[slide]);update()
}
function previousPlayer(){
 const acts=ceremony(live());
 let target=slide-1;
 while(target>0&&!acts[target].person)target--;
 if(target>0)moveBoard(target)
}
function toggleBoardPause(){
 if(!isHost()||!ready||!onBoard(phase))return;
 stopShow();showPaused=!showPaused;scheduleShow();remember();
 // Do not restart the player's entrance or score counter on pause.
 const control=stage.querySelector('[data-a="hold"]');
 if(control)control.textContent=showPaused?'Hervat':'Pauze'
}
function ceremonyCue(act){
 if(!act||!sound)return;
 if(act.scene==='drum')tone(Array.from({length:25},(_,i)=>i%4?105+i*3:79+i*2));
 else if(act.scene==='win')tone([392,523,659,784,658,784,1047,784,1047,1319]);
 else tone([260+slide*18,390+slide*23])
}
function runCounters(){
 if(!window.requestAnimationFrame||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
 const counters=[...stage.querySelectorAll('[data-count]')];
 if(!counters.length)return;
 const start=performance.now(),duration=stage.querySelector('.presentation')?420:840;
 function frame(t){
  if(!counters[0].isConnected)return;
  const progress=Math.min(1,Math.max(0,(t-start)/duration));
  for(const el of counters)el.textContent=Math.floor(Number(el.dataset.count)*(1-(1-progress)**3));
  if(progress<1)requestAnimationFrame(frame)
 }
 frame(start)
}
function counter(n){return `<span data-count="${n}">${n}</span>`}
function namesOf(group){
 const names=group.map(p=>esc(p.name));
 return names.length<3?names.join(' &amp; '):names.slice(0,-1).join(', ')+' en '+names[names.length-1]
}
function cup(){
 return `<svg aria-hidden="true" class="cup" viewBox="0 0 116 104" stroke="#13121b" stroke-width="5" stroke-linejoin="round" fill="#ffda44">
 <path d="M25 14L4 12Q3 45 34 48L32 39Q13 35 14 22H30ZM90 15L111 12Q111 42 81 49L84 39Q101 34 101 22L83 23Z"/>
 <path d="M21 7L94 4Q91 57 64 64L66 78L79 83V92H36V83L50 78L52 64Q23 56 21 7Z"/>
 <path fill="#f3a322" stroke="none" d="M87 13Q85 56 60 59L59 78H52L57 59Q76 51 77 13Z"/>
 <path d="M30 84H84L87 99H27Z" fill="#b16a3b"/>
 <path fill="#fff9df" stroke-width="3.3" d="M56 14L61 25L75 26L65 35L67 48L56 42L45 48L47 35L37 27L50 25Z"/></svg>`
}
function shower(){
 return `<div class="paperRain" aria-hidden="true">${Array.from({length:54},(_,i)=>`<i style="left:${i*37%100}%;--delay:${(i%13)*.11}s;--drift:${(i%9-4)*2}vw;--fall:${1.8+i%6*.26}s;background:${castColors[i%castColors.length]}"></i>`).join('')}</div>`
}
function rank(v){
 const final=v.phase==='final',acts=ceremony(v.list);
 const current=v.boardStep??boardStep(acts,v.slide),act=acts[current];
 if(!act)return totals(v);
 const won=act.scene==='win',p=act.person;
 const label=final?'De finale':'Tussenstand · Ronde '+(v.round+1);
 const revealed=acts.slice(0,current).filter(a=>a.person);
 const previous=revealed.map(a=>`<span class="rankTile"><b class="type">${a.pos}</b> ${esc(a.person.name)}</span>`).join('');
 let content;
 if(!p){
  const text=act.scene==='start'?(final?'Wie wint de quiz?':'Wie staat er voor?'):(final?'En de winst gaat naar…':'En op één…');
  content=`<div class="suspense">${cup()}<h2 class="light">${text}</h2><div class="rattle" aria-hidden="true"><i></i><i></i><i></i></div></div>`
 }else{
  const title=act.tied?'Gedeelde winst':'De winnaar';
  content=`${won?shower():''}<div class="presentation">
  <div class="medalist" style="--paper:${paperFor(p)}">
   <div class="halo">${badge(p)}</div><span class="type awardName">${esc(p.name)}</span>
  </div>
  <div class="awardDetails">
   ${won&&final?tag(title):''}
   <h2 class="light placeTitle">${act.tied?'<span>Gedeelde </span>plek':'Plek'} <b>${act.pos}</b></h2>
   <div class="points type">${counter(p.score)} punten</div>
  </div></div>`
 }
 return `<section class="ceremony ${won?'golden':''}">
 <div class="beams" aria-hidden="true"></div>${tag(label)}
 <div class="act" aria-live="polite" aria-atomic="true">${content}</div>
 <div class="rankHistory" aria-label="Eerder getoonde plekken">${previous}</div>
 ${boardControls(acts)}</section>`
}
function totals(v){
 const places=scores(v.list),first=places[0];
 if(!first)return '';
 const final=v.phase==='final',tied=first.people.length>1;
 const high=Math.max(...v.list.map(p=>p.totalSips||0));
 const most=v.list.filter(p=>p.totalSips===high);
 const title=final?tied?'Gedeelde winst!':namesOf(first.people)+' wint!':'Tussenstand';
 const sipInfo=!high?'Geen slokken uitgedeeld':`Meeste slokken · <b>${namesOf(most)}</b> · ${high}${most.length>1?' per persoon':''}`;
 const dense=v.list.length>5;
 return `<section class="totals ${dense?'dense':''}">
 <div class="headline">${cup()}<div>${tag(final?'Eindstand':'Na ronde '+(v.round+1))}<h2 class="light">${title}</h2></div></div>
 <div class="results" style="--rows:${dense?Math.ceil(v.list.length/2):v.list.length}">
 ${places.flatMap(group=>group.people.map(p=>`<div class="resultRow ${group.pos===1?'leader':''}" style="--delay:${Math.min(.62,group.pos*.065)}s;--paper:${paperFor(p)}">
  <span class="position type">${group.pos}</span>${badge(p)}
  <span class="playerName">${esc(p.name)}${p.id===v.id?' (jij)':''}</span>
  <span class="pScore type">${counter(p.score)} pt</span>
  ${v.sips?`<span class="pSips">${counter(p.totalSips||0)} ${p.totalSips===1?'slok':'slokken'}</span>`:''}</div>`)).join('')}
 </div>
 ${v.sips?`<div class="sipInfo">${sipInfo}${v.sipStart?' · geteld vanaf vraag '+(v.sipStart+1):''}</div>`:''}
 ${isHost()?`<div class="actions endControls">${btn('againBoard',icon('again')+' Opnieuw bekijken','small')}${btn('next',final?(role==='demo'?'Terug naar start':'Terug naar lobby'):'Volgende ronde '+icon('next'),'primary')}</div>`:''}
 </section>`
}

