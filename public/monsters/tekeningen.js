'use strict';
const ink='#13121b', paper='#fffae9', gold='#ffda44';
const paths={
 sound:'M3 9H8L15 3V21L8 15H3Z M18 8Q22 12 18 16 M21 4Q28 12 21 20',
 silent:'M2 9H7L13 3V21L7 15H2Z M17 9L23 15 M17 15L23 9',
 full:'M3 9V3H9 M15 3H21V9 M21 15V21H15 M9 21H3V15',
 back:'M21 12H3M12 3L3 12L12 21', next:'M3 12H21M12 3L21 12L12 21',
 cross:'M4 4L20 20M4 20L20 4', ok:'M3 12L9 19L22 4',
 play:'M5 3V21L21 12Z', copy:'M9 8H21V22H9ZM5 16H3V2H15V4',
 edit:'M3 21L5 14L17 2L22 7L10 19ZM14 5L19 10M5 14L10 19',
 plus:'M3 12H21M12 3V21',again:'M3 3V10H10M3 10A9 9 0 1 1 5 18',
 help:'M6 8C6 0 19 1 18 8C18 12 12 11 12 15M12 20V21'
};
function icon(k){return `<svg aria-hidden="true" class="i" viewBox="-1 -1 28 26" fill="none" stroke="currentColor" stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[k]}"/></svg>`}
function device(phone){
 return `<svg aria-hidden="true" class="device" viewBox="0 0 86 82" fill="${ink}" stroke="${ink}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">${phone?
 `<g transform="rotate(-13 40 42)"><rect x="22" y="6" width="41" height="70" rx="6"/><path d="M25 14H60V65H25Z" fill="#57e5f4"/><path d="M38 10H47M41 70H44" stroke="white" stroke-width="2.8"/><path d="M35 21L30 26M42 22L30 36" stroke="white" stroke-width="3"/><path d="M34 47Q42 55 51 46 M37 39V40M49 38V39" fill="none"/></g><path d="M6 37L13 39M9 23L15 30M67 12L74 5M71 23L82 21" fill="none"/>`:
 `<path d="M31 72L35 59H51L56 72H25L60 71Z"/><path d="M5 15L79 12L81 62L6 63Z" fill="#262434"/><path d="M9 19L75 17L76 54L11 56Z" fill="#bb97ff" stroke-width="2"/><path d="M69 58H74M23 23L15 31M32 23L15 40" stroke="white" stroke-width="3"/><path d="M33 39Q43 50 54 37M36 31V32M50 30V31" fill="none"/>`}</svg>`
}
const skins=[
 ['#b688ff','#7a50b6','31,61 20,19 62,45 130,39 167,12 163,61 187,121 161,175 94,193 26,170 10,97'],
 ['#a7e849','#63b544','16,81 50,50 89,37 143,50 182,88 165,163 109,189 38,175 12,129'],
 ['#ff8752','#e44a38','16,86 56,39 96,35 145,49 183,92 172,168 110,190 45,181 13,153'],
 ['#ff78ae','#d84985','35,53 122,40 169,56 193,154 142,183 47,183 11,147'],
 ['#5ad6fa','#2486d7','20,73 47,40 152,37 179,73 175,167 124,186 38,176 11,128'],
 ['#ffda48','#ee9d34','8,144 38,74 99,23 166,79 190,149 145,181 64,191'],
 ['#41e4be','#15ad95','19,52 79,42 120,52 164,42 185,109 158,175 83,188 12,155 34,110'],
 ['#fc575f','#ba3458','28,134 10,74 49,49 125,33 169,68 182,130 154,176 98,189 30,173']
];
function monster(n,style=n){
 const [c,d,p]=skins[n%8], v=style%8;
 const eye=(x,y,r,s=1)=>`<g transform="translate(${x} ${y}) rotate(${s*9})"><ellipse rx="${r}" ry="${r+3}" fill="white" stroke-width="3.9"/><g class="pupil"><ellipse cx="${s*4}" cy="3" rx="${r*.45}" ry="${r*.55}" fill="${ink}" stroke="none"/><circle cx="${s*4+2}" cy="-1" r="2" fill="white" stroke="none"/></g></g>`;
 const eyes=[eye(74,85,23)+eye(121,85,19,-1),eye(74,88,22)+eye(118,81,18,-1),eye(71,92,21)+eye(125,89,22,-1),eye(78,89,19)+eye(122,83,27,-1),
 eye(72,90,20)+'<path d="M108 88Q124 68 138 88" fill="none" stroke-width="7"/>',eye(99,90,29),eye(70,87,16,-1)+eye(115,86,24),eye(73,86,18)+eye(115,86,17,-1)];
 const mouths=[
 `<path d="M46 109Q91 138 151 105Q137 170 83 157Q60 151 46 109Z" fill="${ink}"/><path d="M55 116Q100 135 143 112L136 126L117 134L112 129L111 135L77 136L65 131Z" fill="white" stroke-width="2"/><path d="M83 153Q102 137 121 150Q101 159 83 153Z" fill="#f3719a" stroke="none"/>`,
 `<path d="M53 120Q84 134 147 99Q146 151 100 160Q68 163 53 120Z" fill="${ink}"/><path d="M79 123L97 119L100 138L86 141ZM99 118L116 113L121 131L105 137Z" fill="white" stroke-width="2"/><path d="M81 153Q95 139 102 146Q114 136 126 142Q108 162 81 153Z" fill="#ff6a8a" stroke="none"/>`,
 `<path d="M48 125Q109 145 146 117Q129 168 85 155Q62 149 48 125Z" fill="white"/><path d="M75 132L81 146M115 131L114 139" stroke-width="2"/>`,
 `<path d="M69 116Q94 128 147 111Q135 171 105 165Q75 158 69 116Z" fill="${ink}"/><path d="M76 120L91 123L80 134M122 120L138 116L134 130" fill="white" stroke-width="2"/><path d="M90 151Q95 141 104 146Q121 135 128 148Q112 175 90 151Z" fill="#ff7899" stroke="none"/>`,
 `<path d="M50 119Q108 154 151 110" fill="none"/><path d="M93 137Q103 183 122 131Z" fill="#ff6883"/>`,
 `<ellipse cx="108" cy="147" rx="15" ry="17" fill="${ink}"/><path d="M96 155Q111 139 119 155Q111 169 96 155" fill="#f58494" stroke-width="2"/>`,
 `<path d="M55 124L72 130L80 123L94 130L105 121L121 124L140 114" fill="none" stroke-width="7"/>`,
 `<path d="M53 124Q77 155 140 116L126 145L97 157L73 150Z" fill="white"/><path d="M81 136L86 153M104 134L110 149M122 127L127 137" stroke-width="3"/>`
 ];
 const hats=[
 `<path fill="none" d="M44 69L64 57M111 54L137 65"/><path d="M30 43L46 36" stroke-width="3.5"/>`,
 `<path fill="#352644" d="M62 50L43 22L79 31L66 8L107 26L115 5L139 52L103 43Z"/><path stroke-width="3" d="M79 39L65 30M99 35L83 22" stroke="#745c91"/>`,
 `<path d="M23 80Q68 64 92 79L90 106L81 117L52 114L41 103L36 85L24 86ZM101 77Q147 63 171 75L169 81L154 82L150 102L139 112L111 111L103 101ZM93 85L101 84" stroke-width="7" fill="none"/><path fill="#743325" d="M26 64L39 35L53 40L68 20L81 30L101 13L123 28L139 26L153 51L132 43L120 55L89 45L77 56L55 52Z"/>`,
 `<path d="M45 51L49 -15L106 39Z" fill="#ffdf4c"/><path d="M48 6L63 -1L73 9L47 20ZM46 35L84 19L95 29L45 47Z" fill="#ac72fa" stroke-width="3"/><path d="M40 -14L33 -24L42 -25L43 -34L52 -29L58 -34L61 -23L70 -19L59 -13L57 -7L48 -12L40 -8Z" fill="#ff6297" stroke-width="4"/>`,
 `<path fill="#ffd24e" d="M31 68Q60 -7 157 39L166 53L197 67L138 69L122 57L56 60Z"/><path d="M128 56L170 56M108 30Q126 38 122 51" fill="none" stroke-width="3"/>`,
 `<path fill="#673225" d="M46 63Q18 36 49 34Q45 13 73 20Q80 2 103 16Q124 6 136 26Q162 27 153 53L132 43L118 51L91 39L70 54Z"/>`,
 `<path fill="#ffacbe" d="M94 41L60 17L53 44L91 51L123 60L129 26ZM84 37L102 39L99 54L81 50Z"/>`,
 `<path d="M36 69L85 59M111 60L137 70" stroke-width="9"/><path d="M55 123Q67 105 92 117Q112 101 138 119Q118 137 94 124Q73 138 55 123Z" fill="#512f2a" stroke-width="4"/>`
 ];
 return `<svg aria-hidden="true" viewBox="0 -6 200 210" class="monster m${v}" stroke="${ink}" stroke-width="5.6" stroke-linejoin="round" stroke-linecap="round"><polygon points="${p}" fill="${c}" stroke-width="7"/><path d="M${n%8===7?'32 138':'32 139'}Q94 188 164 141L146 167L104 181L55 170Z" stroke="none" fill="${d}"/><path d="M43 69L34 83M32 91L30 96" stroke="#fff" opacity=".55" fill="none" stroke-width="5"/><g stroke="none" fill="${d}"><circle cx="43" cy="115" r="5"/><circle cx="34" cy="123" r="3"/><circle cx="152" cy="137" r="4"/></g>${eyes[v]}${mouths[v]}${hats[v]}</svg>`;
}
// Portrait numbers are stable, including in paused rooms. 0–7 are the original monsters.
const castNames=['Sander','Anna','Kyra','Jette','Swen','Manu','Iris','Sam','Sem','Anouk','Teun'];
// Keep original indices for saved games and older questions with portraits.
const portraitNames=[...castNames,'Milan'];
const activeNames=portraitNames.filter(name=>name!=='Kyra'&&name!=='Jette');
const castColors=['#7cc582','#e89dc7','#7dcbe5','#f5d462','#f39b69','#96b1f1','#caa6ee','#ee8a8b','#71d2b6','#ffa885','#a6d86b','#7bcde4'];
function portraitOf(p){return Number.isInteger(p.look)?portraitNames[p.look-100]:null}
function paperFor(p){return portraitOf(p)?castColors[p.look-100]:skins[p.color%8][0]}
function badge(p){
 const who=portraitOf(p);
 if(!who)return monster(p.color,p.look);
 return `<img alt="" draggable="false" class="monster portrait" src="portretten/${who}.webp" width="540" height="540">`
}
function titleArt(){
 return `<h1 class="logo" aria-label="De Cherso boes kroes, Oud en Nieuw 2026"><svg viewBox="0 0 640 350" aria-hidden="true">
 <g stroke="${ink}" stroke-width="7" stroke-linejoin="round" fill="${gold}">
 <path d="M48 108L8 59L57 73L25 16L113 69M548 58L601 15L592 66L633 55L589 126"/>
 <path d="M52 214L14 246L52 252L23 299L101 262M576 203L630 224L601 240L633 274L554 249"/>
 <path d="M39 80L177 67L186 62L583 46L604 269L501 278L471 329L449 279L268 290L232 286L63 300Z" fill="${ink}" transform="translate(1 9)"/>
 <path d="M39 76L177 63L186 58L586 42L603 265L501 274L473 323L451 275L268 286L232 282L63 296Z" fill="${paper}" stroke-width="8"/>
 </g>
 <path d="M69 274L232 266L266 270L457 260L473 298L481 282L475 271L495 261L590 253L591 262L501 270L473 313L452 270L263 281L229 277L67 291Z" fill="#d9cfba"/>
 <path d="M44 100L56 202L59 120M552 51L583 49L584 96L579 54M69 264L64 236L66 265Z" fill="${ink}"/>
 <g transform="rotate(-3 320 170)" font-family="Bangers,Impact,sans-serif" text-anchor="middle" fill="${ink}">
 <text x="317" y="162" font-size="108" letter-spacing="3" textLength="473" lengthAdjust="spacingAndGlyphs" stroke="${ink}" stroke-width="2">DE CHERSO</text>
 <text x="318" y="265" font-size="116" letter-spacing="2" textLength="438" lengthAdjust="spacingAndGlyphs" stroke="${ink}" stroke-width="11" stroke-linejoin="round">BOES KROES</text>
 <text x="314" y="259" font-size="116" letter-spacing="2" textLength="438" lengthAdjust="spacingAndGlyphs" stroke="${ink}" stroke-width="8" paint-order="stroke" stroke-linejoin="round" fill="${gold}">BOES KROES</text>
 </g>
 <g transform="rotate(3 314 47)"><path d="M149 14L491 10L477 69L159 71Z" fill="${ink}"/><text x="320" y="55" font-family="Bangers,Impact" font-size="39" text-anchor="middle" letter-spacing="2.1" fill="${paper}">OUD &amp; NIEUW <tspan fill="${gold}">2026</tspan></text></g>
 <path d="M70 213L89 203M72 226L90 224M78 242L92 235M548 189L570 179M550 201L575 200M549 213L569 224" stroke="${ink}" stroke-width="6" stroke-linecap="round"/>
 </svg></h1>`;
}
function decorate(){
 let seed=9422;const random=()=>((seed=seed*16807%2147483647)/2147483647);
 let shards='';
 for(let i=0;i<80;i++){
 const x=random()*100,y=random()*100;
 if(x>23&&x<77&&y>9&&y<91)continue;
 const col=[gold,paper,'#ff7b99','#84ebeb','#141c2c'][i%5];
 shards+=`<svg viewBox="0 0 40 40" style="left:${x}%;top:${y}%;width:${i%4?10+random()*11:20+random()*17}px;transform:rotate(${random()*120}deg)" fill="${col}" stroke="${ink}" stroke-width="${i%4?0:3}"><path d="${i%4?i%2?'M14 3L29 3L24 36L12 38Z':'M6 30L18 5L31 31Z':'M20 0L25 14L39 20L25 25L20 40L15 25L1 20L15 14Z'}"/></svg>`
 }
 document.querySelector('#sprinkles').innerHTML=shards;
 document.querySelector('#spectators').innerHTML=[0,portraitNames.indexOf('Milan'),4,8].map((face,n)=>`<div class="peek p${n}"><div>${badge({look:100+face})}</div></div>`).join('');
}

