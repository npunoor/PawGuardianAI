import io, os
import numpy as np
from PIL import Image, ImageOps
import cv2
Image.MAX_IMAGE_PIXELS=16000000
MODEL=os.getenv('PAW_MODEL','baseline')
_model=None

def decode(raw):
    if len(raw)>8*1024*1024: raise ValueError('Image exceeds 8 MB')
    im=Image.open(io.BytesIO(raw)); im=ImageOps.exif_transpose(im).convert('RGB'); im.thumbnail((1200,1200)); return im

def clean(raw):
    im=decode(raw); b=io.BytesIO(); im.save(b,'JPEG',quality=87); return b.getvalue()

def embed(raw):
    global _model
    im=decode(raw)
    if MODEL=='dinov2':
        import torch
        from transformers import AutoImageProcessor, AutoModel
        if _model is None:
            name=os.getenv('PAW_WEIGHTS','facebook/dinov2-small'); p=AutoImageProcessor.from_pretrained(name); m=AutoModel.from_pretrained(name).eval(); _model=(p,m)
        p,m=_model
        with torch.inference_mode(): v=m(**p(images=im,return_tensors='pt')).last_hidden_state[:,0].numpy().ravel()
    else:
        a=np.asarray(ImageOps.fit(im,(128,128))); hsv=cv2.cvtColor(a,cv2.COLOR_RGB2HSV); gray=cv2.cvtColor(a,cv2.COLOR_RGB2GRAY)
        hog=cv2.HOGDescriptor((128,128),(32,32),(16,16),(16,16),9).compute(gray).ravel(); hist=[]
        for y in (0,64):
            for x in (0,64):
                h=cv2.calcHist([hsv[y:y+64,x:x+64]],[0,1],None,[12,8],[0,180,0,256]).ravel(); hist.extend(h/(np.linalg.norm(h)+1e-9))
        v=np.r_[hog/(np.linalg.norm(hog)+1e-9),np.asarray(hist)/2]
    return (v/(np.linalg.norm(v)+1e-9)).astype('float32')
