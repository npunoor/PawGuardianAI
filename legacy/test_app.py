import base64, io, os, tempfile, threading, unittest, json, urllib.request, urllib.error
from PIL import Image, ImageDraw
import server
from http.server import ThreadingHTTPServer

def image(color,shape):
    im=Image.new('RGB',(180,180),color); d=ImageDraw.Draw(im); d.rectangle((20,30,80,140),fill=shape); b=io.BytesIO(); im.save(b,'PNG'); return base64.b64encode(b.getvalue()).decode()
class Test(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory(); server.DB=self.tmp.name+'/test.db'; server.init(); self.http=ThreadingHTTPServer(('127.0.0.1',0),server.Handler); self.thread=threading.Thread(target=self.http.serve_forever,daemon=True); self.thread.start(); self.url='http://127.0.0.1:'+str(self.http.server_port)
    def tearDown(self): self.http.shutdown(); self.http.server_close(); self.tmp.cleanup()
    def req(self,p,d=None):
        r=urllib.request.Request(self.url+p,data=json.dumps(d).encode() if d is not None else None,headers={'Content-Type':'application/json'}); return urllib.request.urlopen(r)
    def api(self,p,d=None):
        with self.req('/api/'+p,d) as r: return json.load(r)
    def test_workflow(self):
        a=image('orange','white'); b=image('blue','black'); self.assertEqual(self.api('match',{'image':a})['candidates'],[])
        x=self.api('register',{'name':'Alpha','species':'cat','image':a})['id']; y=self.api('register',{'name':'Beta','species':'dog','image':b})['id']; self.assertEqual(len(self.api('animals')),2)
        self.assertEqual(self.api('match',{'image':a})['candidates'][0]['id'],x); self.assertEqual(self.api('match',{'image':a,'species':'dog'})['candidates'][0]['id'],y)
        self.assertTrue(self.api('reference',{'animal':x,'image':a})['ok']); self.assertTrue(self.api('event',{'animal':x,'kind':'feeding','detail':'50g'})['ok']); self.assertTrue(self.api('event',{'animal':x,'kind':'rescue','detail':'Follow up'})['ok']); self.assertEqual(len(self.api('events')),2)
        self.assertEqual(self.req('/api/photo/'+x).headers['Content-Type'],'image/jpeg')
        for p in ['/','/style.css','/app.js','/manifest.json','/sw.js','/icon.svg']: self.assertEqual(self.req(p).status,200)
    def test_invalid(self):
        for p,d in [('register',{'name':'','species':'cat','image':image('red','blue')}),('match',{'image':'bad'}),('event',{'animal':'missing','kind':'feeding','detail':'test'}),('event',{'animal':'missing','kind':'invalid','detail':'test'})]:
            with self.assertRaises(urllib.error.HTTPError) as c: self.api(p,d)
            self.assertEqual(c.exception.code,400)
if __name__=='__main__': unittest.main(verbosity=2)
