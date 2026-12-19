(function(){
"use strict";
const $ = (id) => document.getElementById(id);
const el = (tag, text = "", cls = "") => {
  const e = document.createElement(tag);
  e.textContent = text;
  e.className = cls;
  return e;
};
function button(text, fn, cls = "") {
  let b = el("button", text, cls);
  b.type = "button";
  b.onclick = fn;
  return b;
}
function thumb(src) {
  const im = el("img");
  im.src = src;
  im.alt = "Reference face";
  return im;
}
const out = $("results"),
  cv = $("crop"),
  ctx = cv.getContext("2d"),
  video = document.querySelector("video");
let profiles = [],
  source,
  cx,
  cy,
  side,
  drag, photoId = 0,
  stream,
  epoch = 0,
  isSample = false,
  persistent = true;
const key = "pawguardian-v2";
function notice(s) {
  $("alert").textContent = s;
  if (s) $("alert").scrollIntoView({ block: "nearest" });
}
try {
  profiles = JSON.parse(localStorage.getItem(key) || "[]");
} catch {
  persistent = false; $("temporary").hidden=false;
  notice("Session only. Storage is unavailable.");
}
function save(rows) {
  try {
    if (persistent) localStorage.setItem(key, JSON.stringify(rows));
  } catch {
    notice(
      "Storage is full. Changes could not be saved. Delete a test profile first.",
    );
    return false;
  }
  profiles = rows;
  refresh();
  return true;
}
function refresh() {
  $("count").textContent = profiles.length;
  $("tip").textContent = profiles.length
    ? "Choose a different photo of a registered animal. Compare markings before you record care."
    : "Start with the sample. No account or photo upload is required.";
  const box = $("profiles");
  box.textContent = "";
  if (!profiles.length)
    box.append(el("p", "No saved profiles yet. Analyze a photo to add one."));
  for (const p of profiles) {
    const a = el("div", "", "profile"),
      d = el("div", p.name);
    d.append(
      el(
        "small",
        p.species +
          " · " +
          p.refs.length +
          " photos · " +
          p.logs.length +
          " records",
      ),
    );
    a.append(
      thumb(p.refs[0].photo),
      d,
      button("View care record", () => detail(p.id), "muted"),
    );
    box.append(a);
  }
}
function page(id) {
  stop();
  notice("");
  for (const s of ["scan", "registry", "detail", "report"]) $(s).hidden = id !== s;
  $("find").setAttribute("aria-pressed", id === "scan");
  $("list").setAttribute("aria-pressed", id === "registry" || id === "detail");
  $("reports").setAttribute("aria-pressed",id==="report");
  window.scrollTo(0, 0);
}
$("find").onclick = $("back").onclick = () => page("scan");
$("list").onclick = () => page("registry");
function reset() {
  out.textContent = "";
  $("initial").hidden = false;
}
function draw() {
  if (!source) return;
  side = Math.min(source.width, source.height) / Number($("zoom").value);
  cx = Math.max(side / 2, Math.min(source.width - side / 2, cx));
  cy = Math.max(side / 2, Math.min(source.height - side / 2, cy));
  ctx.drawImage(
    source,
    cx - side / 2,
    cy - side / 2,
    side,
    side,
    0,
    0,
    cv.width,
    cv.height,
  );
  reset();
}
function setPhoto(im, sample = false) {
  photoId++;
  stop();
  source = im;
  isSample = sample;
  cx = im.width / 2;
  cy = im.height / 2;
  $("fallback").hidden=true;
  $("zoom").value = 1;
  $("caption").textContent = sample
    ? "Sample photo · Chelsea"
    : "Drag to frame the face";
  draw();
  notice("");
}
$("zoom").oninput = draw;
cv.onpointerdown = (e) => {
  if (!source) return;
  if (cv.setPointerCapture) cv.setPointerCapture(e.pointerId);
  drag = [e.clientX, e.clientY, cx, cy];
};
cv.onlostpointercapture = () => (drag = null);
cv.onpointermove = (e) => {
  if (!drag) return;
  const scale = side / cv.clientWidth;
  cx = drag[2] - (e.clientX - drag[0]) * scale;
  cy = drag[3] - (e.clientY - drag[1]) * scale;
  draw();
};
const sample = "chelsea.png";
function loadPhoto(url, example) {
  const req = ++photoId;
  const im = new Image();
  const done = () => { if (!example) URL.revokeObjectURL(url); };
  im.onload = () => {
    try {
      if (photoId !== req) return;
      if (im.naturalWidth * im.naturalHeight > 50000000) throw Error();
      setPhoto(im, example);
    } catch (e) { notice("Try a smaller JPEG or PNG."); }
    finally { done(); }
  };
  im.onerror = () => {
    done();
    if (photoId === req) notice(example ? "Sample unavailable. Take or choose your own photo." : "Unable to read this photo. Try a JPEG or PNG.");
  };
  im.src = url;
}
$("upload").onchange = $("capture").onchange = (e) => {
  const f = e.target.files[0];
  if (f) loadPhoto(URL.createObjectURL(f), false);
  e.target.value = "";
};
$("example").onclick = () => loadPhoto(sample, true);
function live(on) {
  for (const id of ["snap", "close"]) $(id).hidden = !on;
  for (const id of ["open", "choose", "native", "crop", "zoomlabel", "example"])
    $(id).hidden = on;
  $("analyze").disabled = on || !window.Recognizer;
  video.hidden = !on;
  $("caption").hidden = on;
}
function stop() {
  epoch++;
  if (stream) stream.getTracks().forEach((t) => t.stop());
  stream = null;
  video.srcObject = null;
  live(false);
}
$("close").onclick = stop;
$("open").onclick = async () => {
  stop();
  reset();
  notice("");
  const current = epoch;
  photoId++;
  $("fallback").hidden = true;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    $("fallback").hidden = false;
    return;
  }
  try {
    const s = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" } },
      audio: false,
    });
    if (current !== epoch) {
      s.getTracks().forEach((t) => t.stop());
      return;
    }
    stream = s;
    video.srcObject = s;
    live(true);
    await video.play();
    if (current===epoch) video.scrollIntoView({block:"nearest"});
  } catch {
    if (current === epoch) {
      stop();
      $("fallback").hidden = false; $("fallback").scrollIntoView({block:"nearest"});
    }
  }
};
$("snap").onclick = () => {
  if (!video.videoWidth) return;
  const im = el("canvas");
  im.width = video.videoWidth;
  im.height = video.videoHeight;
  im.getContext("2d").drawImage(video, 0, 0);
  setPhoto(im);
};
window.addEventListener("pagehide", stop);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stop();
});
const chinaTime=new Intl.DateTimeFormat("en-GB", {timeZone:"Asia/Shanghai",year:"numeric",month:"2-digit",day:"2-digit"});
function dayKey(value){
  const parts=chinaTime.formatToParts(new Date(value));
  const part=t=>parts.find(a=>a.type===t).value;
  return [part("year"),part("month"),part("day")].join("-");
}
const money=cents=>"¥"+(cents/100).toFixed(2);
function monthRows(){
  const m=$("month").value;
  const rows=[];
  for(const profile of profiles) for(const log of profile.logs) {
    if(dayKey(log.date).slice(0,7)===m) rows.push({profile,log});
  }
  return rows.sort((a,b)=>b.log.date.localeCompare(a.log.date));
}
function report(){
  const m=$("month").value;
  const box=$("summary");
  box.textContent="";
  const rows=monthRows();
  $("download").disabled=!rows.length;
  if(!m){box.append(el("p","Select a month."));return;}
  const total=rows.reduce((s,r)=>s+(r.log.cents||0),0);
  const stats=el("div","","stats");
  const figures=[
    ["Recorded costs",money(total)],
    ["Animals with notes",new Set(rows.map(r=>r.profile.id)).size],
    ["Care notes",rows.length]
  ];
  for(const [label,n] of figures){
    const unit=el("div");unit.append(el("small",label),el("strong",String(n)));stats.append(unit);
  }
  box.append(stats);
  if(!rows.length){
    box.append(el("h2","No care notes this month"),el("p","Open a profile in Registry to log care. You can also register the sample cat from Photo search."),button("Open registry",()=>page("registry")));
    return;
  }
  box.append(el("h2","By activity"));
  for(const kind of ["Feeding","Rescue","Follow-up","Sighting"]){
    const a=rows.filter(r=>r.log.kind===kind);
    if(!a.length)continue;
    const item=el("div","","score");
    item.append(el("span",kind+" ("+a.length+")"),el("strong",money(a.reduce((s,r)=>s+(r.log.cents||0),0))));
    box.append(item);
  }
  box.append(el("h2","Care history"));
  for (const {profile:p,log:l} of rows){
    const item=el("div","","profile"),txt=el("div");
    txt.append(el("strong",p.name+" · "+l.kind),el("small",dayKey(l.date)+" · "+p.id+" · "+money(l.cents||0)),el("p",l.note));
    item.append(thumb(p.refs[0].photo),txt,button("View profile",()=>detail(p.id),"muted"));box.append(item);
  }
}
$("month").value=dayKey(Date.now()).slice(0,7);
$("month").onchange=report;
$("reports").onclick=()=>{page("report");report();};
$("download").onclick=()=>{
  const quote=v=>{
    const s=String(v);
    return '"'+(/^[\s\u0000-\u001f]*[=+@-]/.test(s)?"'":"")+s.replace(/"/g,'""')+'"';
  };
  const rows=[["Date (Beijing)","Animal ID","Name","Species","Activity","CNY"]];
  for(const {profile:p,log:l} of monthRows())rows.push([dayKey(l.date),p.id,p.name,p.species,l.kind,((l.cents||0)/100).toFixed(2)]);
  const csv=rows.map(row=>row.map(quote).join(",")).join("\r\n");
  const a=el("a");a.download="PawGuardian-"+$("month").value+".csv";
  a.href=URL.createObjectURL(new Blob(["\ufeff",csv],{type:"text/csv;charset=utf-8"}));
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
};

function detail(id) {
  const p = profiles.find((x) => x.id === id);
  page("detail");
  reset();
  const box = $("detail"),
    pics = el("div", "", "refs");
  box.textContent = ""; box.append(
    button("‹ All profiles", () => page("registry"), "link"),
    el("h1", p.name),
    el("p", p.species + " · " + p.id),
    pics,
  );
  for (const r of p.refs) pics.append(thumb(r.photo));
  const f = el("form"),
    kind = el("select"),
    note = el("textarea");
  for (const t of ["Sighting", "Feeding", "Rescue", "Follow-up"])
    kind.add(new Option(t, t));
  kind.setAttribute("aria-label", "Activity");
  note.placeholder = "What happened? What should the next volunteer check?";
  note.required = true;
  note.maxLength = 500;
  note.rows = 3;
  note.setAttribute("aria-label", "Care note");

  const row=el("div","","row"), activity=el("label","Activity"), cost=el("label","Cost in yuan (optional)"), amount=el("input");
  amount.type="text";amount.inputMode="decimal";amount.placeholder="0.00";amount.maxLength=10;
  activity.append(kind);cost.append(amount);row.append(activity,cost);
  f.append(
    el("h2", "Log care for " + p.name),
    row,
    el("small","Enter each purchase once, even when several animals share it."),
    note,
    el("button", "Save care note"),
  );
  f.onsubmit = (e) => {
    e.preventDefault();
    if (!note.value.trim()) return;
    const value=amount.value.trim()||"0";
    if (!/^[0-9]{1,7}(?:[.][0-9]{1,2})?$/.test(value)) {
      notice("Enter a non-negative cost with up to two decimal places, such as 12.50.");return;
    }
    const [yuan,fen=""]=value.split(".");
    const cents=Number(yuan)*100+Number(fen.padEnd(2,"0"));
    const entry = {
      cents,
      date: new Date().toISOString(),
      kind: kind.value,
      note: note.value.trim(),
    };
    if (
      save(
        profiles.map((a) => (a === p ? { ...p, logs: [entry, ...p.logs] } : a)),
      )
    )
      detail(id);
  };
  f.append(button("View monthly report",()=>$("reports").click(),"muted"));
  const a = el("article");
  a.append(f);
  box.append(a, el("h2", "Care history"));
  if (!p.logs.length) box.append(el("p", "No records yet."));
  for (const l of p.logs)
    box.append(
      el("strong", l.kind + " · " + new Date(l.date).toLocaleString()),
      el("p", l.note + (l.cents ? " · "+money(l.cents) : "")),
    );
  box.append(
    button(
      "Delete profile",
      () => {
        if (
          confirm("Delete this profile, all photos and care notes?") &&
          save(profiles.filter((x) => x !== p))
        )
          page("registry");
      },
      "link danger",
    ),
  );
}
function enroll(ref) {
  const f = el("form"),
    name = el("input"),
    species = el("select");
  name.required = true;
  name.maxLength = 44;
  name.placeholder = "Name or nickname";name.maxLength=60;
  name.setAttribute("aria-label", "Name or nickname");
  if (isSample) name.value = "Chelsea (sample)";
  species.add(new Option("Select species", ""));
  species.add(new Option("Cat", "Cat"));
  species.add(new Option("Dog", "Dog"));
  species.required = true;
  species.setAttribute("aria-label", "Confirmed species");
  if (isSample) species.value = "Cat";
  f.append(
    el("h3", "Register a confirmed animal"),
    name,
    species,
    el("button", "Save profile"),
  );
  f.onsubmit = (e) => {
    e.preventDefault();
    if (!name.value.trim()) return;
    if (profiles.some((p) => p.refs.some((r) => r.photo === ref.photo))) {
      notice(
        "This exact crop is already registered. Check the existing record.",
      );
      return;
    }
    const id =
      "PG-" +
      crypto
        .getRandomValues(new Uint32Array(1))[0]
        .toString(16)
        .padStart(8, "0")
        .toUpperCase();
    if (
      save([
        ...profiles,
        {
          id,
          name: name.value.trim(),
          species: species.value,
          refs: [ref],
          logs: [],
        },
      ])
    )
      detail(id);
  };
  out.append(f);
}
let speciesHead = {"coefficients":[-2.8543742335516917,-3.864279130998684,4.130201805605812,-1.3929046835010535,-1.211927548324349,6.4315378052282055,-0.16820245882449042,-2.512700517556177,0.3289171439044169,-0.30631270034382085,2.3193554744073306,-2.2791692165746453,-2.247392180645273,0.2212496884724871,3.6195712591202205,2.0523969448319814,2.1312921435986616,-2.529841639732944,0.03195177788925516,0.4051876747543772,0.04778862881374007,0.06109035013688517,-4.20729664093574,-0.5643138112767923,2.953811622926968,5.781470601274665,-4.403829364801908,-1.6086505361498222,-0.07033389839126336,0.6642904111841363,1.6494385312658957,-1.851436512146806,-1.6997674153571964,1.7049345988362314,0.554405248797937,-5.234323184607298,1.4536583960730998,2.5665725974247047,1.1110294867555244,-0.4547634358437178,0.1610096774574537,0.8250267434170387,1.4182176243191476,5.824703907619761,-1.2968255162759563,0.5022644403530122,-4.3874174477680175,-0.6062842437614848,2.3636622340034092,-0.0075670159841329035,0.6839823738796685,0.6330851986191718,2.8444311092448125,-0.7135994809262145,-1.4961892891673412,-2.4377326316488652,3.915257314237459,-1.524046313186068,0.12960309555303245,-5.541873923242452,2.4353644413885727,2.4127305290904184,5.2986007836389835,-1.3639166442506399,-6.008031193517586,-3.5207942803911227,0.9157158042030671,1.7387250502945684,-1.8446992021825348,-1.1397279115579293,0.17574741141735736,-1.4247827412260432,-1.218893080521858,-0.5795899861431286,-0.08656489741606475,0.12317233724064469,0.6570614699721148,-1.70229954026443,-1.1807446969422954,4.277971280556668,0.5905687785347502,-0.2022758775214542,2.291814735210785,-1.480708376441538,-0.2821320021511709,-1.5525519045641074,-3.545682817451433,-2.3846363429180153,1.9370772671953311,0.5708937999219955,-1.0849685615099112,-1.9699276556770156,0.7169604118925087,-3.2847946631769847,-3.2221019006917317,5.0146219461955575,0.5163417139118939,-1.5820589646735814,-1.7622477454831627,2.7209145805040933,2.098316552330613,-2.478258302845069,-1.2424931335607632,0.5572181954025593,0.5373274720989061,2.967751833623393,-2.276415806065179,5.029240929490493,1.9553607580111019,0.15005601700811352,3.0258498926222166,0.06146921139862975,0.37827377770728765,2.58387855963419,0.024864974698665217,3.7469223167316392,-1.1410647081885008,-0.894929659867387,-0.5738118482232817,0.42674531752351436,1.85382842888233,-0.16339510582844774,5.996634334639379,-1.6400902790566394,1.5192379395174118,-1.2066191743958965,0.6571757428409053,-1.8332266251865885,2.6818707344707167,-1.9089075598459482,2.231048641533807,-0.13057818795984688,2.568763528654907,2.625924424598193,-1.7726712061552967,-4.678674554229611,-1.204142039703848,-0.5653464204687138,-4.218956164465677,-2.6419902881108164,8.42838537594066,-1.2069603990652935,2.742266220183243,3.9131368065590437,4.306376160631779,-2.0199524864475693,4.527469821489912,-3.01660868306178,2.2810533484448494,-13.006591892230137,-5.884034513481732,-2.333450166320258,-0.4982674590093334,0.2817294467122859,-0.36162680055417024,-0.827389564978813,4.2926821745206825,0.2291665937886332,-0.6826891344769255,-3.4932093922531235,-0.7481904696299703,-2.7938039834363444,-1.510348018030808,1.38151646897051,-1.1615110386358771,0.3555362794166165,-0.9959993795524394,0.9248489210194988,-0.24629242888094308,0.24619697574370134,-2.5592979087128764,-1.1340833940725044,-0.7395582525034385,-5.209754669669244,2.5908416939486605,3.0053573350619005,3.939781070448495,0.2234493441933283,-4.80130249018837,-1.20566789775176,-0.6571728340787681,2.81770937525853,0.7582963683235955,1.1873553937811532,-0.6032912265574086,0.48117689598125035,-0.9033073946963619,-2.461343372038553,3.0511139943971366,-2.825975234828244,1.6916825116397607,1.6106246797029689,-4.2722865744959835,0.24708699142547497,4.412653724701944,4.174703345367212,3.1155273416648854,-1.1906635950558535,-0.028213168547297995,-4.74694871429031,-1.136263981747056,1.3299553966161424,2.508192156351185,-1.5853564307437482,2.656092153428233,-5.0394068543870825,3.5399854029209,2.3990575140078634,-0.4340950117262533,-2.1871387585070527,-2.2194311292746076,-2.1396002026930607,-2.6886214823813157,-1.5274784371718326,-0.6461396492143295,2.5061446941621472,-0.2310221807556975,0.1510141072322301,2.376500896681418,-2.874495016470843,-1.696577667987472,-3.1951223926741164,5.8025828370259775,-1.0746986471270024,-0.9633783904830753,-0.6771209986594625,-2.3558283771694297,1.6957748931005732,3.8375346410837228,-0.19313371778346244,1.590423445126536,-2.1195819878673956,-8.763037268577046,-3.183661763123548,-0.40527102367909235,0.7874056534464918,-1.7225565729940076,3.5029738885268045,2.507648081028069,-1.9866242505019471,2.675127853942708,-0.4073695381992351,-1.430302456215519,-1.1859766305050772,0.036066249949220676,1.147528673811259,-0.9900622272234325,-0.5065602221038195,-1.1984369690185877,-3.7524492797790874,2.9665381410179053,2.11783523390883,-1.4692402871590784,3.288930783361895,0.6743921237048778,0.6092724699671141,3.216967814073119,-1.4005779087091965,-0.5130489622921675,6.7640159483677555,-0.7167071770344187,1.6534539484703819,1.9914229204178704,2.458849335997007,-0.8038647224761806,2.3012231469364792,2.365847718988892,0.10400519372515672,-1.6812120697370474,-2.4028586357110613,-2.097205643144937,0.5026766296012101,4.400833517784121,-1.999676193995752,2.6742032778751668,-1.5511896506473553,0.6796505287392688,1.2294943679097756,-3.4221313756536094,6.2480713383831885,-0.4332926011952511,-0.19401817158200885,-0.44574971713566697,-2.3189262011555223,-3.16122749909668,-2.048341609537377,4.917848700206519,-1.2495735900743683,-3.54990315314646,-0.5082263576554916,1.3198716332276048,0.005547712568239015,2.443702504104203,-1.4157968626678565,5.623515944021989,-3.026336174496303,0.24110133250189342,3.549706309279521,3.112175443554506,0.6474407738083301,-0.960512366978027,-4.87744665091456,1.4610720313057164,0.2036479309738064,2.488353120192635,-2.1196832288187744,8.618404653599105,-1.3475975310904151,-1.3340337075335473,1.4980061152062092,2.606479352977296,0.4162140270151059,-0.5571768149273738,-4.123963308636589,2.142575719700654,-1.4474125630314252,2.293112767919107,-3.340594973382804,3.137573807919783,-3.8514340961556144,-4.73655593610663,1.7159050033327155,0.2839420116409613,-2.9861925794678674,7.294784609434021,-3.8355560964349316,-2.4853288569611425,-1.4661503076634086,0.8977656276067693,0.5393920090624285,0.4283149359745464,2.3355532924091658,-5.171763536709162,4.13313311872946,-5.548984143614588,1.5275925472784144,-2.944359234354548,-0.6428084331589256,-1.3194068266048593,-0.8498723190770462,-1.7843373231110533,-0.29681826949176005,-3.7030604171729995,3.184185948773248,-5.455040926317776,-0.43760681304703536,4.511637613036285,3.0421406323345814,-1.3702814746078527,-0.5233725149353757,-1.7108998454591802,-1.1636957624722906,-3.794466411017404,1.9797581929261803,-2.225064885162232,-2.541389021960519,-0.010182502602082161,-0.8566467686755909,-4.063335659084476,2.686164953767663,0.03408745916558677,-0.11067148273357637,9.575866541506658,1.5610404750521376,-4.7100065102396265,3.439203304857991,-0.807416809789244,3.6371868877635665,2.2933139523963226,1.0632533103776862,0.12488630571614733,2.691380876916118,5.004719681381634,0.21632801741610305,0.45823951377351463,-2.5704543219887706,-1.5738331420298537,-0.28843234802311396,5.2315467915422795,-0.002204494551608715,1.2428234167312704,7.438838896289323,3.895771949172882,-1.1708897499992572,-0.5824806829253554,-2.199578512192703,-0.5392748477457895,2.1196490333256652,3.271313727090451,4.293678094736087,4.64884485264966,-1.8932296394223493,-3.3727827329542386,2.7433501491593253,1.6579792886959375,-1.296079768544957,0.9858195186603544,0.37631018257261795,-0.9507026160692705,3.8767796495105284,-2.981154742618175,-1.0000473875629834,-1.5554610545613654,2.1439711591645176,-1.7739157398180252,2.5838034358998616,-1.2185331314337282,-3.290682934668554,-1.0384017275122948,6.436005252864905,5.029062861076048,-0.9619945111878768,0.617806671061293,2.6419045774833023,-1.7235469070832465,-1.7515497651151777,1.267212497509097,3.5627465544400914,4.583795325381978,0.9304455676663048,0.011489517829590987,-1.9913834880944947,-0.02650135761467612,2.039299440988281,1.4063220357392652,-1.4235156551093715,-4.0426019390906545,1.2215857315324663,2.858411414631538,-6.177961390292143,0.34043979566501203,1.0693844276761302,-0.8764052372356943,-1.6714448662306345,-1.018874950190791,1.7777171443044686,-0.413665475418856,2.216878506801662,-0.525986831160554,4.644227129507256,1.8514798021651038,-2.2657125280166692,-2.3272228620814257,-1.557916091943334,-2.4116719566018565,4.164236191888072,-0.7976932699851924,-0.11829434854096632,-1.1611103620476293,-1.4108432989494943,1.7309100825831252,3.010805300885983,-1.278184831933743,-1.1027530408592865,-0.7653013551285439,-0.9708602071628555,-1.5041609563201526,3.0004097387253226,2.099398670355929,-2.423271414627013,5.449367330621413,-1.9077194874936645,-3.5003879286681214,-3.5655155969367027,-0.8514554842609577,-0.45819190386569447,0.9618929093337911,0.6771950851343909,-1.1361103295201378,5.43999576561321,-3.09784009406603,5.00325796859776,1.397715022277334,1.7504974861675913,-2.245678893019517,-0.3262764385899841,3.598672682656525,0.38100442486194763,-0.39846271004221784,2.0943237817974993,-1.140467629861419,0.6039676608069692,2.068674512113831,-1.2332877061718766,-0.7900516775186571,-2.0651913019523387,-1.4139886526523675,-0.8400690869284857,-1.271570312142783,2.427311711654661,-1.310628539785166,-3.251070950787857,-5.670684097432313,0.11914648607575089,0.16493408263675804,-1.1001550659745285,1.7326094376576875,-2.149830375462167,1.4076264375759506,1.3867492373136288,0.6213251626108822,-3.522922465163502,-3.2253195864140456,3.822461204174901,-5.168965779388662,-0.6588539816536233,6.778846585943687,2.586540822430123,-4.337642489086518,-2.563535322057573,5.26193629745037,-2.7527791610082417,1.5548424171727737,2.706709427133103,4.3977846257947295,-4.837620370677782,-4.272124174678369,1.6841978380619755,-0.41554999467659753,0.5681803886442056,1.466792367264439,0.383443076606606,-1.9765966997215998,0.5454499687768264,-0.4785402273612636,-0.5687742949900914,-0.87657599324405,-0.6207952981910193,0.2291743512122198,0.8825809440216144,1.8317989066230138,-7.1606333487956055,-2.2780337601313727,1.0143355136114127,4.1678250826329615,-2.8300514125426424,2.3938065414766543,0.1584200516163742,-0.3957024013151737,0.35172791118943003,0.2977126451399253,-0.803878136788464,-3.194201059697883,-0.2584252528462722,0.8077567553962731,-0.5006729794755179,2.315425351429061,3.5692323574439064,2.906985234564888,2.2746165267422254,-0.5478852564500283,0.9957738925429197,3.57035160512252,1.1340035956974663,0.2205079880002196,0.8365597520763964,1.4279714511819361,-4.057605964320114,-2.415768801974409,0.19816785633339432,-2.8316461899621608,1.865013357235816,-0.8780899119862757,0.046348641903692006,0.9819334324515399,-2.4917106750058005,-2.7751505138917687,4.746747258809306,-1.0633742728666005,0.7788342429206541,-1.4303995388117035,-0.8292269434067073,1.9751424846191,0.6424141569709686,-1.542450776925404,2.0612381419812116],"intercept":2.121354268587334};
function analyze() {
  if (!source) return notice("Take or choose a photo first. You can also restore the sample.");
  if (!window.Recognizer) return notice("Please wait for the AI model to load.");
  notice("");
  reset();
  $("initial").hidden = true;
  const small = el("canvas");
  small.width = small.height = 224;
  const g = small.getContext("2d");
  g.imageSmoothingQuality = "high";
  g.drawImage(cv, 0, 0, 224, 224);
  const data = g.getImageData(0, 0, 224, 224).data,
    rgb = new Uint8Array(224 * 224 * 3);
  let sum = 0,
    sq = 0,
    edges = 0;
  for (let i = 0; i < 224 * 224; i++) {
    const v = (data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2]) / 3;
    sum += v;
    sq += v * v;
    if (i % 224) edges += Math.abs(data[i * 4 + 1] - data[i * 4 - 3]);
    for (let j = 0; j < 3; j++) rgb[3 * i + j] = data[4 * i + j];
  }
  const n = 224 * 224;
  if (sq / n - (sum / n) ** 2 < 100 || edges / n < 1.1) {
    out.append(
      el(
        "p",
        "Too little visible detail. Try a sharper, well-lit face photo.",
        "warn",
      ),
    );
    return;
  }
  const { breeds, ...ref } = Recognizer.describe(rgb);
  let suggestions = breeds;
  if (speciesHead) {
    const features = ref.features;
    if (features.length !== 576) throw Error("Wrong feature size");
    const logit = features.reduce((a,x,i)=>a+x*speciesHead.coefficients[i],speciesHead.intercept);
    const dog = 1/(1+Math.exp(-logit));
    const label = dog>0.5 ? "Dog" : "Cat";
    const score = Math.max(dog,1-dog);
    const uncertain = score<0.80;
    out.append(el("h2", "Species check · " + (uncertain?"Uncertain":label)),
      el("p","Cat "+((1-dog)*100).toFixed(1)+"% · Dog "+(dog*100).toFixed(1)+"%","score"),
      el("small","Model scores for cats and dogs only. Other subjects can receive high scores. Verify the species yourself."));
    suggestions = uncertain ? [] : breeds.filter(b=>b.species===label);
    if (uncertain || breeds[0].species!==label) {
      suggestions=[];
      out.append(el("p",uncertain?"Below the 80% review threshold. Try a clearer photo.":"The breed and species models disagree. Verify the animal before saving.","warn"));
    }
    if ($("filter").value && $("filter").value!==label && !uncertain)
      out.append(el("p","Your registry filter differs from the species suggestion. Check Search among.","warn"));
  }
  ref.photo = small.toDataURL("image/jpeg", 0.85);
  const scope = profiles.filter(
    (p) => !$("filter").value || p.species === $("filter").value,
  );
  const matches = Recognizer.rank(ref, scope).slice(0, 3);
  out.append(el("h2", "Face comparison", "group"));
  if (!matches.length)
    out.append(
      el(
        "p",
        profiles.length
          ? "No profiles match that species."
          : "No registered animals yet. Save the first reference below.",
      ),
    );
  else {
    const same = scope.some((p) => p.refs.some((r) => r.photo === ref.photo));
    const close =
      matches.length > 1 && matches[0].score - matches[1].score < 0.05;
    out.append(
      el(
        "p",
        same
          ? "Same crop already saved. Try a different photograph for a meaningful comparison."
          : close
            ? "Close scores. Check both animals or leave unresolved."
            : matches.length === 1
              ? "Only one profile to compare. A single result cannot establish identity."
              : "Review the markings before choosing a record.",
        "warn",
      ),
    );
    out.append(
      el(
        "small",
        "Similarity is a ranking score from −1 to 1. Even a high score can be wrong.",
      ),
    );
    for (const m of matches) {
      const p = profiles.find((x) => x.id === m.id),
        row = el("div", "", "profile"),
        d = el("div", m.name);
      d.append(
        el("small", p.species + " · " + m.score.toFixed(3) + " similarity"),
        el("small", p.id),
      );
      row.append(
        thumb(m.photo),
        d,
        button(
          "Review",
          () => {
            const review = el("div");
            review.append(
              el(
                "p",
                "Do the face markings and other details match " + p.name + "?",
              ),
            );
            const details = el("div", "", "refs");
            for (const r of p.refs) details.append(thumb(r.photo));
            review.append(details);
            review.append(button("Confirm & open history", () => detail(p.id)));
            if (!same)
              review.append(
                button(
                  "Confirm & add this view",
                  () => {
                    if (p.refs.length >= 6) {
                      notice("Six reference views already saved.");
                      return;
                    }
                    if (
                      save(
                        profiles.map((a) =>
                          a === p ? { ...p, refs: [...a.refs, ref] } : a,
                        ),
                      )
                    )
                      detail(p.id);
                  },
                  "muted",
                ),
              );
            review.append(button("Back to results", analyze, "link"));
            row.replaceWith(review);
          },
          "muted",
        ),
      );
      out.append(row);
    }
    out.append(
      button(
        "Leave unresolved",
        () => {
          reset();
          notice("No profile changed. Try a different view.");
        },
        "link",
      ),
    );
  }
  const group = el("div", "", "group");
  group.append(
    el("h2", "Possible breeds"),
    el(
      "small",
      "Separate model scores across 37 breeds. Mixed breeds and non-animal photos can mislead the model.",
    ),
  );
  for (const b of suggestions) {
    const row = el("div", "", "score");
    row.append(
      el("span", b.name + " · " + b.species),
      el("strong", (100 * b.score).toFixed(1) + "%"),
    );
    group.append(row);
  }
  if (suggestions.length && breeds[0].score < 0.6)
    group.append(el("small", "Low top score. Breed uncertain."));
  if (suggestions.length) out.append(group);
  const raw=el("details");
  raw.append(el("summary","Inspect original breed scores"),el("small","Unfiltered top three from the 37-breed model. These can disagree with the species model and do not verify identity."));
  for(const b of breeds) raw.append(el("p",b.name+" · "+b.species+" · "+(100*b.score).toFixed(1)+"%"));
  out.append(raw);
  if (!matches.length) enroll(ref);
  else
    out.append(
      button(
        "Register a different animal",
        (e) => {
          e.target.remove();
          enroll(ref);
          out.lastChild.scrollIntoView({ block: "nearest" });
        },
        "link",
      ),
    );
}
$("filter").onchange = reset;
$("analyze").onclick = () => {
  try {
    analyze();
    if(out.firstChild && window.innerWidth<=740)out.scrollIntoView({block:"start"});
  } catch (e) {
    notice("Analysis failed. Try another photo or reload this page in Chrome.");
    console.error(e);
  }
};
$("starting").hidden = true;
refresh();
loadPhoto(sample, true);
let loading = false;
function loadModel() {
  if (loading || window.Recognizer) return;
  loading = true;
  $("retry").hidden = true;
  $("state").textContent = "Loading AI (8.3 MB). You can take or choose a photo now.";
  const timer = setTimeout(() => {
    $("state").textContent = "Still loading the AI. Keep this tab open or try a faster connection.";
  }, 15000);
  function finish(ok) {
    clearTimeout(timer);
    loading = false;
    $("state").textContent = ok ? "AI ready · Photos stay on this device." : "AI unavailable. Check your connection, then retry.";
    $("retry").hidden = ok;
    $("analyze").disabled = !ok || !video.hidden;
  }
  function script(file, next) {
    const tag = document.createElement("script");
    tag.src = file;
    tag.async = true;
    tag.onerror = () => finish(false);
    tag.onload = next;
    document.head.appendChild(tag);
  }
  script("model.js", () => {
    if (!window.PAW || !window.PAW.weights) return finish(false);
    script("network.js", () => finish(Boolean(window.Recognizer)));
  });
}
$("retry").onclick = loadModel;
loadModel();

})();