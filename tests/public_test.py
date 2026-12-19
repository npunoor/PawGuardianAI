"""Serve the docs directory locally or set DEMO_URL. Uses a fresh browser registry per test."""
from playwright.sync_api import sync_playwright
import csv,os,io
from pathlib import Path
root=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--no-sandbox','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
 for w in (390,1280):
  t=b.new_page(viewport={'width':w,'height':896},is_mobile=w<500,has_touch=w<500,accept_downloads=True)
  errors=[]
  t.on('pageerror',lambda err:errors.append(str(err)))
  t.on('console',lambda m: print(m.text[:160]) if m.type=='error' else None)
  t.set_default_timeout(10000)
  t.goto(os.environ.get('DEMO_URL','http://127.0.0.1:8934/'))
  def act(loc):
   if w<500:loc.tap()
   else:loc.click()
  def hit(selector):act(t.locator(selector))
  def go(text):act(t.get_by_text(text,exact=True).first)
  def fits():assert t.evaluate('document.documentElement.scrollWidth <= innerWidth')
  def shot(s):
   if os.getenv('SHOTS'): t.screenshot(path=os.getenv('SHOTS')+str(w)+s+'.png',full_page=True)
  t.get_by_text('Sample photo · Chelsea').wait_for()
  t.locator('#state').filter(has_text='AI ready').wait_for()
  fits();shot('home')
  hit('#analyze')
  assert 'Species check · Cat' in t.locator('#results').inner_text()
  fits();shot('analyze')
  go('Save profile')
  t.get_by_label('Activity').select_option('Feeding')
  t.get_by_label('Cost in yuan (optional)').fill('12.50')
  t.locator('textarea').fill('Demo feeding')
  go('Save care note')
  go('View monthly report')
  assert '¥12.50' in t.locator('#summary').inner_text()
  fits();shot('report')
  with t.expect_download() as di: hit('#download')
  rows=list(csv.reader(io.StringIO(Path(di.value.path()).read_text(encoding='utf-8-sig'))))
  assert len(rows)==2 and rows[1][-1]=='12.50'
  t.reload()
  hit('#reports');assert '¥12.50' in t.locator('#summary').inner_text()
  hit('#find')
  t.get_by_text('Sample photo · Chelsea').wait_for()
  hit('#analyze')
  assert 'Same crop' in t.locator('#results').inner_text()
  go('Leave unresolved')
  with t.expect_file_chooser() as fc:hit('#choose')
  fc.value.set_files(str(root/'docs/chelsea.png'))
  t.locator('#caption').filter(has_text='Drag').wait_for()
  hit('#open')
  t.locator('#snap').wait_for()
  t.wait_for_function("() => document.querySelector('video').videoWidth > 0")
  hit('#snap')
  assert t.locator('#open').is_visible()
  hit('#list');go('View care record')
  t.on('dialog',lambda dialog:dialog.accept())
  go('Delete profile')
  hit('#reports');assert 'No care notes' in t.locator('#summary').inner_text()
  assert not errors,errors
  print('PASS',w,flush=True)
  t.close()
 b.close()
