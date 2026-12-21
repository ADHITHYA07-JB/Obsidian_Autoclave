
// ============================================
// OBSIDIAN AUTOCLAVE - GAME ENGINE 2.0
// ============================================

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const W = 900;
const H = 560;

const $ = id => document.getElementById(id);

const overlay = $("overlay");
const overlayTitle = $("overlayTitle");
const overlayText = $("overlayText");
const overlayHint = $("overlayHint");
const overlaySymbol = $("overlaySymbol");
const mainBtn = $("mainBtn");

let state = "menu";
let levelIndex = 0;
let score = 0;
let bestScore = Number(localStorage.getItem("obsidianBest") || 0);
let soundOn = true;
let audioContext = null;
let lastTime = 0;
let gameTime = 0;
let shake = 0;
let flash = 0;

const keys = {};
const touchKeys = {};
const particles = [];
const floatingTexts = [];

let player;
let crystals = [];
let enemies = [];
let walls = [];
let terminalActive = false;
let terminalPulse = 0;
let damageCooldown = 0;

const levels = [
  {
    name: "THE FORGOTTEN LAB",
    cores: 3,
    enemyCount: 1,
    color: "#00eaff",
    walls: [
      [220, 100, 30, 160],
      [450, 280, 30, 170],
      [620, 100, 30, 140]
    ]
  },
  {
    name: "TOXIC CORRIDOR",
    cores: 4,
    enemyCount: 2,
    color: "#8dff73",
    walls: [
      [180, 80, 30, 230],
      [350, 250, 30, 220],
      [570, 80, 30, 230],
      [740, 250, 30, 190]
    ]
  },
  {
    name: "REACTOR ZONE",
    cores: 5,
    enemyCount: 3,
    color: "#ffb347",
    walls: [
      [230, 120, 120, 25],
      [480, 120, 120, 25],
      [230, 380, 120, 25],
      [480, 380, 120, 25],
      [420, 240, 50, 80]
    ]
  },
  {
    name: "SECURITY CORE",
    cores: 6,
    enemyCount: 3,
    color: "#c58aff",
    walls: [
      [170, 100, 30, 300],
      [350, 80, 30, 170],
      [520, 310, 30, 180],
      [710, 100, 30, 300],
      [350, 410, 200, 25]
    ]
  },
  {
    name: "THE OBSIDIAN CORE",
    cores: 8,
    enemyCount: 4,
    color: "#ff567c",
    walls: [
      [170, 130, 100, 25],
      [350, 130, 100, 25],
      [530, 130, 100, 25],
      [170, 390, 100, 25],
      [350, 390, 100, 25],
      [530, 390, 100, 25],
      [430, 230, 40, 100]
    ]
  }
];

const terminal = { x: 790, y: 80, r: 24 };
const exit = { x: 835, y: 485, r: 27 };

// ---------------- AUDIO ----------------

function playTone(frequency = 440, duration = 0.1, type = "sine") {
  if (!soundOn) return;

  try {
    audioContext ||= new (
      window.AudioContext || window.webkitAudioContext
    )();

    if (audioContext.state === "suspended") {
      audioContext.resume();
    }

    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = type;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.07, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(
      0.001,
      audioContext.currentTime + duration
    );

    oscillator.connect(gain);
    gain.connect(audioContext.destination);

    oscillator.start();
    oscillator.stop(audioContext.currentTime + duration);
  } catch (error) {
    // Audio is optional.
  }
}

function toggleSound() {
  soundOn = !soundOn;
  $("soundBtn").textContent = soundOn ? "♫ SOUND ON" : "♫ SOUND OFF";

  if (soundOn) playTone(600, 0.12);
}

// ---------------- INPUT ----------------

function isDown(key) {
  return !!(keys[key] || touchKeys[key]);
}

function clearInputs() {
  Object.keys(keys).forEach(key => keys[key] = false);
  Object.keys(touchKeys).forEach(key => touchKeys[key] = false);
  document.querySelectorAll(".active").forEach(button => {
    button.classList.remove("active");
  });
}

window.addEventListener("keydown", event => {
  const key = event.key.toLowerCase();

  if (
    ["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)
  ) {
    event.preventDefault();
  }

  if (!keys[key]) {
    if (key === " " && state === "playing") dash();
    if (key === "f" && state === "playing") interact();
    if (key === "p") togglePause();
  }

  keys[key] = true;
});

window.addEventListener("keyup", event => {
  keys[event.key.toLowerCase()] = false;
});

window.addEventListener("blur", clearInputs);

// Mobile touch buttons
document.querySelectorAll("#mobileControls [data-key]").forEach(button => {
  const key = button.dataset.key;

  button.addEventListener("pointerdown", event => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    touchKeys[key] = true;
    button.classList.add("active");
  });

  const release = event => {
    event.preventDefault();
    touchKeys[key] = false;
    button.classList.remove("active");
  };

  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("lostpointercapture", release);
});

document.querySelectorAll("#mobileControls [data-action]").forEach(button => {
  const action = button.dataset.action;

  button.addEventListener("pointerdown", event => {
    event.preventDefault();
    button.classList.add("active");

    if (state === "playing") {
      if (action === "dash") dash();
      if (action === "interact") interact();
    }
  });

  const release = () => button.classList.remove("active");

  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
});

// ---------------- LEVEL SETUP ----------------

function createPlayer() {
  return {
    x: 70,
    y: 70,
    r: 13,
    speed: 205,
    health: 100,
    energy: 100,
    dashTime: 0,
    dashCooldown: 0,
    invincible: 0,
    directionX: 1,
    directionY: 0
  };
}

function loadLevel() {
  const level = levels[levelIndex];

  player = createPlayer();
  terminalActive = false;
  terminalPulse = 0;
  damageCooldown = 0;

  walls = level.walls.map(wall => ({
    x: wall[0],
    y: wall[1],
    w: wall[2],
    h: wall[3]
  }));

  crystals = [];

  for (let i = 0; i < level.cores; i++) {
    const positions = [
      [160, 160], [360, 90], [550, 200], [760, 260],
      [140, 430], [360, 470], [600, 450], [770, 400]
    ];

    let pos = positions[i];

    crystals.push({
      x: pos[0],
      y: pos[1],
      r: 10,
      collected: false,
      phase: Math.random() * 6
    });
  }

  enemies = [];

  const enemyPositions = [
    [450, 180],
    [280, 450],
    [680, 330],
    [490, 480]
  ];

  for (let i = 0; i < level.enemyCount; i++) {
    enemies.push({
      x: enemyPositions[i][0],
      y: enemyPositions[i][1],
      r: 14,
      speed: 55 + levelIndex * 9,
      phase: Math.random() * 5,
      stunned: 0
    });
  }

  updateHUD();
  updateMission();
}

// ---------------- START / OVERLAYS ----------------

function showOverlay(title, message, buttonText, symbol = "◈", hint = "") {
  overlayTitle.textContent = title;
  overlayText.textContent = message;
  mainBtn.textContent = buttonText;
  overlaySymbol.textContent = symbol;
  overlayHint.textContent = hint;
  overlay.classList.remove("hidden");
}

function hideOverlay() {
  overlay.classList.add("hidden");
}

function startGame() {
  score = 0;
  levelIndex = 0;
  gameTime = 0;
  loadLevel();
  state = "playing";
  clearInputs();
  hideOverlay();
  updateHUD();
  playTone(500, 0.2);
}

mainBtn.addEventListener("click", () => {
  if (state === "menu" || state === "gameover" || state === "victory") {
    startGame();
    return;
  }

  if (state === "paused") {
    state = "playing";
    hideOverlay();
    clearInputs();
    return;
  }

  if (state === "levelcomplete") {
    if (levelIndex === levels.length - 1) {
      state = "victory";
      showOverlay(
        "MISSION ACCOMPLISHED",
        "All five sectors cleared. The Obsidian Autoclave has been contained.",
        "PLAY AGAIN",
        "✦",
        "FINAL SCORE: " + score
      );
      return;
    }

    levelIndex++;
    loadLevel();
    state = "playing";
    clearInputs();
    hideOverlay();
    playTone(700, 0.25);
  }
});

// ---------------- PAUSE ----------------

function togglePause() {
  if (state === "playing") {
    state = "paused";
    clearInputs();
    showOverlay(
      "MISSION PAUSED",
      "Your progress is safe. Resume when you are ready.",
      "RESUME MISSION",
      "Ⅱ",
      "PRESS P TO RESUME"
    );
  } else if (state === "paused") {
    state = "playing";
    clearInputs();
    hideOverlay();
  }
}

$("pauseBtn").addEventListener("click", togglePause);
$("mobilePause").addEventListener("click", togglePause);
$("soundBtn").addEventListener("click", toggleSound);

$("restartBtn").addEventListener("click", () => {
  if (state === "menu") {
    startGame();
    return;
  }

  loadLevel();
  state = "playing";
  clearInputs();
  hideOverlay();
});

// ---------------- MOVEMENT ----------------

function circleRectCollision(x, y, radius, rect) {
  const closestX = Math.max(rect.x, Math.min(x, rect.x + rect.w));
  const closestY = Math.max(rect.y, Math.min(y, rect.y + rect.h));

  return Math.hypot(x - closestX, y - closestY) < radius;
}

function canMove(x, y) {
  if (x < player.r || x > W - player.r) return false;
  if (y < player.r || y > H - player.r) return false;

  return !walls.some(wall =>
    circleRectCollision(x, y, player.r, wall)
  );
}

function movePlayer(dx, dy, dt) {
  const speed = player.speed * (player.dashTime > 0 ? 2.8 : 1);
  const nextX = player.x + dx * speed * dt;
  const nextY = player.y + dy * speed * dt;

  if (canMove(nextX, player.y)) player.x = nextX;
  if (canMove(player.x, nextY)) player.y = nextY;
}

function dash() {
  if (
    state !== "playing" ||
    player.energy < 25 ||
    player.dashCooldown > 0
  ) return;

  let dx = 0;
  let dy = 0;

  if (isDown("w") || isDown("arrowup")) dy--;
  if (isDown("s") || isDown("arrowdown")) dy++;
  if (isDown("a") || isDown("arrowleft")) dx--;
  if (isDown("d") || isDown("arrowright")) dx++;

  if (dx === 0 && dy === 0) {
    dx = player.directionX;
    dy = player.directionY;
  }

  const length = Math.hypot(dx, dy) || 1;

  player.directionX = dx / length;
  player.directionY = dy / length;
  player.dashTime = 0.2;
  player.dashCooldown = 0.65;
  player.energy -= 25;
  player.invincible = Math.max(player.invincible, 0.2);

  burst(player.x, player.y, "#00eaff", 12);
  playTone(240, 0.12, "sawtooth");
}

// ---------------- INTERACTION ----------------

function interact() {
  if (state !== "playing") return;

  const distance = Math.hypot(
    player.x - terminal.x,
    player.y - terminal.y
  );

  if (distance > 55) {
    return;
  }

  const collected = crystals.filter(c => c.collected).length;

  if (collected !== crystals.length) {
    updateMission();
    playTone(180, 0.12);
    floatingText(terminal.x, terminal.y - 30, "CORES REQUIRED", "#ffbd59");
    return;
  }

  if (!terminalActive) {
    terminalActive = true;
    score += 250;
    burst(terminal.x, terminal.y, "#5cffb0", 25);
    playTone(800, 0.3);
    updateMission();
    updateHUD();
  }
}

// ---------------- COLLECTIBLES ----------------

function collectCrystals() {
  crystals.forEach(crystal => {
    if (crystal.collected) return;

    const distance = Math.hypot(
      player.x - crystal.x,
      player.y - crystal.y
    );

    if (distance < player.r + crystal.r + 3) {
      crystal.collected = true;
      score += 100;

      burst(crystal.x, crystal.y, "#00eaff", 14);
      floatingText(crystal.x, crystal.y - 18, "+100", "#00eaff");
      playTone(650, 0.12);

      updateHUD();
      updateMission();
    }
  });
}

// ---------------- ENEMY AI ----------------

function updateEnemies(dt) {
  enemies.forEach(enemy => {
    if (enemy.stunned > 0) {
      enemy.stunned -= dt;
      return;
    }

    const dx = player.x - enemy.x;
    const dy = player.y - enemy.y;
    const distance = Math.hypot(dx, dy) || 1;

    if (distance < 290) {
      const moveX = (dx / distance) * enemy.speed * dt;
      const moveY = (dy / distance) * enemy.speed * dt;

      const nx = enemy.x + moveX;
      const ny = enemy.y + moveY;

      const blocked = walls.some(wall =>
        circleRectCollision(nx, ny, enemy.r, wall)
      );

      if (!blocked) {
        enemy.x = nx;
        enemy.y = ny;
      } else {
        // Try moving on only one axis to navigate around walls.
        if (!walls.some(wall =>
          circleRectCollision(nx, enemy.y, enemy.r, wall)
        )) enemy.x = nx;

        if (!walls.some(wall =>
          circleRectCollision(enemy.x, ny, enemy.r, wall)
        )) enemy.y = ny;
      }
    }

    if (
      distance < player.r + enemy.r &&
      player.invincible <= 0 &&
      damageCooldown <= 0
    ) {
      player.health -= 12;
      player.invincible = 0.8;
      damageCooldown = 0.6;
      shake = 9;
      flash = 0.18;

      burst(player.x, player.y, "#ff526b", 12);
      playTone(110, 0.2, "sawtooth");

      updateHUD();

      if (player.health <= 0) gameOver();
    }
  });
}

// ---------------- EXIT / LEVEL COMPLETE ----------------

function checkExit() {
  if (!terminalActive) return;

  const distance = Math.hypot(
    player.x - exit.x,
    player.y - exit.y
  );

  if (distance < 34) {
    state = "levelcomplete";
    clearInputs();

    score += 500;
    updateHUD();

    showOverlay(
      "SECTOR COMPLETED!",
      levels[levelIndex].name + " cleared. Energy cores recovered and exit secured.",
      levelIndex === levels.length - 1 ? "FINISH MISSION" : "NEXT SECTOR",
      "✦",
      "SECTOR " + (levelIndex + 1) + " / 5  •  +500 BONUS"
    );

    playTone(900, 0.4);
    burst(exit.x, exit.y, "#5cffb0", 35);
  }
}

// ---------------- GAME OVER ----------------

function gameOver() {
  state = "gameover";
  clearInputs();

  saveBestScore();

  showOverlay(
    "CONTAINMENT FAILED",
    "Your integrity reached zero. The facility remains unsecured. Try again.",
    "RETRY MISSION",
    "✕",
    "FINAL SCORE: " + score
  );

  playTone(100, 0.5, "sawtooth");
}

// ---------------- PARTICLES ----------------

function burst(x, y, color, amount = 10) {
  for (let i = 0; i < amount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 35 + Math.random() * 150;

    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.4 + Math.random() * 0.5,
      maxLife: 0.9,
      color,
      size: 2 + Math.random() * 3
    });
  }
}

function floatingText(x, y, text, color) {
  floatingTexts.push({
    x, y, text, color, life: 0.9
  });
}

function updateEffects(dt) {
  particles.forEach(p => {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  });

  for (let i = particles.length - 1; i >= 0; i--) {
    if (particles[i].life <= 0) particles.splice(i, 1);
  }

  floatingTexts.forEach(t => {
    t.y -= 30 * dt;
    t.life -= dt;
  });

  for (let i = floatingTexts.length - 1; i >= 0; i--) {
    if (floatingTexts[i].life <= 0) floatingTexts.splice(i, 1);
  }
}

// ---------------- HUD ----------------

function updateHUD() {
  $("levelDisplay").textContent =
    String(levelIndex + 1).padStart(2, "0") + " / 05";

  $("scoreDisplay").textContent = String(score).padStart(6, "0");

  $("bestDisplay").textContent = String(bestScore).padStart(6, "0");

  $("healthDisplay").textContent = Math.max(0, Math.ceil(player.health)) + "%";
  $("healthFill").style.width = Math.max(0, player.health) + "%";

  $("energyDisplay").textContent = Math.ceil(player.energy) + "%";
  $("energyFill").style.width = player.energy + "%";

  const collected = crystals.filter(c => c.collected).length;

  $("coreCount").textContent =
    "CORES " + collected + " / " + crystals.length;

  $("terminalStatus").textContent =
    terminalActive ? "TERMINAL ACTIVE" : "TERMINAL LOCKED";
}

function updateMission() {
  const collected = crystals.filter(c => c.collected).length;

  if (collected < crystals.length) {
    $("missionText").textContent =
      "Recover all energy cores. Remaining: " +
      (crystals.length - collected);
  } else if (!terminalActive) {
    $("missionText").textContent =
      "All cores recovered! Go to the yellow terminal and press F.";
  } else {
    $("missionText").textContent =
      "Terminal activated! Reach the green exit portal.";
  }
}

function saveBestScore() {
  if (score > bestScore) {
    bestScore = score;
    localStorage.setItem("obsidianBest", bestScore);
    $("bestDisplay").textContent = String(bestScore).padStart(6, "0");
  }
}

// ---------------- UPDATE LOOP ----------------

function update(dt) {
  if (state !== "playing") return;

  gameTime += dt;

  damageCooldown = Math.max(0, damageCooldown - dt);
  player.invincible = Math.max(0, player.invincible - dt);
  player.dashTime = Math.max(0, player.dashTime - dt);
  player.dashCooldown = Math.max(0, player.dashCooldown - dt);

  player.energy = Math.min(100, player.energy + 17 * dt);

  if (flash > 0) flash -= dt;
  if (shake > 0) shake *= 0.85;

  let dx = 0;
  let dy = 0;

  if (isDown("w") || isDown("arrowup")) dy--;
  if (isDown("s") || isDown("arrowdown")) dy++;
  if (isDown("a") || isDown("arrowleft")) dx--;
  if (isDown("d") || isDown("arrowright")) dx++;

  if (dx !== 0 || dy !== 0) {
    const length = Math.hypot(dx, dy);
    dx /= length;
    dy /= length;

    player.directionX = dx;
    player.directionY = dy;

    movePlayer(dx, dy, dt);
  }

  collectCrystals();
  updateEnemies(dt);
  updateEffects(dt);

  terminalPulse += dt;
  checkExit();

  updateHUD();
}

// ---------------- DRAW HELPERS ----------------

function glow(color, blur = 15) {
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
}

function resetGlow() {
  ctx.shadowBlur = 0;
}

function drawBackground() {
  ctx.fillStyle = "#080d18";
  ctx.fillRect(0, 0, W, H);

  // Grid
  ctx.strokeStyle = "rgba(0,234,255,0.055)";
  ctx.lineWidth = 1;

  for (let x = 0; x <= W; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }

  for (let y = 0; y <= H; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // Floor lights
  for (let i = 0; i < 15; i++) {
    const x = (i * 173) % W;
    const y = (i * 97) % H;

    ctx.fillStyle = "rgba(0,234,255,0.16)";
    ctx.fillRect(x, y, 2, 2);
  }

  // Border
  ctx.strokeStyle = "rgba(0,234,255,0.4)";
  ctx.lineWidth = 3;
  ctx.strokeRect(5, 5, W - 10, H - 10);
}

function drawWalls() {
  walls.forEach(wall => {
    ctx.fillStyle = "#131d2b";
    ctx.fillRect(wall.x, wall.y, wall.w, wall.h);

    ctx.strokeStyle = "rgba(0,234,255,0.5)";
    ctx.lineWidth = 2;
    ctx.strokeRect(wall.x, wall.y, wall.w, wall.h);

    ctx.fillStyle = "rgba(0,234,255,0.12)";
    ctx.fillRect(wall.x + 5, wall.y + 5, wall.w - 10, wall.h - 10);
  });
}

function drawCrystals() {
  crystals.forEach(crystal => {
    if (crystal.collected) return;

    const pulse = Math.sin(gameTime * 4 + crystal.phase) * 3;

    ctx.save();
    ctx.translate(crystal.x, crystal.y);
    ctx.rotate(Math.PI / 4);

    glow("#00eaff", 16);
    ctx.fillStyle = "#00eaff";
    ctx.fillRect(-8 - pulse * 0.2, -8 - pulse * 0.2, 16 + pulse * 0.4, 16 + pulse * 0.4);

    ctx.fillStyle = "#e8ffff";
    ctx.fillRect(-3, -3, 6, 6);

    resetGlow();
    ctx.restore();
  });
}

function drawTerminal() {
  const pulse = Math.sin(terminalPulse * 4) * 4;

  ctx.save();
  ctx.translate(terminal.x, terminal.y);

  const color = terminalActive ? "#5cffb0" : "#ffd166";

  glow(color, 20);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 23 + pulse, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = terminalActive ? "#1c6044" : "#66502b";
  ctx.beginPath();
  ctx.arc(0, 0, 15, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = color;
  ctx.font = "bold 17px Orbitron";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(terminalActive ? "✓" : "F", 0, 1);

  resetGlow();

  ctx.fillStyle = color;
  ctx.font = "10px Orbitron";
  ctx.fillText("TERMINAL", 0, 43);

  ctx.restore();
}

function drawExit() {
  const color = terminalActive ? "#5cffb0" : "#445164";

  ctx.save();
  ctx.translate(exit.x, exit.y);
  ctx.rotate(gameTime * 0.5);

  glow(color, terminalActive ? 22 : 4);
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;

  ctx.beginPath();
  ctx.arc(0, 0, 24, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, 15, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = terminalActive
    ? "rgba(92,255,176,0.18)"
    : "rgba(80,90,110,0.15)";

  ctx.beginPath();
  ctx.arc(0, 0, 13, 0, Math.PI * 2);
  ctx.fill();

  resetGlow();
  ctx.restore();

  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.font = "10px Orbitron";
  ctx.fillText("EXIT", exit.x, exit.y + 43);
}

function drawEnemies() {
  enemies.forEach(enemy => {
    ctx.save();
    ctx.translate(enemy.x, enemy.y);

    glow("#ff526b", 15);
    ctx.fillStyle = "#a82b49";

    ctx.beginPath();
    ctx.arc(0, 0, enemy.r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#ff526b";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#fff";
    ctx.fillRect(-7, -3, 5, 4);
    ctx.fillRect(3, -3, 5, 4);

    resetGlow();
    ctx.restore();
  });
}

function drawPlayer() {
  if (player.invincible > 0 && Math.floor(gameTime * 16) % 2 === 0) {
    return;
  }

  ctx.save();
  ctx.translate(player.x, player.y);

  glow("#00eaff", 20);

  ctx.fillStyle = "#00a9d0";
  ctx.beginPath();
  ctx.arc(0, 0, player.r, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#b9faff";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(4, -4, 4, 0, Math.PI * 2);
  ctx.fill();

  // Direction indicator
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(player.directionX * 18, player.directionY * 18);
  ctx.stroke();

  resetGlow();
  ctx.restore();
}

function drawParticles() {
  particles.forEach(p => {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;

    glow(p.color, 8);
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    resetGlow();
  });

  ctx.globalAlpha = 1;

  floatingTexts.forEach(t => {
    ctx.globalAlpha = Math.max(0, t.life);
    ctx.fillStyle = t.color;
    ctx.font = "bold 14px Orbitron";
    ctx.textAlign = "center";
    ctx.fillText(t.text, t.x, t.y);
  });

  ctx.globalAlpha = 1;
}

function drawLevelLabel() {
  ctx.fillStyle = "rgba(0,234,255,0.75)";
  ctx.font = "12px Orbitron";
  ctx.textAlign = "left";
  ctx.fillText(
    "SECTOR " + String(levelIndex + 1).padStart(2, "0") +
    " // " + levels[levelIndex].name,
    24,
    31
  );
}

function draw() {
  ctx.clearRect(0, 0, W, H);

  ctx.save();

  if (shake > 0.5) {
    ctx.translate(
      (Math.random() - 0.5) * shake,
      (Math.random() - 0.5) * shake
    );
  }

  drawBackground();

  if (state !== "menu" && player) {
    drawLevelLabel();
    drawWalls();
    drawExit();
    drawTerminal();
    drawCrystals();
    drawEnemies();
    drawPlayer();
    drawParticles();
  } else {
    // Animated menu background.
    drawBackground();

    ctx.save();
    ctx.translate(450, 280);

    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate(gameTime * (i % 2 === 0 ? 0.3 : -0.3) + i);
      ctx.strokeStyle = `rgba(0,234,255,${0.4 - i * 0.07})`;
      ctx.lineWidth = 2;
      ctx.strokeRect(-35 - i * 17, -35 - i * 17, 70 + i * 34, 70 + i * 34);
      ctx.restore();
    }

    ctx.restore();
  }

  ctx.restore();

  if (flash > 0) {
    ctx.fillStyle = `rgba(255,50,70,${flash})`;
    ctx.fillRect(0, 0, W, H);
  }
}

// ---------------- MAIN LOOP ----------------

function gameLoop(timestamp) {
  const dt = Math.min((timestamp - lastTime) / 1000 || 0, 0.033);
  lastTime = timestamp;

  if (state === "playing") {
    update(dt);
  } else {
    gameTime += dt;
    updateEffects(dt);
  }

  draw();
  requestAnimationFrame(gameLoop);
}

// ---------------- INITIALIZATION ----------------

$("bestDisplay").textContent = String(bestScore).padStart(6, "0");

player = createPlayer();
loadLevel();

state = "menu";

showOverlay(
  "OBSIDIAN AUTOCLAVE",
  "Recover the energy cores, activate the terminal and escape the facility. Survive all five sectors.",
  "START MISSION",
  "◈",
  "WASD / ARROWS TO MOVE • SPACE TO DASH"
);

updateHUD();
requestAnimationFrame(gameLoop);
