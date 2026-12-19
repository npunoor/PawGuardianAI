from pathlib import Path
import hashlib,json,csv,math
root=Path(__file__).resolve().parents[1]/'legacy/models/PawGuardian_AI_Breed_Training_Results'
def table(name):
    with (root/(name+'.csv')).open() as f:return list(csv.reader(f))
meta=json.loads((root/'model_metadata.json').read_text())
m=json.loads((root/'test_metrics.json').read_text())
rows=table('confusion_matrix')
assert rows[0][1:]==meta['labels']==[r[0] for r in rows[1:]]
a=[list(map(int,r[1:])) for r in rows[1:]]
assert len(a)==37 and all(len(r)==37 and min(r)>=0 for r in a)
n=sum(map(sum,a));same=sum(v for i,r in enumerate(a) for j,v in enumerate(r) if meta['species'][i]==meta['species'][j])
diag=sum(r[i] for i,r in enumerate(a))
assert n==m['test_images']==3669 and m['train_images']+m['validation_images']+n==7349
f1=[]
for i,r in enumerate(table('per_breed_report')[1:38]):
    assert r[0]==meta['labels'][i]
    total=sum(a[i]);pred=sum(row[i] for row in a)
    stats=[a[i][i]/pred,a[i][i]/total,2*a[i][i]/(pred+total),total]
    assert all(math.isclose(x,float(y)) for x,y in zip(stats,r[1:]))
    f1.append(stats[2])
for k,v in [('test_breed_top1_accuracy',diag/n),('test_species_accuracy_from_predicted_breed',same/n),('test_macro_f1',sum(f1)/37)]:
    assert math.isclose(m[k],v)
history=table('training_history')[1:]
assert len(history)==8 and int(max(history,key=lambda x:float(x[5]))[0])==m['best_epoch']
assert math.isclose(max(float(x[5]) for x in history),m['validation_accuracy'])
assert hashlib.sha256((root/'pawguardian_breed_model.pt').read_bytes()).hexdigest()=='3b5847561be69273a44f363340393c1e2ac617e90ed4c41cb587b0abcb5e95e3'
print('Verified checkpoint digest, 37 rows and metrics:',diag,'breed and',same,'species hits in',n,'tests. Top-3 from JSON only.')
