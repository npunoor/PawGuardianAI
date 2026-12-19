"""Convert this project's verified PyTorch model to browser constants, no CDN."""
import base64, json
from pathlib import Path
import torch
from torch.nn.utils.fusion import fuse_conv_bn_eval
from legacy.breed_classifier import _load

root=Path(__file__).resolve().parent
_,net,_,labels,species=_load()
layers=[]
buf=bytearray()

def pack(m):
    for v in [m.weight,m.bias]:
        buf.extend(v.detach().cpu().numpy().astype('<f4').tobytes())

def block(m):
    if hasattr(m,'fc1'):
        layers.append(['se',m.fc1.out_channels])
        pack(m.fc1)
        pack(m.fc2)
    else:
        c=fuse_conv_bn_eval(m[0],m[1])
        act=type(m[2]).__name__ if len(m)>2 else 'linear'
        layers.append(['conv',c.out_channels,c.kernel_size[0],c.stride[0],c.groups,act])
        pack(c)

for i,m in enumerate(net.features):
    if hasattr(m,'block'):
        if m.use_res_connect: layers.append(['save'])
        for part in m.block: block(part)
        if m.use_res_connect: layers.append(['add'])
    else: block(m)
    if i==8: layers.append(['texture'])
for i in [0,3]:
    pack(net.classifier[i])
spec=dict(labels=labels,species=species,layers=layers,weights=base64.b64encode(buf).decode())
(root/'docs/model.js').write_text('globalThis.PAW='+json.dumps(spec,separators=(',',':'))+';\n')
