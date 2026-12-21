
"use strict";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const overlay = document.getElementById("overlay");
const mainBtn = document.getElementById("mainBtn");

const WIDTH = 900;
const HEIGHT = 560;

const joystick = document.getElementById("joystick");
const joystickStick = document.getElementById("joystickStick");

const dashBtn = document.getElementById("dashBtn");
const interactBtn = document.getElementById("interactBtn");

const levels = [
    {
        name: "THE FORGOTTEN LAB",
        cores: [[220, 100], [430, 430], [700, 250]],
        enemies: [[400, 170]],
        walls: [[180, 210, 25, 130], [380, 0, 25, 160], [550, 320, 25, 130]]
    },
    {
        name: "TOXIC CORRIDOR",
        cores: [[130, 400], [300, 100], [520, 450], [700, 220]],
        enemies: [[400, 270], [650, 420]],
        walls: [[200, 200, 25, 160], [420, 0, 25, 150], [620, 300, 25, 150]]
    },
    {
        name: "REACTOR ZONE",
        cores: [[150, 250], [300, 450], [450, 100], [600, 400], [750, 250]],
        enemies: [[350, 250], [650, 120]],
        walls: [[210, 0, 25, 150], [370, 270, 25, 170], [530, 0, 25, 150], [680, 330, 25, 150]]
    },
    {
        name: "SECURITY CORE",
        cores: [[140, 400], [280, 100], [400, 450], [560, 100], [700, 350], [780, 200]],
        enemies: [[300, 280], [600, 250], [740, 430]],
        walls: [[180, 170, 25, 150], [360, 0, 25, 170], [520, 310, 25, 150], [680, 0, 25, 150]]
    },
    {
        name: "THE OBSIDIAN CORE",
        cores: [[140, 180], [260, 420], [360, 100], [450, 350], [560, 150], [650, 450], [740, 280], [790, 170]],
        enemies: [[250, 260], [430, 200], [600, 350]],
        walls: [[180, 300, 25, 150], [320, 0, 25, 160], [460, 250, 25, 170], [600, 0, 25, 150], [700, 360, 25, 120]]
    }
];

let levelIndex = 0;
let score = 0;
let health = 100;
let energy = 100;
let collected = 0;

let gameState = "menu";
let lastTime = 0;
let animationId = null;
let soundOn = true;

let cores = [];
let enemies = [];
let walls = [];
let particles = [];

const player = {
    x: 65,
    y: 65,
    radius: 12,
    speed: 205,
    dashTime: 0,
    invulnerable: 0,
    facingX: 1,
    facingY: 0
};

const terminal = { x: 790, y: 65, radius: 16 };
const exit = { x: 835, y: 500, radius: 20 };

let terminalActive = false;

const keyboard = {
    up: false,
    down: false,
    left: false,
    right: false
};

const joystickInput = { x: 0, y: 0 };

let joystickPointer = null;
let dashRequested = false;
let interactRequested = false;

// --------------------------------------------------
// UI
// --------------------------------------------------

function showOverlay(title, message, button, symbol = "◈", hint = "") {
    document.getElementById("overlayTitle").textContent = title;
    document.getElementById("overlayText").textContent = message;
    document.getElementById("overlaySymbol").textContent = symbol;
    document.getElementById("overlayHint").textContent = hint;

    mainBtn.textContent = button;
    overlay.classList.remove("hidden");
}

function hideOverlay() {
    overlay.classList.add("hidden");
}

function updateHUD() {
    const total = levels[levelIndex].cores.length;

    document.getElementById("levelDisplay").textContent =
        `${String(levelIndex + 1).padStart(2, "0")} / 05`;

    document.getElementById("scoreDisplay").textContent =
        String(score).padStart(4, "0");

    const best = Number(localStorage.getItem("obsidianBest") || 0);

    document.getElementById("bestDisplay").textContent =
        String(Math.max(best, score)).padStart(4, "0");

    document.getElementById("healthDisplay").textContent = health + "%";
    document.getElementById("healthFill").style.width = health + "%";

    document.getElementById("energyDisplay").textContent =
        Math.floor(energy) + "%";

    document.getElementById("energyFill").style.width = energy + "%";

    document.getElementById("coreCount").textContent =
        `CORES: ${collected} / ${total}`;

    document.getElementById("terminalStatus").textContent =
        terminalActive ? "TERMINAL: ACTIVE" : "TERMINAL: LOCKED";

    if (collected < total) {
        document.getElementById("missionText").textContent =
            "Collect all the glowing blue energy cores.";
    } else if (!terminalActive) {
        document.getElementById("missionText").textContent =
            "Go near the purple terminal and press INTERACT.";
    } else {
        document.getElementById("missionText").textContent =
            "Terminal activated! Reach the green exit.";
    }
}

// --------------------------------------------------
// LEVEL SETUP
// --------------------------------------------------

function createLevel() {
    const data = levels[levelIndex];

    player.x = 65;
    player.y = 65;
    player.dashTime = 0;
    player.invulnerable = 0;

    health = 100;
    energy = 100;
    collected = 0;
    terminalActive = false;

    joystickInput.x = 0;
    joystickInput.y = 0;
    resetJoystick();

    cores = data.cores.map(([x, y]) => ({
        x,
        y,
        collected: false,
        pulse: Math.random() * 5
    }));

    enemies = data.enemies.map(([x, y]) => ({
        x,
        y,
        radius: 11,
        speed: 36 + levelIndex * 3,
        wanderAngle: Math.random() * Math.PI * 2,
        wanderTimer: 0
    }));

    walls = data.walls.map(([x, y, width, height]) => ({
        x, y, width, height
    }));

    particles = [];

    updateHUD();
    draw();
}

function startGame() {
    score = 0;
    levelIndex = 0;

    createLevel();

    gameState = "playing";
    hideOverlay();
    startLoop();
}

function startLoop() {
    cancelAnimationFrame(animationId);
    lastTime = performance.now();
    animationId = requestAnimationFrame(gameLoop);
}

function nextLevel() {
    if (levelIndex >= levels.length - 1) {
        finishGame();
        return;
    }

    levelIndex++;
    createLevel();

    gameState = "playing";
    hideOverlay();
    startLoop();
}

function finishGame() {
    gameState = "victory";

    saveBestScore();
    updateHUD();

    showOverlay(
        "MISSION COMPLETED",
        `You cleared all five sectors! Final score: ${score}. The Obsidian facility is now secure.`,
        "PLAY AGAIN",
        "✦",
        "ALL 5 SECTORS CLEARED"
    );
}

function saveBestScore() {
    const oldBest = Number(localStorage.getItem("obsidianBest") || 0);

    if (score > oldBest) {
        localStorage.setItem("obsidianBest", score);
    }
}

function gameOver() {
    if (gameState !== "playing") return;

    gameState = "gameover";
    saveBestScore();

    showOverlay(
        "MISSION FAILED",
        "Your health reached zero. You can restart and try the mission again.",
        "RETRY MISSION",
        "✕",
        "SYSTEM FAILURE"
    );
}

// --------------------------------------------------
// PAUSE
// --------------------------------------------------

function togglePause() {
    if (gameState === "playing") {
        gameState = "paused";

        showOverlay(
            "MISSION PAUSED",
            "Your progress in this sector is safe. Resume whenever you are ready.",
            "RESUME",
            "Ⅱ",
            "MISSION ON HOLD"
        );
    } else if (gameState === "paused") {
        gameState = "playing";
        hideOverlay();
        startLoop();
    }
}

// --------------------------------------------------
// COLLISION
// --------------------------------------------------

function circleTouchesWall(x, y, radius, wall) {
    const nearestX = Math.max(
        wall.x,
        Math.min(x, wall.x + wall.width)
    );

    const nearestY = Math.max(
        wall.y,
        Math.min(y, wall.y + wall.height)
    );

    const dx = x - nearestX;
    const dy = y - nearestY;

    return dx * dx + dy * dy < radius * radius;
}

function canMove(x, y, radius = player.radius) {
    if (
        x - radius < 0 ||
        x + radius > WIDTH ||
        y - radius < 0 ||
        y + radius > HEIGHT
    ) {
        return false;
    }

    return !walls.some(w => circleTouchesWall(x, y, radius, w));
}

// --------------------------------------------------
// ACTIONS
// --------------------------------------------------

function dash() {
    if (gameState !== "playing") return;
    if (energy < 15 || player.dashTime > 0) return;

    energy -= 15;
    player.dashTime = 0.16;
    player.invulnerable = Math.max(player.invulnerable, 0.2);
}

function interact() {
    if (gameState !== "playing") return;

    const distance = Math.hypot(
        player.x - terminal.x,
        player.y - terminal.y
    );

    if (
        collected === levels[levelIndex].cores.length &&
        distance < 65 &&
        !terminalActive
    ) {
        terminalActive = true;
        score += 100;

        createParticles(terminal.x, terminal.y, "#00eaff");
        updateHUD();
    }
}

function createParticles(x, y, color) {
    for (let i = 0; i < 14; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 35 + Math.random() * 90;

        particles.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 0.65,
            color
        });
    }
}

function completeLevel() {
    if (gameState !== "playing") return;

    gameState = "levelcomplete";
    score += 250;
    saveBestScore();
    updateHUD();

    const lastLevel = levelIndex === levels.length - 1;

    showOverlay(
        "SECTOR CLEARED!",
        `${levels[levelIndex].name} completed! Great work. Your next sector is ready.`,
        lastLevel ? "FINISH MISSION" : "NEXT SECTOR",
        "✓",
        `SECTOR ${levelIndex + 1} / 5 COMPLETED`
    );
}

// --------------------------------------------------
// PLAYER MOVEMENT
// --------------------------------------------------

function getMovement() {
    let x = joystickInput.x;
    let y = joystickInput.y;

    if (keyboard.left) x -= 1;
    if (keyboard.right) x += 1;
    if (keyboard.up) y -= 1;
    if (keyboard.down) y += 1;

    const length = Math.hypot(x, y);

    if (length > 1) {
        x /= length;
        y /= length;
    }

    return { x, y };
}

function updatePlayer(dt) {
    const movement = getMovement();

    let dx = movement.x;
    let dy = movement.y;

    if (Math.hypot(dx, dy) > 0.08) {
        const length = Math.hypot(dx, dy);

        dx /= length;
        dy /= length;

        player.facingX = dx;
        player.facingY = dy;
    }

    const speed = player.dashTime > 0 ? 390 : player.speed;

    const nextX = player.x + dx * speed * dt;
    const nextY = player.y + dy * speed * dt;

    // Separate axis checks make wall movement smoother.
    if (canMove(nextX, player.y)) {
        player.x = nextX;
    }

    if (canMove(player.x, nextY)) {
        player.y = nextY;
    }

    if (player.dashTime > 0) player.dashTime -= dt;
    if (player.invulnerable > 0) player.invulnerable -= dt;
}

// --------------------------------------------------
// CORES
// --------------------------------------------------

function updateCores(dt) {
    for (const core of cores) {
        if (core.collected) continue;

        core.pulse += dt * 3;

        if (Math.hypot(player.x - core.x, player.y - core.y) < 27) {
            core.collected = true;
            collected++;
            score += 50;

            createParticles(core.x, core.y, "#00eaff");
            updateHUD();
        }
    }
}

// --------------------------------------------------
// EASY ENEMY AI
// --------------------------------------------------

function updateEnemies(dt) {
    for (const enemy of enemies) {
        const distance = Math.hypot(
            player.x - enemy.x,
            player.y - enemy.y
        );

        let dx = 0;
        let dy = 0;

        if (distance < 230 && distance > 1) {
            dx = (player.x - enemy.x) / distance;
            dy = (player.y - enemy.y) / distance;
        } else {
            enemy.wanderTimer -= dt;

            if (enemy.wanderTimer <= 0) {
                enemy.wanderTimer = 1.5 + Math.random() * 2;
                enemy.wanderAngle = Math.random() * Math.PI * 2;
            }

            dx = Math.cos(enemy.wanderAngle) * 0.35;
            dy = Math.sin(enemy.wanderAngle) * 0.35;
        }

        const stepX = dx * enemy.speed * dt;
        const stepY = dy * enemy.speed * dt;

        if (!walls.some(w =>
            circleTouchesWall(
                enemy.x + stepX,
                enemy.y,
                enemy.radius,
                w
            )
        )) {
            enemy.x += stepX;
        } else {
            enemy.wanderAngle += 1.7;
        }

        if (!walls.some(w =>
            circleTouchesWall(
                enemy.x,
                enemy.y + stepY,
                enemy.radius,
                w
            )
        )) {
            enemy.y += stepY;
        } else {
            enemy.wanderAngle -= 1.2;
        }

        // Enemy damage is small and has a cooldown.
        if (
            distance < 27 &&
            player.invulnerable <= 0
        ) {
            health = Math.max(0, health - 10);
            player.invulnerable = 1.2;

            createParticles(player.x, player.y, "#ff426b");
            updateHUD();

            if (health <= 0) {
                gameOver();
                return;
            }
        }
    }
}

// --------------------------------------------------
// PARTICLES AND GAME UPDATE
// --------------------------------------------------

function updateParticles(dt) {
    for (const p of particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
    }

    particles = particles.filter(p => p.life > 0);
}

function update(dt) {
    if (gameState !== "playing") return;

    energy = Math.min(100, energy + 10 * dt);

    if (dashRequested) {
        dash();
        dashRequested = false;
    }

    if (interactRequested) {
        interact();
        interactRequested = false;
    }

    updatePlayer(dt);
    updateCores(dt);
    updateEnemies(dt);
    updateParticles(dt);

    if (gameState !== "playing") return;

    // Exit only works after terminal activation.
    if (
        terminalActive &&
        Math.hypot(player.x - exit.x, player.y - exit.y) < 36
    ) {
        completeLevel();
        return;
    }

    updateHUD();
}

// --------------------------------------------------
// DRAWING
// --------------------------------------------------

function drawGrid() {
    ctx.strokeStyle = "#142338";
    ctx.lineWidth = 1;

    for (let x = 0; x <= WIDTH; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, HEIGHT);
        ctx.stroke();
    }

    for (let y = 0; y <= HEIGHT; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(WIDTH, y);
        ctx.stroke();
    }
}

function drawWalls() {
    for (const wall of walls) {
        ctx.fillStyle = "#1b2c40";
        ctx.fillRect(wall.x, wall.y, wall.width, wall.height);

        ctx.strokeStyle = "#31516c";
        ctx.lineWidth = 2;
        ctx.strokeRect(wall.x, wall.y, wall.width, wall.height);
    }
}

function drawCores() {
    for (const core of cores) {
        if (core.collected) continue;

        const pulse = Math.sin(core.pulse) * 3;

        ctx.save();
        ctx.translate(core.x, core.y);
        ctx.rotate(Math.PI / 4);

        ctx.fillStyle = "#00eaff";
        ctx.shadowColor = "#00eaff";
        ctx.shadowBlur = 17;

        ctx.fillRect(
            -7 - pulse / 3,
            -7 - pulse / 3,
            14 + pulse,
            14 + pulse
        );

        ctx.restore();
        ctx.shadowBlur = 0;
    }
}

function drawEnemies() {
    for (const enemy of enemies) {
        ctx.fillStyle = "#ff5577";
        ctx.shadowColor = "#ff426b";
        ctx.shadowBlur = 12;

        ctx.beginPath();
        ctx.arc(enemy.x, enemy.y, enemy.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowBlur = 0;

        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(enemy.x, enemy.y, 3, 0, Math.PI * 2);
        ctx.fill();
    }
}

function drawPlayer() {
    if (
        player.invulnerable > 0 &&
        Math.floor(performance.now() / 100) % 2 !== 0
    ) {
        return;
    }

    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = "#00eaff";
    ctx.shadowBlur = 20;

    ctx.beginPath();
    ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 0;

    ctx.fillStyle = "#00eaff";
    ctx.beginPath();
    ctx.arc(
        player.x + player.facingX * 5,
        player.y + player.facingY * 5,
        4,
        0,
        Math.PI * 2
    );
    ctx.fill();
}

function drawObjects() {
    // Terminal
    ctx.fillStyle = terminalActive ? "#00eaff" : "#a855f7";
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 16;

    ctx.fillRect(
        terminal.x - 14,
        terminal.y - 14,
        28,
        28
    );

    ctx.shadowBlur = 0;

    // Exit
    ctx.fillStyle = terminalActive ? "#55ffb1" : "#35433e";
    ctx.shadowColor = terminalActive ? "#55ffb1" : "transparent";
    ctx.shadowBlur = 16;

    ctx.fillRect(
        exit.x - 17,
        exit.y - 17,
        34,
        34
    );

    ctx.shadowBlur = 0;

    ctx.textAlign = "center";
    ctx.font = "11px Orbitron";
    ctx.fillStyle = "#a9bdd0";

    ctx.fillText("TERMINAL", terminal.x, terminal.y + 30);
    ctx.fillText("EXIT", exit.x, exit.y + 33);
}

function drawParticles() {
    for (const p of particles) {
        ctx.globalAlpha = Math.max(0, p.life / 0.65);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, 4, 4);
    }

    ctx.globalAlpha = 1;
}

function draw() {
    ctx.clearRect(0, 0, WIDTH, HEIGHT);

    ctx.fillStyle = "#080e19";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    drawGrid();
    drawWalls();
    drawObjects();
    drawCores();
    drawEnemies();
    drawParticles();
    drawPlayer();
}

// --------------------------------------------------
// GAME LOOP
// --------------------------------------------------

function gameLoop(timestamp) {
    const dt = Math.min((timestamp - lastTime) / 1000, 0.033);
    lastTime = timestamp;

    update(dt);
    draw();

    if (gameState === "playing") {
        animationId = requestAnimationFrame(gameLoop);
    } else {
        animationId = null;
    }
}

// --------------------------------------------------
// KEYBOARD
// --------------------------------------------------

window.addEventListener("keydown", event => {
    const key = event.key.toLowerCase();

    if (
        ["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)
    ) {
        event.preventDefault();
    }

    if (key === "w" || key === "arrowup") keyboard.up = true;
    if (key === "s" || key === "arrowdown") keyboard.down = true;
    if (key === "a" || key === "arrowleft") keyboard.left = true;
    if (key === "d" || key === "arrowright") keyboard.right = true;

    if (event.repeat) return;

    if (key === " " && gameState === "playing") dash();
    if (key === "f") interact();
    if (key === "p") togglePause();
});

window.addEventListener("keyup", event => {
    const key = event.key.toLowerCase();

    if (key === "w" || key === "arrowup") keyboard.up = false;
    if (key === "s" || key === "arrowdown") keyboard.down = false;
    if (key === "a" || key === "arrowleft") keyboard.left = false;
    if (key === "d" || key === "arrowright") keyboard.right = false;
});

window.addEventListener("blur", () => {
    keyboard.up = false;
    keyboard.down = false;
    keyboard.left = false;
    keyboard.right = false;

    resetJoystick();
});

// --------------------------------------------------
// VIRTUAL JOYSTICK
// --------------------------------------------------

function resetJoystick() {
    joystickInput.x = 0;
    joystickInput.y = 0;
    joystickPointer = null;

    joystickStick.style.left = "50%";
    joystickStick.style.top = "50%";
}

function moveJoystick(event) {
    const rect = joystick.getBoundingClientRect();

    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    let dx = event.clientX - centerX;
    let dy = event.clientY - centerY;

    const maxDistance = rect.width * 0.31;
    const distance = Math.hypot(dx, dy);

    if (distance > maxDistance) {
        dx = (dx / distance) * maxDistance;
        dy = (dy / distance) * maxDistance;
    }

    joystickInput.x = dx / maxDistance;
    joystickInput.y = dy / maxDistance;

    joystickStick.style.left =
        `calc(50% + ${dx}px)`;

    joystickStick.style.top =
        `calc(50% + ${dy}px)`;
}

joystick.addEventListener("pointerdown", event => {
    event.preventDefault();

    if (joystickPointer !== null) return;

    joystickPointer = event.pointerId;
    joystick.setPointerCapture(event.pointerId);

    moveJoystick(event);
});

joystick.addEventListener("pointermove", event => {
    if (event.pointerId !== joystickPointer) return;

    event.preventDefault();
    moveJoystick(event);
});

function releaseJoystick(event) {
    if (
        joystickPointer !== null &&
        event.pointerId !== joystickPointer
    ) return;

    resetJoystick();
}

joystick.addEventListener("pointerup", releaseJoystick);
joystick.addEventListener("pointercancel", releaseJoystick);
joystick.addEventListener("lostpointercapture", () => {
    resetJoystick();
});

// --------------------------------------------------
// MOBILE ACTION BUTTONS
// --------------------------------------------------

function setupActionButton(button, action) {
    button.addEventListener("pointerdown", event => {
        event.preventDefault();

        if (action === "dash") dashRequested = true;
        if (action === "interact") interactRequested = true;

        button.classList.add("pressed");
    });

    function release() {
        button.classList.remove("pressed");
    }

    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("lostpointercapture", release);
}

setupActionButton(dashBtn, "dash");
setupActionButton(interactBtn, "interact");

// --------------------------------------------------
// BUTTONS
// --------------------------------------------------

mainBtn.addEventListener("click", () => {
    if (
        gameState === "menu" ||
        gameState === "gameover" ||
        gameState === "victory"
    ) {
        startGame();
    } else if (gameState === "paused") {
        togglePause();
    } else if (gameState === "levelcomplete") {
        nextLevel();
    }
});

document.getElementById("pauseBtn").addEventListener("click", togglePause);
document.getElementById("mobilePause").addEventListener("click", togglePause);

document.getElementById("restartBtn").addEventListener("click", startGame);

document.getElementById("soundBtn").addEventListener("click", () => {
    soundOn = !soundOn;

    document.getElementById("soundBtn").textContent =
        soundOn ? "♫ SOUND ON" : "♫ SOUND OFF";
});

// --------------------------------------------------
// INITIAL SCREEN
// --------------------------------------------------

createLevel();
draw();

showOverlay(
    "OBSIDIAN AUTOCLAVE",
    "Explore the abandoned facility. Collect all energy cores, activate the terminal and escape through the exit.",
    "START MISSION",
    "◈",
    "JOYSTICK TO MOVE · DASH TO ESCAPE · INTERACT TO ACTIVATE"
);
