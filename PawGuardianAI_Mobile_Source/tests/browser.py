import os
from playwright.sync_api import sync_playwright
from pathlib import Path
import sys
root=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--no-sandbox','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
 for w in (1280,390):
  t=b.new_page(viewport={'width':w,'height':920})
  errors=[]
  t.on('pageerror',lambda e:errors.append(str(e)))
  t.on('console',lambda msg: print(msg.text[:150]) if msg.type=='error' else None)
  t.set_default_timeout(5000)
  t.goto(os.getenv('DEMO_URL') or (root/'docs/index.html').as_uri());t.wait_for_timeout(400)
  def click(s):t.get_by_text(s,exact=True).first.click()
  click('Analyze photo');print(w,t.locator('#results').inner_text()[:280],errors)
  click('Save profile');t.locator('textarea').fill('Check again tomorrow');click('Save care note')
  t.reload();t.wait_for_timeout(350);click('Analyze photo')
  assert 'Same crop' in t.locator('#results').inner_text()
  click('Leave unresolved')
  t.locator('#zoom').fill('1.22');click('Analyze photo')
  if len(sys.argv)>1:t.screenshot(path=sys.argv[1]+str(w)+'.png',full_page=True)
  click('Review');click('Confirm & add this view')
  assert t.locator('.refs img').count()==2 and 'tomorrow' in t.locator('#detail').inner_text()
  click('Photo search');t.select_option('#filter','Dog');click('Analyze photo')
  assert 'No profiles' in t.locator('#results').inner_text()
  t.set_input_files('#upload',str(root/'docs/paw.png'));t.wait_for_timeout(240);assert not t.locator('#results').inner_text()
  click('Open camera');t.wait_for_timeout(1200);click('Take photo');assert t.evaluate('document.querySelector("video").srcObject===null')
  t.locator('#list').click();click('View care record');t.on('dialog',lambda d:d.accept());click('Delete profile')
  assert t.locator('#count').inner_text()=='0' and not errors
  assert t.evaluate('document.documentElement.scrollWidth<=innerWidth')
  print('PASS',w);t.close()
 b.close()
