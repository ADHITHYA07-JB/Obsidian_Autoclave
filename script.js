
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const overlay = document.getElementById("overlay");
const mainBtn = document.getElementById("mainBtn");

const levels = [
    { name: "THE FORGOTTEN LAB", cores: 3, enemies: 2 },
    { name: "TOXIC CORRIDOR", cores: 4, enemies: 3 },
    { name: "REACTOR ZONE", cores: 5, enemies: 3 },
    { name: "SECURITY CORE", cores: 6, enemies: 4 },
    { name: "THE OBSIDIAN CORE", cores: 8, enemies: 5 }
];

let levelIndex = 0;
let score = 0;
let health = 100;
let energy = 100;
let collected = 0;
let gameState = "menu";
let soundOn = true;
let lastTime = 0;
let animationId;

const keys = {};
let dashRequested = false;
let interactRequested = false;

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
let terminal = { x: 790, y: 65, size: 30 };
let exit = { x: 830, y: 490, size: 35 };
let terminalActive = false;

const bestScore = Number(localStorage.getItem("obsidianBest") || 0);

function random(min, max) {
    return Math.random() * (max - min) + min;
}

function showOverlay(title, message, buttonText, symbol = "◈", hint = "") {
    document.getElementById("overlayTitle").textContent = title;
    document.getElementById("overlayText").textContent = message;
    document.getElementById("overlaySymbol").textContent = symbol;
    document.getElementById("overlayHint").textContent = hint;
    mainBtn.textContent = buttonText;
    overlay.classList.remove("hidden");
}

function hideOverlay() {
    overlay.classList.add("hidden");
}

function updateHUD() {
    document.getElementById("levelDisplay").textContent =
        String(levelIndex + 1).padStart(2, "0") + " / 05";

    document.getElementById("scoreDisplay").textContent =
        String(score).padStart(4, "0");

    document.getElementById("bestDisplay").textContent =
        String(Math.max(bestScore, score)).padStart(4, "0");

    document.getElementById("healthDisplay").textContent = health + "%";
    document.getElementById("healthFill").style.width = health + "%";

    document.getElementById("energyDisplay").textContent = Math.floor(energy) + "%";
    document.getElementById("energyFill").style.width = energy + "%";

    document.getElementById("coreCount").textContent =
        `CORES: ${collected} / ${levels[levelIndex].cores}`;

    document.getElementById("terminalStatus").textContent =
        terminalActive ? "TERMINAL: ACTIVE" : "TERMINAL: LOCKED";

    document.getElementById("missionText").textContent =
        collected < levels[levelIndex].cores
            ? "Collect all energy cores."
            : terminalActive
                ? "Reach the green exit."
                : "Activate the terminal using INTERACT.";
}

function createLevel() {
    const level = levels[levelIndex];

    player.x = 65;
    player.y = 65;
    player.dashTime = 0;
    player.invulnerable = 0;

    health = 100;
    energy = 100;
    collected = 0;
    terminalActive = false;

    cores = [];
    enemies = [];
    particles = [];
    walls = [];

    const wallSets = [
        [[180, 0, 25, 280], [350, 280, 25, 280], [530, 0, 25, 260]],
        [[150, 120, 250, 22], [470, 0, 22, 300], [600, 350, 250, 22]],
        [[200, 0, 22, 240], [200, 320, 22, 240], [420, 150, 22, 260], [650, 0, 22, 250]],
        [[160, 130, 280, 22], [160, 130, 22, 260], [500, 260, 22, 280], [650, 100, 200, 22]],
        [[150, 100, 22, 350], [320, 0, 22, 300], [490, 260, 22, 300], [650, 0, 22, 230]]
    ];

    walls = wallSets[levelIndex].map(w => ({
        x: w[0], y: w[1], width: w[2], height: w[3]
    }));

    for (let i = 0; i < level.cores; i++) {
        let position = findFreePosition();
        cores.push({
            x: position.x,
            y: position.y,
            collected: false,
            pulse: random(0, 6)
        });
    }

    for (let i = 0; i < level.enemies; i++) {
        let position = findFreePosition();
        enemies.push({
            x: position.x,
            y: position.y,
            size: 21,
            speed: random(55, 85),
            direction: random(0, Math.PI * 2)
        });
    }

    updateHUD();
}

function findFreePosition() {
    let position;
    let attempts = 0;

    do {
        position = {
            x: random(80, 820),
            y: random(80, 480)
        };
        attempts++;
    } while (
        (isInsideWall(position.x, position.y, 18) ||
        Math.hypot(position.x - player.x, position.y - player.y) < 100 ||
        Math.hypot(position.x - terminal.x, position.y - terminal.y) < 70 ||
        Math.hypot(position.x - exit.x, position.y - exit.y) < 70) &&
        attempts < 100
    );

    return position;
}

function isInsideWall(x, y, size) {
    return walls.some(w =>
        x + size / 2 > w.x &&
        x - size / 2 < w.x + w.width &&
        y + size / 2 > w.y &&
        y - size / 2 < w.y + w.height
    );
}

function canMove(x, y) {
    const half = player.size / 2;

    if (x - half < 0 || x + half > canvas.width ||
        y - half < 0 || y + half > canvas.height) {
        return false;
    }

    return !walls.some(w =>
        x + half > w.x &&
        x - half < w.x + w.width &&
        y + half > w.y &&
        y - half < w.y + w.height
    );
}

function startGame() {
    score = 0;
    levelIndex = 0;
    createLevel();
    gameState = "playing";
    hideOverlay();
    lastTime = performance.now();

    cancelAnimationFrame(animationId);
    animationId = requestAnimationFrame(gameLoop);
}

function nextLevel() {
    levelIndex++;

    if (levelIndex >= levels.length) {
        finishGame();
        return;
    }

    createLevel();
    gameState = "playing";
    hideOverlay();
}

function finishGame() {
    gameState = "victory";

    const oldBest = Number(localStorage.getItem("obsidianBest") || 0);
    if (score > oldBest) {
        localStorage.setItem("obsidianBest", score);
    }

    updateHUD();

    showOverlay(
        "MISSION COMPLETED",
        `All five sectors cleared! Final score: ${score}. You escaped the Obsidian facility.`,
        "PLAY AGAIN",
        "✦",
        "CONTAINMENT PROTOCOL COMPLETE"
    );
}

function gameOver() {
    if (gameState !== "playing") return;

    gameState = "gameover";

    showOverlay(
        "MISSION FAILED",
        "Your health has reached zero. Restart the mission and try again.",
        "RETRY MISSION",
        "✕",
        "SYSTEM FAILURE"
    );
}

function togglePause() {
    if (gameState === "playing") {
        gameState = "paused";
        showOverlay("MISSION PAUSED", "Take a moment. Your mission is waiting.", "RESUME", "Ⅱ");
    } else if (gameState === "paused") {
        gameState = "playing";
        hideOverlay();
        lastTime = performance.now();
    }
}

function dash() {
    if (gameState !== "playing" || energy < 20 || player.dashTime > 0) return;

    energy -= 20;
    player.dashTime = 0.18;
    player.invulnerable = 0.25;
}

function interact() {
    if (gameState !== "playing") return;

    const distance = Math.hypot(
        player.x - terminal.x,
        player.y - terminal.y
    );

    if (collected === levels[levelIndex].cores && distance < 65) {
        terminalActive = true;
        score += 100;
        updateHUD();
        createParticles(terminal.x, terminal.y, "#00f5ff");
    }
}

function checkExit() {
    const distance = Math.hypot(
        player.x - exit.x,
        player.y - exit.y
    );

    if (terminalActive && distance < 38) {
        score += 250;
        gameState = "levelcomplete";

        showOverlay(
            "SECTOR CLEARED",
            `${levels[levelIndex].name} completed! Your progress has been saved for this mission.`,
            levelIndex === levels.length - 1 ? "FINISH MISSION" : "NEXT SECTOR",
            "✓",
            `SECTOR ${levelIndex + 1} / 5 COMPLETE`
        );
    }
}

function createParticles(x, y, color) {
    for (let i = 0; i < 14; i++) {
        particles.push({
            x, y,
            vx: random(-100, 100),
            vy: random(-100, 100),
            life: random(0.3, 0.7),
            color
        });
    }
}

function update(dt) {
    if (gameState !== "playing") return;

    energy = Math.min(100, energy + 8 * dt);

    if (player.invulnerable > 0) player.invulnerable -= dt;
    if (player.dashTime > 0) player.dashTime -= dt;

    let dx = 0;
    let dy = 0;

    if (keys.w || keys.arrowup) dy--;
    if (keys.s || keys.arrowdown) dy++;
    if (keys.a || keys.arrowleft) dx--;
    if (keys.d || keys.arrowright) dx++;

    if (dashRequested) {
        dash();
        dashRequested = false;
    }

    if (interactRequested) {
        interact();
        interactRequested = false;
    }

    const length = Math.hypot(dx, dy) || 1;
    dx /= length;
    dy /= length;

    const speed = player.dashTime > 0 ? 470 : player.speed;

    const nextX = player.x + dx * speed * dt;
    const nextY = player.y + dy * speed * dt;

    if (canMove(nextX, player.y)) player.x = nextX;
    if (canMove(player.x, nextY)) player.y = nextY;

    cores.forEach(core => {
        if (core.collected) return;

        core.pulse += dt * 4;

        if (Math.hypot(player.x - core.x, player.y - core.y) < 27) {
            core.collected = true;
            collected++;
            score += 50;
            createParticles(core.x, core.y, "#00f5ff");
            updateHUD();
        }
    });

    enemies.forEach(enemy => {
        const angle = Math.atan2(player.y - enemy.y, player.x - enemy.x);

        enemy.x += Math.cos(angle) * enemy.speed * dt;
        enemy.y += Math.sin(angle) * enemy.speed * dt;

        if (isInsideWall(enemy.x, enemy.y, enemy.size)) {
            enemy.direction += Math.PI * 0.7;
            enemy.x += Math.cos(enemy.direction) * 4;
            enemy.y += Math.sin(enemy.direction) * 4;
        }

        if (Math.hypot(player.x - enemy.x, player.y - enemy.y) < 29 &&
            player.invulnerable <= 0) {
            health = Math.max(0, health - 20);
            player.invulnerable = 1;
            createParticles(player.x, player.y, "#ff426b");
            updateHUD();

            if (health <= 0) gameOver();
        }
    });

    particles.forEach(p => {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
    });

    particles = particles.filter(p => p.life > 0);

    checkExit();
    updateHUD();
}

function drawGrid() {
    ctx.strokeStyle = "#142338";
    ctx.lineWidth = 1;

    for (let x = 0; x < canvas.width; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
    }

    for (let y = 0; y < canvas.height; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
    }
}

function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = "#080e19";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    drawGrid();

    walls.forEach(w => {
        ctx.fillStyle = "#1b2c40";
        ctx.fillRect(w.x, w.y, w.width, w.height);

        ctx.strokeStyle = "#31516c";
        ctx.lineWidth = 2;
        ctx.strokeRect(w.x, w.y, w.width, w.height);
    });

    // Exit
    ctx.fillStyle = terminalActive ? "#55ffb1" : "#30413e";
    ctx.shadowColor = terminalActive ? "#55ffb1" : "transparent";
    ctx.shadowBlur = 18;
    ctx.fillRect(exit.x - 17, exit.y - 17, 34, 34);
    ctx.shadowBlur = 0;

    ctx.fillStyle = "#071018";
    ctx.font = "bold 15px Orbitron";
    ctx.textAlign = "center";
    ctx.fillText("E", exit.x, exit.y + 5);

    // Terminal
    ctx.fillStyle = terminalActive ? "#00f5ff" : "#a855f7";
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 15;
    ctx.fillRect(terminal.x - 14, terminal.y - 14, 28, 28);
    ctx.shadowBlur = 0;

    // Cores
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

    // Enemies
    enemies.forEach(enemy => {
        ctx.fillStyle = "#ff426b";
        ctx.shadowColor = "#ff426b";
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(enemy.x, enemy.y, enemy.size / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
    });

    // Player
    if (player.invulnerable <= 0 || Math.floor(performance.now() / 100) % 2 === 0) {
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

    // Particles
    particles.forEach(p => {
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, 4, 4);
    });

    ctx.globalAlpha = 1;

    // Location labels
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
    }
}

// Keyboard controls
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

// Mobile and on-screen D-pad controls
document.querySelectorAll("[data-key]").forEach(button => {
    const key = button.dataset.key;

    button.addEventListener("pointerdown", event => {
        event.preventDefault();
        keys[key] = true;
        button.classList.add("pressed");
        button.setPointerCapture(event.pointerId);
    });

    function releaseKey(event) {
        keys[key] = false;
        button.classList.remove("pressed");
    }

    button.addEventListener("pointerup", releaseKey);
    button.addEventListener("pointercancel", releaseKey);
    button.addEventListener("lostpointercapture", releaseKey);
});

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

    button.addEventListener("pointerup", () => {
        button.classList.remove("pressed");
    });

    button.addEventListener("pointercancel", () => {
        button.classList.remove("pressed");
    });
});

// Main buttons
mainBtn.addEventListener("click", () => {
    if (gameState === "menu" || gameState === "gameover" || gameState === "victory") {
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

// Initial screen
createLevel();
draw();
updateHUD();

showOverlay(
    "OBSIDIAN AUTOCLAVE",
    "Enter the abandoned facility. Collect energy cores, activate the terminal and escape.",
    "START MISSION",
    "◈",
    "WASD / ARROWS TO MOVE · SPACE TO DASH · F TO INTERACT"
);
