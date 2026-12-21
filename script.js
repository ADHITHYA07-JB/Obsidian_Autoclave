
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const overlay = document.getElementById("overlay");
const mainBtn = document.getElementById("mainBtn");

const WIDTH = 900;
const HEIGHT = 560;

const levels = [
    {
        name: "THE FORGOTTEN LAB",
        cores: [[220, 100], [430, 430], [700, 250]],
        enemies: [[400, 180], [650, 400]],
        walls: [[180, 180, 25, 150], [350, 0, 25, 180], [540, 300, 25, 180]]
    },
    {
        name: "TOXIC CORRIDOR",
        cores: [[130, 400], [300, 100], [520, 450], [700, 220]],
        enemies: [[300, 300], [600, 120], [750, 400]],
        walls: [[200, 200, 25, 180], [400, 0, 25, 180], [600, 300, 25, 180]]
    },
    {
        name: "REACTOR ZONE",
        cores: [[150, 250], [300, 450], [450, 100], [600, 400], [750, 250]],
        enemies: [[300, 200], [500, 300], [700, 420]],
        walls: [[200, 0, 25, 160], [350, 250, 25, 180], [500, 0, 25, 150], [650, 300, 25, 160]]
    },
    {
        name: "SECURITY CORE",
        cores: [[140, 400], [280, 100], [400, 450], [560, 100], [700, 350], [780, 200]],
        enemies: [[250, 280], [450, 250], [620, 400], [750, 120]],
        walls: [[180, 160, 25, 180], [350, 0, 25, 170], [500, 300, 25, 180], [680, 0, 25, 160]]
    },
    {
        name: "THE OBSIDIAN CORE",
        cores: [[140, 180], [260, 420], [360, 100], [450, 350], [560, 150], [650, 450], [740, 280], [790, 150]],
        enemies: [[250, 250], [400, 200], [550, 350], [700, 120], [750, 420]],
        walls: [[180, 300, 25, 160], [300, 0, 25, 180], [430, 250, 25, 200], [560, 0, 25, 160], [680, 300, 25, 150]]
    }
];

let levelIndex = 0;
let score = 0;
let health = 100;
let energy = 100;
let collected = 0;
let gameState = "menu";
let soundOn = true;

let lastTime = 0;
let animationId = null;

const player = {
    x: 65,
    y: 65,
    size: 22,
    speed: 190,
    dashTime: 0,
    invulnerable: 0
};

let cores = [];
let enemies = [];
let walls = [];
let particles = [];

const terminal = { x: 790, y: 65 };
const exit = { x: 835, y: 500 };

let terminalActive = false;

const keys = {};
let dashRequested = false;
let interactRequested = false;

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
            "Collect all energy cores.";
    } else if (!terminalActive) {
        document.getElementById("missionText").textContent =
            "Go to the terminal and press INTERACT.";
    } else {
        document.getElementById("missionText").textContent =
            "Terminal activated! Reach the green exit.";
    }
}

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

    cores = data.cores.map(([x, y]) => ({
        x, y,
        collected: false,
        pulse: 0
    }));

    enemies = data.enemies.map(([x, y]) => ({
        x, y,
        size: 21,
        speed: 65 + levelIndex * 5
    }));

    walls = data.walls.map(([x, y, width, height]) => ({
        x, y, width, height
    }));

    particles = [];

    updateHUD();
    draw();
}

function circleTouchesWall(x, y, radius, wall) {
    const closestX = Math.max(wall.x, Math.min(x, wall.x + wall.width));
    const closestY = Math.max(wall.y, Math.min(y, wall.y + wall.height));

    const dx = x - closestX;
    const dy = y - closestY;

    return dx * dx + dy * dy < radius * radius;
}

function canMove(x, y) {
    const radius = player.size / 2;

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

function startLoop() {
    cancelAnimationFrame(animationId);
    lastTime = performance.now();
    animationId = requestAnimationFrame(gameLoop);
}

function startGame() {
    score = 0;
    levelIndex = 0;
    createLevel();

    gameState = "playing";
    hideOverlay();
    startLoop();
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

    const best = Number(localStorage.getItem("obsidianBest") || 0);

    if (score > best) {
        localStorage.setItem("obsidianBest", score);
    }

    updateHUD();

    showOverlay(
        "MISSION COMPLETED",
        `All five sectors cleared! Final score: ${score}. You escaped the Obsidian facility.`,
        "PLAY AGAIN",
        "✦",
        "ALL 5 SECTORS COMPLETE"
    );
}

function gameOver() {
    if (gameState !== "playing") return;

    gameState = "gameover";

    const best = Number(localStorage.getItem("obsidianBest") || 0);
    if (score > best) localStorage.setItem("obsidianBest", score);

    showOverlay(
        "MISSION FAILED",
        "Your health reached zero. Try again to complete the mission.",
        "RETRY MISSION",
        "✕",
        "SYSTEM FAILURE"
    );
}

function togglePause() {
    if (gameState === "playing") {
        gameState = "paused";
        showOverlay("MISSION PAUSED", "Your mission is paused.", "RESUME", "Ⅱ");
    } else if (gameState === "paused") {
        gameState = "playing";
        hideOverlay();
        startLoop();
    }
}

function dash() {
    if (gameState !== "playing") return;
    if (energy < 20 || player.dashTime > 0) return;

    energy -= 20;
    player.dashTime = 0.18;
    player.invulnerable = Math.max(player.invulnerable, 0.25);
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

        createParticles(terminal.x, terminal.y, "#00f5ff");
        updateHUD();
    }
}

function createParticles(x, y, color) {
    for (let i = 0; i < 12; i++) {
        particles.push({
            x, y,
            vx: (Math.random() - 0.5) * 180,
            vy: (Math.random() - 0.5) * 180,
            life: 0.6,
            color
        });
    }
}

function completeLevel() {
    if (gameState !== "playing") return;

    gameState = "levelcomplete";
    score += 250;

    const isLast = levelIndex === levels.length - 1;

    showOverlay(
        "SECTOR CLEARED!",
        `${levels[levelIndex].name} completed successfully!`,
        isLast ? "FINISH MISSION" : "NEXT SECTOR",
        "✓",
        `LEVEL ${levelIndex + 1} / 5 COMPLETED`
    );
}

function update(dt) {
    if (gameState !== "playing") return;

    energy = Math.min(100, energy + 8 * dt);

    if (player.dashTime > 0) player.dashTime -= dt;
    if (player.invulnerable > 0) player.invulnerable -= dt;

    if (dashRequested) {
        dash();
        dashRequested = false;
    }

    if (interactRequested) {
        interact();
        interactRequested = false;
    }

    let dx = 0;
    let dy = 0;

    if (keys.w || keys.arrowup) dy -= 1;
    if (keys.s || keys.arrowdown) dy += 1;
    if (keys.a || keys.arrowleft) dx -= 1;
    if (keys.d || keys.arrowright) dx += 1;

    const length = Math.hypot(dx, dy);

    if (length > 0) {
        dx /= length;
        dy /= length;
    }

    const speed = player.dashTime > 0 ? 470 : player.speed;

    const newX = player.x + dx * speed * dt;
    const newY = player.y + dy * speed * dt;

    // Separate X and Y collision checks prevent getting stuck.
    if (canMove(newX, player.y)) player.x = newX;
    if (canMove(player.x, newY)) player.y = newY;

    // Collect cores.
    for (const core of cores) {
        if (core.collected) continue;

        core.pulse += dt * 4;

        if (Math.hypot(player.x - core.x, player.y - core.y) < 25) {
            core.collected = true;
            collected++;
            score += 50;

            createParticles(core.x, core.y, "#00f5ff");
            updateHUD();
        }
    }

    // Enemy movement and collision.
    for (const enemy of enemies) {
        const angle = Math.atan2(
            player.y - enemy.y,
            player.x - enemy.x
        );

        const moveX = Math.cos(angle) * enemy.speed * dt;
        const moveY = Math.sin(angle) * enemy.speed * dt;

        const nextX = enemy.x + moveX;
        const nextY = enemy.y + moveY;

        if (!walls.some(w => circleTouchesWall(nextX, enemy.y, enemy.size / 2, w))) {
            enemy.x = nextX;
        }

        if (!walls.some(w => circleTouchesWall(enemy.x, nextY, enemy.size / 2, w))) {
            enemy.y = nextY;
        }

        if (
            Math.hypot(player.x - enemy.x, player.y - enemy.y) < 27 &&
            player.invulnerable <= 0
        ) {
            health = Math.max(0, health - 20);
            player.invulnerable = 1;

            createParticles(player.x, player.y, "#ff426b");
            updateHUD();

            if (health <= 0) {
                gameOver();
                return;
            }
        }
    }

    // Particle animation.
    for (const p of particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
    }

    particles = particles.filter(p => p.life > 0);

    // Exit only works after terminal activation.
    if (
        terminalActive &&
        Math.hypot(player.x - exit.x, player.y - exit.y) < 38
    ) {
        completeLevel();
    }

    updateHUD();
}

function draw() {
    ctx.clearRect(0, 0, WIDTH, HEIGHT);

    ctx.fillStyle = "#080e19";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Background grid.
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

    // Walls.
    walls.forEach(w => {
        ctx.fillStyle = "#1b2c40";
        ctx.fillRect(w.x, w.y, w.width, w.height);

        ctx.strokeStyle = "#31516c";
        ctx.strokeRect(w.x, w.y, w.width, w.height);
    });

    // Exit.
    ctx.fillStyle = terminalActive ? "#55ffb1" : "#34413f";
    ctx.shadowColor = terminalActive ? "#55ffb1" : "transparent";
    ctx.shadowBlur = 18;
    ctx.fillRect(exit.x - 17, exit.y - 17, 34, 34);
    ctx.shadowBlur = 0;

    ctx.fillStyle = "#071018";
    ctx.font = "bold 15px Orbitron";
    ctx.textAlign = "center";
    ctx.fillText("E", exit.x, exit.y + 5);

    // Terminal.
    ctx.fillStyle = terminalActive ? "#00f5ff" : "#a855f7";
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 15;
    ctx.fillRect(terminal.x - 14, terminal.y - 14, 28, 28);
    ctx.shadowBlur = 0;

    // Cores.
    cores.forEach(core => {
        if (core.collected) return;

        const pulse = Math.sin(core.pulse) * 3;

        ctx.save();
        ctx.translate(core.x, core.y);
        ctx.rotate(Math.PI / 4);

        ctx.fillStyle = "#00f5ff";
        ctx.shadowColor = "#00f5ff";
        ctx.shadowBlur = 18;
        ctx.fillRect(-7 - pulse / 3, -7 - pulse / 3, 14 + pulse, 14 + pulse);

        ctx.restore();
        ctx.shadowBlur = 0;
    });

    // Enemies.
    enemies.forEach(enemy => {
        ctx.fillStyle = "#ff426b";
        ctx.shadowColor = "#ff426b";
        ctx.shadowBlur = 14;

        ctx.beginPath();
        ctx.arc(enemy.x, enemy.y, enemy.size / 2, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowBlur = 0;
    });

    // Player.
    if (
        player.invulnerable <= 0 ||
        Math.floor(performance.now() / 100) % 2 === 0
    ) {
        ctx.fillStyle = "#ffffff";
        ctx.shadowColor = "#00f5ff";
        ctx.shadowBlur = 20;

        ctx.beginPath();
        ctx.arc(player.x, player.y, player.size / 2, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowBlur = 0;

        ctx.fillStyle = "#00f5ff";
        ctx.beginPath();
        ctx.arc(player.x, player.y, 5, 0, Math.PI * 2);
        ctx.fill();
    }

    // Particles.
    particles.forEach(p => {
        ctx.globalAlpha = Math.max(0, p.life / 0.6);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, 4, 4);
    });

    ctx.globalAlpha = 1;

    // Labels.
    ctx.textAlign = "center";
    ctx.font = "11px Orbitron";
    ctx.fillStyle = "#8da5bd";
    ctx.fillText("TERMINAL", terminal.x, terminal.y + 30);
    ctx.fillText("EXIT", exit.x, exit.y + 32);
}

function gameLoop(timestamp) {
    const dt = Math.min((timestamp - lastTime) / 1000, 0.04);
    lastTime = timestamp;

    update(dt);
    draw();

    if (gameState === "playing") {
        animationId = requestAnimationFrame(gameLoop);
    } else {
        animationId = null;
    }
}

// Keyboard controls.
window.addEventListener("keydown", event => {
    const key = event.key.toLowerCase();

    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
        event.preventDefault();
    }

    keys[key] = true;

    if (event.repeat) return;

    if (key === " " && gameState === "playing") dash();
    if (key === "f") interact();
    if (key === "p") togglePause();
});

window.addEventListener("keyup", event => {
    keys[event.key.toLowerCase()] = false;
});

window.addEventListener("blur", () => {
    Object.keys(keys).forEach(key => keys[key] = false);
});

// On-screen movement controls.
document.querySelectorAll("[data-key]").forEach(button => {
    const key = button.dataset.key;

    button.addEventListener("pointerdown", event => {
        event.preventDefault();
        keys[key] = true;
        button.classList.add("pressed");

        if (button.setPointerCapture) {
            button.setPointerCapture(event.pointerId);
        }
    });

    function release() {
        keys[key] = false;
        button.classList.remove("pressed");
    }

    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("lostpointercapture", release);
});

// On-screen action controls.
document.querySelectorAll("[data-action]").forEach(button => {
    button.addEventListener("pointerdown", event => {
        event.preventDefault();

        if (button.dataset.action === "dash") {
            dashRequested = true;
        }

        if (button.dataset.action === "interact") {
            interactRequested = true;
        }

        button.classList.add("pressed");
    });

    function release() {
        button.classList.remove("pressed");
    }

    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
});

// Overlay button.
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

// Other buttons.
document.getElementById("pauseBtn").addEventListener("click", togglePause);
document.getElementById("mobilePause").addEventListener("click", togglePause);
document.getElementById("restartBtn").addEventListener("click", startGame);

document.getElementById("soundBtn").addEventListener("click", () => {
    soundOn = !soundOn;

    document.getElementById("soundBtn").textContent =
        soundOn ? "♫ SOUND ON" : "♫ SOUND OFF";
});

// Initial state.
createLevel();
draw();
updateHUD();

showOverlay(
    "OBSIDIAN AUTOCLAVE",
    "Collect every energy core, activate the terminal and reach the exit to clear each sector.",
    "START MISSION",
    "◈",
    "WASD / ARROWS · SPACE: DASH · F: INTERACT"
);
