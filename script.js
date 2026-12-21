
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlayTitle");
const overlayText = document.getElementById("overlayText");
const mainBtn = document.getElementById("mainBtn");
const missionText = document.getElementById("missionText");

const levelDisplay = document.getElementById("levelDisplay");
const scoreDisplay = document.getElementById("scoreDisplay");
const healthDisplay = document.getElementById("healthDisplay");
const healthFill = document.getElementById("healthFill");

const pauseBtn = document.getElementById("pauseBtn");
const soundBtn = document.getElementById("soundBtn");

const W = canvas.width;
const H = canvas.height;

let state = "menu";
let levelIndex = 0;
let totalScore = 0;
let soundEnabled = true;
let audioContext = null;
let lastTime = 0;
let elapsed = 0;

const keys = {};

const player = {
    x: 65,
    y: 65,
    radius: 13,
    speed: 205,
    health: 100,
    dashTime: 0,
    dashCooldown: 0,
    facing: 0,
    invulnerable: 0
};

let level;
let crystals = [];
let enemies = [];
let particles = [];
let decorations = [];
let terminalActive = false;
let message = "";
let messageTime = 0;
let screenShake = 0;

const levels = [
    {
        name: "THE FORGOTTEN LAB",
        subtitle: "A silent facility. Something is watching.",
        cores: 3,
        color: "#a78bfa",
        console: { x: 790, y: 80 },
        exit: { x: 840, y: 490 },
        crystals: [[200, 100], [450, 450], [740, 300]],
        walls: [
            [160, 150, 25, 220],
            [300, 0, 25, 190],
            [300, 330, 25, 230],
            [470, 120, 190, 25],
            [530, 280, 25, 180],
            [700, 370, 140, 25]
        ],
        enemies: [[390, 230], [650, 460]]
    },
    {
        name: "TOXIC CORRIDOR",
        subtitle: "Warning: atmospheric contamination detected.",
        cores: 4,
        color: "#55e6ff",
        console: { x: 800, y: 90 },
        exit: { x: 840, y: 490 },
        crystals: [[120, 430], [270, 100], [480, 440], [720, 220]],
        walls: [
            [140, 120, 25, 270],
            [280, 180, 200, 25],
            [390, 300, 25, 200],
            [570, 100, 25, 240],
            [680, 350, 160, 25]
        ],
        enemies: [[250, 400], [470, 100], [700, 440]]
    },
    {
        name: "REACTOR ZONE",
        subtitle: "Reactor instability rising. Move quickly.",
        cores: 5,
        color: "#86efac",
        console: { x: 800, y: 75 },
        exit: { x: 840, y: 490 },
        crystals: [[100, 450], [260, 90], [430, 430], [600, 100], [750, 300]],
        walls: [
            [150, 130, 25, 250],
            [280, 200, 170, 25],
            [330, 310, 25, 190],
            [490, 0, 25, 170],
            [570, 260, 220, 25],
            [720, 350, 25, 170]
        ],
        enemies: [[240, 420], [420, 100], [590, 430], [720, 140]]
    },
    {
        name: "SECURITY CORE",
        subtitle: "Automated defence systems activated.",
        cores: 6,
        color: "#fb7185",
        console: { x: 800, y: 75 },
        exit: { x: 840, y: 490 },
        crystals: [[100, 450], [230, 80], [390, 430], [510, 100], [650, 420], [760, 230]],
        walls: [
            [140, 120, 25, 280],
            [260, 180, 170, 25],
            [340, 300, 25, 210],
            [470, 0, 25, 170],
            [540, 240, 25, 190],
            [650, 130, 180, 25],
            [720, 340, 25, 180]
        ],
        enemies: [[220, 430], [350, 100], [480, 430], [600, 100], [740, 400]]
    },
    {
        name: "OBSIDIAN CORE",
        subtitle: "Final containment protocol. No turning back.",
        cores: 8,
        color: "#f0abfc",
        console: { x: 800, y: 75 },
        exit: { x: 840, y: 490 },
        crystals: [[100, 450], [200, 90], [330, 430], [440, 100], [550, 440], [650, 90], [760, 280], [430, 300]],
        walls: [
            [140, 120, 25, 270],
            [250, 170, 190, 25],
            [300, 300, 25, 210],
            [470, 0, 25, 180],
            [530, 220, 25, 200],
            [630, 120, 180, 25],
            [710, 350, 25, 170]
        ],
        enemies: [[200, 420], [350, 90], [480, 430], [580, 100], [690, 430], [750, 180]]
    }
];

// AUDIO

function playTone(frequency = 500, duration = 0.12) {
    if (!soundEnabled) return;

    try {
        audioContext ??= new (
            window.AudioContext || window.webkitAudioContext
        )();

        if (audioContext.state === "suspended") {
            audioContext.resume();
        }

        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();

        oscillator.type = "sine";
        oscillator.frequency.value = frequency;

        gain.gain.setValueAtTime(0.08, audioContext.currentTime);
        gain.gain.exponentialRampToValueAtTime(
            0.001,
            audioContext.currentTime + duration
        );

        oscillator.connect(gain);
        gain.connect(audioContext.destination);

        oscillator.start();
        oscillator.stop(audioContext.currentTime + duration);
    } catch (error) {
        console.warn("Audio unavailable", error);
    }
}

// LEVEL SETUP

function loadLevel() {
    level = levels[levelIndex];

    player.x = 65;
    player.y = 65;
    player.health = 100;
    player.dashTime = 0;
    player.dashCooldown = 0;
    player.invulnerable = 0;

    terminalActive = false;
    message = "";
    messageTime = 0;
    particles = [];

    crystals = level.crystals.map((position, index) => ({
        x: position[0],
        y: position[1],
        collected: false,
        phase: index
    }));

    enemies = level.enemies.map((position, index) => ({
        x: position[0],
        y: position[1],
        radius: 13,
        speed: 55 + levelIndex * 13 + index * 3,
        phase: index * 2,
        stun: 0
    }));

    decorations = [];

    for (let i = 0; i < 65; i++) {
        decorations.push({
            x: Math.random() * W,
            y: Math.random() * H,
            size: Math.random() * 2 + 1,
            alpha: Math.random() * 0.3 + 0.1
        });
    }

    updateHUD();
    showMessage(level.name);
    missionText.textContent = "MISSION: RECOVER ALL ENERGY CORES";
}

function updateHUD() {
    levelDisplay.textContent =
        String(levelIndex + 1).padStart(2, "0") + " / 05";

    const collected = crystals.filter(c => c.collected).length;

    scoreDisplay.textContent =
        String(collected).padStart(2, "0") + " / " +
        String(crystals.length).padStart(2, "0");

    healthDisplay.textContent = player.health + "%";
    healthFill.style.width = player.health + "%";

    healthFill.style.background =
        player.health < 35
            ? "linear-gradient(90deg, #ef4444, #fb7185)"
            : "linear-gradient(90deg, #22c55e, #8af7c1)";
}

function showMessage(text) {
    message = text;
    messageTime = 2.5;
}

// INPUT

document.addEventListener("keydown", event => {
    const key = event.key.toLowerCase();

    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "]
        .includes(key)) {
        event.preventDefault();
    }

    if (!keys[key]) {
        if (key === " " && state === "playing") dash();
        if (key === "e" && state === "playing") activateConsole();
        if (key === "p") togglePause();
    }

    keys[key] = true;
});

document.addEventListener("keyup", event => {
    keys[event.key.toLowerCase()] = false;
});

window.addEventListener("blur", () => {
    if (state === "playing") togglePause();
});

pauseBtn.addEventListener("click", togglePause);

soundBtn.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    soundBtn.textContent = soundEnabled ? "SOUND: ON" : "SOUND: OFF";

    if (soundEnabled) playTone(650);
});

// DASH

function dash() {
    if (player.dashCooldown > 0) return;

    player.dashTime = 0.18;
    player.dashCooldown = 1.2;
    playTone(280, 0.16);

    for (let i = 0; i < 10; i++) {
        addParticle(
            player.x,
            player.y,
            level.color,
            2
        );
    }
}

// MOVEMENT AND COLLISION

function circleRectCollision(x, y, radius, wall) {
    const nearestX = Math.max(wall[0], Math.min(x, wall[0] + wall[2]));
    const nearestY = Math.max(wall[1], Math.min(y, wall[1] + wall[3]));

    const dx = x - nearestX;
    const dy = y - nearestY;

    return dx * dx + dy * dy < radius * radius;
}

function blocked(x, y) {
    if (
        x < player.radius ||
        y < player.radius ||
        x > W - player.radius ||
        y > H - player.radius
    ) return true;

    return level.walls.some(wall =>
        circleRectCollision(x, y, player.radius, wall)
    );
}

function movePlayer(dx, dy) {
    if (!blocked(player.x + dx, player.y)) {
        player.x += dx;
    }

    if (!blocked(player.x, player.y + dy)) {
        player.y += dy;
    }
}

function updatePlayer(dt) {
    let dx = 0;
    let dy = 0;

    if (keys["w"] || keys["arrowup"]) dy--;
    if (keys["s"] || keys["arrowdown"]) dy++;
    if (keys["a"] || keys["arrowleft"]) dx--;
    if (keys["d"] || keys["arrowright"]) dx++;

    if (dx !== 0 || dy !== 0) {
        const length = Math.hypot(dx, dy);
        dx /= length;
        dy /= length;

        player.facing = Math.atan2(dy, dx);
    }

    if (player.dashCooldown > 0) {
        player.dashCooldown -= dt;
    }

    if (player.dashTime > 0) {
        player.dashTime -= dt;
    }

    if (player.invulnerable > 0) {
        player.invulnerable -= dt;
    }

    const dashMultiplier = player.dashTime > 0 ? 3.2 : 1;

    movePlayer(
        dx * player.speed * dashMultiplier * dt,
        dy * player.speed * dashMultiplier * dt
    );
}

// CRYSTAL COLLECTION

function updateCrystals() {
    crystals.forEach(crystal => {
        if (crystal.collected) return;

        const distance = Math.hypot(
            player.x - crystal.x,
            player.y - crystal.y
        );

        if (distance < 25) {
            crystal.collected = true;
            totalScore++;

            updateHUD();
            playTone(780, 0.18);
            showMessage("ENERGY CORE RECOVERED");

            for (let i = 0; i < 14; i++) {
                addParticle(crystal.x, crystal.y, "#55e6ff", 3);
            }
        }
    });
}

// ENEMY AI

function updateEnemies(dt) {
    enemies.forEach(enemy => {
        if (enemy.stun > 0) {
            enemy.stun -= dt;
            return;
        }

        const dx = player.x - enemy.x;
        const dy = player.y - enemy.y;
        const distance = Math.hypot(dx, dy);

        if (distance > 1) {
            const vx = dx / distance;
            const vy = dy / distance;

            const nextX = enemy.x + vx * enemy.speed * dt;
            const nextY = enemy.y + vy * enemy.speed * dt;

            if (!level.walls.some(w =>
                circleRectCollision(nextX, enemy.y, enemy.radius, w)
            )) {
                enemy.x = nextX;
            }

            if (!level.walls.some(w =>
                circleRectCollision(enemy.x, nextY, enemy.radius, w)
            )) {
                enemy.y = nextY;
            }
        }

        if (
            distance < player.radius + enemy.radius &&
            player.invulnerable <= 0
        ) {
            player.health = Math.max(0, player.health - 15);
            player.invulnerable = 1.1;

            enemy.stun = 0.6;
            screenShake = 8;

            updateHUD();
            playTone(110, 0.2);
            showMessage("WARNING: SECURITY DRONE ATTACK");

            if (player.health <= 0) {
                endGame(false);
            }
        }
    });
}

// TERMINAL

function activateConsole() {
    const distance = Math.hypot(
        player.x - level.console.x,
        player.y - level.console.y
    );

    if (distance > 65) {
        showMessage("MOVE CLOSER TO THE CONTROL CONSOLE");
        return;
    }

    const remaining = crystals.filter(c => !c.collected).length;

    if (remaining > 0) {
        showMessage(remaining + " ENERGY CORES STILL REQUIRED");
        playTone(180);
        return;
    }

    if (!terminalActive) {
        terminalActive = true;
        playTone(900, 0.3);
        showMessage("EXIT PORTAL ACTIVATED");

        missionText.textContent = "MISSION: REACH THE EXIT PORTAL";
    }
}

// EXIT

function checkExit() {
    if (!terminalActive) return;

    const distance = Math.hypot(
        player.x - level.exit.x,
        player.y - level.exit.y
    );

    if (distance < 32) {
        if (levelIndex === levels.length - 1) {
            endGame(true);
        } else {
            levelIndex++;
            playTone(650, 0.25);
            loadLevel();
        }
    }
}

// PARTICLES

function addParticle(x, y, color, speed) {
    const angle = Math.random() * Math.PI * 2;

    particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed * (1 + Math.random()),
        vy: Math.sin(angle) * speed * (1 + Math.random()),
        life: 0.5 + Math.random() * 0.4,
        maxLife: 0.9,
        color,
        size: 2 + Math.random() * 3
    });
}

function updateParticles(dt) {
    particles.forEach(p => {
        p.x += p.vx * 35 * dt;
        p.y += p.vy * 35 * dt;
        p.life -= dt;
    });

    particles = particles.filter(p => p.life > 0);
}

// DRAW BACKGROUND

function drawBackground() {
    const gradient = ctx.createRadialGradient(
        W / 2, H / 2, 30,
        W / 2, H / 2, 620
    );

    gradient.addColorStop(0, "#172238");
    gradient.addColorStop(1, "#070b13");

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = "rgba(100,140,190,0.08)";
    ctx.lineWidth = 1;

    for (let x = 0; x < W; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
    }

    for (let y = 0; y < H; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
    }

    decorations.forEach(d => {
        ctx.fillStyle = `rgba(130,170,230,${d.alpha})`;
        ctx.fillRect(d.x, d.y, d.size, d.size);
    });

    ctx.strokeStyle = "#293b57";
    ctx.lineWidth = 5;
    ctx.strokeRect(8, 8, W - 16, H - 16);

    ctx.strokeStyle = "rgba(167,139,250,0.3)";
    ctx.lineWidth = 1;
    ctx.strokeRect(18, 18, W - 36, H - 36);
}

// DRAW WALLS

function drawWalls() {
    level.walls.forEach(w => {
        ctx.fillStyle = "#26344a";
        ctx.fillRect(w[0], w[1], w[2], w[3]);

        ctx.strokeStyle = "#526783";
        ctx.lineWidth = 2;
        ctx.strokeRect(w[0], w[1], w[2], w[3]);

        ctx.fillStyle = "rgba(85,230,255,0.15)";
        ctx.fillRect(w[0] + 4, w[1] + 4, 3, w[3] - 8);
    });
}

// DRAW CRYSTALS

function drawCrystals() {
    crystals.forEach((c, index) => {
        if (c.collected) return;

        const pulse = 1 + Math.sin(elapsed * 4 + index) * 0.15;

        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(elapsed + index);

        ctx.shadowColor = "#55e6ff";
        ctx.shadowBlur = 20;

        ctx.fillStyle = "#55e6ff";
        ctx.beginPath();
        ctx.moveTo(0, -11 * pulse);
        ctx.lineTo(8 * pulse, 0);
        ctx.lineTo(0, 11 * pulse);
        ctx.lineTo(-8 * pulse, 0);
        ctx.closePath();
        ctx.fill();

        ctx.restore();
    });
}

// DRAW ENEMIES

function drawEnemies() {
    enemies.forEach(enemy => {
        ctx.save();
        ctx.translate(enemy.x, enemy.y);

        ctx.shadowColor = "#ff526d";
        ctx.shadowBlur = 18;

        ctx.fillStyle = "#761f3c";
        ctx.beginPath();
        ctx.arc(0, 0, enemy.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#ff526d";
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "#ffb2c0";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 17, elapsed, elapsed + Math.PI);
        ctx.stroke();

        ctx.restore();
    });
}

// DRAW PLAYER

function drawPlayer() {
    if (
        player.invulnerable > 0 &&
        Math.floor(elapsed * 12) % 2 === 0
    ) return;

    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(player.facing);

    ctx.shadowColor = "#a78bfa";
    ctx.shadowBlur = 20;

    ctx.fillStyle = "#c4b5fd";
    ctx.beginPath();
    ctx.arc(0, 0, player.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#392b69";
    ctx.fillRect(2, -5, 12, 10);

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(8, -3, 5, 6);

    ctx.restore();
}

// DRAW CONSOLE

function drawConsole() {
    const c = level.console;

    ctx.save();
    ctx.translate(c.x, c.y);

    ctx.shadowColor = terminalActive ? "#4ade80" : "#f59e0b";
    ctx.shadowBlur = 20;

    ctx.fillStyle = "#18253b";
    ctx.fillRect(-18, -18, 36, 36);

    ctx.strokeStyle = terminalActive ? "#4ade80" : "#f59e0b";
    ctx.lineWidth = 2;
    ctx.strokeRect(-18, -18, 36, 36);

    ctx.fillStyle = terminalActive ? "#4ade80" : "#f59e0b";
    ctx.fillRect(-8, -8, 16, 16);

    ctx.restore();
}

// DRAW EXIT

function drawExit() {
    const e = level.exit;

    ctx.save();
    ctx.translate(e.x, e.y);

    ctx.shadowColor = terminalActive ? "#4ade80" : "#64748b";
    ctx.shadowBlur = 25;

    ctx.strokeStyle = terminalActive ? "#4ade80" : "#64748b";
    ctx.lineWidth = 4;

    ctx.beginPath();
    ctx.arc(0, 0, 21 + Math.sin(elapsed * 4) * 3, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = terminalActive
        ? "rgba(74,222,128,0.35)"
        : "rgba(100,116,139,0.2)";

    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

// DRAW PARTICLES

function drawParticles() {
    particles.forEach(p => {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
    });

    ctx.globalAlpha = 1;
}

// LEVEL NAME AND MESSAGES

function drawLevelName() {
    ctx.fillStyle = "rgba(5,10,20,0.75)";
    ctx.fillRect(20, 24, 250, 38);

    ctx.fillStyle = level.color;
    ctx.font = "bold 13px Orbitron, Arial";
    ctx.fillText(level.name, 34, 48);
}

function drawMessage() {
    if (messageTime <= 0) return;

    ctx.fillStyle = "rgba(5,10,20,0.85)";
    ctx.fillRect(220, H - 55, 460, 35);

    ctx.fillStyle = "#ffffff";
    ctx.font = "13px Orbitron, Arial";
    ctx.textAlign = "center";
    ctx.fillText(message, W / 2, H - 33);
    ctx.textAlign = "left";
}

// MAIN UPDATE

function update(dt) {
    elapsed += dt;

    if (messageTime > 0) {
        messageTime -= dt;
    }

    updatePlayer(dt);
    updateCrystals();
    updateEnemies(dt);
    updateParticles(dt);
    checkExit();

    if (screenShake > 0) {
        screenShake = Math.max(0, screenShake - 25 * dt);
    }
}

// MAIN DRAW

function draw() {
    ctx.save();

    if (screenShake > 0) {
        ctx.translate(
            (Math.random() - 0.5) * screenShake,
            (Math.random() - 0.5) * screenShake
        );
    }

    drawBackground();
    drawWalls();
    drawCrystals();
    drawConsole();
    drawExit();
    drawEnemies();
    drawParticles();
    drawPlayer();
    drawLevelName();
    drawMessage();

    ctx.restore();
}

// OVERLAY AND GAME STATES

function showOverlay(title, description, buttonText) {
    overlayTitle.textContent = title;
    overlayText.textContent = description;
    mainBtn.textContent = buttonText;
    overlay.classList.remove("hidden");
}

function hideOverlay() {
    overlay.classList.add("hidden");
}

function startGame() {
    levelIndex = 0;
    totalScore = 0;
    state = "playing";

    loadLevel();
    hideOverlay();

    pauseBtn.textContent = "PAUSE";
    playTone(550);
}

function togglePause() {
    if (state === "playing") {
        state = "paused";
        showOverlay(
            "MISSION PAUSED",
            "Your progress is safe. Resume when ready.",
            "RESUME MISSION"
        );
        pauseBtn.textContent = "RESUME";
    } else if (state === "paused") {
        state = "playing";
        hideOverlay();
        pauseBtn.textContent = "PAUSE";
    }
}

function endGame(won) {
    state = won ? "victory" : "gameover";

    if (won) {
        showOverlay(
            "CONTAINMENT BREACHED",
            "You escaped all five sectors. The Obsidian facility is finally silent. Total cores recovered: " + totalScore,
            "PLAY AGAIN"
        );
        playTone(950, 0.5);
    } else {
        showOverlay(
            "SIGNAL LOST",
            "Your vitality reached zero. The facility has contained you.",
            "RETRY MISSION"
        );
        playTone(100, 0.5);
    }
}

function restartGame() {
    startGame();
}

mainBtn.addEventListener("click", () => {
    if (state === "paused") {
        state = "playing";
        hideOverlay();
        pauseBtn.textContent = "PAUSE";
    } else {
        startGame();
    }
});

// ANIMATION LOOP

function loop(timestamp) {
    const dt = Math.min((timestamp - lastTime) / 1000 || 0, 0.04);
    lastTime = timestamp;

    if (state === "playing") {
        update(dt);
    } else {
        elapsed += dt;
    }

    draw();
    requestAnimationFrame(loop);
}

// INITIAL SCREEN

loadLevel();

showOverlay(
    "THE FACILITY IS ALIVE.",
    "Five sectors. One escape route. Recover the energy cores and survive the containment system.",
    "INITIATE MISSION"
);

requestAnimationFrame(loop);
