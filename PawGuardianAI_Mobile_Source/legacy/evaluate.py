"""Evaluate identity-folder dataset: root/animal_id/images. No training claims."""
import argparse, json, random
from pathlib import Path
from collections import defaultdict
import numpy as np
from engine import embed, MODEL

def main():
    p=argparse.ArgumentParser(); p.add_argument('dataset'); p.add_argument('--output',default='evaluation.json'); p.add_argument('--seed',type=int,default=42); a=p.parse_args(); rng=random.Random(a.seed)
    groups={}
    for folder in sorted(Path(a.dataset).iterdir()):
        if not folder.is_dir(): continue
        paths=[f for f in sorted(folder.iterdir()) if f.suffix.lower() in ('.jpg','.jpeg','.png','.webp')]; seen=set(); vectors=[]
        import hashlib
        for f in paths:
            raw=f.read_bytes(); h=hashlib.sha256(raw).digest()
            if h in seen: continue
            seen.add(h)
            try: vectors.append(embed(raw))
            except (OSError,ValueError): continue
        if len(vectors)>=2: groups[folder.name]=vectors
    ids=list(groups); rng.shuffle(ids)
    if len(ids)<10: raise SystemExit('Need at least 10 identities with two distinct images each.')
    cut=len(ids)//2
    def evaluate(ids, threshold=None):
        n=max(1,len(ids)//4); unknown=ids[:n]; known=ids[n:]; gallery=[]; labels=[]; queries=[]
        for name in known:
            vec=groups[name][:]; rng.shuffle(vec); k=max(1,len(vec)//2)
            gallery.extend(vec[:k]); labels.extend([name]*k); queries.extend((name,v) for v in vec[k:])
        queries.extend((None,v) for name in unknown for v in groups[name]); G=np.stack(gallery); rows=[]
        for name,v in queries:
            scores=G@v; by={}
            for l,s in zip(labels,scores): by[l]=max(by.get(l,-1),float(s))
            ranked=sorted(by,key=by.get,reverse=True); rows.append((name,ranked,by[ranked[0]]))
        knownrows=[r for r in rows if r[0] is not None]; unk=[r for r in rows if r[0] is None]
        if threshold is None:
            candidates=np.linspace(-1,1,401); threshold=float(max(candidates,key=lambda t:sum(r[0]==r[1][0] and r[2]>=t for r in knownrows)/len(knownrows)+sum(r[2]<t for r in unk)/len(unk)))
        return {'threshold':threshold,'known_queries':len(knownrows),'unknown_queries':len(unk),'rank1':sum(r[0]==r[1][0] for r in knownrows)/len(knownrows),'rank5':sum(r[0] in r[1][:5] for r in knownrows)/len(knownrows),'correct_accepted':sum(r[0]==r[1][0] and r[2]>=threshold for r in knownrows)/len(knownrows),'unknown_false_acceptance':sum(r[2]>=threshold for r in unk)/len(unk)}
    val=evaluate(ids[:cut]); test=evaluate(ids[cut:],val['threshold']); report={'model':MODEL,'identities':len(ids),'validation':val,'test':test,'warning':'Exact duplicates removed within identity only. Audit cross-identity duplicates, capture sessions and licenses before interpreting results. No fine-tuning performed.'}; Path(a.output).write_text(json.dumps(report,indent=2)); print(json.dumps(report,indent=2))
if __name__=='__main__': main()
