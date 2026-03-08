const canvas = document.getElementById("universe");
const ctx = canvas.getContext("2d", { alpha: false });

const G = 6.6743; // Scaled gravitational constant for visual effect.
const SOFTENING = 8.5;
const DEFAULT_DT = 0.016;
const MAX_VELOCITY = 320;
const COLOR_PALETTE = [
  "#57e6ff",
  "#f7b267",
  "#f25c54",
  "#9d7bff",
  "#9ef01a",
  "#ff99c8",
];

class Body {
  constructor(x, y, mass, velocity = { x: 0, y: 0 }, color) {
    this.x = x;
    this.y = y;
    this.vx = velocity.x;
    this.vy = velocity.y;
    this.ax = 0;
    this.ay = 0;
    this.mass = mass;
    this.color = color ?? COLOR_PALETTE[Math.floor(Math.random() * COLOR_PALETTE.length)];
  }

  resetAcceleration() {
    this.ax = 0;
    this.ay = 0;
  }

  applyForce(fx, fy) {
    this.ax += fx / this.mass;
    this.ay += fy / this.mass;
  }

  integrate(dt) {
    this.vx += this.ax * dt;
    this.vy += this.ay * dt;

    const speed = Math.hypot(this.vx, this.vy);
    if (speed > MAX_VELOCITY) {
      const scale = MAX_VELOCITY / speed;
      this.vx *= scale;
      this.vy *= scale;
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;
  }
}

class Quad {
  constructor(cx, cy, halfSize) {
    this.cx = cx;
    this.cy = cy;
    this.halfSize = halfSize;
  }

  contains(body) {
    return (
      body.x >= this.cx - this.halfSize &&
      body.x < this.cx + this.halfSize &&
      body.y >= this.cy - this.halfSize &&
      body.y < this.cy + this.halfSize
    );
  }

  subdivide() {
    const hs = this.halfSize / 2;
    return {
      nw: new Quad(this.cx - hs, this.cy - hs, hs),
      ne: new Quad(this.cx + hs, this.cy - hs, hs),
      sw: new Quad(this.cx - hs, this.cy + hs, hs),
      se: new Quad(this.cx + hs, this.cy + hs, hs),
    };
  }

  distanceTo(body) {
    return Math.hypot(body.x - this.cx, body.y - this.cy);
  }
}

class BarnesHutNode {
  constructor(quad) {
    this.quad = quad;
    this.body = null;
    this.mass = 0;
    this.comX = 0;
    this.comY = 0;
    this.children = null;
  }

  insert(body) {
    if (!this.quad.contains(body)) {
      return false;
    }

    if (this.body === null && this.children === null && this.mass === 0) {
      this.body = body;
      this.mass = body.mass;
      this.comX = body.x;
      this.comY = body.y;
      return true;
    }

    if (this.children === null) {
      this.subdivide();
      if (this.body) {
        const existing = this.body;
        this.body = null;
        this.insert(existing);
      }
    }

    if (this.children) {
      const { nw, ne, sw, se } = this.children;
      if (nw.insert(body) || ne.insert(body) || sw.insert(body) || se.insert(body)) {
        this.updateMassAndCenter(body);
        return true;
      }
    }

    return false;
  }

  subdivide() {
    this.children = this.quad.subdivide();
    for (const key of Object.keys(this.children)) {
      this.children[key] = new BarnesHutNode(this.children[key]);
    }
  }

  updateMassAndCenter(body) {
    const totalMass = this.mass + body.mass;
    this.comX = (this.comX * this.mass + body.x * body.mass) / totalMass;
    this.comY = (this.comY * this.mass + body.y * body.mass) / totalMass;
    this.mass = totalMass;
  }

  computeForceOn(body, theta) {
    if (this.mass === 0 || (this.body && this.body === body)) {
      return { fx: 0, fy: 0 };
    }

    const dx = this.comX - body.x;
    const dy = this.comY - body.y;
    const distance = Math.hypot(dx, dy) + SOFTENING;

    if (this.children === null) {
      const f = (G * this.mass * body.mass) / (distance * distance);
      const invDist = 1 / distance;
      return { fx: f * dx * invDist, fy: f * dy * invDist };
    }

    const s = this.quad.halfSize * 2;
    if (s / distance < theta) {
      const f = (G * this.mass * body.mass) / (distance * distance);
      const invDist = 1 / distance;
      return { fx: f * dx * invDist, fy: f * dy * invDist };
    }

    let fx = 0;
    let fy = 0;
    for (const child of Object.values(this.children)) {
      const contribution = child.computeForceOn(body, theta);
      fx += contribution.fx;
      fy += contribution.fy;
    }

    return { fx, fy };
  }
}

class FpsMeter {
  constructor() {
    this.lastTime = performance.now();
    this.frames = 0;
    this.fps = 0;
  }

  tick() {
    this.frames += 1;
    const now = performance.now();
    if (now - this.lastTime >= 500) {
      this.fps = (this.frames * 1000) / (now - this.lastTime);
      this.frames = 0;
      this.lastTime = now;
    }
    return this.fps;
  }
}

const state = {
  bodies: [],
  running: true,
  theta: 0.5,
  dt: DEFAULT_DT,
  fpsMeter: new FpsMeter(),
  diagnostics: [],
  lastTimestamp: performance.now(),
  pointer: {
    start: null,
    current: null,
    dragging: false,
    shift: false,
  },
  render: {
    sizeScale: 1,
    glow: 1,
  },
};

const $fps = document.getElementById("fps");
const $bodyCount = document.getElementById("body-count");
const $theta = document.getElementById("theta");
const $thetaInput = document.getElementById("theta-input");
const $toggleRun = document.getElementById("toggle-run");
const $reset = document.getElementById("reset");
const $regenerate = document.getElementById("regenerate");
const $bodyCountInput = document.getElementById("body-count-input");
const $massRangeInput = document.getElementById("mass-range-input");
const $diagnostics = document.getElementById("diagnostics");
const $sizeScaleInput = document.getElementById("size-scale-input");
const $glowStrengthInput = document.getElementById("glow-strength-input");
const $sizeScaleValue = document.getElementById("size-scale-value");
const $glowStrengthValue = document.getElementById("glow-strength-value");

function recordDiagnostic(message) {
  const timestamp = new Date().toLocaleTimeString();
  const entry = `[${timestamp}] ${message}`;
  state.diagnostics.unshift(entry);
  state.diagnostics = state.diagnostics.slice(0, 18);
  $diagnostics.textContent = state.diagnostics.join("\n");
}

function randomRange(min, max) {
  return Math.random() * (max - min) + min;
}

function initializeBodies(count, massSpread) {
  const bodies = [];
  const cx = canvas.width / 2;
  const cy = canvas.height / 2;
  for (let i = 0; i < count; i += 1) {
    const radius = Math.sqrt(Math.random()) * Math.min(cx, cy) * 0.85;
    const angle = Math.random() * Math.PI * 2;
    const x = cx + radius * Math.cos(angle);
    const y = cy + radius * Math.sin(angle);

    const orbitalSpeed = Math.sqrt((G * 2000) / (radius + 80));
    const vx = -Math.sin(angle) * orbitalSpeed * randomRange(0.8, 1.2);
    const vy = Math.cos(angle) * orbitalSpeed * randomRange(0.8, 1.2);
    const mass = randomRange(1, massSpread);

    bodies.push(new Body(x, y, mass, { x: vx, y: vy }));
  }

  const massive = new Body(cx, cy, massSpread * 50, { x: 0, y: 0 }, "#ffd166");
  bodies.push(massive);
  recordDiagnostic(`Generated ${bodies.length} bodies (mass spread ≤ ${massSpread.toFixed(1)}).`);
  return bodies;
}

function computeBounds(bodies) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const body of bodies) {
    if (body.x < minX) minX = body.x;
    if (body.y < minY) minY = body.y;
    if (body.x > maxX) maxX = body.x;
    if (body.y > maxY) maxY = body.y;
  }

  const size = Math.max(maxX - minX, maxY - minY) || canvas.width;
  const halfSize = size / 2 + 32;
  const centerX = (minX + maxX) / 2 || canvas.width / 2;
  const centerY = (minY + maxY) / 2 || canvas.height / 2;
  return new Quad(centerX, centerY, halfSize);
}

function buildTree(bodies, theta) {
  const rootQuad = computeBounds(bodies);
  const root = new BarnesHutNode(rootQuad);
  for (const body of bodies) {
    root.insert(body);
  }
  return root;
}

function simulateStep(bodies, theta, dt) {
  if (bodies.length === 0) return;

  const tree = buildTree(bodies, theta);
  for (const body of bodies) {
    body.resetAcceleration();
    const { fx, fy } = tree.computeForceOn(body, theta);
    body.applyForce(fx, fy);
  }

  for (const body of bodies) {
    body.integrate(dt);
    wrapAround(body);
  }
}

function wrapAround(body) {
  const margin = 60;
  if (body.x < -margin) body.x = canvas.width + margin;
  if (body.x > canvas.width + margin) body.x = -margin;
  if (body.y < -margin) body.y = canvas.height + margin;
  if (body.y > canvas.height + margin) body.y = -margin;
}

function render(bodies) {
  ctx.fillStyle = "rgba(2, 6, 18, 0.6)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const body of bodies) {
    const baseRadius = Math.cbrt(body.mass) * 1.6 * state.render.sizeScale;
    const glowRadius = baseRadius * 4 * state.render.glow;
    const gradient = ctx.createRadialGradient(body.x, body.y, 0, body.x, body.y, glowRadius);
    gradient.addColorStop(0, body.color);
    gradient.addColorStop(1, "rgba(0, 0, 0, 0)");

    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(body.x, body.y, glowRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = body.color;
    ctx.beginPath();
    ctx.arc(body.x, body.y, Math.max(1.6, baseRadius), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  if (state.pointer.dragging && state.pointer.shift && state.pointer.start && state.pointer.current) {
    ctx.save();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.6)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(state.pointer.start.x, state.pointer.start.y);
    ctx.lineTo(state.pointer.current.x, state.pointer.current.y);
    ctx.stroke();
    ctx.restore();
  }
}

function updateUI() {
  $bodyCount.textContent = state.bodies.length.toString();
  $theta.textContent = state.theta.toFixed(2);
  const fps = state.fpsMeter.tick();
  if (fps) {
    $fps.textContent = fps.toFixed(0);
  }
}

function loop(timestamp) {
  const dt = (timestamp - state.lastTimestamp) / 1000 || state.dt;
  state.lastTimestamp = timestamp;
  const step = Math.min(dt, 0.04);

  if (state.running) {
    simulateStep(state.bodies, state.theta, step);
    render(state.bodies);
  }

  updateUI();
  requestAnimationFrame(loop);
}

function toggleRun() {
  state.running = !state.running;
  $toggleRun.textContent = state.running ? "Pause" : "Resume";
  recordDiagnostic(state.running ? "Simulation resumed." : "Simulation paused.");
}

function resetSimulation() {
  state.bodies = [];
  render(state.bodies);
  recordDiagnostic("Cleared all bodies.");
}

function regenerateSimulation() {
  const count = Number($bodyCountInput.value) || 600;
  const massSpread = Number($massRangeInput.value) || 10;
  state.bodies = initializeBodies(count, massSpread);
  render(state.bodies);
  recordDiagnostic(`Regenerated simulation with ${count} bodies.`);
}

function getCanvasCoordinates(event) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  return {
    x: (event.clientX - rect.left) * scaleX,
    y: (event.clientY - rect.top) * scaleY,
  };
}

canvas.addEventListener("mousedown", (event) => {
  state.pointer.dragging = true;
  state.pointer.shift = event.shiftKey;
  state.pointer.start = getCanvasCoordinates(event);
  state.pointer.current = state.pointer.start;
});

canvas.addEventListener("mousemove", (event) => {
  if (!state.pointer.dragging) return;
  state.pointer.shift = event.shiftKey;
  state.pointer.current = getCanvasCoordinates(event);

  if (state.pointer.shift) {
    render(state.bodies);
  }
});

window.addEventListener("mouseup", (event) => {
  if (!state.pointer.dragging) return;
  state.pointer.dragging = false;
  const end = getCanvasCoordinates(event);
  const { start, shift } = state.pointer;
  if (!start) return;

  const velocity = shift
    ? {
        x: (end.x - start.x) * 0.6,
        y: (end.y - start.y) * 0.6,
      }
    : { x: 0, y: 0 };

  const mass = Number($massRangeInput.value) || 10;
  const body = new Body(start.x, start.y, mass, velocity, "#ffffff");
  state.bodies.push(body);
  recordDiagnostic(
    `Added body at (${start.x.toFixed(0)}, ${start.y.toFixed(0)}) with |v|=${Math.hypot(
      velocity.x,
      velocity.y
    ).toFixed(1)}.`
  );
  state.pointer.start = null;
  state.pointer.current = null;
});

$toggleRun.addEventListener("click", toggleRun);
$reset.addEventListener("click", () => {
  resetSimulation();
  render(state.bodies);
});
$regenerate.addEventListener("click", regenerateSimulation);
$thetaInput.addEventListener("input", (event) => {
  const value = Number(event.target.value);
  state.theta = value;
  $theta.textContent = value.toFixed(2);
});

$sizeScaleInput.addEventListener("input", (event) => {
  const value = Number(event.target.value) || 1;
  state.render.sizeScale = value;
  $sizeScaleValue.textContent = `${value.toFixed(1)}×`;
  render(state.bodies);
  recordDiagnostic(`Adjusted body size scale to ${value.toFixed(1)}×.`);
});

$glowStrengthInput.addEventListener("input", (event) => {
  const value = Number(event.target.value) || 1;
  state.render.glow = value;
  $glowStrengthValue.textContent = `${value.toFixed(1)}×`;
  render(state.bodies);
  recordDiagnostic(`Adjusted glow strength to ${value.toFixed(1)}×.`);
});

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.round(rect.width * dpr));
  canvas.height = Math.max(1, Math.round(rect.height * dpr));
}

window.addEventListener("resize", () => {
  resizeCanvas();
  render(state.bodies);
});

function bootstrap() {
  resizeCanvas();
  state.theta = Number($thetaInput.value) || 0.5;
  state.render.sizeScale = Number($sizeScaleInput.value) || 1;
  state.render.glow = Number($glowStrengthInput.value) || 1;
  $sizeScaleValue.textContent = `${state.render.sizeScale.toFixed(1)}×`;
  $glowStrengthValue.textContent = `${state.render.glow.toFixed(1)}×`;
  state.bodies = initializeBodies(Number($bodyCountInput.value), Number($massRangeInput.value));
  render(state.bodies);
  requestAnimationFrame(loop);
}

bootstrap();
