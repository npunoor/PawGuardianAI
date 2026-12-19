"""Create the standalone page from the mobile and desktop entry point."""
import base64,hashlib,re
from pathlib import Path
root=Path(__file__).resolve().parent
d=root/'docs'
def read(name):
    return (d/name).read_text(encoding="utf-8")
def digest(s):
    return "'sha256-"+base64.b64encode(hashlib.sha256(s.encode()).digest()).decode()+"'"
page=read('index.html')
app=re.search(r'<script>(.*?)</script>',page,re.S).group(1)
assert app==read('app.js') and '<style>'+read('style.css')+'</style>' in page
sample=read('sample.js')
app2=app.replace('const sample = "chelsea.png";','const sample = window.sample;')
app2=app2[:app2.index('let loading = false;')] + """
$("state").textContent = "AI ready · Photos stay on this device.";
$("analyze").disabled = false;
})();"""
scripts=[read('model.js'), read('network.js'), sample, app2]
assert all('</script' not in s.lower() for s in scripts)
page=page.replace('<script>'+app+'</script>', ''.join('<script>'+s+'</script>' for s in scripts))
page=page.replace("default-src 'self'; script-src 'self' "+digest(app),"default-src 'none'; script-src "+' '.join(map(digest,scripts)))
page=page.replace('"paw.png"','"data:image/png;base64,'+base64.b64encode((d/'paw.png').read_bytes()).decode()+'"')
(root/'PawGuardian_Offline.html').write_bytes(page.encode())
