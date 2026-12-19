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
  persistent = false;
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
    : "Select Analyze photo to try the sample cat. Save a known face to start your registry, then search with a different photo.";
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
  for (const s of ["scan", "registry", "detail"]) $(s).hidden = id !== s;
  $("find").setAttribute("aria-pressed", id === "scan");
  $("list").setAttribute("aria-pressed", id !== "scan");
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

  f.append(
    el("h2", "Log care for " + p.name),
    kind,
    note,
    el("button", "Save care note"),
  );
  f.onsubmit = (e) => {
    e.preventDefault();
    if (!note.value.trim()) return;
    const entry = {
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
  const a = el("article");
  a.append(f);
  box.append(a, el("h2", "Care history"));
  if (!p.logs.length) box.append(el("p", "No records yet."));
  for (const l of p.logs)
    box.append(
      el("strong", l.kind + " · " + new Date(l.date).toLocaleString()),
      el("p", l.note),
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
  name.placeholder = "Name or nickname";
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
  for (const b of breeds) {
    const row = el("div", "", "score");
    row.append(
      el("span", b.name + " · " + b.species),
      el("strong", (100 * b.score).toFixed(1) + "%"),
    );
    group.append(row);
  }
  if (breeds[0].score < 0.6)
    group.append(el("small", "Low top score. Breed uncertain."));
  out.append(group);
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