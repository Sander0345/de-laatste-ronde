'use strict';
// A .pptx is a ZIP. Read just the slide XML and its own embedded media.
// No slide HTML, scripts or external links are opened.
async function slideArchive(file){
 const fail=()=>{throw Error('Kies een opgeslagen PowerPoint in .pptx-formaat.')};
 if(file.size<22||file.size>650*1024*1024)fail();
 const read=async(off,size)=>new DataView(await file.slice(off,off+size).arrayBuffer());
 const tail=await read(Math.max(file.size-65557,0),65557);
 let e=tail.byteLength-22;
 while(e>=0&&tail.getUint32(e,true)!==0x06054b50)e--;
 if(e<0)fail();
 const count=tail.getUint16(e+10,true),len=tail.getUint32(e+12,true);
 if(count>12000||len>8000000)fail();
 const dir=await read(tail.getUint32(e+16,true),len);
 const index=new Map(),decode=new TextDecoder();
 for(let i=0,k=0;i<count;i++){
  if(dir.getUint32(k,true)!==0x02014b50)fail();
  const n=dir.getUint16(k+28,true),path=decode.decode(new Uint8Array(dir.buffer,k+46,n));
  index.set(path,{method:dir.getUint16(k+10,true),size:dir.getUint32(k+20,true),raw:dir.getUint32(k+24,true),offset:dir.getUint32(k+42,true)});
  k+=46+n+dir.getUint16(k+30,true)+dir.getUint16(k+32,true)
 }
 let quota=720*1024*1024;
 async function entry(path,mime=''){
  const item=index.get(path);
  if(!item||(!mime&&item.raw>5000000)||(quota-=item.raw)<0)fail();
  const h=await read(item.offset,30);
  if(h.getUint32(0,true)!==0x04034b50)fail();
  const start=item.offset+30+h.getUint16(26,true)+h.getUint16(28,true);
  let blob=file.slice(start,start+item.size,mime);
  if(item.method===8){
   if(!window.DecompressionStream)throw Error('Open de quiz in een recente versie van Safari of Chrome.');
   const reader=blob.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
   const parts=[];let size=0;
   for(;;){
    const {value,done}=await reader.read();if(done)break;
    if((size+=value.byteLength)>item.raw){await reader.cancel();fail()}
    parts.push(value)
   }
   blob=new Blob(parts,{type:mime})
  }
  if(blob.size!==item.raw)fail();
  return blob
 }
 async function xml(path){
  const source=await (await entry(path)).text();
  if(/<!DOCTYPE|<!ENTITY/i.test(source))fail();
  const doc=new DOMParser().parseFromString(source,'application/xml');
  if(doc.querySelector('parsererror'))fail();
  return doc
 }
 async function relations(path){
  const split=path.lastIndexOf('/')+1,folder=path.slice(0,split),relPath=folder+'_rels/'+path.slice(split)+'.rels';
  const map=new Map();
  if(!index.has(relPath))return map;
  for(const node of (await xml(relPath)).getElementsByTagNameNS('*','Relationship')){
   const target=node.getAttribute('Target')||'';
   if(!target||node.getAttribute('TargetMode')==='External'||/[:?#\\]/.test(target))continue;
   const dest=new URL(target,'https://slides.invalid/'+folder).pathname.slice(1);
   if(index.has(dest))map.set(node.getAttribute('Id'),dest)
  }
  return map
 }
 return {xml,entry,relations}
}
const slideNodes=(root,tag)=>root?Array.from(root.getElementsByTagNameNS('*',tag)):[];
const relationId=(node,name='id')=>node?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships',name);
const mediaTypes={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',webp:'image/webp',mp4:'video/mp4',m4v:'video/mp4',mov:'video/quicktime'};
async function readSlides(file,progress=()=>{}){
 const zip=await slideArchive(file),doc='ppt/presentation.xml',refs=await zip.relations(doc);
 const paths=slideNodes(await zip.xml(doc),'sldId').map(n=>refs.get(relationId(n)));
 const items=[],assets=new Map(),id=key();
 async function add(path){
  const type=mediaTypes[path?.split('.').pop().toLowerCase()];
  if(!type||!path?.startsWith('ppt/media/'))return '';
  const src=id+'/'+path;
  if(!assets.has(src))assets.set(src,await zip.entry(path,type));
  return src
 }
 for(const path of paths){
  const slide=await zip.xml(path),links=await zip.relations(path);
  if(slide.documentElement.getAttribute('show')==='0')continue;
  const lines=slideNodes(slide,'p').map(p=>slideNodes(p,'t').map(t=>t.textContent).join('').replace(/\s+/g,' ').trim()).filter(Boolean);
  const pictures=[];
  for(const pic of slideNodes(slide,'pic')){
   const image=await add(links.get(relationId(slideNodes(pic,'blip')[0],'embed')));
   const video=await add(links.get(relationId(slideNodes(pic,'media')[0],'embed')||relationId(slideNodes(pic,'videoFile')[0],'link')));
   if(!image&&!video)continue;
   const crop=slideNodes(pic,'srcRect')[0];
   const cut=['l','t','r','b'].map(edge=>Math.max(0,Math.min(.95,Number(crop?.getAttribute(edge)||0)/100000)));
   if(cut[0]+cut[2]>=1||cut[1]+cut[3]>=1)cut.fill(0);
   pictures.push({image,video,cut})
  }
  items.push({lines,pictures});
  progress(items.length,paths.length)
 }
 return {items,assets,id}
}
function compileSlides({items,assets,id}){
 const questions=[],opening=[],empty=[],unresolved=[];
 let last=null,skip=false;
 for(const {lines,pictures} of items){
  const [title='',...body]=lines,number=title.match(/^vraag\s*(\d+)\s*[:.]?$/i);
  if(number){
   const choices=[],parts=[];
   for(const line of body){
    const opt=line.match(/^([A-K])\s*[.:;)]\s*(.+)$/i);
    if(opt){choices.push(opt[2]);continue}
    if(!choices.length)parts.push(line);else choices[choices.length-1]+=' '+line
   }
   const prompt=parts.join(' ');
   skip=!prompt;
   if(skip){empty.push(+number[1]);continue}
   last={source:+number[1],q:prompt,a:choices,k:null,j:'',s:null,spoken:'',askMedia:pictures,answerMedia:[],after:[],deck:id};
   questions.push(last);
  }else if(/^antwoord\b/i.test(title)&&last&&!skip){
   const answer=[title.replace(/^antwoord\s*:?\s*/i,''),...body].filter(Boolean);
   last.answerMedia.push(...pictures);
   const answerText=answer[0]||'';
   const letter=answerText.match(/^([A-K])(?:\b|[,.!:])/i);
   if(/^alle(?:maal)?\b.*\bgoed\b/i.test(answerText)){last.all=true;last.k=0}
   else if(letter)last.k=letter[1].toUpperCase().charCodeAt(0)-65;
   else if(!last.a.length&&answerText){
    const name=answerText.replace(/[!.,?]+$/,'').trim();
    const same=s=>s.toLowerCase().replace(/(.)\1+$/,'$1');
    const correct=castNames.findIndex(n=>same(n)===same(name));
    if(correct!==-1){last.a=[...castNames];last.k=correct;last.faces=true}
   }
   last.j=(last.all?answer:letter?answer.slice(1):[]).join(' ');
   if(letter){
    const pair=answerText.match(/^([A-K])\s+(?:en|&)\s+([A-K])\b/i)
     ||answerText.match(/^([A-K])\b.*\bmaar\s+([A-K])\s+is\s+(?:stiekem\s+)?ook\s+goed\b/i);
    if(pair){
     const other=pair[2].toUpperCase().charCodeAt(0)-65;
     if(other!==last.k&&other<last.a.length)last.also=[other]
    }
   }
   if(letter&&answerText.length>56)last.j=[answerText.slice(1).replace(/^[\s,.!:-]+/,''),last.j].join(' ').trim()
  }else if(!skip&&(lines.length||pictures.length)){
   const page={title,lines:body,pictures,rules:/^spelregels/i.test(title)};
   // A heads-up belongs to the next scene, without an extra scoreboard.
   if(/^(?:kleine\s+)?(?:trigger|waarschuwing)\b/i.test(title))page.interlude=true;
   if(last)last.after.push(page);else opening.push(page)
  }
 }
 if(!questions.length)throw Error('Geen vragen gevonden. Begin elke vraagdia met ‘Vraag 1’, ‘Vraag 2’, enzovoort.');
 for(const q of questions){
  if(q.a.length<2||q.a.length>11)throw Error('Controleer vraag '+q.source+'. Gebruik twee tot elf opties of een naam uit de groep als antwoord.');
  if(q.k===null||q.k<0||q.k>=q.a.length){q.k=null;unresolved.push(q.source)}
 }
 questions[0].opening=opening;
 const photos=new Set(),videos=new Set();
 for(const {pictures} of items)for(const {image,video} of pictures){
  if(video)videos.add(video);else if(image)photos.add(image)
 }
 return {id,name:opening[0]?.title||'Pubquiz',questions,empty,unresolved,
  photos:photos.size,videos:videos.size}
}

// Keep media outside the room state. Each revision has its own IDs, so another
// import never swaps media in a saved game.
let photoStore,temporaryAssets=new Map(),sessionDeck=null;
function photoDB(){
 if(!photoStore)photoStore=new Promise((resolve,reject)=>{
  const req=indexedDB.open('dlr.monsters.media',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('images');
  req.onsuccess=()=>resolve(req.result);
  req.onerror=()=>reject(req.error)
 });
 return photoStore
}
async function storePhotos(assets){
 const db=await photoDB();
 await new Promise((resolve,reject)=>{
  const tx=db.transaction('images','readwrite');
  tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
  const store=tx.objectStore('images');
  for(const [id,blob] of assets)store.put(blob,id)
 })
}
async function readPhoto(id){
 if(temporaryAssets.has(id))return temporaryAssets.get(id);
 const db=await photoDB();
 return new Promise((resolve,reject)=>{
  const req=db.transaction('images').objectStore('images').get(id);
  req.onsuccess=()=>req.result?resolve(req.result):reject(Error('Bestand ontbreekt'));
  req.onerror=()=>reject(req.error)
 })
}
// Houd de brondata en de namen van andere presentaties intact.
function quizTitle(name){return name==='Cherso boes kroes'?'De Cherso boes kroes':name}
function savedDeck(){
 const pack=sessionDeck||getLocal('powerpoint');
 return pack?.questions?.length&&pack.questions.every(validQuestion)?includeNewFaces(pack):null
}
function importButton(){
 const pack=savedDeck();
 return btn('presentation',pack?esc(quizTitle(pack.name))+' · '+pack.questions.length+' vragen':'PowerPoint inladen','deckButton')
}
function deckDialog(){
 const pack=savedDeck();
 const info=pack?`<div class="deckStats">${tag(roundNumber(pack.questions,pack.questions.length-1)+1+' rondes')}${tag(pack.questions.length+' vragen')}${tag(pack.photos+' foto’s')}${tag(pack.videos+' filmpjes')}</div>`:'';
 modal(pack?esc(quizTitle(pack.name)):'PowerPoint',`${info}
 ${pack&&role==='home'?`<div class="actions">${btn('host',icon('play')+' Quiz hosten','primary')}${btn('demo','Test met de groep','small')}${pack.videos?btn('testMedia','Beeld en geluid testen','small'):''}</div>`:''}
 <div id="importStatus" role="status"></div>
 ${pack&&pack.unresolved.length?`<p>Nog geen antwoord bij vraag ${pack.unresolved.join(' en ')}. Vul dit in bij Vragen in de lobby. Tot die tijd telt de vraag niet mee.</p>`:''}
 ${pack&&pack.empty.length?`<p class="note">${pack.empty.length} lege vraagdia’s overgeslagen.</p>`:''}
 ${pack?.private?'<p class="note">Houd de hostlink voor jezelf. Spelers scannen straks de QR-code in de lobby.</p>':''}
 <div class="replaceDeck">
 <p>${pack?'Een nieuwe versie? Kies je PowerPoint op deze laptop. Alleen deze browser krijgt de wijzigingen.':'Kies een .pptx op je laptop. De vragen en beelden blijven in deze browser.'}</p>
 <button type="button" class="btn ${pack?'small':'primary'}" data-a="browse">${pack?'Nieuwe versie kiezen':'Kies PowerPoint'}</button>
 </div>`)
}
function carryAnswers(pack,previous){
 if(!previous||pack.name!==previous.name)return;
 for(const q of pack.questions){
  if(q.k!==null)continue;
  const old=previous.questions.find(o=>o.source===q.source&&(o.original||o.q)===q.q);
  if(!old||old.k===null||q.a.length!==old.a.length)continue;
  const letters=[old.k,...old.also||[]];
  const clean=x=>x.replace(/[^\p{L}\p{N}]+/gu,'').toLowerCase();
  if(!letters.every(i=>clean(q.a[i])===clean(old.a[i])))continue;
  q.k=old.k;q.also=old.also;q.all=old.all
 }
 pack.unresolved=pack.questions.filter(q=>q.k===null).map(q=>q.source)
}
let loadingDeck=false;
async function importDeck(file){
 if(!file||loadingDeck||!(role==='home'||role==='host'&&phase==='lobby'))return;
 const initialRoom=room,initialRole=role;
 loadingDeck=true;
 const status=$('#importStatus');
 const inform=text=>{if(status)status.textContent=text};
 const active=[...dlg.querySelectorAll('button')];active.forEach(b=>b.disabled=true);
 const keep=e=>e.preventDefault();dlg.addEventListener('cancel',keep);
 inform('De presentatie wordt ingelezen…');
 try{
  const x=await readSlides(file,(n,total)=>inform('Dia '+n+' van '+total));
  const pack=compileSlides(x);carryAnswers(pack,savedDeck());
  inform('Foto’s en filmpjes bewaren…');
  let saved=false;
  try{
   await storePhotos(x.assets);saved=putLocal('powerpoint',pack)
  }catch{}
  temporaryAssets=x.assets;readyMedia.clear();checkedPhotos.clear();checkedVideos.clear();inlineVideos.clear()
  sessionDeck=pack;
  if(role!==initialRole||room!==initialRoom||phase!=='lobby')return;
  questions=defaultQuestions();templateName=pack.name;
  if(role==='host'){seq++;update()}else home();
  deckDialog();$('#importStatus').textContent=saved?'Klaar. Nieuwe kamers laden deze quiz vanzelf.':'De quiz werkt in dit tabblad. Opslaan in deze browser is mislukt.'
 }catch(err){
  inform(err.message||'Inladen mislukt. Kies een geldig .pptx-bestand.')
 }finally{loadingDeck=false;active.forEach(b=>b.disabled=false);dlg.removeEventListener('cancel',keep)}
}
function addEncore(pack,video){
 const pages=pack.questions.at(-1).after;
 if(pages.some(page=>page.encore))return;
 pages.push({title:'Nog eentje dan!',lines:[],pictures:[{video,image:''}],encore:true});
 pack.videos++
}
function roundEnds(set,i){
 if(i===set.length-1)return true;
 const boundary=q=>q.after?.some(scene=>!scene.interlude);
 return set.some(boundary)?!!boundary(set[i]):(i+1)%4===0
}
function roundNumber(set,i){return set.slice(0,i).filter((q,n)=>roundEnds(set,n)).length}
function openingPages(){return questions[0]?.opening||[]}
function extraPage(){
 if(phase==='opening')return openingPages()[slide];
 if(phase==='break')return questions[idx].after[slide]
}
function sceneScreen(v){
 if(!isHost())return `${tag(v.phase==='break'?'Tussendoor':'De quiz begint')}<h2 class="light">Kijk naar het grote scherm</h2>`;
 const scene=extraPage(),pages=phase==='opening'?openingPages():questions[idx].after;
 const ahead=pages[slide+1]?.encore?'Slotfilmpje':slide<pages.length-1?'Verder':phase==='opening'?'Eerste vraag':idx===questions.length-1?'Eindstand':roundEnds(questions,idx)?'Tussenstand':'Volgende vraag';
 const lines=scene.rules?['Iedereen speelt voor zichzelf.','Gebruik je telefoon om te antwoorden.','Als iedereen heeft gekozen, heb je nog drie seconden om te wisselen.',sips?`Per fout antwoord ${sipCount} ${sipCount===1?'slok':'slokken'}. Water telt ook.`:'Een goed antwoord levert 100 punten op.']:scene.lines;
 return `<section class="scenePage stack">${tag(scene.encore?'De finale':phase==='break'?'Tussendoor':scene.rules?'Zo speel je mee':'Oud &amp; nieuw')}
 <h2 class="light">${esc(quizTitle(scene.title))}</h2>
 ${lines.length?`<div class="box sceneText">${lines.map(s=>`<p>${esc(s)}</p>`).join('')}</div>`:''}
 ${btn('next',ahead+' '+icon('next'),'primary')}</section>`
}
function mediaFor(v){
 if(v?.phase==='cover')return openingPages()[0]?.pictures||[];
 if(!v||!isHost())return [];
 const q=questions[v.idx];
 if(v.phase==='opening'||v.phase==='break')return extraPage()?.pictures||[];
 if(v.phase==='ask'||v.phase==='reveal'){
  if(v.result?.done&&q.answerMedia?.length)return q.answerMedia;
  return q.askMedia||[]
 }
 return []
}
// Keep compressed image data in the host tab. No photo URLs in player state.
// A projected photo never depends on the lifetime of a previous slide's URL.
const readyMedia=new Map(),checkedPhotos=new Set();
function withinTime(promise,ms){
 let timer;
 const deadline=new Promise((_,fail)=>{timer=setTimeout(()=>fail(Error('Beeld laden duurt te lang.')),ms)});
 return Promise.race([promise,deadline]).finally(()=>clearTimeout(timer))
}
function dataSource(bytes,type){
 if(bytes.toBase64)return 'data:'+type+';base64,'+bytes.toBase64();
 const chunks=[];
 for(let i=0;i<bytes.length;i+=16384)chunks.push(String.fromCharCode(...bytes.subarray(i,i+16384)));
 return 'data:'+type+';base64,'+btoa(chunks.join(''))
}
async function prepareAsset(id){
 const local=temporaryAssets.get(id);
 if(local?.b64&&local.type.startsWith('image/'))return 'data:'+local.type+';base64,'+local.b64;
 const blob=await readPhoto(id);
 if(!blob?.size)throw Error('Leeg beeldbestand.');
 const bytes=new Uint8Array(await blob.arrayBuffer());
 if(bytes.byteLength!==blob.size)throw Error('Onvolledig beeldbestand.');
 if(blob.type.startsWith('video/'))return new Blob([bytes],{type:blob.type});
 return dataSource(bytes,blob.type)
}
function assetFor(id){
 if(!readyMedia.has(id)){
  const request=withinTime(prepareAsset(id),8000).catch(error=>{
   if(readyMedia.get(id)===request)readyMedia.delete(id);
   throw error
  });
  readyMedia.set(id,request)
 }
 return readyMedia.get(id)
}
function loadStill(source){
 return new Promise((ok,fail)=>{
  const photo=new Image();
  const timer=setTimeout(()=>finish(false),5000);
  function finish(success){
   clearTimeout(timer);photo.onload=photo.onerror=null;
   if(success&&photo.naturalWidth&&photo.naturalHeight)ok(photo);
   else fail(Error('Foto kon niet worden geopend.'))
  }
  photo.alt='Foto uit de quiz';
  photo.onload=()=>finish(true);photo.onerror=()=>finish(false);
  photo.src=source
 })
}
async function openStill(id,current=()=>true,display=false){
 for(let attempt=0;attempt<3;attempt++){
  if(!current())return null;
  let url;
  try{
   const source=await assetFor(id);
   if(!current())return null;
   // If the decoder rejects an inline image, try a separate in-memory file.
   if(attempt===1&&typeof URL.createObjectURL==='function'){
    const comma=source.indexOf(','),raw=atob(source.slice(comma+1));
    const bytes=new Uint8Array(raw.length);
    for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
    url=URL.createObjectURL(new Blob([bytes],{type:source.slice(5,source.indexOf(';'))}))
   }
   const photo=await loadStill(url||source);
   if(!current())return null;
   if(url&&display){stillSource=url;url=''}
   checkedPhotos.add(id);
   return photo
  }catch(err){
   if(!current())return null;
   if(attempt===2){readyMedia.delete(id);checkedPhotos.delete(id);throw err}
   if(attempt===1)readyMedia.delete(id);
   await new Promise(resolve=>setTimeout(resolve,150*(attempt+1)))
  }finally{if(url)URL.revokeObjectURL(url)}
 }
}
function pictureList(set){
 const items=new Map();
 for(const q of set){
  const pages=[...(q.opening||[]),...(q.after||[])];
  for(const p of [...pages.flatMap(page=>page.pictures||[]),...q.askMedia||[],...q.answerMedia||[]]){
   if(p.image)items.set(p.image,false);
   if(p.video)items.set(p.video,true)
  }
 }
 return [...items]
}
// Check a decoded frame, not just the presence of the MP4 bytes.
const checkedVideos=new Set(),inlineVideos=new Map();
async function videoURL(id,inline=false){
 const blob=await assetFor(id);
 if(!inline&&!inlineVideos.has(id)&&typeof URL.createObjectURL==='function')return URL.createObjectURL(blob);
 if(!inlineVideos.has(id))inlineVideos.set(id,dataSource(new Uint8Array(await blob.arrayBuffer()),blob.type));
 return inlineVideos.get(id)
}
function releaseVideo(url){if(url?.startsWith('blob:'))URL.revokeObjectURL(url)}
function firstFrame(url){
 return new Promise((resolve,reject)=>{
  const clip=document.createElement('video');
  clip.playsInline=true;clip.defaultMuted=true;clip.muted=true;clip.preload='auto';
  const timer=setTimeout(()=>done(false),10000);
  function done(ok){
   clearTimeout(timer);
   clip.onloadeddata=clip.oncanplay=clip.onerror=null;
   const valid=ok&&clip.videoWidth>0&&clip.videoHeight>0&&clip.readyState>=2&&clip.duration>0&&Number.isFinite(clip.duration);
   clip.removeAttribute('src');clip.load();
   if(valid)resolve();else reject(Error('Geen videobeeld.'))
  }
  clip.onloadeddata=clip.oncanplay=()=>done(true);
  clip.onerror=()=>done(false);
  clip.src=url;clip.load()
 })
}
async function checkClip(id,current){
 for(const inline of [false,true]){
  if(!current())return;
  let url;
  try{
   url=await videoURL(id,inline);
   if(!current())return;
   await firstFrame(url);
   if(current())checkedVideos.add(id);
   return
  }catch(err){
   if(inline){readyMedia.delete(id);inlineVideos.delete(id);throw err}
  }finally{releaseVideo(url)}
 }
}
function clipList(set){
 const clips=[];
 function add(items,where){
  for(const item of items||[])if(item.video)clips.push({id:item.video,where})
 }
 set.forEach((q,i)=>{
  for(const page of q.opening||[])add(page.pictures,'Intro');
  add(q.askMedia,'Vraag '+(i+1));add(q.answerMedia,'Antwoord '+(i+1));
  for(const page of q.after||[])add(page.pictures,'Na vraag '+(i+1))
 });
 return clips
}
function mediaTest(){
 const set=defaultQuestions(),clips=clipList(set);
 checkBeforePlay(set,()=>{
  const ready=pictureList(set).length;
  modal('Beeld en geluid',`<p role="status">Alle ${ready} bestanden zijn ingelezen. ${clips.length?'Kies een filmpje en druk op afspelen om het geluid te testen.':''}</p>
   ${clips.length?`<label>Filmpje <select id="testClip">${clips.map((clip,i)=>`<option value="${i}">${i+1} / ${clips.length} · ${clip.where}</option>`).join('')}</select></label>
   <video controls playsinline preload="auto" style="width:100%;height:34svh;background:var(--ink);display:block"></video>`:''}
   <div class="actions">${btn('close','Klaar','primary')}</div>`);
  if(!clips.length)return;
  const list=$('#testClip'),player=dlg.querySelector('video');
  let current='',turn=0;
  function resetClip(){
   turn++;player.pause();player.removeAttribute('src');player.load();releaseVideo(current);current=''
  }
  async function chooseClip(){
   resetClip();const version=turn;
   try{
    const url=await videoURL(clips[+list.value].id);
    if(version!==turn||!dlg.open||!player.isConnected){releaseVideo(url);return}
    current=url;player.src=current
   }catch{message('Open de beeldtest opnieuw.')}
  }
  list.onchange=chooseClip;dlg.addEventListener('close',function endPreviewClip(){
   if(dlg.open&&player.isConnected)return;
   dlg.removeEventListener('close',endPreviewClip);resetClip()
  });chooseClip()
 })
}


async function checkBeforePlay(set,begin){
 const files=pictureList(set);
 const pending=files.filter(([id,video])=>video?!checkedVideos.has(id):!checkedPhotos.has(id));
 if(!pending.length)return begin();
 const origin=room,step=phase,who=role;
 modal('Beeld controleren',`<p id="mediaProgress" role="status">Foto’s en filmpjes klaarzetten…</p>
  <progress style="width:100%" max="${files.length}" value="${files.length-pending.length}"></progress>`);
 const label=$('#mediaProgress'),bar=dlg.querySelector('progress');
 const current=()=>dlg.open&&label.isConnected&&room===origin&&phase===step&&role===who;
 let done=files.length-pending.length,index=0;
 async function check(){
  while(index<pending.length&&current()){
   const [id,video]=pending[index++];
   try{
    if(video)await checkClip(id,current);else await openStill(id,current)
   }catch{
    const where=video?clipList(set).find(clip=>clip.id===id)?.where:null;
    throw Error(video?'Het filmpje bij '+(where||'deze dia').toLowerCase()+' geeft geen beeld.':'Een foto kon niet worden geopend.')
   }
   if(!current())return;
   bar.value=++done;label.textContent='Beeld controleren · '+done+' van '+files.length
  }
 }
 try{await Promise.all([check(),check()])}
 catch(error){
  if(!current())return;
  modal('Beeld nog niet klaar',`<p>${esc(error.message)} Probeer het opnieuw. Blijft dit gebeuren, open dan de privélink of het complete hostbestand opnieuw.</p>
   <div class="actions"><button type="button" class="btn primary" id="checkAgain">Opnieuw controleren</button>${btn('close','Terug','small')}</div>`);
  $('#checkAgain').onclick=()=>checkBeforePlay(set,begin);
  return
 }
 if(current()){dlg.close();begin()}
}
let projection=null,filmIndex=0,stillSource='',videoSource='',frameVersion=0,cycleTimer;
function closePicture(){
 const screen=$('#projector');if(!screen)return;
 frameVersion++;clearTimeout(cycleTimer);
 const clip=screen.querySelector('video');
 if(clip){
  clip.onloadedmetadata=clip.onloadeddata=clip.onerror=clip.onvolumechange=clip.onended=null;
  clip.pause();clip.removeAttribute('src');clip.load()
 }
 screen.replaceChildren();screen.hidden=true;screen.className='';
 if(stillSource){URL.revokeObjectURL(stillSource);stillSource=''}
 releaseVideo(videoSource);
 videoSource='';projection=null
}
function zoomPhoto(){
 const screen=$('#projector');if(!screen||screen.hidden)return;
 const enlarged=screen.classList.toggle('enlarged');
 screen.querySelector('.zoomLabel').textContent=enlarged?'Terug naar de quiz':'Groter bekijken'
}
async function project(v,index=0,force=false){
 const screen=$('#projector'),items=mediaFor(v);
 if(!screen)return;
 if(!items.length){if(!screen.hidden)closePicture();return}
 if(projection===items&&!force)return;
 closePicture();projection=items;filmIndex=index;
 const version=frameVersion,picture=items[index],current=()=>version===frameVersion;
 screen.hidden=false;screen.className=picture.video?'movie':'still';screen.style.removeProperty('--ratio');
 screen.innerHTML=`<div class="filmCard"><div class="mediaWindow"><span role="status">Beeld laden…</span></div>
 <div class="filmFooter">
 ${items.length>1&&v.phase!=='cover'?btn('nextPhoto',(index+1)+' / '+items.length+' '+icon('next'),'small'):''}
 <button type="button" data-a="zoom" class="zoomLabel type" disabled>Groter bekijken</button>
 ${picture.video?btn('videoSound','Met geluid','small','disabled'):''}</div></div>`;
 const pane=screen.querySelector('.mediaWindow'),zoom=screen.querySelector('.zoomLabel'),soundButton=screen.querySelector('[data-a="videoSound"]');
 function unavailable(){
  if(!current())return;
  clearTimeout(cycleTimer);
  pane.onclick=null;zoom.disabled=true;
  if(soundButton)soundButton.disabled=true;
  pane.innerHTML=`<div role="alert">Dit beeld kon niet laden.<br><button class="btn small" type="button">Opnieuw laden</button></div>`;
  pane.querySelector('button').onclick=()=>{if(current())project(v,index,true)}
 }
 function layout(media,w,h){
  if(!current()||!w||!h)return;
  const [l,t,r,b]=picture.video?[0,0,0,0]:picture.cut||[0,0,0,0];
  const ratio=w*(1-l-r)/(h*(1-t-b));
  screen.style.setProperty('--ratio',ratio);
  Object.assign(media.style,{width:100/(1-l-r)+'%',height:100/(1-t-b)+'%',left:-100*l/(1-l-r)+'%',top:-100*t/(1-t-b)+'%'});
  screen.classList.add('loaded');zoom.disabled=false
 }
 try{
  if(picture.video){
   const poster=picture.image?await assetFor(picture.image).catch(()=>''):'';
   if(!current())return;
   const media=document.createElement('video');
   media.controls=true;media.muted=true;media.defaultMuted=true;media.playsInline=true;media.autoplay=true;media.preload='auto';
   if(poster)media.poster=poster;
   media.onloadedmetadata=()=>layout(media,media.videoWidth,media.videoHeight);
   media.onloadeddata=()=>{
    if(!current())return;
    clearTimeout(cycleTimer);soundButton.disabled=false;
    layout(media,media.videoWidth,media.videoHeight);
    media.play().catch(()=>{if(current()&&media.paused)message('Druk op afspelen in het filmpje.')})
   };
   media.onvolumechange=()=>{soundButton.textContent=media.muted?'Met geluid':'Stil'};
   let attempt=0;
   async function attach(inline){
    const token=++attempt;
    clearTimeout(cycleTimer);
    const url=await videoURL(picture.video,inline);
    if(!current()||attempt!==token){releaseVideo(url);return}
    releaseVideo(videoSource);videoSource=url;
    const retry=()=>{
     if(!current()||attempt!==token)return;
     media.onerror=null;clearTimeout(cycleTimer);
     if(!inline&&url.startsWith('blob:'))attach(true).catch(unavailable);
     else{attempt++;inlineVideos.delete(picture.video);checkedVideos.delete(picture.video);unavailable()}
    };
    media.onerror=retry;cycleTimer=setTimeout(retry,12000);
    media.src=url;media.load()
   }
   pane.replaceChildren(media);
   await attach(false)
  }else{
   const photo=await openStill(picture.image,current,true);
   if(!current()||!photo)return;
   pane.replaceChildren(photo);pane.onclick=zoomPhoto;
   layout(photo,photo.naturalWidth,photo.naturalHeight);
   if(v.phase!=='cover'&&items.length>1){
    const cycle=()=>{if(!current())return;if(screen.classList.contains('enlarged'))cycleTimer=setTimeout(cycle,1000);else nextPhoto()};
    cycleTimer=setTimeout(cycle,6000)
   }
  }
 }catch{unavailable()}
}

function nextPhoto(){
 if(projection?.length)project(view(me),(filmIndex+1)%projection.length,true)
}
function videoSound(){
 const video=$('#projector video');if(!video)return;
 video.muted=!video.muted;
 if(!video.muted){quiet();video.currentTime=0;video.play().catch(()=>message('Klik op afspelen in het filmpje.'))}
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#projector.enlarged'))zoomPhoto()})


// The key is only in the host fragment. Never use it in a request or a QR code.
// Authenticated chunk numbers bind a piece to its position and to this show.
async function unpackShow(fragment,progress){
 const match=/^#host=([a-f0-9]{20})\.(\d{1,3})\.([\w-]{43})$/.exec(fragment);
 if(!match||+match[2]>240||+match[2]<1)throw Error('Controleer of je de hele hostlink hebt geopend.');
 // The existing private invitation follows the latest edition. Saved rooms
 // retain their own media IDs. The fragment and key never leave this browser.
 const [,requested,qty,encoded]=match;
 const latest=requested==='879bd8ee591d1423c44a'&&Number(qty)===38;
 const id=latest?'a5c29fb35c6f0f9013b5':requested,chunkCount=latest?67:Number(qty);
 const raw=Uint8Array.from(atob(encoded.replace(/-/g,'+').replace(/_/g,'/')+'='),x=>x.charCodeAt(0));
 const secret=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt']);
 // Append a separately authenticated clip to this edition only.
 const hasEncore=id==='a5c29fb35c6f0f9013b5'&&chunkCount===67;
 const total=chunkCount+Number(hasEncore);
 const parts=[];let encoreBytes,next=0,done=0;
 async function worker(){
  while(next<total){
   const n=next===chunkCount?'encore':next;
   next++;
   const additionalData=new TextEncoder().encode('dlr7:'+id+':'+chunkCount+':'+n);
   for(let attempt=0;attempt<3;attempt++){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
    try{
     const response=await fetch('show/'+id+'/'+n+'.bin',{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:attempt?'reload':'default'});
     if(!response.ok)throw Error('Onderdeel ontbreekt.');
     const bytes=new Uint8Array(await response.arrayBuffer());
     const decoded=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12),additionalData},secret,bytes.subarray(12));
     if(n==='encore')encoreBytes=decoded;else parts[n]=decoded;
     break
    }catch{
     if(attempt===2)throw Error((n==='encore'?'Het slotfilmpje':'Onderdeel '+(n+1)+' van '+total)+' kon niet worden geladen. Probeer opnieuw of open het gedownloade hostbestand.');
     await new Promise(resolve=>setTimeout(resolve,450*(attempt+1)))
    }finally{clearTimeout(timer)}
   }
   progress(++done,total)
  }
 }
 await Promise.all([worker(),worker(),worker()]);
 const body=new Blob(parts),len=new DataView(await body.slice(0,4).arrayBuffer()).getUint32(0);
 if(len>1000000)throw Error('Onbekend quizbestand.');
 const {pack,files}=JSON.parse(await body.slice(4,4+len).text());
 if(pack?.id!==id||!pack.questions.length||!pack.questions.every(validQuestion))throw Error('Controleer de hostlink.');
 let start=4+len;
 const assets=new Map();
 for(const [name,type,size] of files){
  if(!name.startsWith(id+'/')||!Object.values(mediaTypes).includes(type)||!Number.isSafeInteger(size)||size<=0)throw Error('Onbekend beeldbestand.');
  assets.set(name,new Blob([await body.slice(start,start+size).arrayBuffer()],{type}));start+=size
 }
 if(start!==body.size)throw Error('Onvolledig quizbestand.');
 if(hasEncore){
  const key=id+'/encore.mp4';
  assets.set(key,new Blob([encoreBytes],{type:'video/mp4'}));
  addEncore(pack,key)
 }
 pack.private=true;
 return {pack,assets}
}
let pendingShow='',loadRevision=0;
async function loadPrivateShow(){
 const fragment=location.hash||pendingShow;
 const revision=++loadRevision;
 pendingShow=fragment;
 if(dlg.open)dlg.close();
 try{history.replaceState(null,'',location.pathname+location.search)}catch{}

 page(`<div class="stack loadingShow">${tag('Alleen voor de host')}<h2 class="light">De show wordt klaargezet</h2>${actor(roster[0])}<progress id="showProgress" max="100" value="0"></progress><p role="status" id="loadInfo" class="light">Foto’s en filmpjes laden…</p></div>`);
 const label=$('#loadInfo'),bar=$('#showProgress');
 try{
  const {pack,assets}=await unpackShow(fragment,(n,total)=>{
   bar.value=Math.floor(100*n/total);label.textContent='Foto’s en filmpjes laden · '+bar.value+'%'
  });
  if(revision!==loadRevision)return;
  label.textContent='De quiz wordt bewaard op dit apparaat…';
  let saved=false;
  try{
   await storePhotos(assets);
   if(revision!==loadRevision)return;
   saved=putLocal('powerpoint',pack)
  }catch{if(revision!==loadRevision)return}
  temporaryAssets=assets;readyMedia.clear();checkedPhotos.clear();checkedVideos.clear();inlineVideos.clear()
  pendingShow='';
  sessionDeck=pack;questions=defaultQuestions();templateName=pack.name;
  home();privateCover(pack,saved)
 }catch(err){
  if(revision!==loadRevision)return;
  page(`<section class="stack"><h2 class="light">Laden lukt nog niet</h2>
  <p class="light">${esc(err.name==='Error'?err.message:'Open de volledige privélink in een recente browser en probeer het opnieuw.')}</p>
  <div class="actions">${btn('retryPack','Opnieuw proberen','primary')}${btn('home','Terug naar start','small')}</div></section>`)
 }
}
function privateCover(pack,saved){
 if(saved)try{history.replaceState({dlrCover:pack.id},'',location.pathname+location.search)}catch{}
 const rounds=roundNumber(pack.questions,pack.questions.length-1)+1;
 page(`<section class="stack showCover">
 ${tag('Oud &amp; nieuw · 2026 / 2027')}
 <h1 class="light">${esc(quizTitle(pack.name))}</h1>
 <div class="deckStats">${tag(rounds+' rondes')}${tag(pack.questions.length+' vragen')}${tag(pack.photos+' foto’s')}${tag(pack.videos+' filmpjes')}</div>
 <div class="actions">${btn('host',icon('play')+' Quiz hosten','primary')}${btn('demo','Test met de groep')}</div>
 ${pack.videos?btn('testMedia','Beeld en geluid testen','small'):''}
 ${restoreButton()}
 <button class="rules" data-a="presentation">${icon('edit')} PowerPoint bekijken of vervangen</button>
 <p class="light">Deel alleen de QR-code uit de lobby met je vrienden.</p>
 ${saved?'':'<p class="tag">Bewaar je privélink. Deze browser kan de quiz niet opslaan.</p>'}
 </section>`,1,{phase:'cover'});
 document.body.className='privateCover';$('#nav').innerHTML=sq('coverBack','back','Terug naar start')
}
