"""Build a portable offline copy from the five local JS/CSS assets."""
import base64,hashlib,re
from pathlib import Path
root=Path(__file__).resolve().parent
d=root/'docs'
page=(d/'index.html').read_text()
scripts=[]
for filename in ['model.js','network.js','sample.js','app.js']:
    content=(d/filename).read_text()
    assert '</script' not in content.lower()
    scripts.append(content)
    page=re.sub(r'<script defer src="'+re.escape(filename)+r'"></script>','',page)
def digest(s):
    return "'sha256-"+base64.b64encode(hashlib.sha256(s.encode()).digest()).decode()+"'"
style=(d/'style.css').read_text()
page=re.sub(r'<link rel="stylesheet" href="style.css"\s*/?>',lambda _: '<style>'+style+'</style>',page)
page=page.replace('"paw.png"','"data:image/png;base64,'+base64.b64encode((d/'paw.png').read_bytes()).decode()+'"')
page=page.replace("default-src 'self';","default-src 'none'; script-src "+' '.join(map(digest,scripts))+"; style-src "+digest(style)+";")
page=page.replace('</body>',''.join('<script>'+s+'</script>' for s in scripts)+'</body>')
(root/'PawGuardian_Offline.html').write_text(page,encoding='utf8')
