// Float32 inference for this exported MobileNetV3-Small. All tensors are CHW.
"use strict";
globalThis.Recognizer = (() => {
  const bytes = Uint8Array.from(atob(PAW.weights), (c) => c.charCodeAt(0));
  const params = new Float32Array(bytes.buffer);
  delete PAW.weights;
  const F = Float32Array;
  const gate = (x) => Math.min(6, Math.max(0, x + 3)) / 6;
  function unit(x) {
    let s = 0;
    for (const a of x) s += a * a;
    return Array.from(x, (a) => a / Math.sqrt(s + 1e-14));
  }
  function mean(x, n) {
    const y = new F(x.length / n);
    for (let c = 0; c < y.length; c++) {
      let s = 0;
      for (let j = 0; j < n; j++) s += x[c * n + j];
      y[c] = s / n;
    }
    return y;
  }
  function run(input) {
    let pos = 0,
      x = input,
      h = 224,
      c = 3,
      skip,
      texture;
    const take = (n) => params.subarray(pos, (pos += n));
    function dense(v, m) {
      const w = take(m * v.length),
        b = take(m),
        y = new F(m);
      for (let i = 0; i < m; i++) {
        let s = b[i];
        for (let j = 0; j < v.length; j++) s += v[j] * w[i * v.length + j];
        y[i] = s;
      }
      return y;
    }
    for (const [op, out, k, stride, groups, act] of PAW.layers) {
      const n = h * h;
      if (op === "save") {
        skip = x;
        continue;
      }
      if (op === "add") {
        for (let i = 0; i < x.length; i++) x[i] += skip[i];
        continue;
      }
      if (op === "texture") {
        texture = unit(mean(x, n));
        continue;
      }
      if (op === "se") {
        const gates = dense(
          dense(mean(x, n), out).map((a) => Math.max(0, a)),
          c,
        );
        for (let i = 0; i < c; i++) {
          const g = gate(gates[i]);
          for (let j = i * n; j < (i + 1) * n; j++) x[j] *= g;
        }
        continue;
      }
      const d = h / stride,
        N = d * d,
        r = k >> 1,
        w = take((out * c * k * k) / groups),
        b = take(out),
        y = new Float64Array(out * N);
      for (let o = 0; o < out; o++) {
        const start = o * N;
        y.fill(b[o], start, start + N);
        if (k === 1) {
          for (let a = 0; a < c; a++) {
            const z = w[o * c + a],
              base = a * n;
            for (let t = 0; t < N; t++) y[start + t] += z * x[base + t];
          }
        } else {
          // The first layer is RGB. Remaining spatial filters are depthwise.
          const count = c / groups;
          for (let a = 0; a < count; a++)
            for (let u = 0; u < k; u++)
              for (let v = 0; v < k; v++) {
                const z = w[((o * count + a) * k + u) * k + v],
                  base = (groups === 1 ? a : o) * n;
                const left = Math.max(0, Math.ceil((r - v) / stride)),
                  right = Math.min(d, Math.ceil((h + r - v) / stride));
                for (let row = 0; row < d; row++) {
                  const sy = row * stride + u - r;
                  if (sy < 0 || sy >= h) continue;
                  let si = base + sy * h + v - r + left * stride,
                    di = start + row * d + left;
                  for (let col = left; col < right; col++, si += stride)
                    y[di++] += z * x[si];
                }
              }
        }
      }
      if (act === "ReLU")
        for (let i = 0; i < y.length; i++) y[i] = Math.max(0, y[i]);
      if (act === "Hardswish")
        for (let i = 0; i < y.length; i++) y[i] *= gate(y[i]);
      x = new F(y);
      c = out;
      h = d;
    }
    const features = mean(x, h * h);
    const logits = dense(
      dense(features, 1024).map((v) => v * gate(v)),
      37,
    );
    if (pos !== params.length || !logits.every(Number.isFinite))
      throw Error("Model data failed validation.");
    const max = Math.max(...logits),
      ex = logits.map((a) => Math.exp(a - max)),
      sum = ex.reduce((a, b) => a + b);
    const breeds = PAW.labels
      .map((name, i) => ({ name, species: PAW.species[i], score: ex[i] / sum }))
      .sort((a, b) => b.score - a.score);
    return { logits, texture, features: unit(features), breeds };
  }
  function describe(rgb) {
    const x = new F(3 * 224 * 224),
      pattern = [],
      mu = [0.485, 0.456, 0.406],
      sd = [0.229, 0.224, 0.225];
    for (let a = 0; a < 3; a++)
      for (let i = 0; i < 224 * 224; i++)
        x[a * 224 * 224 + i] = (rgb[3 * i + a] / 255 - mu[a]) / sd[a];
    // Coarse spatial coat markings, centred on the face.
    for (let y = 0; y < 8; y++)
      for (let j = 0; j < 8; j++)
        for (let a = 0; a < 3; a++) {
          let s = 0;
          for (let u = 0; u < 28; u++)
            for (let v = 0; v < 28; v++)
              s += rgb[((28 * y + u) * 224 + 28 * j + v) * 3 + a] / 255;
          pattern.push(s / 784);
        }
    const avg = pattern.reduce((a, b) => a + b) / pattern.length;
    const { features, texture, breeds } = run(x);
    return {
      features,
      texture,
      pattern: unit(pattern.map((a) => a - avg)),
      breeds: breeds.slice(0, 3),
    };
  }
  const dot = (a, b) =>
    Math.min(
      1,
      Math.max(
        -1,
        a.reduce((s, x, i) => s + x * b[i], 0),
      ),
    );
  function score(a, b, mode = "combined") {
    const deep = dot(a.features, b.features),
      mid = dot(a.texture, b.texture),
      coat = dot(a.pattern, b.pattern);
    return mode === "deep"
      ? deep
      : mode === "coat"
        ? coat
        : 0.45 * deep + 0.3 * mid + 0.25 * coat;
  }
  function rank(q, profiles, mode) {
    return profiles
      .map((p) => {
        const refs = p.refs
          .map((r) => ({ ...r, score: score(q, r, mode) }))
          .sort((a, b) => b.score - a.score);
        return {
          id: p.id,
          name: p.name,
          score: refs[0].score,
          photo: refs[0].photo,
        };
      })
      .sort((a, b) => b.score - a.score);
  }
  return { run, describe, score, rank };
})();
