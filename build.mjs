import {readFileSync as file,writeFileSync as write,copyFileSync as copy} from 'node:fs'
import {buildSync} from 'esbuild'
copy('node_modules/@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff2','public/title.woff2')
copy('node_modules/@fontsource-variable/nunito/files/nunito-latin-wght-normal.woff2','public/body.woff2')
const text=f=>file(f,'utf8')
let lic=['peerjs','webrtc-adapter','sdp','@msgpack/msgpack','eventemitter3','peerjs-js-binarypack','@fontsource/lilita-one','@fontsource-variable/nunito'].map(f=>f+'\n'+text('node_modules/'+f+'/LICENSE'+(f==='webrtc-adapter'?'.md':''))).join('\n\n')
lic+='\n\nqrcode-generator\n'+text('node_modules/peerjs/LICENSE').replace(/^.*Copyright.*$/mi,'Copyright (c) 2009 Kazuhiko Arase')
write('public/licenses.txt',lic)
const data=f=>'data:'+(f.endsWith('woff2')?'font/woff2':'image/webp')+';base64,'+file(f).toString('base64')
const pics=Array.from({length:8},(_,i)=>'public/cast/'+i+'.webp')
const css=text('src/style.css')+'\n'+text('src/mobile.css')
const shell=`<!DOCTYPE html>
<html lang="nl"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#061643"><meta name="referrer" content="no-referrer">
<meta name="description" content="De oudjaarsquiz van 2026. Speel op de tv en doe mee met je telefoon.">
<title>De Laatste Ronde · Oudjaarsquiz 2026</title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cpath fill='%23ffcb28' d='M16 0 20 12 32 16 20 20 16 32 12 20 0 16 12 12Z'/%3E%3C/svg%3E">
<!--STYLE--></head><body><div class="stage"></div><div class="shade"></div>
<nav id="tools" aria-label="Spelbediening"></nav><main id="screen"><noscript>Zet JavaScript aan om mee te spelen.</noscript></main>
<dialog></dialog><div role="status" id="toast" hidden></div><!--JS--></body></html>`
for(const single of [false,true]){
 write('src/portraits.js','export default '+JSON.stringify(single?pics.map(data):pics))
 const js=buildSync({entryPoints:['src/main.js'],bundle:true,minify:true,write:false,target:['safari15.4','chrome101'],format:'iife',legalComments:'none'}).outputFiles[0].text
 if(!single){
 write('public/app.js',js);write('public/app.css',css.replaceAll("url('public/","url('"))
 write('index.html',shell.replace('<!--STYLE-->','<link rel="stylesheet" href="public/app.css">').replace('<!--JS-->','<script src="public/app.js"></script>'))
 }else{
 const style=css.replace(/url\('([^']+)'\)/g,(_,path)=>"url('"+data(path)+"')")
 write('De-Laatste-Ronde.html',shell.replace('<!--STYLE-->',()=>'<style>'+style+'</style>').replace('<!--JS-->',()=>'<script>'+js.replaceAll('</script','<\\/script')+'</script>\n<!--'+lic.replaceAll('--','- -')+'-->'))
 }
}
write('src/portraits.js','export default '+JSON.stringify(pics))
