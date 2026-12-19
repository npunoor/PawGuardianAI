"""Offline comparison of same-species face retrieval. Run once per species."""
import sys,csv,hashlib,subprocess,json,math,statistics
from pathlib import Path
from PIL import Image,ImageOps
ROOT=Path(__file__).resolve().parent
JS="""require('./docs/model.js');require('./docs/network.js');
const bytes=require('fs').readFileSync(0);
const data=[];
for(let i=0;i<bytes.length;i+=224*224*3)data.push(Recognizer.describe(bytes.subarray(i,i+224*224*3)));
const result={};
for(const mode of ['combined','deep','coat']){
 result[mode]=data.map(q=>data.map(r=>Recognizer.score(q,r,mode)));
}
console.log(JSON.stringify(result));"""

def measure(path):
    with path.open(encoding='utf-8-sig') as f:
        records=list(csv.DictReader(f))
    seen=set()
    roles={}
    sessions={}
    buf=bytearray()
    for row in records:
        split,role,animal,session,file=[row[k].strip() for k in ['split','role','animal','session','file']]
        if not all([animal,session,file]) or split not in ['dev','test'] or role not in ['gallery','known','unknown']:
            raise ValueError('Use nonempty fields and the documented split and role values.')
        if any(row[k]!=row[k].strip() for k in row):
            raise ValueError('Remove whitespace around fields.')
        if roles.setdefault(animal,(split,role=='unknown'))!=(split,role=='unknown'):
            raise ValueError('An identity crosses splits or is both known and unknown.')
        if sessions.setdefault((animal,session),role)!=role:
            raise ValueError('Same capture session in enrollment and queries.')
        with Image.open(path.parent/file) as im:
            if im.width!=im.height: raise ValueError('Supply square manually aligned face crops.')
            data=ImageOps.exif_transpose(im).convert('RGB').resize((224,224),Image.Resampling.BILINEAR).tobytes()
        h=hashlib.sha256(data).digest()
        if h in seen: raise ValueError('Duplicate image detected across manifest.')
        seen.add(h);buf.extend(data)
    for split in ['dev','test']:
        groups={role:{r['animal'] for r in records if r['role']==role and r['split']==split} for role in ['gallery','known','unknown']}
        if len(groups['gallery'])<2 or groups['gallery']!=groups['known'] or not groups['unknown']:
            raise ValueError('Each split requires at least two enrolled animals, new sessions for each, and an unknown animal.')
    matrices=json.loads(subprocess.check_output(['node','-e',JS],input=buf,cwd=ROOT))
    def evaluate(matrix,split,threshold=None):
        gallery=[i for i,r in enumerate(records) if r['split']==split and r['role']=='gallery']
        known=[];unknown=[]
        for i,r in enumerate(records):
            if r['split']!=split or i in gallery: continue
            by={}
            for j in gallery:
                label=records[j]['animal']
                by[label]=max(by.get(label,-2),matrix[i][j])
            top=sorted(by,key=by.get,reverse=True)
            best=by[top[0]]
            if r['role']=='unknown': unknown.append(best)
            else: known.append((best,top[0]==r['animal'] and best>by[top[1]],r['animal'] in top[:3]))
        if threshold is None:
            # Conservative exploratory threshold. No unknown dev score reaches it.
            threshold=math.nextafter(max(unknown),math.inf)
        return dict(gallery_animals=len(top),known_queries=len(known),unknown_queries=len(unknown),
                    threshold=threshold,rank1=statistics.mean(k[1] for k in known),
                    rank3=statistics.mean(k[2] for k in known) if len(top)>3 else None,
                    correct_accepted=sum(s>=threshold and hit for s,hit,_ in known),
                    wrong_or_tied_accepted=sum(s>=threshold and not hit for s,hit,_ in known),
                    unknown_false_accepts=sum(s>=threshold for s in unknown),
                    unknown_false_acceptance=sum(s>=threshold for s in unknown)/len(unknown))
    output={}
    for mode,matrix in matrices.items():
        dev=evaluate(matrix,'dev')
        output[mode]={'dev':dev,'test':evaluate(matrix,'test',dev['threshold'])}
    return output

if __name__=='__main__':
    print(json.dumps(measure(Path(sys.argv[1]).resolve()),indent=2))
