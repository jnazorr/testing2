const $ = id => document.getElementById(id);
const canvas = $("graph");
const ctx = canvas.getContext("2d");

const ui = {
  baseExpr: $("baseExpr"),
  transformedExpr: $("transformedExpr"),
  a: $("a"), b: $("b"), h: $("h"), k: $("k"),
  aValue: $("aValue"), bValue: $("bValue"), hValue: $("hValue"), kValue: $("kValue"),
  buildBtn: $("buildBtn"), analyseBtn: $("analyseBtn"), resetBtn: $("resetBtn"),
  errorBox: $("errorBox"), notationLine: $("notationLine"), simplifiedLine: $("simplifiedLine"),
  mappingList: $("mappingList"), transformList: $("transformList")
};

const view = { xMin: -10, xMax: 10, yMin: -10, yMax: 10 };
const state = {
  params: { a: 1, b: 1, h: 0, k: 0 },
  drawParams: { a: 1, b: 1, h: 0, k: 0 },
  baseFn: x => x * x,
  transformedFn: x => x * x,
  animating: false
};

function toJs(expr) {
  return expr
    .replace(/\^/g, "**")
    .replace(/\bln\s*\(/g, "log(")
    .replace(/\bpi\b/gi, "PI")
    .replace(/\be\b/g, "E");
}

function compileExpr(expr, opts = {}) {
  const js = toJs(expr);
  const body = opts.allowF
    ? `with (Math) { return (${js}); }`
    : `with (Math) { return (${js}); }`;
  const fn = new Function("x", "f", "a", "b", "h", "k", body);
  return x => fn(x, state.baseFn, state.params.a, state.params.b, state.params.h, state.params.k);
}

function parseParams() {
  return {
    a: Number(ui.a.value),
    b: Number(ui.b.value) || 0.1,
    h: Number(ui.h.value),
    k: Number(ui.k.value)
  };
}

function setParamLabels(p) {
  ui.aValue.textContent = p.a.toFixed(1);
  ui.bValue.textContent = p.b.toFixed(1);
  ui.hValue.textContent = p.h.toFixed(1);
  ui.kValue.textContent = p.k.toFixed(1);
}

function detectABHK(gExpr) {
  const norm = gExpr.replace(/\s+/g, "");
  const m = norm.match(/^([+-]?\d*\.?\d+)\*f\(([+-]?\d*\.?\d+)\*\(x-([+-]?\d*\.?\d+)\)\)([+-]\d*\.?\d+)?$/i);
  if (!m) return null;
  return {
    a: Number(m[1]),
    b: Number(m[2]),
    h: Number(m[3]),
    k: Number(m[4] || 0)
  };
}

function setNotation() {
  const p = state.params;
  const raw = `g(x) = ${ui.transformedExpr.value}`;
  const nice = `g(x) = ${p.a.toFixed(2)} · f(${p.b.toFixed(2)}(x - ${p.h.toFixed(2)})) + ${p.k.toFixed(2)}`;
  ui.notationLine.textContent = raw;
  ui.simplifiedLine.textContent = nice;

  const map = [
    `(x, y) on y=f(x)`,
    `Horizontal scale/reflection by b: (x, y) → (x/${p.b.toFixed(2)}, y)`,
    `Horizontal translation by h: (x, y) → (x/${p.b.toFixed(2)} + ${p.h.toFixed(2)}, y)`,
    `Vertical scale/reflection by a: (x, y) → (x/${p.b.toFixed(2)} + ${p.h.toFixed(2)}, ${p.a.toFixed(2)}y)`,
    `Vertical translation by k: (x, y) → (x/${p.b.toFixed(2)} + ${p.h.toFixed(2)}, ${p.a.toFixed(2)}y + ${p.k.toFixed(2)})`
  ];
  ui.mappingList.innerHTML = map.map(s => `<li>${s}</li>`).join("");

  const t = [];
  if (p.a < 0) t.push("Reflect in x-axis");
  if (Math.abs(p.a) > 1) t.push("Vertical stretch");
  if (Math.abs(p.a) > 0 && Math.abs(p.a) < 1) t.push("Vertical compression");
  if (p.b < 0) t.push("Reflect in y-axis");
  if (Math.abs(p.b) > 1) t.push("Horizontal compression");
  if (Math.abs(p.b) > 0 && Math.abs(p.b) < 1) t.push("Horizontal stretch");
  if (p.h !== 0) t.push(`Translate ${p.h > 0 ? "right" : "left"} by ${Math.abs(p.h).toFixed(2)}`);
  if (p.k !== 0) t.push(`Translate ${p.k > 0 ? "up" : "down"} by ${Math.abs(p.k).toFixed(2)}`);
  if (!t.length) t.push("No transformation detected.");
  ui.transformList.innerHTML = t.map(s => `<li>${s}</li>`).join("");
}

function tx(x) { return ((x - view.xMin) / (view.xMax - view.xMin)) * canvas.width; }
function ty(y) { return canvas.height - ((y - view.yMin) / (view.yMax - view.yMin)) * canvas.height; }

function drawAxes() {
  ctx.strokeStyle = "#213147"; ctx.lineWidth = 1;
  for (let x = view.xMin; x <= view.xMax; x++) {
    ctx.beginPath(); ctx.moveTo(tx(x), 0); ctx.lineTo(tx(x), canvas.height); ctx.stroke();
  }
  for (let y = view.yMin; y <= view.yMax; y++) {
    ctx.beginPath(); ctx.moveTo(0, ty(y)); ctx.lineTo(canvas.width, ty(y)); ctx.stroke();
  }
  ctx.strokeStyle = "#7c8ea6"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(tx(0), 0); ctx.lineTo(tx(0), canvas.height); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, ty(0)); ctx.lineTo(canvas.width, ty(0)); ctx.stroke();
}

function drawFn(fn, color, width) {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath();
  let started = false;
  for (let px = 0; px <= canvas.width; px++) {
    const x = view.xMin + (px / canvas.width) * (view.xMax - view.xMin);
    let y = fn(x);
    if (!Number.isFinite(y) || y < view.yMin * 4 || y > view.yMax * 4) { started = false; continue; }
    const py = ty(y);
    if (!started) { ctx.moveTo(px, py); started = true; } else ctx.lineTo(px, py);
  }
  ctx.stroke();
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawAxes();
  drawFn(state.baseFn, "#60a5fa", 2.4);
  drawFn(state.transformedFn, "#f472b6", 3.1);
}

function applyExpressions() {
  try {
    state.baseFn = compileExpr(ui.baseExpr.value);
    state.transformedFn = compileExpr(ui.transformedExpr.value, { allowF: true });
    for (const testX of [-2, -1, 0, 1, 2]) {
      state.baseFn(testX); state.transformedFn(testX);
    }
    ui.errorBox.textContent = "";
    return true;
  } catch (err) {
    ui.errorBox.textContent = `Expression error: ${err.message}`;
    return false;
  }
}

function animateTo(target, duration = 850) {
  const start = { ...state.drawParams };
  const t0 = performance.now();
  state.animating = true;
  function frame(now) {
    const t = Math.min(1, (now - t0) / duration);
    const e = 1 - (1 - t) ** 3;
    for (const key of ["a", "b", "h", "k"]) state.drawParams[key] = start[key] + (target[key] - start[key]) * e;
    state.params = { ...state.drawParams };
    setParamLabels(state.params);
    if (ui.transformedExpr.value.trim() === "a*f(b*(x-h))+k") {
      ui.transformedExpr.value = `${state.params.a.toFixed(2)}*f(${state.params.b.toFixed(2)}*(x-${state.params.h.toFixed(2)}))+${state.params.k.toFixed(2)}`;
    }
    applyExpressions();
    setNotation();
    draw();
    if (t < 1) requestAnimationFrame(frame);
    else state.animating = false;
  }
  requestAnimationFrame(frame);
}

function syncParamsFromSliders() {
  if (state.animating) return;
  state.params = parseParams();
  state.drawParams = { ...state.params };
  setParamLabels(state.params);
  applyExpressions();
  setNotation();
  draw();
}

ui.buildBtn.addEventListener("click", () => {
  state.params = parseParams();
  ui.transformedExpr.value = `${state.params.a.toFixed(2)}*f(${state.params.b.toFixed(2)}*(x-${state.params.h.toFixed(2)}))+${state.params.k.toFixed(2)}`;
  applyExpressions();
  setNotation();
  draw();
});

ui.analyseBtn.addEventListener("click", () => {
  const detected = detectABHK(ui.transformedExpr.value);
  if (detected) {
    state.params = detected;
    for (const k of ["a", "b", "h", "k"]) ui[k].value = detected[k];
    animateTo(detected, 1200);
  } else {
    state.params = parseParams();
    if (applyExpressions()) { setNotation(); draw(); }
    ui.errorBox.textContent ||= "Could not detect a,b,h,k automatically from g(x). Plotting custom g(x) directly.";
  }
});

ui.resetBtn.addEventListener("click", () => {
  ui.baseExpr.value = "x^2";
  ui.transformedExpr.value = "a*f(b*(x-h))+k";
  ui.a.value = 1; ui.b.value = 1; ui.h.value = 0; ui.k.value = 0;
  state.params = { a: 1, b: 1, h: 0, k: 0 };
  state.drawParams = { ...state.params };
  setParamLabels(state.params);
  applyExpressions();
  setNotation();
  draw();
});

[ui.a, ui.b, ui.h, ui.k].forEach(el => el.addEventListener("input", syncParamsFromSliders));
[ui.baseExpr, ui.transformedExpr].forEach(el => el.addEventListener("input", () => {
  if (applyExpressions()) { setNotation(); draw(); }
}));

setParamLabels(state.params);
applyExpressions();
setNotation();
draw();
