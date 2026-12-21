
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

