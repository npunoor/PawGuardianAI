import base64, json, sqlite3, os, re, uuid
from pathlib import Path
from contextlib import contextmanager
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse
import numpy as np
from engine import embed, clean, MODEL
import breed_classifier
ROOT=Path(__file__).parent; DB=os.getenv('PAW_DB',str(ROOT/'pawguardian.db'))
@contextmanager
def connect():
    c=sqlite3.connect(DB); c.row_factory=sqlite3.Row; c.execute('PRAGMA foreign_keys=ON')
    try:
        with c: yield c
    finally: c.close()

def init():
    with connect() as c: c.executescript('''CREATE TABLE IF NOT EXISTS animals(id TEXT PRIMARY KEY,name TEXT NOT NULL,species TEXT NOT NULL,notes TEXT,photo BLOB NOT NULL,created TEXT DEFAULT CURRENT_TIMESTAMP);CREATE TABLE IF NOT EXISTS refs(id INTEGER PRIMARY KEY,animal TEXT REFERENCES animals(id),model TEXT,vector BLOB);CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY,animal TEXT REFERENCES animals(id),kind TEXT,detail TEXT,created TEXT DEFAULT CURRENT_TIMESTAMP);''')
def photo(d): return clean(base64.b64decode(d['image'].split(',')[-1],validate=True))
def register(d):
    name=str(d['name']).strip()[:80]; species=d['species']; raw=photo(d)
    if not name or species not in ('cat','dog'): raise ValueError('Name and species required')
    v=embed(raw); aid='PG-'+species.upper()+'-'+uuid.uuid4().hex[:8].upper()
    with connect() as c:
        c.execute('INSERT INTO animals(id,name,species,notes,photo) VALUES(?,?,?,?,?)',(aid,name,species,str(d.get('notes',''))[:1000],raw)); c.execute('INSERT INTO refs(animal,model,vector) VALUES(?,?,?)',(aid,MODEL,v.tobytes()))
    return {'id':aid}
def match(d):
    v=embed(photo(d)); species=d.get('species','all'); scores={}
    with connect() as c:
        for r in c.execute('SELECT a.id,a.name,a.species,r.vector FROM refs r JOIN animals a ON a.id=r.animal WHERE r.model=?',(MODEL,)):
            if species!='all' and r['species']!=species: continue
            w=np.frombuffer(r['vector'],dtype='float32'); s=float(v@w) if len(v)==len(w) else -1
            if r['id'] not in scores or s>scores[r['id']]['score']: scores[r['id']]={k:r[k] for k in ('id','name','species')}|{'score':round(s,4)}
    return {'candidates':sorted(scores.values(),key=lambda x:-x['score'])[:3],'model':MODEL,'notice':'Uncalibrated similarity, not identity confidence. Confirm manually or select unknown.'}
class Handler(BaseHTTPRequestHandler):
    def send(self,data,status=200,typ='application/json'):
        if typ=='application/json': data=json.dumps(data).encode()
        self.send_response(status); self.send_header('Content-Type',typ); self.send_header('Content-Length',str(len(data))); self.send_header('X-Content-Type-Options','nosniff'); self.send_header('Cache-Control','no-store'); self.end_headers(); self.wfile.write(data)
    def do_GET(self):
        p=urlparse(self.path).path
        try:
            with connect() as c:
                if p=='/api/animals': return self.send([dict(r) for r in c.execute('SELECT id,name,species,notes,created FROM animals ORDER BY created DESC')])
                if p=='/api/events': return self.send([dict(r) for r in c.execute('SELECT e.*,a.name FROM events e JOIN animals a ON a.id=e.animal ORDER BY e.id DESC')])
                if p=='/api/status': return self.send({'model':MODEL})
                if p.startswith('/api/photo/'):
                    r=c.execute('SELECT photo FROM animals WHERE id=?',(p.split('/')[-1],)).fetchone(); return self.send(r[0],typ='image/jpeg') if r else self.send({'error':'Not found'},404)
            files={'/':('index.html','text/html; charset=utf-8'),'/app.js':('app.js','text/javascript'),'/style.css':('style.css','text/css'),'/manifest.json':('manifest.json','application/manifest+json'),'/sw.js':('sw.js','text/javascript'),'/icon.svg':('icon.svg','image/svg+xml'),'/icon-192.png':('icon-192.png','image/png'),'/icon-512.png':('icon-512.png','image/png')}
            if p in files:
                f,t=files[p]; return self.send((ROOT/'static'/f).read_bytes(),typ=t)
            return self.send({'error':'Not found'},404)
        except Exception: self.send({'error':'Server error'},500)
    def do_POST(self):
        try:
            n=int(self.headers.get('Content-Length','0'))
            if not 0<n<12000000: raise ValueError('Invalid request size')
            d=json.loads(self.rfile.read(n)); p=urlparse(self.path).path
            if p=='/api/register': return self.send(register(d),201)
            if p=='/api/match': return self.send(match(d))
            if p=='/api/breed':
                try:
                    raw=base64.b64decode(d['image'].split(',')[-1],validate=True)
                    return self.send(breed_classifier.predict(raw))
                except breed_classifier.ModelUnavailable as exc:
                    return self.send({'error':str(exc)},503)
            if p=='/api/reference':
                v=embed(photo(d));
                with connect() as c: c.execute('INSERT INTO refs(animal,model,vector) VALUES(?,?,?)',(d['animal'],MODEL,v.tobytes()))
                return self.send({'ok':True},201)
            if p=='/api/event':
                kind=d['kind']; detail=str(d['detail']).strip()[:2000]
                if kind not in ('feeding','rescue','sighting','health') or not detail: raise ValueError('Valid event and detail required')
                with connect() as c: c.execute('INSERT INTO events(animal,kind,detail) VALUES(?,?,?)',(d['animal'],kind,detail))
                return self.send({'ok':True},201)
            self.send({'error':'Not found'},404)
        except (ValueError,KeyError,TypeError,sqlite3.IntegrityError,OSError) as e: self.send({'error':str(e)},400)
        except Exception: self.send({'error':'Processing failed; check server logs/model setup'},500); import traceback; traceback.print_exc()
if __name__=='__main__':
    init(); ThreadingHTTPServer((os.getenv('PAW_HOST','127.0.0.1'),int(os.getenv('PORT','8080'))),Handler).serve_forever()
