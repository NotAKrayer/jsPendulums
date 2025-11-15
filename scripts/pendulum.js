const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const width = canvas.width;
const height = canvas.height;

const origin = { x: width / 2, y: 150 };
const maxTraceLength = 2500;
let g = 9.81;
let damping = 0.01;
let pendulumCount = 2;
let rods = [];
let trace = [];
let showTrace = true;
let animationId = null;
let lastTime = 0;
const timeStep = 1/60; // 60 FPS
let showLabels = true;
let saveTrace = false;

const colors = [
  { rod: '#4cc9f0', ball: '#3a86ff' },
  { rod: '#f9c74f', ball: '#f3722c' },
  { rod: '#7209b7', ball: '#9d4edd' }
];

function isValidNumber(val) {
  return typeof val === 'number' && isFinite(val) && !isNaN(val);
}

function initPendulum(n) {
  rods = [];
  const presets = {
    1: [{ length: 200, mass: 20, angle: Math.PI/4, angularVelocity: 0 }],
    2: [
      { length: 150, mass: 15, angle: Math.PI/4, angularVelocity: 0 },
      { length: 120, mass: 10, angle: Math.PI/3, angularVelocity: 0 }
    ],
    3: [
      { length: 120, mass: 12, angle: Math.PI/4, angularVelocity: 0 },
      { length: 100, mass: 10, angle: Math.PI/3, angularVelocity: 0 },
      { length: 80, mass: 8, angle: Math.PI/6, angularVelocity: 0 }
    ]
  };

  const preset = presets[n] || presets[2];
  for (let i = 0; i < n; i++) {
    rods.push({ ...preset[i] });
  }
  
  trace = [];
  renderControls();
}

function renderControls() {
  const container = document.getElementById('pendulum-params');
  container.innerHTML = '';
  
  rods.forEach((rod, i) => {
    const rodElement = document.createElement('div');
    rodElement.className = 'control-group';
    rodElement.innerHTML = `
      <h3>Pendulum Link ${i + 1}</h3>
      <div class="param-control">
        <label for="length-${i}">Length: <span id="length-value-${i}">${rod.length.toFixed(0)}</span></label>
        <input type="range" id="length-${i}" min="50" max="300" value="${rod.length}" oninput="updateRodParam(${i}, 'length', this.value)">
      </div>
      <div class="param-control">
        <label for="mass-${i}">Mass: <span id="mass-value-${i}">${rod.mass.toFixed(1)}</span> kg</label>
        <input type="range" id="mass-${i}" min="1" max="50" value="${rod.mass}" oninput="updateRodParam(${i}, 'mass', this.value)">
      </div>
      <div class="param-control">
        <label for="angle-${i}"> Initial Angle: <span id="angle-value-${i}">${(rod.angle * 180 / Math.PI).toFixed(1)}</span>°</label>
        <input type="range" id="angle-${i}" min="-180" max="180" value="${rod.angle * 180 / Math.PI}" oninput="updateRodParam(${i}, 'angle', this.value * Math.PI / 180)">
      </div>
      <div class="param-control">
        <label for="velocity-${i}">Initial Angular Velocity: <span id="velocity-value-${i}">${rod.angularVelocity.toFixed(2)}</span> rad/s</label>
        <input type="range" id="velocity-${i}" min="-10" max="10" step="0.1" value="${rod.angularVelocity}" oninput="updateRodParam(${i}, 'angularVelocity', this.value)">
      </div>
    `;
    container.appendChild(rodElement);
  });
}

function updateRodParam(index, param, value) {
  rods[index][param] = parseFloat(value);
  const v = rods[index][param];
  if (param === 'length') document.getElementById(`length-value-${index}`).textContent = v.toFixed(0);
  else if (param === 'mass') document.getElementById(`mass-value-${index}`).textContent = v.toFixed(1);
  else if (param === 'angle') document.getElementById(`angle-value-${index}`).textContent = (v * 180 / Math.PI).toFixed(1);
  else if (param === 'angularVelocity') document.getElementById(`velocity-value-${index}`).textContent = v.toFixed(2);
}

function updateGravity(value) {
  g = parseFloat(value);
  document.getElementById('gravity-value').textContent = g.toFixed(2);
}

function updateDamping(value) {
  damping = parseFloat(value);
  document.getElementById('damping-value').textContent = damping.toFixed(3);
}

function setPendulumCount(n) {
  pendulumCount = n;
  document.querySelectorAll('.pendulum-btn').forEach((btn, i) => {
    btn.classList.toggle('active', i === n - 1);
  });
  initPendulum(n);
}

function randomizeParameters() {
  rods.forEach(rod => {
    rod.length = 80 + Math.random() * 170;
    rod.mass = 5 + Math.random() * 25;
    rod.angle = (Math.random() - 0.5) * Math.PI * 1.5;
    rod.angularVelocity = (Math.random() - 0.5) * 4;
  });
  renderControls();
  trace = [];
}

function resetSimulation() {
  initPendulum(pendulumCount);
}

function toggleTrace() {
  showTrace = !showTrace;
  document.getElementById("trace-status").textContent = showTrace ? "On" : "Off";
  if (!showTrace || !saveTrace) {
    trace = [];
  }
}

function toggleLabels() {
  showLabels = !showLabels;
  document.getElementById("labels-status").textContent = showLabels ? "On" : "Off";
}

function toggleSaveTrace() {
  saveTrace = !saveTrace;
  document.getElementById("save-trace-status").textContent = saveTrace ? "On" : "Off";
  if (!saveTrace && !showTrace) {
    trace = [];
  }
}

function getState() {
  const angles = rods.map(r => r.angle);
  const velocities = rods.map(r => r.angularVelocity);
  return [...angles, ...velocities];
}

function setState(state) {
  const n = rods.length;
  for (let i = 0; i < n; i++) {
    rods[i].angle = state[i];
    rods[i].angularVelocity = state[i + n];
  }
}

function derivatives(state) {
  const n = rods.length;
  const angles = state.slice(0, n);
  const velocities = state.slice(n, 2 * n);
  
  const tempRods = rods.map((rod, i) => ({
    ...rod,
    angle: angles[i],
    angularVelocity: velocities[i]
  }));

  const accelerations = new Array(n).fill(0);

  if (n === 1) {
    const rod = tempRods[0];
    accelerations[0] = -(g / rod.length) * Math.sin(rod.angle) - damping * rod.angularVelocity;
  } 
  else if (n === 2) {
    const [rod1, rod2] = tempRods;
    const m1 = rod1.mass, m2 = rod2.mass;
    const L1 = rod1.length, L2 = rod2.length;
    const θ1 = rod1.angle, θ2 = rod2.angle;
    const ω1 = rod1.angularVelocity, ω2 = rod2.angularVelocity;
    const Δθ = θ1 - θ2;

    const den1 = (m1 + m2) * L1 - m2 * L1 * Math.cos(Δθ) * Math.cos(Δθ);
    const den2 = (L2 / L1) * den1;

    if (Math.abs(den1) < 1e-8 || Math.abs(den2) < 1e-8) {
      accelerations[0] = -damping * ω1;
      accelerations[1] = -damping * ω2;
    } else {
      const α1 = (-g * (2 * m1 + m2) * Math.sin(θ1) - m2 * g * Math.sin(θ1 - 2 * θ2) - 
                 2 * Math.sin(Δθ) * m2 * (ω2 * ω2 * L2 + ω1 * ω1 * L1 * Math.cos(Δθ))) / den1 - damping * ω1;

      const α2 = (2 * Math.sin(Δθ) * (ω1 * ω1 * L1 * (m1 + m2) + 
                 g * (m1 + m2) * Math.cos(θ1) + 
                 ω2 * ω2 * L2 * m2 * Math.cos(Δθ))) / den2 - damping * ω2;

      accelerations[0] = α1;
      accelerations[1] = α2;
    }
  } 
  else if (n === 3) {
    const [rod1, rod2, rod3] = tempRods;
    const m1 = rod1.mass, m2 = rod2.mass, m3 = rod3.mass;
    const L1 = rod1.length, L2 = rod2.length, L3 = rod3.length;
    const θ1 = rod1.angle, θ2 = rod2.angle, θ3 = rod3.angle;
    const ω1 = rod1.angularVelocity, ω2 = rod2.angularVelocity, ω3 = rod3.angularVelocity;
    const Δθ12 = θ1 - θ2;
    const Δθ23 = θ2 - θ3;

    let den1 = (m1 + m2 + m3) * L1 - (m2 + m3) * L1 * Math.cos(Δθ12) * Math.cos(Δθ12) - m3 * L1 * Math.cos(θ1 - θ3) * Math.cos(θ1 - θ3);
    const effectiveG = g + L2 * ω2 * ω2 * Math.cos(θ2 - θ3);

    let denA = (m1 + m2 + m3) * L1 - (m2 + m3) * L1 * Math.cos(Δθ12) * Math.cos(Δθ12);
    let denB = (m2 + m3) * L2 - m3 * L2 * Math.cos(Δθ23) * Math.cos(Δθ23);

    if (Math.abs(denA) < 1e-8) denA = 1e-8;
    if (Math.abs(denB) < 1e-8) denB = 1e-8;

    const α1 = (-(m2 + m3) * g * Math.sin(θ1) - m3 * g * Math.sin(θ1 - 2 * θ2) - 
               2 * Math.sin(Δθ12) * (m2 + m3) * (ω2 * ω2 * L2 + ω1 * ω1 * L1 * Math.cos(Δθ12))) / denA - damping * ω1;

    const α2 = (2 * Math.sin(Δθ12) * (ω1 * ω1 * L1 * (m1 + m2 + m3) + 
               g * (m1 + m2 + m3) * Math.cos(θ1) + 
               ω2 * ω2 * L2 * (m2 + m3) * Math.cos(Δθ12))) / ((L2 / L1) * denA) - damping * ω2;

    const α3 = (2 * Math.sin(Δθ23) * (ω2 * ω2 * L2 * (m2 + m3) + 
               effectiveG * (m2 + m3) * Math.cos(θ2) + 
               ω3 * ω3 * L3 * m3 * Math.cos(Δθ23))) / ((L3 / L2) * denB) - damping * ω3;

    accelerations[0] = α1;
    accelerations[1] = α2;
    accelerations[2] = α3;
  }

  return [...velocities, ...accelerations];
}

function rk4Step() {
  const state = getState();
  const n = state.length;

  const k1 = derivatives(state);
  const k2 = derivatives(state.map((s, i) => s + 0.5 * timeStep * k1[i]));
  const k3 = derivatives(state.map((s, i) => s + 0.5 * timeStep * k2[i]));
  const k4 = derivatives(state.map((s, i) => s + timeStep * k3[i]));

  const newState = state.map((s, i) =>
    s + (timeStep / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i])
  );

  setState(newState);
}

function isSimulationValid() {
  for (const rod of rods) {
    if (!isValidNumber(rod.angle) || !isValidNumber(rod.angularVelocity)) {
      return false;
    }
  }
  return true;
}

function updatePhysics() {
  rk4Step();

  if (!isSimulationValid()) {
    console.warn("Simulation exploded. Auto-resetting");
    resetSimulation();
    return;
  }

  if (showTrace && pendulumCount > 1) {
    const endPos = getEndPosition();
    if (isValidNumber(endPos.x) && isValidNumber(endPos.y)) {
      trace.push({ x: endPos.x, y: endPos.y });
      if (!saveTrace) {
        if (trace.length > maxTraceLength) trace.shift();
      }
    }
  }
}

function getEndPosition() {
  let x = origin.x;
  let y = origin.y;
  for (const rod of rods) {
    x += rod.length * Math.sin(rod.angle);
    y += rod.length * Math.cos(rod.angle);
  }
  return { x, y };
}

function draw() {
  ctx.clearRect(0, 0, width, height);
  if (showTrace && trace.length > 1) {
    ctx.beginPath();
    ctx.moveTo(trace[0].x, trace[0].y);
    for (let i = 1; i < trace.length; i++) {
      if (isValidNumber(trace[i].x) && isValidNumber(trace[i].y)) {
        ctx.lineTo(trace[i].x, trace[i].y);
      }
    }
    ctx.strokeStyle = '#ffff00';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  const PENDULUM_COLOR = '#00ffff';

  let x = origin.x;
  let y = origin.y;
  ctx.fillStyle = PENDULUM_COLOR;
  ctx.beginPath();
  ctx.arc(x, y, 8, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < rods.length; i++) {
    const rod = rods[i];
    const nextX = x + rod.length * Math.sin(rod.angle);
    const nextY = y + rod.length * Math.cos(rod.angle);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(nextX, nextY);
    ctx.strokeStyle = PENDULUM_COLOR;
    ctx.lineWidth = Math.max(2, rod.mass / 10);
    ctx.stroke();

    ctx.fillStyle = PENDULUM_COLOR;
    const radius = Math.max(5, rod.mass / 2);
    ctx.beginPath();
    ctx.arc(nextX, nextY, radius, 0, Math.PI * 2);
    ctx.fill();

    if (showLabels) {
      ctx.fillStyle = '#e6e6e6';
      ctx.font = '12px Arial';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${rod.mass.toFixed(1)}kg`, nextX, nextY);
    }

    x = nextX;
    y = nextY;
  }

  drawAngles();
}

function drawAngles() {
  if (!showLabels) return

  ctx.font = '14px Arial';
  ctx.fillStyle = '#a8dadc';
  ctx.textAlign = 'center';
  
  let x = origin.x;
  let y = origin.y;
  
  for (let i = 0; i < rods.length; i++) {
    const rod = rods[i];
    const endX = x + rod.length * Math.sin(rod.angle);
    const endY = y + rod.length * Math.cos(rod.angle);
    const angleDeg = (rod.angle * 180 / Math.PI).toFixed(1);
    ctx.fillText(`${i + 1}: ${angleDeg}°`, (x + endX) / 2, (y + endY) / 2 - 20);
    x = endX;
    y = endY;
  }
}

function animate() {
  updatePhysics();
  draw();
  animationId = requestAnimationFrame(animate);
}

function init() {
  setPendulumCount(2);
  if (animationId) cancelAnimationFrame(animationId);
  animationId = requestAnimationFrame(animate);
}

window.addEventListener('resize', () => {
  const containerWidth = document.querySelector('.canvas-container').clientWidth;
  const scale = Math.min(1, containerWidth / 800);
  canvas.style.transform = `scale(${scale})`;
  canvas.style.transformOrigin = 'top center';
});

init();