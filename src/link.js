import {Peer} from 'peerjs'
export const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const random=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>alphabet[x&31]).join('')
const peerId=async code=>'dlr26-'+Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('de-laatste-ronde/'+code))),x=>x.toString(16).padStart(2,'0')).join('')
const failure='Geen verbinding. Controleer je internet en probeer opnieuw.'
const wrong='Geen kamer gevonden. Check de code op de tv.'
export function connect({host,code,ready,receive,down,fail,status}) {
 let stopped=false,peer,connected=false,hostOpen=false,retry,expiry
 const links=new Set()
 const close=()=>{stopped=true;clearTimeout(expiry);clearTimeout(retry);peer?.destroy();links.clear()}
 const error=message=>{if(!stopped){close();fail(message)}}
 expiry=setTimeout(()=>error(host?failure:'Geen verbinding met de host. Controleer de code en probeer dezelfde wifi.'),15500)
 const opened=link=>{
  if(stopped)return
  connected=true;clearTimeout(expiry);ready(link)
 }
 function attach(c){
  let dropped=false
  const link={send:data=>{if(c.open)try{c.send(data)}catch{lost()}},close:()=>c.close()}
  function lost(){
   if(stopped||dropped)return
   dropped=true;links.delete(c)
   if(host)down(link)
   else error(connected?'De verbinding met de tv is weg.':wrong)
  }
  c.on('open',()=>{
   if(stopped||dropped)return c.close()
   links.add(c)
   if(!host)opened(link)
  })
  c.on('data',data=>{if(!stopped&&!dropped)receive(link,data)})
  c.on('close',lost)
  c.on('error',lost)
 }
 async function start(){
  const target=await peerId(code)
  if(stopped)return
  peer=new Peer(host?target:'dlrp-'+random(24),{secure:true})
  peer.on('open',()=>{
   if(stopped)return
   if(host){
    status('')
    if(!hostOpen){hostOpen=true;opened(null)}
   }else if(!connected)attach(peer.connect(target,{reliable:true}))
  })
  peer.on('connection',c=>{if(host)attach(c);else c.close()})
  peer.on('disconnected',()=>{
   if(stopped)return
   if(host&&hostOpen){
    status('Aanmelden tijdelijk onderbroken. Ik probeer opnieuw te verbinden.')
    clearTimeout(retry)
    const restore=()=>{
     if(stopped||!peer.disconnected)return
     if(!peer.destroyed)try{peer.reconnect()}catch{}
     retry=setTimeout(restore,4000)
    }
    retry=setTimeout(restore,1500)
   }else if(!connected)error(failure)
  })
  peer.on('error',e=>{
   if(stopped)return
   if(host&&hostOpen){
    if(peer.destroyed||e.type==='unavailable-id')status('De kamercode is offline. Verbonden spelers kunnen doorspelen.')
    return
   }
   if(!host&&connected&&e.type==='network')return
   if(e.type==='peer-unavailable')error(wrong)
   else if(e.type==='unavailable-id')error('Code bezet. Probeer het nog een keer.')
   else error(failure)
  })
 }
 start().catch(()=>error('Verbinding mislukt. Gebruik de HTTPS-link van de quiz of start de lokale versie.'))
 return close
}
