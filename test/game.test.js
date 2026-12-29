import {test} from 'node:test'
import assert from 'node:assert/strict'
import {game,advance,submit,questions,view,addPlayer,reveal,rank,names} from '../src/game.js'
function start(deck=questions){
 const g=game(deck)
 for(let i=0;i<names.length;i++)assert.equal(addPlayer(g,i),true)
 assert.equal(addPlayer(g,0),false)
 assert.equal(addPlayer(g,-1),false)
 advance(g);advance(g)
 return g
}
test('Geen antwoorden voor de uitslag, geen dubbele inzendingen',()=>{
 const g=start()
 assert.equal(view(g,0).q.key,undefined)
 assert.equal(submit(g,0,g.step-1,1),false)
 assert.equal(submit(g,0,g.step,5),false)
 assert.equal(submit(g,0,g.step,questions[0].key),true)
 assert.equal(submit(g,0,g.step,0),false)
 submit(g,1,g.step,0)
 advance(g)
 assert.equal(g.players[0].score,100)
 assert.equal(g.rows.find(r=>r.id===1).sips,1)
 assert.equal(g.rows.find(r=>r.id===2).sips,0)
 reveal(g)
 assert.equal(g.players[0].score,100)
})
test('Tekst en tekening zijn anoniem en je kunt niet op jezelf stemmen',()=>{
 for(const index of [2,4]){
  const g=start([questions[index],questions[0]])
  for(const id of [1,2])assert.ok(submit(g,id,g.step,index===2?'grap'+id:'data:image/png;base64,QQ=='))
  advance(g)
  const entries=view(g,1).entries
  assert.ok(entries.every(e=>e.id===undefined))
  assert.equal(submit(g,1,g.step,entries.findIndex(e=>e.mine)),false)
  assert.equal(submit(g,1,g.step,entries.findIndex(e=>!e.mine)),true)
  advance(g)
  assert.equal(rank(g)[0].id,2)
  assert.equal(rank(g)[0].score,100)
 }
})
test('Alle rondes inclusief tussenstukken, gelijke stand en opnieuw spelen',()=>{
 const g=start()
 g.sips=false
 let breaks=0,steps=0
 while(g.phase!=='final'){
  assert.ok(++steps<45)
  if(g.phase==='break')breaks++
  if(g.phase==='ask'){
   const q=g.deck[g.round]
   if(q.type==='quiz'){
    for(const id of [0,1])submit(g,id,g.step,q.key)
    submit(g,3,g.step,(q.key+1)%4)
   }
   if(q.type==='pick'){submit(g,0,g.step,0);submit(g,1,g.step,1)}
  }
  if(g.phase==='result')assert.ok(g.rows.every(row=>!row.sips))
  advance(g)
 }
 assert.equal(breaks,3)
 assert.equal(rank(g)[0].score,800)
 assert.equal(rank(g)[1].score,800)
 advance(g)
 assert.equal(g.phase,'lobby')
 assert.ok(g.players.every(p=>!p.score))
})
