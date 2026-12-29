export const names = ['Daan','Sofie','Mo','Bram','Jesse','Noor','Zoë','Tess']
export const kinds = {quiz:'Pubquiz',write:'Maak ’m af',draw:'Tekenen',pick:'Wie van ons?',vote:'Stemronde'}
export const seconds = {quiz:30,write:50,draw:60,pick:30,vote:35}
export const questions = [
 {type:'quiz',text:'Je proost om middernacht met z’n zessen. Elk duo tikt één keer de glazen tegen elkaar. Hoe vaak hoor je ‘kling’?',options:['6 keer','12 keer','15 keer','30 keer'],key:2,sips:1,why:'De eerste proost met vijf anderen, de volgende nog met vier. Tel maar op. 5 + 4 + 3 + 2 + 1.'},
 {type:'pick',text:'Wie zegt om 23.58 uur dat er nog tijd is om even naar de wc te gaan?'},
 {type:'write',text:'Het is 1 januari, 09.04 uur. Het eerste bericht in de groepsapp is…',examples:['Wie heeft mijn voordeur meegenomen?','Waarom heb ik ineens een tandem?','Mama, dit is de verkeerde groep.']},
 {type:'quiz',text:'Hoeveel vrijdagen de 13e zaten er in 2026?',options:['Eén','Twee','Drie','Vier'],key:2,sips:2,why:'In februari, maart en november viel de dertiende op een vrijdag. Voor de rest van het jaar heb je dus geen excuus.'},
 {type:'draw',text:'Teken de persoon links van je tijdens de nieuwjaarsduik. Zonder naam erbij.'},
 {type:'quiz',text:'Je begint op 31 december om 23.50 uur aan een film van 100 minuten. Hoe laat is de aftiteling?',options:['00.50 uur','01.10 uur','01.30 uur','01.40 uur'],key:2,sips:1,why:'Na tien minuten is het middernacht. Nog anderhalf uur te gaan. Als niemand op pauze drukt.'},
 {type:'pick',text:'Wie zou een Tikkie sturen voor de poedersuiker op de oliebollen?'},
 {type:'write',text:'Bedenk de kop boven het krantenartikel over ons feestje van vanavond.',examples:['Buren vragen om toegift. Politie twijfelt.','Man raakt in gesprek met eigen Ring-deurbel.','Eén bitterbal over, vriendschap voorbij.']},
 {type:'draw',text:'Teken een oliebol die voor het eerst van zijn leven vuurwerk ziet.'},
 {type:'quiz',text:'Een volle schaal oliebollen weegt 1.100 gram. Halfvol weegt hij 650 gram. Wat weegt de lege schaal?',options:['100 gram','150 gram','450 gram','200 gram'],key:3,sips:2,why:'Een halve portie weegt 450 gram. Haal die van 650 gram af en er blijft 200 gram over.'},
 {type:'write',text:'Maak het goede voornemen af. In 2027 ga ik écht stoppen met…',examples:['…‘ben onderweg’ appen vanuit bed.','…mijn schermtijd bekijken.','…een waterfles meenemen als persoonlijkheid.']},
 {type:'quiz',text:'Op welke dag van de week begint 2027?',options:['Donderdag','Vrijdag','Zaterdag','Zondag'],key:1,sips:1,why:'Vrijdag 1 januari. Je hebt dus een heel weekend om bij te komen.'}
]
export const interludes = [
 ['Laatste nieuws','{naam} zegt onderweg te zijn.','Onze verslaggever staat bij het huis. De douche gaat net aan.'],
 ['Even reclame','Nu ook verkrijgbaar. Het Tikkie van {naam}.','Met een betaalverzoek van 3 cent voor het gebruik van de deurbel.'],
 ['Het weer van morgen','Rond {naam} hangt morgen dichte mist.','Tegen het middaguur trekt die op. Dan komen de eerste herinneringen terug.']
]
export const shuffle = values => {
 const a=values.slice()
 for(let n=a.length-1;n>0;n--){const j=Math.floor(Math.random()*(n+1));[a[n],a[j]]=[a[j],a[n]]}
 return a
}
export function game(deck) {
 return {deck,players:[],phase:'lobby',round:-1,step:0,ends:0,sips:true,voices:true,duration:1,answers:{},votes:{},entries:[],rows:[]}
}
export function addPlayer(g,id) {
 if(g.phase!=='lobby'||!Number.isInteger(id)||!names[id]||g.players.some(p=>p.id===id))return false
 g.players.push({id,score:0,online:true})
 return true
}
export const rank=g=>g.players.slice().sort((a,b)=>b.score-a.score)
export function phase(g,mode,seconds=0) {
 g.phase=mode
 g.step++
 g.ends=seconds?Date.now()+seconds*1000:0
 g.time=seconds
}
export function ask(g) {
 g.round++
 g.answers={};g.votes={};g.entries=[];g.rows=[]
 const q=g.deck[g.round]
 phase(g,'ask',Math.round(seconds[q.type]*g.duration))
}
export function eligible(g,id){
 if(g.phase==='vote')return g.entries.some(e=>e.id!==id)
 return g.phase==='ask'
}
export function submitted(g,id){
 return Object.hasOwn(g.phase==='vote'?g.votes:g.answers,id)
}
export function submit(g,id,step,value) {
 if(step!==g.step||!g.players.some(p=>p.id===id)||!eligible(g,id)||submitted(g,id)||(g.ends&&Date.now()>g.ends))return false
 if(g.phase==='vote'){
  if(!Number.isInteger(value)||!g.entries[value]||g.entries[value].id===id)return false
  g.votes[id]=value
  return true
 }
 const q=g.deck[g.round]
 if(q.type==='quiz'&&(!Number.isInteger(value)||value<0||value>=q.options.length))return false
 if(q.type==='pick'&&!g.players.some(p=>p.id===value))return false
 if(q.type==='write'){
  if(typeof value!=='string'||!value.trim()||value.length>100)return false
  value=value.trim()
 }
 if(q.type==='draw'&&(typeof value!=='string'||value.length>95000||!/^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(value)))return false
 g.answers[id]=value
 return true
}
export function reveal(g) {
 if(!['ask','vote'].includes(g.phase))return
 const q=g.deck[g.round]
 const creative=['draw','write'].includes(q.type)
 if(creative&&g.phase==='ask'){
  g.entries=shuffle(g.players.filter(p=>submitted(g,p.id)).map(p=>({id:p.id,value:g.answers[p.id]})))
  if(g.entries.length&&g.players.some(p=>p.online&&g.entries.some(e=>e.id!==p.id))){
   phase(g,'vote',Math.round(seconds.vote*g.duration))
   return
  }
 }
 const count=id=>Object.values(q.type==='pick'?g.answers:g.votes).filter(v=>v===id).length
 const max=q.type==='pick'?Math.max(0,...g.players.map(p=>count(p.id))):0
 g.rows=g.players.map(p=>{
  const value=g.answers[p.id]
  const votes=creative?Math.max(0,count(g.entries.findIndex(e=>e.id===p.id))):q.type==='pick'?count(p.id):0
  const correct=q.type==='quiz'?value===q.key:q.type==='pick'?max>0&&count(value)===max:votes>0
  const bonus=g.round===g.deck.length-1?2:1
  const points=(creative?votes*100:correct?100:0)*bonus
  const sips=g.sips&&q.type==='quiz'&&value!==undefined&&!correct?q.sips:0
  p.score+=points
  return {id:p.id,value,correct,points,sips,votes,score:p.score}
 }).sort((a,b)=>b.votes-a.votes||b.points-a.points||b.score-a.score)
 phase(g,'result')
}
export function advance(g){
 switch(g.phase){
  case 'lobby':if(g.players.some(p=>p.online))phase(g,'intro',9.6);break
  case 'intro':case 'break':ask(g);break
  case 'ask':case 'vote':reveal(g);break
  case 'result':
   if(g.round===g.deck.length-1)phase(g,'final')
   else if((g.round+1)%3===0){
    const who=g.players[Math.floor(Math.random()*g.players.length)].id
    const script=interludes[(Math.floor(g.round/3))%interludes.length]
    g.clip={who,lines:script.map(line=>line.replace('{naam}',names[who]))}
    phase(g,'break',7.4)
   }else ask(g)
   break
  case 'final':
   g.players=g.players.filter(p=>p.online).map(p=>({...p,score:0}))
   g.round=-1;g.answers={};g.votes={};g.rows=[];g.entries=[]
   phase(g,'lobby')
 }
}
// A phone receives just the current question. Submissions are revealed only after closing.
export function view(g,id) {
 const q=g.deck[g.round]
 const state={phase:g.phase,step:g.step,round:g.round,total:g.deck.length,time:g.time,remaining:Math.max(0,g.ends-Date.now()),players:g.players,sips:g.sips,clip:g.clip,id}
 if(q)state.q={type:q.type,text:q.text,options:q.options,sips:g.sips?q.sips:0}
 if(g.phase==='result'){
  state.rows=g.rows; state.q.key=q.key;state.q.why=q.why
 }
 if(g.phase==='vote')state.entries=g.entries.map(e=>({value:e.value,mine:e.id===id}))
 state.sent=submitted(g,id)
 state.can=eligible(g,id)
 return state
}
