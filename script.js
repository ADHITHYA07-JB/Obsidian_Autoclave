const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const Game = {
    systems: [],
    keys: {},
    state: {
        health: 3,
        cores: 0,
        over: false,
        won: false,
        message: "Welcome to Obsidian Autoclave"
    },

    addSystem(system) {
        this.systems.push(system);
    },

    setMessage(message) {
        this.state.message = message;
        const element = document.getElementById("message");
        if (element) element.textContent = message;
    }
};

document.addEventListener("keydown", event => {
    Game.keys[event.key.toLowerCase()] = true;

    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(event.key)) {
        event.preventDefault();
    }

    if (event.key.toLowerCase() === "r" && Game.restart) {
        Game.restart();
    }
});

document.addEventListener("keyup", event => {
    Game.keys[event.key.toLowerCase()] = false;
});

function gameLoop() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    Game.systems.forEach(system => {
        if (system.draw) system.draw();
    });

    if (!Game.state.over && !Game.state.won) {
        Game.systems.forEach(system => {
            if (system.update) system.update();
        });
    }

    requestAnimationFrame(gameLoop);
}

gameLoop();
