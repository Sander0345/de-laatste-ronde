'use strict';
let voiceId='',pace=1,speechRun=0;
function dutchVoices(){
 if(!window.speechSynthesis)return [];
 const quality=v=>{
  const label=v.name+' '+v.voiceURI;
  let points=/^nl[-_]NL/i.test(v.lang)?8:1;
  if(/premium|natural|neural|natuurlijk|siri|enhanced|verbeterd|online/i.test(label))points+=24;
  if(/google nederlands|google dutch/i.test(label))points+=13;
  if(/compact|espeak|eloquence/i.test(label))points-=6;
  return points+(v.default?1:0)
 };
 return window.speechSynthesis.getVoices().filter(v=>/^nl($|[-_])/i.test(v.lang)).sort((a,b)=>quality(b)-quality(a))
}
function voiceChoices(id){
 const voices=dutchVoices();
 return `<option value="">Automatisch${voices.length?' · '+esc(voices[0].name):' · Nederlands'}</option>`+
 voices.map(v=>`<option value="${esc(v.voiceURI)}" ${id===v.voiceURI?'selected':''}>${esc(v.name)} · ${esc(v.lang)}</option>`).join('')
}
function quiet(){
 speechRun++;
 if(window.speechSynthesis)window.speechSynthesis.cancel()
}
function spreektaal(text){
 return String(text)
 .replace(/\b([01]?\d|2[0-3])[.:]([0-5]\d)[.:]([0-5]\d)\b/g,(_,h,m,s)=>+h+' uur'+(+m?', '+(+m)+' minuten':'')+(+s?' en '+(+s)+' seconden':''))
 .replace(/\b([01]?\d|2[0-3])[.:]([0-5]\d)\s*uur\b/gi,(_,h,m)=>+h+' uur'+(+m?' '+(+m):''))
 .replace(/€\s*(\d+)(?:,(\d{1,2}))?/g,(_,e,c)=>e+' euro'+(+c?' en '+Number(c.padEnd(2,'0'))+' cent':''))
 .replace(/\b2026\b/g,'tweeduizendzesentwintig').replace(/\b2027\b/g,'tweeduizendzevenentwintig')
 .replace(/\bKRATER\b/g,'krater').replace(/&/g,' en ').replace(/[“”‘’]/g,"'").replace(/\s+/g,' ').trim()
}
function say(text,preview=false,id=voiceId,rate=pace){
 quiet();
 if(!window.speechSynthesis||(!preview&&(!speak||!sound)))return;
 const run=speechRun,voices=dutchVoices(),voice=voices.find(v=>v.voiceURI===id)||voices[0];
 const parts=spreektaal(text).match(/[^.!?]+[.!?]*['"]?/g)||[];
 function read(i){
  if(run!==speechRun||i>=parts.length)return;
  const line=parts[i].trim();
  if(!line){read(i+1);return}
  const u=new SpeechSynthesisUtterance(line);
  if(voice)u.voice=voice;
  u.lang=voice?.lang||'nl-NL';u.rate=Math.min(1.25,Math.max(.75,Number(rate)||1))*(line.endsWith('?') ? .97 : 1);
  u.pitch=1;
  u.onend=()=>{if(i+1<parts.length&&run===speechRun)setTimeout(()=>read(i+1),195)};
  u.onerror=ev=>{if(run===speechRun&&!['interrupted','canceled'].includes(ev.error)){
   const status=$('#voiceNote');if(status)status.textContent='Deze stem werkt hier niet. Kies een andere Nederlandse stem.';
   else message('Voorlezen lukt niet. Controleer de stem bij Spelopties.')
  }};
  window.speechSynthesis.speak(u)
 }
 read(0)
}
function voiceFields(){
 if(!window.speechSynthesis)return '<p>Deze browser kan geen vragen voorlezen.</p>';
 return `<label class="narrow"><input type="checkbox" name="speak" ${speak?'checked':''}>Vragen voorlezen op de laptop</label>
 <div class="voiceSettings"><label>Nederlandse stem<select id="voices" name="voice">${voiceChoices(voiceId)}</select></label>
 <div class="row"><label>Spreektempo<select name="pace">${[[.9,'Rustig'],[1,'Normaal'],[1.1,'Vlot']].map(([n,t])=>`<option value="${n}" ${pace===n?'selected':''}>${t}</option>`).join('')}</select></label>
 ${btn('preview',icon('sound')+' Beluister stem','small')}</div><p id="voiceNote" role="status" class="note">De beschikbare stemmen hangen af van je apparaat.</p></div>`
}
if(window.speechSynthesis){
 dutchVoices();
 window.speechSynthesis.addEventListener?.('voiceschanged',()=>{
  const el=document.querySelector('#voices');
  if(el)el.innerHTML=voiceChoices(el.value||voiceId)
 })
}
