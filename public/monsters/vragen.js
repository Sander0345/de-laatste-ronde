'use strict';
const samples=[
 ['De groepsapp heet ‘Oud & Nieuw 2026’. Hoe vaak komt de letter U in die naam voor?',['Eén keer','Twee keer','Drie keer','Vier keer'],1,'Eén in oud en één in nieuw. Die in groepsapp telde niet mee.'],
 ['Je appt om 22.48 uur ‘nog een kwartiertje’. Hoe laat begint de groep je te bellen?',['22.53 uur','23.13 uur','23.03 uur','Morgen pas'],2,'Om 23.03 uur. Je schoenen staan dan nog boven.'],
 ['In de groepsapp gaat het over een KRATER. Welk woord maak je met precies dezelfde letters?',['KATTER','RAKET','TIKKER','KARTER'],3,'KARTER. Voor een kater heb je een R te veel.'],
 ['Acht vrienden proosten. Elk duo tikt één keer de glazen tegen elkaar. Hoe vaak hoor je ‘klink’?',['28 keer','16 keer','32 keer','56 keer'],0,'Zeven plus zes plus vijf, en zo door tot één. En nu een doekje.'],
 ['Drie oliebollen kosten samen € 4,50. Wat kosten er tien voor dezelfde prijs per stuk?',['€ 12,50','€ 15','€ 13,50','€ 16'],1,'€ 1,50 per stuk. Poedersuiker zit erbij.'],
 ['Je pakt twee van de vijf bitterballen van de schaal. Hoeveel bitterballen heb jij?',['Drie','Vijf','Twee','Nul, al op'],2,'Twee. De vraag ging over jou, niet over die schaal.'],
 ['Een fles en een dop kosten samen € 1,10. De fles kost € 1 meer dan de dop. Wat kost de dop?',['10 cent','5 cent','15 cent','1 cent'],1,'Vijf cent voor de dop en € 1,05 voor de fles. Je mag nog even rekenen.'],
 ['Je staat bij de snackbar en haalt de tweede in de rij in. Waar sta je nu?',['Eerste','Derde','Achteraan','Tweede'],3,'Tweede. En je hebt nu ruzie met de rest van de rij.'],
 ['De klok staat op 23.58.45. Hoeveel seconden heb je nog om de bubbels te vinden?',['75','85','115','65'],0,'Een minuut en vijftien seconden. Ze staan nog in de auto.'],
 ['Wat lees je als je een digitaal display met 2026 op z’n kop houdt?',['9202','6025','9205','6902'],0,'Een 6 wordt een 9, een 2 blijft een 2 en de volgorde draait om.'],
 ['Als je om 23.59.50 bij tien begint met aftellen en elke seconde een getal zegt, wat zeg je om 23.59.57?',['Twee','Drie','Vier','Vijf'],1,'Drie. Als je tenminste netjes bij tien begon.'],
 ['Welke datum is het precies 48 uur na 31 december 2026 om 23.59 uur?',['1 januari 2027','31 december 2027','3 januari 2027','2 januari 2027'],3,'2 januari. De kerstboom staat er gewoon nog.']
];


function templateQuestions(){
 const set=quizTemplate.vragen;
 if(!Array.isArray(set)||!set.length)return null;
 const mapped=set.map(v=>({
  q:String(v.vraag||'').trim(),
  a:Array.isArray(v.antwoorden)?v.antwoorden.map(x=>String(x).trim()):[],
  k:['A','B','C','D'].indexOf(String(v.goed).trim().toUpperCase()),
  j:String(v.uitleg||''),s:[0,1,2,3,4,5].includes(v.slokken)?v.slokken:null,
  spoken:String(v.spreektekst||'').trim()
 }));
 return mapped.every(validQuestion)?mapped:null
}
function validQuestion(v){
 return !!v&&typeof v.q==='string'&&v.q.trim()&&Array.isArray(v.a)&&v.a.length>=2&&v.a.length<=11&&
 v.a.every(a=>typeof a==='string'&&a.trim())&&(v.k===null||(Number.isInteger(v.k)&&v.k>=0&&v.k<v.a.length))&&
 (!v.also||Array.isArray(v.also)&&v.also.every(i=>Number.isInteger(i)&&i>=0&&i<v.a.length))
}
function includeNewFaces(deck){
 for(const q of deck.questions){
  if(q.faces&&q.a.length===9&&q.a.every((name,i)=>name===castNames[i]))q.a=castNames.slice()
 }
 return deck
}
function defaultQuestions(){
 const deck=savedDeck();if(deck)return JSON.parse(JSON.stringify(deck.questions));
 return templateQuestions()||samples.map(([q,a,k,j],i)=>({q,a:a.slice(),k,j,s:null}))
}
