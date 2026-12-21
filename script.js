
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const keys = {};

const drawFunctions = [];
const updateFunctions = [];
const resetFunctions = [];

function addDraw(fn) {
    drawFunctions.push(fn);
}

function addUpdate(fn) {
    updateFunctions.push(fn);
}

function gameLoop() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = "#111827";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    drawFunctions.forEach(fn => fn());
    updateFunctions.forEach(fn => fn());

    requestAnimationFrame(gameLoop);
}

gameLoop();


const player = {
    x: 80,
    y: 80,
    size: 25,
    speed: 3,
    color: "#a78bfa"
};

addDraw(() => {
    ctx.fillStyle = player.color;
    ctx.fillRect(
        player.x,
        player.y,
        player.size,
        player.size
    );
});


document.addEventListener("keydown", event => {
    keys[event.key.toLowerCase()] = true;
});

document.addEventListener("keyup", event => {
    keys[event.key.toLowerCase()] = false;
});

addUpdate(() => {
    if (keys["arrowup"] || keys["w"]) player.y -= player.speed;
    if (keys["arrowdown"] || keys["s"]) player.y += player.speed;
    if (keys["arrowleft"] || keys["a"]) player.x -= player.speed;
    if (keys["arrowright"] || keys["d"]) player.x += player.speed;

    player.x = Math.max(0, Math.min(canvas.width - player.size, player.x));
    player.y = Math.max(0, Math.min(canvas.height - player.size, player.y));
});


addDraw(() => {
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
});


const walls = [
    { x: 180, y: 100, w: 30, h: 200 },
    { x: 350, y: 0, w: 30, h: 170 },
    { x: 500, y: 250, w: 180, h: 30 },
    { x: 650, y: 70, w: 30, h: 100 }
];

addDraw(() => {
    ctx.fillStyle = "#334155";

    walls.forEach(wall => {
        ctx.fillRect(wall.x, wall.y, wall.w, wall.h);
    });
});


const obstacles = [
    { x: 260, y: 350, size: 35 },
    { x: 430, y: 100, size: 30 },
    { x: 570, y: 400, size: 40 }
];

addDraw(() => {
    obstacles.forEach(obstacle => {
        ctx.fillStyle = "#b45309";
        ctx.fillRect(
            obstacle.x,
            obstacle.y,
            obstacle.size,
            obstacle.size
        );
    });
});


const crystals = [
    { x: 120, y: 400, collected: false },
    { x: 400, y: 350, collected: false },
    { x: 720, y: 200, collected: false }
];

addDraw(() => {
    crystals.forEach(crystal => {
        if (!crystal.collected) {
            ctx.fillStyle = "#22d3ee";
            ctx.beginPath();
            ctx.arc(crystal.x, crystal.y, 9, 0, Math.PI * 2);
            ctx.fill();
        }
    });
});

let score = 0;

addUpdate(() => {
    crystals.forEach(crystal => {
        if (crystal.collected) return;

        const dx = player.x + player.size / 2 - crystal.x;
        const dy = player.y + player.size / 2 - crystal.y;

        if (Math.hypot(dx, dy) < 22) {
            crystal.collected = true;
            score++;
            document.getElementById("score").textContent = score;
        }
    });
});

const enemies = [
    { x: 300, y: 200, size: 25, direction: 1 },
    { x: 600, y: 350, size: 25, direction: -1 }
];

addDraw(() => {
    enemies.forEach(enemy => {
        ctx.fillStyle = "#ef4444";
        ctx.fillRect(enemy.x, enemy.y, enemy.size, enemy.size);
    });
});

addUpdate(() => {
    enemies.forEach(enemy => {
        enemy.x += enemy.direction * 2;

        if (enemy.x > 750 || enemy.x < 250) {
            enemy.direction *= -1;
        }
    });
});

let health = 100;
let damageCooldown = 0;

addUpdate(() => {
    if (damageCooldown > 0) {
        damageCooldown--;
    }

    enemies.forEach(enemy => {
        const touching =
            player.x < enemy.x + enemy.size &&
            player.x + player.size > enemy.x &&
            player.y < enemy.y + enemy.size &&
            player.y + player.size > enemy.y;

        if (touching && damageCooldown === 0) {
            health = Math.max(0, health - 10);
            damageCooldown = 60;

            document.getElementById("health").textContent = health;
        }
    });
});

const terminal = {
    x: 740,
    y: 430,
    size: 30,
    unlocked: false
};

addDraw(() => {
    ctx.fillStyle = terminal.unlocked ? "#22c55e" : "#f59e0b";
    ctx.fillRect(terminal.x, terminal.y, terminal.size, terminal.size);
});

document.addEventListener("keydown", event => {
    if (event.key.toLowerCase() !== "e") return;

    const distance = Math.hypot(
        player.x - terminal.x,
        player.y - terminal.y
    );

    if (distance < 55 && score === 3) {
        terminal.unlocked = true;
    }
});

let won = false;

addUpdate(() => {
    if (
        terminal.unlocked &&
        player.x + player.size > terminal.x &&
        player.y + player.size > terminal.y
    ) {
        won = true;
    }
});

addDraw(() => {
    if (won) {
        ctx.fillStyle = "rgba(0,0,0,0.8)";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.fillStyle = "#22c55e";
        ctx.font = "bold 36px Arial";
        ctx.fillText("MISSION COMPLETE!", 210, 240);
    }
});

let gameOver = false;

addUpdate(() => {
    if (health <= 0) {
        gameOver = true;
    }
});

addDraw(() => {
    if (gameOver) {
        ctx.fillStyle = "rgba(0,0,0,0.85)";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.fillStyle = "#ef4444";
        ctx.font = "bold 38px Arial";
        ctx.fillText("GAME OVER", 285, 240);
    }
});

const audioContext = new (
    window.AudioContext || window.webkitAudioContext
)();

function playSound(frequency = 500) {
    if (audioContext.state === "suspended") {
        audioContext.resume();
    }

    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.frequency.value = frequency;
    oscillator.connect(gain);
    gain.connect(audioContext.destination);

    gain.gain.setValueAtTime(0.15, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(
        0.001,
        audioContext.currentTime + 0.2
    );

    oscillator.start();
    oscillator.stop(audioContext.currentTime + 0.2);
}
