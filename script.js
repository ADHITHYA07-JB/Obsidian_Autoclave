
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const levelDisplay = document.getElementById("level");
const scoreDisplay = document.getElementById("score");
const healthDisplay = document.getElementById("health");

const keys = {};

let levelIndex = 0;
let score = 0;
let health = 100;
let damageCooldown = 0;
let terminalUnlocked = false;
let gameOver = false;
let gameWon = false;
let message = "";
let messageTimer = 0;

const player = {
    x: 35,
    y: 35,
    size: 22,
    speed: 3.5
};

const terminal = {
    x: 715,
    y: 430,
    size: 30
};

const exit = {
    x: 745,
    y: 35,
    size: 30
};

// FIVE GAME LEVELS

const levels = [
    {
        name: "The Forgotten Lab",
        crystals: [
            { x: 130, y: 420 },
            { x: 400, y: 100 },
            { x: 600, y: 350 }
        ],
        walls: [
            { x: 180, y: 100, w: 25, h: 200 },
            { x: 350, y: 0, w: 25, h: 170 },
            { x: 500, y: 250, w: 150, h: 25 }
        ],
        enemies: [
            { x: 300, y: 300, min: 250, max: 430, speed: 1.5 }
        ]
    },
    {
        name: "Toxic Corridor",
        crystals: [
            { x: 120, y: 400 },
            { x: 300, y: 80 },
            { x: 430, y: 400 },
            { x: 650, y: 200 }
        ],
        walls: [
            { x: 150, y: 120, w: 25, h: 230 },
            { x: 300, y: 150, w: 180, h: 25 },
            { x: 550, y: 250, w: 25, h: 180 }
        ],
        enemies: [
            { x: 220, y: 80, min: 200, max: 420, speed: 2 },
            { x: 480, y: 350, min: 450, max: 680, speed: 2 }
        ]
    },
    {
        name: "Reactor Zone",
        crystals: [
            { x: 100, y: 420 },
            { x: 250, y: 80 },
            { x: 420, y: 400 },
            { x: 600, y: 100 },
            { x: 680, y: 350 }
        ],
        walls: [
            { x: 180, y: 150, w: 25, h: 250 },
            { x: 320, y: 0, w: 25, h: 200 },
            { x: 450, y: 200, w: 180, h: 25 },
            { x: 650, y: 250, w: 25, h: 130 }
        ],
        enemies: [
            { x: 250, y: 110, min: 220, max: 400, speed: 2 },
            { x: 430, y: 350, min: 380, max: 560, speed: 2.2 },
            { x: 600, y: 100, min: 580, max: 720, speed: 2 }
        ]
    },
    {
        name: "Security Core",
        crystals: [
            { x: 100, y: 420 },
            { x: 250, y: 80 },
            { x: 400, y: 400 },
            { x: 550, y: 100 },
            { x: 650, y: 350 },
            { x: 720, y: 250 }
        ],
        walls: [
            { x: 150, y: 100, w: 25, h: 250 },
            { x: 280, y: 180, w: 180, h: 25 },
            { x: 480, y: 0, w: 25, h: 170 },
            { x: 600, y: 250, w: 25, h: 200 }
        ],
        enemies: [
            { x: 200, y: 80, min: 190, max: 350, speed: 2.5 },
            { x: 400, y: 350, min: 350, max: 520, speed: 2.5 },
            { x: 550, y: 100, min: 520, max: 700, speed: 2.5 },
            { x: 650, y: 400, min: 620, max: 750, speed: 2 }
        ]
    },
    {
        name: "Obsidian Core",
        crystals: [
            { x: 100, y: 420 },
            { x: 230, y: 80 },
            { x: 350, y: 400 },
            { x: 480, y: 100 },
            { x: 570, y: 400 },
            { x: 650, y: 100 },
            { x: 700, y: 280 },
            { x: 400, y: 250 }
        ],
        walls: [
            { x: 140, y: 120, w: 25, h: 280 },
            { x: 260, y: 180, w: 150, h: 25 },
            { x: 450, y: 0, w: 25, h: 170 },
            { x: 520, y: 250, w: 150, h: 25 },
            { x: 680, y: 300, w: 25, h: 100 }
        ],
        enemies: [
            { x: 200, y: 80, min: 180, max: 330, speed: 2.7 },
            { x: 350, y: 350, min: 300, max: 470, speed: 2.8 },
            { x: 500, y: 100, min: 490, max: 700, speed: 2.8 },
            { x: 600, y: 400, min: 570, max: 750, speed: 3 },
            { x: 700, y: 180, min: 650, max: 750, speed: 2.5 }
        ]
    }
];

let crystals = [];
let walls = [];
let enemies = [];

// LOAD LEVEL

function loadLevel() {
    const data = levels[levelIndex];

    player.x = 35;
    player.y = 35;

    health = 100;
    terminalUnlocked = false;
    damageCooldown = 0;

    crystals = data.crystals.map(item => ({
        x: item.x,
        y: item.y,
        collected: false
    }));

    walls = data.walls.map(item => ({ ...item }));

    enemies = data.enemies.map(item => ({
        ...item,
        direction: 1,
        size: 24
    }));

    levelDisplay.textContent = levelIndex + 1;
    scoreDisplay.textContent = score;
    healthDisplay.textContent = health;

    showMessage(data.name);
}

function showMessage(text) {
    message = text;
    messageTimer = 120;
}

// COLLISION DETECTION

function isColliding(x, y, size, object) {
    return (
        x < object.x + (object.w || object.size) &&
        x + size > object.x &&
        y < object.y + (object.h || object.size) &&
        y + size > object.y
    );
}

// PLAYER MOVEMENT

function movePlayer(dx, dy) {
    const nextX = player.x + dx;
    const nextY = player.y + dy;

    if (
        nextX >= 0 &&
        nextX + player.size <= canvas.width &&
        !walls.some(wall =>
            isColliding(nextX, player.y, player.size, wall)
        )
    ) {
        player.x = nextX;
    }

    if (
        nextY >= 0 &&
        nextY + player.size <= canvas.height &&
        !walls.some(wall =>
            isColliding(player.x, nextY, player.size, wall)
        )
    ) {
        player.y = nextY;
    }
}

document.addEventListener("keydown", event => {
    const key = event.key.toLowerCase();

    if (
        ["arrowup", "arrowdown", "arrowleft", "arrowright", " "]
        .includes(key)
    ) {
        event.preventDefault();
    }

    keys[key] = true;

    if (key === "e" && !event.repeat) {
        activateTerminal();
    }
});

document.addEventListener("keyup", event => {
    keys[event.key.toLowerCase()] = false;
});

// TERMINAL SYSTEM

function activateTerminal() {
    if (gameOver || gameWon || terminalUnlocked) return;

    const distance = Math.hypot(
        player.x + player.size / 2 - (terminal.x + terminal.size / 2),
        player.y + player.size / 2 - (terminal.y + terminal.size / 2)
    );

    if (distance > 65) {
        showMessage("Move closer to the terminal!");
        return;
    }

    const remaining = crystals.filter(item => !item.collected).length;

    if (remaining > 0) {
        showMessage("Collect all crystals first!");
        return;
    }

    terminalUnlocked = true;
    showMessage("EXIT PORTAL UNLOCKED!");
}

// COLLECT CRYSTALS

function collectCrystals() {
    crystals.forEach(crystal => {
        if (crystal.collected) return;

        const distance = Math.hypot(
            player.x + player.size / 2 - crystal.x,
            player.y + player.size / 2 - crystal.y
        );

        if (distance < 25) {
            crystal.collected = true;
            score++;
            scoreDisplay.textContent = score;
            showMessage("Energy Crystal Collected!");
        }
    });
}

// ENEMY MOVEMENT AND DAMAGE

function updateEnemies() {
    if (damageCooldown > 0) {
        damageCooldown--;
    }

    enemies.forEach(enemy => {
        enemy.x += enemy.speed * enemy.direction;

        if (enemy.x >= enemy.max || enemy.x <= enemy.min) {
            enemy.direction *= -1;
        }

        if (isColliding(
            player.x,
            player.y,
            player.size,
            enemy
        ) && damageCooldown === 0) {
            health = Math.max(0, health - 10);
            healthDisplay.textContent = health;
            damageCooldown = 60;

            showMessage("Warning! Enemy Attack!");

            if (health <= 0) {
                gameOver = true;
                showMessage("MISSION FAILED");
            }
        }
    });
}

// EXIT AND LEVEL PROGRESSION

function checkExit() {
    if (!terminalUnlocked || gameOver || gameWon) return;

    if (isColliding(player.x, player.y, player.size, exit)) {
        if (levelIndex < levels.length - 1) {
            levelIndex++;
            loadLevel();
        } else {
            gameWon = true;
            showMessage("ALL LEVELS COMPLETED!");
        }
    }
}

// DRAW BACKGROUND

function drawBackground() {
    ctx.fillStyle = "#111827";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = "#263449";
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

// DRAW WALLS

function drawWalls() {
    walls.forEach(wall => {
        ctx.fillStyle = "#475569";
        ctx.fillRect(wall.x, wall.y, wall.w, wall.h);

        ctx.strokeStyle = "#94a3b8";
        ctx.strokeRect(wall.x, wall.y, wall.w, wall.h);
    });
}

// DRAW PLAYER

function drawPlayer() {
    ctx.fillStyle = "#a78bfa";
    ctx.shadowColor = "#8b5cf6";
    ctx.shadowBlur = 15;

    ctx.fillRect(
        player.x,
        player.y,
        player.size,
        player.size
    );

    ctx.shadowBlur = 0;
}

// DRAW CRYSTALS

function drawCrystals() {
    crystals.forEach(crystal => {
        if (crystal.collected) return;

        ctx.fillStyle = "#22d3ee";
        ctx.shadowColor = "#22d3ee";
        ctx.shadowBlur = 15;

        ctx.beginPath();
        ctx.arc(crystal.x, crystal.y, 9, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowBlur = 0;
    });
}

// DRAW ENEMIES

function drawEnemies() {
    enemies.forEach(enemy => {
        ctx.fillStyle = "#ef4444";
        ctx.shadowColor = "#ef4444";
        ctx.shadowBlur = 12;

        ctx.fillRect(
            enemy.x,
            enemy.y,
            enemy.size,
            enemy.size
        );

        ctx.shadowBlur = 0;
    });
}

// DRAW TERMINAL AND EXIT

function drawTerminal() {
    ctx.fillStyle = terminalUnlocked ? "#22c55e" : "#f59e0b";
    ctx.fillRect(terminal.x, terminal.y, terminal.size, terminal.size);

    ctx.fillStyle = "#ffffff";
    ctx.font = "12px Arial";
    ctx.fillText("T", terminal.x + 10, terminal.y + 20);
}

function drawExit() {
    ctx.fillStyle = terminalUnlocked ? "#22c55e" : "#64748b";
    ctx.shadowColor = terminalUnlocked ? "#22c55e" : "#64748b";
    ctx.shadowBlur = 15;

    ctx.beginPath();
    ctx.arc(
        exit.x + exit.size / 2,
        exit.y + exit.size / 2,
        exit.size / 2,
        0,
        Math.PI * 2
    );
    ctx.fill();

    ctx.shadowBlur = 0;
}

// MESSAGE DISPLAY

function drawMessage() {
    if (messageTimer > 0) {
        ctx.fillStyle = "rgba(0,0,0,0.75)";
        ctx.fillRect(190, 12, 420, 35);

        ctx.fillStyle = "#ffffff";
        ctx.font = "16px Arial";
        ctx.textAlign = "center";
        ctx.fillText(message, 400, 35);
        ctx.textAlign = "left";

        messageTimer--;
    }
}

// VICTORY AND GAME OVER SCREEN

function drawEndScreen(title, subtitle, color) {
    ctx.fillStyle = "rgba(0,0,0,0.85)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.textAlign = "center";

    ctx.fillStyle = color;
    ctx.font = "bold 38px Arial";
    ctx.fillText(title, 400, 220);

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "18px Arial";
    ctx.fillText(subtitle, 400, 265);

    ctx.font = "15px Arial";
    ctx.fillText("Click RESTART GAME to play again", 400, 310);

    ctx.textAlign = "left";
}

// MAIN GAME LOOP

function gameLoop() {
    drawBackground();

    if (!gameOver && !gameWon) {
        let dx = 0;
        let dy = 0;

        if (keys["arrowup"] || keys["w"]) dy -= player.speed;
        if (keys["arrowdown"] || keys["s"]) dy += player.speed;
        if (keys["arrowleft"] || keys["a"]) dx -= player.speed;
        if (keys["arrowright"] || keys["d"]) dx += player.speed;

        // Normalize diagonal movement
        if (dx !== 0 && dy !== 0) {
            dx *= 0.707;
            dy *= 0.707;
        }

        movePlayer(dx, dy);

        collectCrystals();
        updateEnemies();
        checkExit();
    }

    drawWalls();
    drawCrystals();
    drawEnemies();
    drawTerminal();
    drawExit();
    drawPlayer();
    drawMessage();

    if (gameOver) {
        drawEndScreen(
            "GAME OVER",
            "The laboratory defeated you!",
            "#ef4444"
        );
    }

    if (gameWon) {
        drawEndScreen(
            "MISSION COMPLETE!",
            "You escaped all five levels!",
            "#22c55e"
        );
    }

    requestAnimationFrame(gameLoop);
}

// RESTART GAME

function restartGame() {
    levelIndex = 0;
    score = 0;
    health = 100;

    gameOver = false;
    gameWon = false;
    terminalUnlocked = false;
    messageTimer = 0;

    loadLevel();
}

// START GAME

loadLevel();
gameLoop();
