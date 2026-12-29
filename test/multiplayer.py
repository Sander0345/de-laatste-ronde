from playwright.sync_api import sync_playwright
from pathlib import Path
import sys, shutil, os
actual='--real' in sys.argv
base='http://127.0.0.1:8191/'
bundle=Path('public/app.js').read_text()
assert bundle.count('{secure:!0}')==1
bundle=bundle.replace('{secure:!0}','{host:"127.0.0.1",port:9055,secure:false,config:{iceServers:[]}}')
errs=[]
def btn(page,a):page.locator('[data-a="'+a+'"]').first.click(timeout=4500)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROME') or shutil.which('google-chrome'),args=['--disable-features=WebRtcHideLocalIpsWithMdns'])
 def create(w=390,h=844):
  page=b.new_page(viewport={'width':w,'height':h})
  page.set_default_timeout(9000)
  page.on('pageerror',lambda e: (print('ERROR',e),errs.append(str(e))))
  page.on('console',lambda msg:print(msg.type,msg.text[:190]) if msg.type in ['error','warning'] else None)
  if not actual:page.route('**/public/app.js',lambda route:route.fulfill(body=bundle,content_type='text/javascript'))
  page.goto(base)
  return page
 tv=create(1366,768)
 def shot(page,name):
  page.wait_for_timeout(480)
  if os.environ.get('SCREENSHOTS'):page.screenshot(path='/tmp/'+name+'.png')
  print(name,page.evaluate('[document.body.scrollWidth,document.body.scrollHeight]'))
 def forward():
  tv.wait_for_timeout(390);btn(tv,'next')
 def enter(p,c):
  p.fill('#code',c);p.press('#code','Enter')
 shot(tv,'front')
 btn(tv,'host')
 try:code=tv.locator('.room').inner_text(timeout=18000).replace(' ','')
 except:
  print(tv.locator('body').inner_text())
  raise
 print('room opened',len(code))
 shot(tv,'tv')
 phones=[create(),create(375,667),create(414,896)]
 a,z,m=phones
 shot(a,'mobile')
 if not actual:
  enter(a,'AAAAAA' if code!='AAAAAA' else 'BBBBBB')
  a.wait_for_selector('.warning:not(:empty)',timeout=17000)
  print('invalid code blocked',a.locator('.warning').inner_text())
 for i,p in enumerate(phones):
  enter(p,code)
  try:p.wait_for_selector('.card',timeout=17000)
  except:
   print(p.inner_text('body'));raise
  if i==1:
   assert p.locator('.card').first.is_disabled()
   shot(p,'pick')
  p.locator('.card').nth(i).click()
  p.wait_for_selector('.standby')
 print('3 players joined')
 shot(tv,'tv3')
 btn(tv,'settings');btn(tv,'add')
 tv.fill('textarea','Wie zet hier de muziek aan?')
 for i,n in enumerate(['Bram','Mo','Daan','Sofie']):tv.fill('[name=o'+str(i)+']',n)
 tv.click('#newQ button')
 tv.click('dialog .gold.wide')
 print('custom questions',tv.locator('.summary').inner_text())
 btn(tv,'next')
 tv.wait_for_timeout(3300)
 shot(tv,'intro')
 forward()
 tv.wait_for_selector('#count')
 shot(tv,'question')
 shot(z,'mobileQ')
 a.locator('.choice').filter(has_text='Bram').click()
 z.locator('.choice').filter(has_text='Daan').click()
 m.locator('.choice').filter(has_text='Mo').click()
 tv.wait_for_function('document.querySelector("#count").textContent.startsWith("3")')
 forward()
 shot(tv,'uitslag')
 assert '+100' in a.inner_text('body')
 print('custom score OK')
 a.reload();enter(a,code)
 a.wait_for_selector('.reveal')
 print('rejoined after refresh')
 forward()
 for p in phones:
  p.locator('.choice').first.click()
 forward();forward()
 for p in phones:p.locator('.card').first.click()
 forward();forward()
 tv.wait_for_selector('.broadcast')
 forward()
 for i,p in enumerate(phones):
  p.fill('textarea','Test '+str(i));btn(p,'write')
 tv.wait_for_function('document.querySelector("#count").textContent.startsWith("3")')
 forward()
 shot(tv,'vote')
 for p in phones:
  assert p.locator('.entry:disabled').count()==1
  p.locator('.entry:enabled').first.click()
 forward()
 shot(tv,'voteresult')
 forward();forward();forward()
 for i,p in enumerate(phones):
  c=p.locator('canvas');c.wait_for();rect=c.bounding_box()
  x,y=rect['x']+10,rect['y']+10
  p.mouse.move(x,y);p.mouse.down()
  p.mouse.move(x+110,y+80,steps=6);p.mouse.move(x+230,y+10,steps=6);p.mouse.up()
  if not i:shot(p,'drawing')
  btn(p,'draw')
 tv.wait_for_function('document.querySelector("#count").textContent.startsWith("3")')
 forward()
 a.wait_for_selector('.drawing')
 shot(tv,'artvote')
 for p in phones:p.locator('.entry:enabled').first.click()
 forward()
 print('drawing round OK')
 print('errors',errs)
 assert not errs
 b.close()
