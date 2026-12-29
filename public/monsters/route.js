'use strict';
// A separate encrypted link for networks that cannot open a WebRTC data channel.
// Only the public part of the room key goes in the invitation fragment.
// No player names, room PIN, or unencrypted game messages go to the broker.
let relayHost=null,roomSecret='',invitation='',tryRelay=false,relayState='';
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
const bytes=s=>Uint8Array.from(s.match(/../g)||[],b=>parseInt(b,16));
const to64=x=>btoa(String.fromCharCode(...x)),from64=x=>Uint8Array.from(atob(x),c=>c.charCodeAt(0));
const encodeText=new TextEncoder(),decodeText=new TextDecoder();
function relayKeys(){
 if(!roomSecret)roomSecret=hex(nacl.box.keyPair().secretKey);
 return nacl.box.keyPair.fromSecretKey(bytes(roomSecret))
}
function fragment(code,pub){return '#'+code+(pub?'.'+pub:'')}
function topic(pub){return 'dlr26/v3/'+hex(nacl.hash(bytes(pub))).slice(0,40)}
function resetRoutes(){
 relayHost?.destroy();relayHost=null;roomSecret='';invitation='';tryRelay=false;relayState=''
}
function routeStatus(t){
 relayState=t;const e=document.querySelector('#routeState');if(e)e.textContent=t
}
class Wire {
 constructor(other,keys,endpoint,asHost){
  this.other=other;this.keys=keys;this.endpoint=endpoint;this.asHost=asHost;
  this.tx=0;this.rx=0;this.open=true;this.isRelay=true;this.listeners={};
  this.remote=bytes(other)
 }
 on(name,cb){this.listeners[name]=cb}
 emit(name,v){this.listeners[name]?.(v)}
 send(data){
  if(!this.open)return;
  const nonce=nacl.randomBytes(nacl.box.nonceLength);
  const clear=encodeText.encode(JSON.stringify({seq:++this.tx,data}));
  const payload=nacl.box(clear,nonce,this.remote,this.keys.secretKey);
  const id=this.asHost?this.other:hex(this.keys.publicKey);
  if(!this.asHost&&(data.t==='ping'||data.t==='answer'))this.lastRequest=to64(nonce);
  this.endpoint.post(this.asHost?'down/'+id:'up',JSON.stringify([id,to64(nonce),to64(payload)]))
 }
 read(nonce,payload){
  const clear=nacl.box.open(from64(payload),from64(nonce),this.remote,this.keys.secretKey);
  if(!clear)return null;
  const obj=JSON.parse(decodeText.decode(clear));
  if(!this.asHost&&obj.data?.t==='rejoin'&&this.lastRequest&&obj.data.echo===this.lastRequest)return obj.data;
  if(!Number.isSafeInteger(obj.seq)||obj.seq<=this.rx||!obj.data)return null;
  this.rx=obj.seq;return obj.data
 }
 close(){
  if(!this.open)return;
  this.open=false;this.emit('close')
 }
}
class Mailbox {
 constructor(pub,sub,opened,receive,down){
  this.base=topic(pub)+'/';this.stopped=false;
  this.client=new Paho.Client('wss://broker.emqx.io:8084/mqtt','dlr'+hex(nacl.randomBytes(9)));
  const fail=()=>{
   if(this.stopped)return;
   this.destroy();down()
  };
  this.client.onConnectionLost=fail;
  this.client.onMessageArrived=m=>{
   if(this.stopped||m.retained||m.destinationName!==this.base+sub)return;
   let a;
   try{const str=m.payloadString;if(str.length>50000)return;
    a=JSON.parse(str);if(!Array.isArray(a)||a.length!==3||!a.every(x=>typeof x==='string')||!/^[a-f0-9]{64}$/.test(a[0]))return
   }catch{return}
   receive(...a)
  };
  this.client.connect({useSSL:true,keepAliveInterval:18,timeout:6,cleanSession:true,mqttVersion:4,
   onSuccess:()=>{
    if(this.stopped){try{this.client.disconnect()}catch{}return}
    this.client.subscribe(this.base+sub,{qos:0,timeout:5,onSuccess:()=>{if(!this.stopped)opened()},onFailure:fail})
   },onFailure:fail})
 }
 post(suffix,payload){
  if(!this.stopped&&this.client.isConnected())this.client.send(this.base+suffix,payload,0,false)
 }
 destroy(){
  this.stopped=true;try{this.client.disconnect()}catch{}
 }
}
class RelayHost {
 constructor(){
  this.clients=new Map();this.keys=relayKeys();this.stopped=false;
  this.start()
 }
 start(){
  if(this.stopped)return;
  const retry=()=>{
   if(this.stopped)return;
   routeStatus('Extra verbinding herstellen…');
   for(const conn of this.clients.values())conn.close();
   clearTimeout(this.timer);this.timer=setTimeout(()=>this.start(),5000)
  };
  try{this.box=new Mailbox(hex(this.keys.publicKey),'up',()=>routeStatus('5G-route klaar'),
   (...msg)=>this.receive(...msg),retry)
  }catch{retry()}
 }
 receive(id,nonce,payload){
  if(this.stopped||!ready||role!=='host')return;
  let c=this.clients.get(id);
  if(!c&&connections.size>=40)return;
  const known=!!c;
  if(!c)c=new Wire(id,this.keys,this.box,true);
  let d;try{d=c.read(nonce,payload)}catch{return}
  if(!d)return;
  if(!known){
   if(d.t!=='identify'){
    // A resumed host still has the room key, but no live connection objects.
    if(d.t==='ping'||d.t==='answer')c.send({t:'rejoin',echo:nonce});
    return
   }
   this.clients.set(id,c);connections.set(c,-1);
   c.on('close',()=>{this.clients.delete(id);if(!this.stopped)depart(c)})
  }
  c.seenAt=Date.now();
  if(d.t==='bye'){c.close();return}
  inbox(c,d)
 }
 destroy(){
  this.stopped=true;clearTimeout(this.timer);
  for(const c of this.clients.values()){try{c.send({t:'hostPause'})}catch{}connections.delete(c);c.close()}
  this.box?.destroy()
 }
}
class RelayGuest {
 constructor(pub){
  this.pub=pub;this.open=false;this.isRelay=true;this.listeners={};
  queueMicrotask(()=>{if(!this.destroyed){this.open=true;this.listeners.open?.()}})
 }
 on(k,cb){this.listeners[k]=cb}
 connect(){
  const keys=nacl.box.keyPair(),id=hex(keys.publicKey);
  const box=this.box=new Mailbox(this.pub,'down/'+id,()=>{
   if(!this.destroyed){c.open=true;c.emit('open')}
  },(to,nonce,msg)=>{
   if(to!==id||this.destroyed)return;
   let d;try{d=c.read(nonce,msg)}catch{return}
   if(d)c.emit('data',d)
  },()=>{if(!this.destroyed)c.emit('error')});
  const c=this.conn=new Wire(this.pub,keys,box,false);c.open=false;return c
 }
 destroy(){
  this.destroyed=true;this.open=false;
  try{if(this.conn?.open)this.conn.send({t:'bye'})}catch{}
  this.box?.destroy();this.conn?.close()
 }
}

