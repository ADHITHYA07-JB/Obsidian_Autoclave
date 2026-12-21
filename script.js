const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const healthText = document.getElementById("health");
const coresText = document.getElementById("cores");
const message = document.getElementById("message");
const restartBtn = document.getElementById("restartBtn");

const keys = {};

let health;
let collected;
let gameOver;
let won;
let player;
let crystals;
let enemies;
let damageCooldown;

const terminal = {
    x: 710,
    y: 420,
    size: 35
};

// Player setup
function createPlayer() {
    return {
        x: 70,
        y: 70,
        size: 25,
        speed: 3.5
    };
}

// Game initialization
function initGame() {

    health = 3;
    collected = 0;
    gameOver = false;
    won = false;
    damageCooldown = 0;

    player = createPlayer();

    crystals = [
        { x: 200, y: 120, collected: false },
        { x: 430, y: 300, collected: false },
        { x: 650, y: 100, collected: false }
    ];

    enemies = [
        { x: 300, y: 200, dx: 1.5, dy: 0 },
        { x: 550, y: 380, dx: 0, dy: 1.5 }
    ];

    healthText.textContent = health;
    coresText.textContent = collected;

    message.textContent = "Find the 3 Obsidian Cores!";
}

// Keyboard controls
document.addEventListener("keydown", function(event) {

    keys[event.key.toLowerCase()] = true;

    if (event.key.toLowerCase() === "r") {
        initGame();
    }

    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(event.key)) {
        event.preventDefault();
    }

    if (event.key.toLowerCase() === "e") {
        activateTerminal();
    }
});

document.addEventListener("keyup", function(event) {
    keys[event.key.toLowerCase()] = false;
});

// Player movement
function movePlayer() {

    if (keys["w"] || keys["arrowup"]) {
        player.y -= player.speed;
    }

    if (keys["s"] || keys["arrowdown"]) {
        player.y += player.speed;
    }

    if (keys["a"] || keys["arrowleft"]) {
        player.x -= player.speed;
    }

    if (keys["d"] || keys["arrowright"]) {
        player.x += player.speed;
    }

    // Keep player inside the canvas
    player.x = Math.max(12, Math.min(canvas.width - 12, player.x));
    player.y = Math.max(12, Math.min(canvas.height - 12, player.y));
}

// Draw laboratory floor
function drawBackground() {

    ctx.fillStyle = "#11101b";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = "#282039";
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

// Draw player
function drawPlayer() {

    ctx.shadowBlur = 15;
    ctx.shadowColor = "#00e5ff";

    ctx.fillStyle = "#00d9ff";
    ctx.fillRect(
        player.x - 12,
        player.y - 12,
        player.size,
        player.size
    );

    ctx.shadowBlur = 0;
}

// Draw crystals
function drawCrystals() {

    crystals.forEach(crystal => {

        if (!crystal.collected) {

            ctx.shadowBlur = 20;
            ctx.shadowColor = "#b000ff";

            ctx.fillStyle = "#c77dff";

            ctx.beginPath();
            ctx.moveTo(crystal.x, crystal.y - 15);
            ctx.lineTo(crystal.x + 12, crystal.y);
            ctx.lineTo(crystal.x, crystal.y + 15);
            ctx.lineTo(crystal.x - 12, crystal.y);
            ctx.closePath();

            ctx.fill();

            ctx.shadowBlur = 0;
        }
    });
}

// Collect crystals
function collectCrystals() {

    crystals.forEach(crystal => {

        if (!crystal.collected) {

            const distance = Math.hypot(
                player.x - crystal.x,
                player.y - crystal.y
            );

            if (distance < 25) {

                crystal.collected = true;
                collected++;

                coresText.textContent = collected;

                message.textContent =
                    "Obsidian Core Collected! " + collected + "/3";
            }
        }
    });
}

// Draw enemies
function drawEnemies() {

    enemies.forEach(enemy => {

        ctx.shadowBlur = 15;
        ctx.shadowColor = "red";

        ctx.fillStyle = "#ff3030";

        ctx.beginPath();
        ctx.arc(enemy.x, enemy.y, 15, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowBlur = 0;
    });
}

// Enemy movement
function moveEnemies() {

    enemies.forEach(enemy => {

        enemy.x += enemy.dx;
        enemy.y += enemy.dy;

        if (enemy.x < 30 || enemy.x > canvas.width - 30) {
            enemy.dx *= -1;
        }

        if (enemy.y < 30 || enemy.y > canvas.height - 30) {
            enemy.dy *= -1;
        }
    });
}

// Enemy collision
function checkEnemyCollision() {

    if (damageCooldown > 0) {
        damageCooldown--;
        return;
    }

    enemies.forEach(enemy => {

        const distance = Math.hypot(
            player.x - enemy.x,
            player.y - enemy.y
        );

        if (distance < 27) {

            health--;
            healthText.textContent = health;
            damageCooldown = 60;

            if (health <= 0) {
                gameOver = true;
                message.textContent = "GAME OVER! Press R to restart.";
            } else {
                message.textContent = "Warning! You were attacked!";
            }
        }
    });
}

// Draw autoclave terminal
function drawTerminal() {

    ctx.shadowBlur = 15;
    ctx.shadowColor = "#00ff88";

    ctx.fillStyle = "#00aa66";
    ctx.fillRect(
        terminal.x - 18,
        terminal.y - 18,
        terminal.size,
        terminal.size
    );

    ctx.shadowBlur = 0;

    ctx.fillStyle = "white";
    ctx.font = "12px Arial";
    ctx.fillText("TERMINAL", terminal.x - 35, terminal.y + 35);
}

// Activate autoclave
function activateTerminal() {

    if (gameOver || won) return;

    const distance = Math.hypot(
        player.x - terminal.x,
        player.y - terminal.y
    );

    if (distance < 55) {

        if (collected === 3) {

            won = true;
            message.textContent =
                "MISSION SUCCESS! AUTOCLAVE ACTIVATED!";

        } else {

            message.textContent =
                "Collect all 3 Obsidian Cores first!";
        }

    } else {

        message.textContent = "Move closer to the terminal!";
    }
}

// Main game loop
function gameLoop() {

    drawBackground();
    drawTerminal();
    drawCrystals();
    drawEnemies();
    drawPlayer();

    if (!gameOver && !won) {

        movePlayer();
        moveEnemies();
        collectCrystals();
        checkEnemyCollision();
    }

    requestAnimationFrame(gameLoop);
}

// Restart button
restartBtn.addEventListener("click", initGame);

// Start game
initGame();
gameLoop();