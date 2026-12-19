"""Compare the browser math against PyTorch on identical inputs."""
import os, subprocess,sys,json
from pathlib import Path
import numpy as np
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root))
from legacy.breed_classifier import _load
from PIL import Image
torch,net,transform,_,_=_load()
torch.set_num_threads(2)
torch.manual_seed(42)
code="""require('./docs/model.js');require('./docs/network.js');
const a=require('fs').readFileSync(0);
const r=Recognizer.run(new Float32Array(a.buffer,a.byteOffset,a.byteLength/4));
console.log(JSON.stringify([Array.from(r.logits),r.texture,r.features]));"""
for x in [transform(Image.open(root/'docs/chelsea.png').convert('RGB')),torch.randn(3,224,224),torch.zeros(3,224,224)]:
    with torch.inference_mode():
        mid=net.features[:9](x[None])
        end=net.features[9:](mid)
        fn=lambda y:torch.nn.functional.normalize(y.mean((2,3)))[0].numpy()
        expected=[net(x[None])[0].numpy(),fn(mid),fn(end)]
    got=json.loads(subprocess.check_output(['node','-e',code],input=x.contiguous().numpy().tobytes(),cwd=root))
    errors=[float(np.max(np.abs(a-b))) for a,b in zip(expected,got)]
    print('Max absolute errors (logits, intermediate, final)',errors)
    assert errors[0]<0.001 and max(errors[1:])<0.00003 and np.argmax(expected[0])==np.argmax(got[0])
