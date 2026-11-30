const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const startScreen = document.getElementById("startScreen");
const gameOverScreen = document.getElementById("gameOverScreen");
const startButton = document.getElementById("startButton");
const restartButton = document.getElementById("restartButton");
const soundButton = document.getElementById("soundButton");
const scoreElement = document.getElementById("score");
const bestElement = document.getElementById("best");
const finalScoreElement = document.getElementById("finalScore");
const newBestElement = document.getElementById("newBest");

let width = 430;
let height = 700;
let dpr = 1;
let running = false;
let muted = false;
let score = 0;
let best = Number(localStorage.getItem("starfall-best") || 0);
let lastTime = 0;
let spawnTimer = 0;
let starTimer = 0;
let shake = 0;
let audioContext = null;

const keys = { left: false, right: false };
const player = { x: 0, y: 0, radius: 16, targetX: 0, tilt: 0 };
let debris = [];
let stars = [];
let particles = [];
let specks = [];

bestElement.textContent = formatScore(best);

function formatScore(value) {
  return String(Math.floor(value)).padStart(4, "0");
}

function resize() {
  const rect = canvas.getBoundingClientRect();
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  width = rect.width;
  height = rect.height;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (!player.x) player.x = player.targetX = width / 2;
  player.y = height - 96;
  player.x = Math.max(player.radius, Math.min(width - player.radius, player.x));
  player.targetX = player.x;
  createSpecks();
}

function createSpecks() {
  specks = Array.from({ length: 55 }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    r: Math.random() * 1.2 + .15,
    a: Math.random() * .55 + .12,
    speed: Math.random() * 7 + 3
  }));
}

function resetGame() {
  score = 0;
  spawnTimer = 0;
  starTimer = 0;
  shake = 0;
  debris = [];
  stars = [];
  particles = [];
  player.x = player.targetX = width / 2;
  player.y = height - 96;
  player.tilt = 0;
  scoreElement.textContent = "0000";
  lastTime = performance.now();
  running = true;
  startScreen.classList.add("hidden");
  gameOverScreen.classList.add("hidden");
  playTone(220, .08, "sine", .035);
}

function endGame() {
  if (!running) return;
  running = false;
  shake = 12;
  playTone(80, .22, "sawtooth", .045);
  burst(player.x, player.y, "#ff91b5", 24);
  const isNewBest = score > best;
  if (isNewBest) {
    best = Math.floor(score);
    localStorage.setItem("starfall-best", best);
    bestElement.textContent = formatScore(best);
  }
  finalScoreElement.textContent = formatScore(score);
  newBestElement.textContent = isNewBest ? "A new personal best" : "The nebula remembers";
  setTimeout(() => gameOverScreen.classList.remove("hidden"), 420);
}

function playTone(frequency, duration, type = "sine", volume = .03) {
  if (muted) return;
  try {
    audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, audioContext.currentTime);
    gain.gain.setValueAtTime(volume, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(.001, audioContext.currentTime + duration);
    oscillator.connect(gain).connect(audioContext.destination);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + duration);
  } catch (_) {}
}

function spawnDebris() {
  const radius = 10 + Math.random() * 16;
  debris.push({
    x: radius + Math.random() * (width - radius * 2),
    y: -radius - 20,
    radius,
    speed: 135 + Math.random() * 75 + Math.min(score * .8, 130),
    rotation: Math.random() * Math.PI * 2,
    spin: (Math.random() - .5) * 2.4,
    shape: Math.random() > .5 ? 1 : 0
  });
}

function spawnStar() {
  stars.push({
    x: 18 + Math.random() * (width - 36),
    y: -25,
    radius: 7,
    speed: 100 + Math.random() * 45,
    phase: Math.random() * Math.PI * 2
  });
}

function burst(x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 35 + Math.random() * 150;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: .35 + Math.random() * .55,
      maxLife: .9,
      color,
      radius: 1 + Math.random() * 2.5
    });
  }
}

function update(dt) {
  if (running) {
    score += dt * 10;
    scoreElement.textContent = formatScore(score);

    const keyboardSpeed = 300;
    if (keys.left) player.targetX -= keyboardSpeed * dt;
    if (keys.right) player.targetX += keyboardSpeed * dt;
    player.targetX = Math.max(player.radius, Math.min(width - player.radius, player.targetX));
    const dx = player.targetX - player.x;
    player.x += dx * Math.min(1, dt * 12);
    player.tilt += ((dx * .026) - player.tilt) * Math.min(1, dt * 10);

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnDebris();
      spawnTimer = Math.max(.26, .72 - score * .0009) * (.72 + Math.random() * .62);
    }

    starTimer -= dt;
    if (starTimer <= 0) {
      spawnStar();
      starTimer = 1.4 + Math.random() * 1.6;
    }
  }

  specks.forEach(s => {
    s.y += s.speed * dt * (running ? 2 : .35);
    if (s.y > height) { s.y = -3; s.x = Math.random() * width; }
  });

  debris.forEach((item, index) => {
    item.y += item.speed * dt;
    item.rotation += item.spin * dt;
    if (item.y - item.radius > height) {
      debris.splice(index, 1);
      return;
    }
    const dx = item.x - player.x;
    const dy = item.y - player.y;
    if (Math.hypot(dx, dy) < item.radius + player.radius - 5) endGame();
  });

  stars.forEach((item, index) => {
    item.y += item.speed * dt;
    item.phase += dt * 4;
    if (item.y - item.radius > height) {
      stars.splice(index, 1);
      return;
    }
    if (Math.hypot(item.x - player.x, item.y - player.y) < item.radius + player.radius) {
      stars.splice(index, 1);
      score += 75;
      burst(item.x, item.y, "#ffd9a8", 12);
      playTone(620 + Math.random() * 180, .09, "sine", .028);
    }
  });

  particles.forEach((p, index) => {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 1 - dt * 2;
    p.vy *= 1 - dt * 2;
    if (p.life <= 0) particles.splice(index, 1);
  });

  shake *= 1 - Math.min(1, dt * 10);
}

function drawBackground() {
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, "#171726");
  gradient.addColorStop(.62, "#181728");
  gradient.addColorStop(1, "#20182d");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.globalAlpha = .12;
  ctx.strokeStyle = "#776a9e";
  ctx.lineWidth = 1;
  for (let y = height * .05; y < height; y += 68) {
    ctx.beginPath();
    ctx.moveTo(-20, y);
    ctx.bezierCurveTo(width * .25, y - 18, width * .72, y + 18, width + 20, y - 4);
    ctx.stroke();
  }
  ctx.restore();

  specks.forEach(s => {
    ctx.globalAlpha = s.a;
    ctx.fillStyle = "#e8e3ff";
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
}

function drawPlayer() {
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(player.tilt);

  ctx.globalAlpha = .22;
  ctx.fillStyle = "#b69cff";
  ctx.beginPath();
  ctx.ellipse(0, 20, 21, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.fillStyle = "#c8b7ff";
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.quadraticCurveTo(17, -8, 13, 17);
  ctx.quadraticCurveTo(0, 24, -13, 17);
  ctx.quadraticCurveTo(-17, -8, 0, -20);
  ctx.fill();

  ctx.fillStyle = "#77709f";
  ctx.beginPath();
  ctx.moveTo(-9, 12);
  ctx.quadraticCurveTo(-24, 27, -13, 29);
  ctx.lineTo(-5, 18);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(9, 12);
  ctx.quadraticCurveTo(24, 27, 13, 29);
  ctx.lineTo(5, 18);
  ctx.fill();

  ctx.fillStyle = "#ffb7ca";
  ctx.beginPath();
  ctx.moveTo(-4, 17);
  ctx.lineTo(0, 29 + Math.random() * 5);
  ctx.lineTo(4, 17);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawDebris(item) {
  ctx.save();
  ctx.translate(item.x, item.y);
  ctx.rotate(item.rotation);
  ctx.fillStyle = item.shape ? "#77718b" : "#5e5972";
  ctx.strokeStyle = "#9c95ad";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  const points = item.shape ? 7 : 5;
  for (let i = 0; i < points; i++) {
    const angle = i / points * Math.PI * 2;
    const radius = item.radius * (.82 + ((i * 37) % 23) / 100);
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawStar(item) {
  ctx.save();
  ctx.translate(item.x, item.y);
  ctx.rotate(item.phase * .25);
  ctx.scale(1 + Math.sin(item.phase) * .08, 1 + Math.sin(item.phase) * .08);
  ctx.shadowColor = "#ffd7a6";
  ctx.shadowBlur = 14;
  ctx.fillStyle = "#ffe1ae";
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + i * Math.PI / 5;
    const radius = i % 2 ? 3.5 : 9;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function draw() {
  ctx.save();
  if (shake > .2) ctx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake);
  drawBackground();
  stars.forEach(drawStar);
  debris.forEach(drawDebris);

  particles.forEach(p => {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
  drawPlayer();
  ctx.restore();
}

function frame(time) {
  const dt = Math.min(.033, (time - lastTime) / 1000 || 0);
  lastTime = time;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

window.addEventListener("resize", resize);
window.addEventListener("keydown", event => {
  if (event.key === "ArrowLeft" || event.key.toLowerCase() === "a") keys.left = true;
  if (event.key === "ArrowRight" || event.key.toLowerCase() === "d") keys.right = true;
  if ((event.key === " " || event.key === "Enter") && !running) resetGame();
});
window.addEventListener("keyup", event => {
  if (event.key === "ArrowLeft" || event.key.toLowerCase() === "a") keys.left = false;
  if (event.key === "ArrowRight" || event.key.toLowerCase() === "d") keys.right = false;
});

canvas.addEventListener("pointerdown", event => {
  canvas.setPointerCapture(event.pointerId);
  const rect = canvas.getBoundingClientRect();
  player.targetX = event.clientX - rect.left;
});
canvas.addEventListener("pointermove", event => {
  if (canvas.hasPointerCapture(event.pointerId)) {
    const rect = canvas.getBoundingClientRect();
    player.targetX = event.clientX - rect.left;
  }
});

startButton.addEventListener("click", resetGame);
restartButton.addEventListener("click", resetGame);
soundButton.addEventListener("click", () => {
  muted = !muted;
  soundButton.classList.toggle("muted", muted);
  soundButton.textContent = muted ? "×" : "♪";
});

resize();
lastTime = performance.now();
draw();
requestAnimationFrame(frame);
