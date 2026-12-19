const $=s=>document.querySelector(s); let animals=[],events=[]; const cameraPhotos=new WeakMap();
function node(tag,txt,cls){const e=document.createElement(tag);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;return e}
async function api(path,data){const r=await fetch('/api/'+path,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{});const j=await r.json();if(!r.ok)throw Error(j.error||'Request failed');return j}
function go(id){document.querySelectorAll('.page').forEach(e=>e.hidden=e.id!==id);document.querySelectorAll('nav button').forEach(e=>e.classList.toggle('active',e.dataset.go===id));document.dispatchEvent(new Event('pawpagechange'));}
document.querySelectorAll('[data-go]').forEach(e=>e.onclick=()=>go(e.dataset.go));
function msg(t){$('#message').textContent=t}
function card(a,score){const e=node('article',null,'animal'),im=node('img');im.src='/api/photo/'+encodeURIComponent(a.id);im.alt=a.name;e.append(im,node('h3',a.name),node('small',a.id+' · '+a.species));if(score!==undefined)e.append(node('p','Similarity: '+score.toFixed(3)+' (not probability)'));if(a.notes)e.append(node('p',a.notes));const b=node('button',score===undefined?'View / log care':'Confirm candidate & log care');b.onclick=()=>{go('care');$('#eventForm select[name=animal]').value=a.id;renderEvents(a.id);msg('Selected '+a.name+' — verify identity before saving.');};e.append(b);return e}
function renderEvents(id){const el=$('#events');el.replaceChildren();const rows=id?events.filter(e=>e.animal===id):events;for(const e of rows){const a=node('article',null,'event');a.append(node('strong',e.name+' · '+e.kind),node('p',e.detail),node('small',e.created+' UTC'));el.append(a)}if(!rows.length)el.append(node('p','No care records yet.'))}
async function refresh(){[animals,events]=await Promise.all([api('animals'),api('events')]);const stats=$('#stats');stats.replaceChildren();for(const [n,t] of [[animals.length,'Animals'],[events.filter(e=>e.kind==='feeding').length,'Feeding logs'],[events.filter(e=>e.kind==='rescue').length,'Rescue logs']]){const d=node('div',null,'stat');d.append(node('strong',n),node('span',t));stats.append(d)}$('#animals').replaceChildren(...animals.map(a=>card(a)));if(!animals.length)$('#animals').append(node('p','No animals registered. Add your first confirmed animal.'));document.querySelectorAll('.animalSelect').forEach(s=>{const old=s.value;s.replaceChildren(new Option('Choose animal',''),...animals.map(a=>new Option(a.name+' · '+a.id,a.id)));s.value=old});renderEvents()}
function readFile(f){return new Promise((resolve,reject)=>{if(!f||!f.size||f.size>8*1024*1024)return reject(Error('Choose an image under 8 MB'));const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(f)})}
function form(id,action){$(id).onsubmit=async e=>{e.preventDefault();const f=e.currentTarget,b=f.querySelector('button');b.disabled=true;msg('Processing…');try{const d=Object.fromEntries(new FormData(f));if("image" in d){const captured=cameraPhotos.get(f);d.image=await readFile(captured||d.image);}await action(d,f)}catch(err){msg(err.message)}finally{b.disabled=false}}}
form('#regForm',async(d,f)=>{await api('register',d);f.reset();await refresh();go('home');msg('Animal registered.')});form('#refForm',async(d,f)=>{await api('reference',d);f.reset();msg('Reference added.')});form('#eventForm',async(d,f)=>{await api('event',d);f.reset();await refresh();msg('Care record saved.')});form('#scanForm',async d=>{const r=await api('match',d);$('#matches').replaceChildren(...r.candidates.map(a=>card(a,a.score)));msg(r.candidates.length?r.notice:'No registered candidates. Review before registering.');});
form('#breedForm',async d=>{
 const results=$('#breedResults');results.replaceChildren();
 const r=await api('breed',d);
 const heading=node('h3',r.uncertain?'Uncertain — manual review required':'Top visual candidates');
 results.append(heading);
 for(const [i,c] of r.candidates.entries()){
   const row=node('article',null,'breed-result');
   row.append(node('strong',(i+1)+'. '+c.breed+' · '+c.species),node('span',(100*c.score).toFixed(1)+'% model score'));
   const bar=node('progress');bar.max=1;bar.value=c.score;bar.setAttribute('aria-label',c.breed+' model score');row.append(bar);results.append(row);
 }
 results.append(node('p',r.notice,'breednote'));
 msg('Prediction complete. Verify the result before using it.');
});
$('#eventForm select[name=animal]').onchange=e=>renderEvents(e.target.value);go('home');refresh().catch(e=>msg(e.message));api('status').then(s=>$('#mode').textContent=s.model==='dinov2'?'DINOv2 · experimental':'Visual baseline · experimental').catch(()=>{});if('serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});


// Live still-photo capture. Frames remain in memory until the user submits an existing form.
const cameraControllers=[];
function stopAllCameras(){for(const controller of cameraControllers)controller.stop()}
function attachCamera(formId){
 const formEl=$(formId),field=formEl.querySelector('input[name="image"]');
 if(!field)return;
 const wasRequired=field.required;
 const panel=node('div',null,'camera-panel');
 const actions=node('div',null,'camera-actions');
 const open=node('button','Open camera','secondary'), capture=node('button','Capture photo'), stop=node('button','Close camera','secondary'), clear=node('button','Remove captured photo','secondary');
 for(const b of [open,capture,stop,clear])b.type='button';
 capture.hidden=true;stop.hidden=true;clear.hidden=true;
 const video=node('video',null,'camera-preview');video.autoplay=true;video.muted=true;video.playsInline=true;video.hidden=true;video.setAttribute('aria-label','Live camera preview');
 const preview=node('img',null,'camera-preview');preview.alt='Captured animal photograph';preview.hidden=true;
 const status=node('p','Use the camera or choose an existing photograph.','camera-status');status.setAttribute('aria-live','polite');
 actions.append(open,capture,stop,clear);panel.append(actions,video,preview,status);
 field.closest('label').after(panel);
 let stream=null,generation=0,previewUrl=null;
 function stopLive(){
  generation++;
  if(stream){for(const track of stream.getTracks())track.stop();stream=null}
  video.srcObject=null;video.hidden=true;capture.hidden=true;capture.disabled=true;
  stop.hidden=true;open.disabled=false;
 }
 function clearPhoto(){
  cameraPhotos.delete(formEl);field.required=wasRequired;
  if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl=null}
  preview.removeAttribute('src');preview.hidden=true;clear.hidden=true;
 }
 function cameraError(e){
  if(e.name==='NotAllowedError'||e.name==='PermissionDeniedError')return 'Camera access denied. Allow camera permission for this site in your browser, then try again.';
  if(e.name==='NotFoundError'||e.name==='DevicesNotFoundError')return 'No camera was found. Connect or enable a camera, or choose a photo.';
  if(e.name==='NotReadableError'||e.name==='TrackStartError')return 'Camera is busy or unavailable. Close other camera apps and try again.';
  return 'Could not open the camera. Check browser/device permissions or choose a photo.';
 }
 cameraControllers.push({stop:()=>{const hadStream=!!stream||!stop.hidden;stopLive();if(hadStream)status.textContent=cameraPhotos.has(formEl)?'Captured photo ready. Submit the form when you are ready.':'Camera closed. Open it again or choose a photo.'}});
 open.onclick=async()=>{
  stopAllCameras();
  if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia){
   status.textContent='Live camera requires HTTPS or localhost. On this device use http://127.0.0.1:8080, or choose a photo.';return;
  }
  const ticket=++generation;
  open.disabled=true;stop.hidden=false;status.textContent='Waiting for camera permission…';
  try{
   const next=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}},audio:false});
   if(ticket!==generation){next.getTracks().forEach(t=>t.stop());return}
   stream=next;video.srcObject=stream;video.hidden=false;capture.hidden=false;capture.disabled=true;
   await video.play();
   if(ticket!==generation)return;
   capture.disabled=!video.videoWidth;
   status.textContent='Position one animal in the camera preview, then capture a photo.';
   for(const track of stream.getVideoTracks())track.addEventListener('ended',()=>{if(ticket===generation){stopLive();status.textContent='Camera disconnected. Open it again or choose a photo.'}},{once:true});
  }catch(e){if(ticket===generation){stopLive();status.textContent=cameraError(e)}}
 };
 video.addEventListener('loadedmetadata',()=>{if(stream&&video.videoWidth)capture.disabled=false});
 capture.onclick=()=>{
  if(!stream||!video.videoWidth||!video.videoHeight)return;
  capture.disabled=true;
  const ticket=generation;
  const canvas=document.createElement('canvas');
  const factor=Math.min(1,1600/Math.max(video.videoWidth,video.videoHeight));
  canvas.width=Math.max(1,Math.round(video.videoWidth*factor));canvas.height=Math.max(1,Math.round(video.videoHeight*factor));
  try{
   canvas.getContext('2d').drawImage(video,0,0,canvas.width,canvas.height);
   canvas.toBlob(blob=>{
    if(ticket!==generation)return;
    if(!blob||blob.size>8*1024*1024){capture.disabled=false;status.textContent='Capture failed. Try again or choose a smaller photo.';return}
    clearPhoto();field.value='';
    cameraPhotos.set(formEl,new File([blob],'pawguardian-camera.jpg',{type:'image/jpeg'}));field.required=false;
    previewUrl=URL.createObjectURL(blob);preview.src=previewUrl;preview.hidden=false;clear.hidden=false;
    stopLive();
    status.textContent='Photo captured. Review it, then use the form button below. Open camera again to retake.';
   },'image/jpeg',0.88);
  }catch(e){capture.disabled=false;status.textContent='Capture failed. Try again or choose a photo.'}
 };
 stop.onclick=()=>{stopLive();status.textContent='Camera closed.'};
 clear.onclick=()=>{clearPhoto();status.textContent='Captured photo removed. Open the camera or choose a file.'};
 field.addEventListener('change',()=>{stopLive();clearPhoto();status.textContent=field.files.length?'Selected photo ready.':'Choose a photo or open the camera.'});
 formEl.addEventListener('reset',()=>{stopLive();clearPhoto();status.textContent='Use the camera or choose an existing photograph.'});
}
for(const id of ['#scanForm','#breedForm','#regForm','#refForm'])attachCamera(id);
document.addEventListener('pawpagechange',stopAllCameras);
window.addEventListener('pagehide',stopAllCameras);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopAllCameras()});
