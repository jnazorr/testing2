const canvas = document.getElementById("graph");
const ctx = canvas.getContext("2d");

const controls = {
  baseFunction: document.getElementById("baseFunction"),
  a: document.getElementById("a"),
  b: document.getElementById("b"),
  h: document.getElementById("h"),
  k: document.getElementById("k"),
  resetBtn: document.getElementById("resetBtn"),
  demoBtn: document.getElementById("demoBtn")
};

const labels = {
  aValue: document.getElementById("aValue"),
  bValue: document.getElementById("bValue"),
  hValue: document.getElementById("hValue"),
  kValue: document.getElementById("kValue"),
  equation: document.getElementById("equation"),
  notesList: document.getElementById("notesList")
};

const state = {
  baseFunction: "quadratic",
  current: { a: 1, b: 1, h: 0, k: 0 },
  target: { a: 1, b: 1, h: 0, k: 0 },
  animating: false,
  demoRunning: false
};

const fnMap = {
  quadratic: x => x * x,
  absolute: x => Math.abs(x),
  cubic: x => x * x * x,
  sine: x => Math.sin(x)
};

const fnLabel = {
  quadratic: "x²",
  absolute: "|x|",
  cubic: "x³",
  sine: "sin(x)"
};

const xMin = -10;
const xMax = 10;
const yMin = -10;
const yMax = 10;

function toCanvasX(x) {
  return ((x - xMin) / (xMax - xMin)) * canvas.width;
}

function toCanvasY(y) {
  return canvas.height - ((y - yMin) / (yMax - yMin)) * canvas.height;
}

function parseControlValues() {
  return {
    a: Number(controls.a.value),
    b: Number(controls.b.value) || 0.1,
    h: Number(controls.h.value),
    k: Number(controls.k.value)
  };
}

function transformedValue(x, params) {
  const f = fnMap[state.baseFunction];
  return params.a * f(params.b * (x - params.h)) + params.k;
}

function updateText(params) {
  labels.aValue.textContent = params.a.toFixed(1);
  labels.bValue.textContent = params.b.toFixed(1);
  labels.hValue.textContent = params.h.toFixed(1);
  labels.kValue.textContent = params.k.toFixed(1);
  labels.equation.textContent = `y = ${params.a.toFixed(1)} · ${fnLabel[state.baseFunction].replace("x", `${params.b.toFixed(1)}(x - ${params.h.toFixed(1)})`)} + ${params.k.toFixed(1)}`;

  const notes = [];
  if (params.a < 0) notes.push("a < 0 reflects the graph in the x-axis.");
  if (Math.abs(params.a) > 1) notes.push(`|a| = ${Math.abs(params.a).toFixed(1)} gives a vertical stretch.`);
  if (Math.abs(params.a) > 0 && Math.abs(params.a) < 1) notes.push("0 < |a| < 1 gives a vertical compression.");
  if (params.b < 0) notes.push("b < 0 reflects the graph in the y-axis.");
  if (Math.abs(params.b) > 1) notes.push("|b| > 1 gives a horizontal compression.");
  if (Math.abs(params.b) > 0 && Math.abs(params.b) < 1) notes.push("0 < |b| < 1 gives a horizontal stretch.");
  if (params.h !== 0) notes.push(`h = ${params.h.toFixed(1)} translates right by ${params.h.toFixed(1)}.`);
  if (params.k !== 0) notes.push(`k = ${params.k.toFixed(1)} translates vertically by ${params.k.toFixed(1)}.`);
  if (notes.length === 0) notes.push("No transformation yet: transformed and original graphs overlap.");

  labels.notesList.innerHTML = notes.map(note => `<li>${note}</li>`).join("");
}

function drawAxes() {
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 1;
  for (let x = xMin; x <= xMax; x += 1) {
    ctx.beginPath();
    ctx.moveTo(toCanvasX(x), 0);
    ctx.lineTo(toCanvasX(x), canvas.height);
    ctx.stroke();
  }
  for (let y = yMin; y <= yMax; y += 1) {
    ctx.beginPath();
    ctx.moveTo(0, toCanvasY(y));
    ctx.lineTo(canvas.width, toCanvasY(y));
    ctx.stroke();
  }

  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(toCanvasX(0), 0);
  ctx.lineTo(toCanvasX(0), canvas.height);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(0, toCanvasY(0));
  ctx.lineTo(canvas.width, toCanvasY(0));
  ctx.stroke();
}

function drawFunction(fn, color, width = 3) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  let started = false;

  for (let px = 0; px <= canvas.width; px += 1) {
    const x = xMin + (px / canvas.width) * (xMax - xMin);
    const y = fn(x);
    if (!Number.isFinite(y) || y < yMin * 4 || y > yMax * 4) {
      started = false;
      continue;
    }
    const py = toCanvasY(y);
    if (!started) {
      ctx.moveTo(px, py);
      started = true;
    } else {
      ctx.lineTo(px, py);
    }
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
function drawScene() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawAxes();
  const f = fnMap[state.baseFunction];
  drawFunction(f, "#38bdf8", 2.5);
  drawFunction(x => transformedValue(x, state.current), "#fb7185", 3.2);
}

function animateToTarget(duration = 400) {
  const start = { ...state.current };
  const end = { ...state.target };
  const t0 = performance.now();
  state.animating = true;

  function step(now) {
    const t = Math.min(1, (now - t0) / duration);
    const eased = 1 - (1 - t) ** 3;

    ["a", "b", "h", "k"].forEach(key => {
      state.current[key] = start[key] + (end[key] - start[key]) * eased;
    });

    updateText(state.current);
    drawScene();

    if (t < 1) {
      requestAnimationFrame(step);
    } else {
      state.current = { ...state.target };
      state.animating = false;
      updateText(state.current);
      drawScene();
    }
  }

  requestAnimationFrame(step);
}

function syncFromInputs() {
  if (state.animating) return;
  state.target = parseControlValues();
  animateToTarget(450);
}

async function runDemo() {
  if (state.demoRunning) return;
  state.demoRunning = true;
  const sequence = [
    { a: 1.5, b: 1, h: 0, k: 0 },
    { a: -1.5, b: 1, h: 2, k: 0 },
    { a: -1.5, b: -0.5, h: 2, k: 2 },
    { a: 0.6, b: 2, h: -1.5, k: -2 },
    { a: 1, b: 1, h: 0, k: 0 }
  ];

  for (const step of sequence) {
    ["a", "b", "h", "k"].forEach(key => {
      controls[key].value = step[key];
    });
    state.target = { ...step };
    await new Promise(resolve => {
      animateToTarget(800);
      setTimeout(resolve, 900);
    });
  }

  state.demoRunning = false;
}

controls.baseFunction.addEventListener("change", event => {
  state.baseFunction = event.target.value;
  drawScene();
  updateText(state.current);
});

[controls.a, controls.b, controls.h, controls.k].forEach(input => {
  input.addEventListener("input", syncFromInputs);
});

controls.resetBtn.addEventListener("click", () => {
  controls.a.value = 1;
  controls.b.value = 1;
  controls.h.value = 0;
  controls.k.value = 0;
  state.target = parseControlValues();
  animateToTarget(550);
});

controls.demoBtn.addEventListener("click", runDemo);

updateText(state.current);
drawScene();
