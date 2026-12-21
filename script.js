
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
