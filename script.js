
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const $ = id => document.getElementById(id);

const W = 900, H = 560;

let state = "menu";
let levelIndex = 0;
let score = 0;
let best = Number(localStorage.getItem("obsidianBest") || 0);
let soundOn = true;
let audio = null;
let time = 0;
let lastTime = 0;
let shake = 0;

const keys = {};
const touchKeys = {};
const particles = [];
const floating = [];

let player;
let crystals = [];
let enemies = [];
let walls = [];
let terminalActive = false;
let terminalPulse = 0;

const terminal = { x: 790, y: 80 };
const exit = { x: 835, y: 485 };

const levels = [
  {name:"THE FORGOTTEN LAB", cores:3, enemies:1, color:"#00eaff",
   walls:[[220,100,30,160],[450,280,30,170],[620,100,30,140]]},
  {name:"TOXIC CORRIDOR", cores:4, enemies:2, color:"#8dff73",
   walls:[[180,80,30,230],[350,250,30,220],[570,80,30,230],[740,250,30,190]]},
  {name:"REACTOR ZONE", cores:5, enemies:3, color:"#ffb347",
   walls:[[230,120,120,25],[480,120,120,25],[230,380,120,25],[480,380,120,25],[420,240,50,80]]},
  {name:"SECURITY CORE", cores:6, enemies:3, color:"#c58aff",
   walls:[[170,100,30,300],[350,80,30,170],[520,310,30,180],[710,100,30,300],[350,410,200,25]]},
  {name:"THE OBSIDIAN CORE", cores:8, enemies:4, color:"#ff567c",
   walls:[[170,130,100,25],[350,130,100,25],[530,130,100,25],[170,390,100,25],[350,390,100,25],[530,390,100,25],[430,230,40,100]]}
];

function tone(freq=440,duration=.1,type="sine") {
  if (!soundOn) return;
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === "suspended") audio.resume();
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(.06,audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime+duration);
  } catch(e) {}
}

function clearInputs() {
  Object.keys(keys).forEach(k => keys[k]=false);
  Object.keys(touchKeys).forEach(k => touchKeys[k]=false);
  document.querySelectorAll(".active").forEach(b=>b.classList.remove("active"));
}

function down(key) {
  return !!(keys[key] || touchKeys[key]);
}

// Keyboard controls
window.addEventListener("keydown", e => {
  const k = e.key.toLowerCase();

  if (["arrowup","arrowdown","arrowleft","arrowright"," "].includes(k)) {
    e.preventDefault();
  }

  if (!keys[k]) {
    if (k===" " && state==="playing") dash();
    if (k==="f" && state==="playing") interact();
    if (k==="p") togglePause();
  }

  keys[k]=true;
});

window.addEventListener("keyup", e => {
  keys[e.key.toLowerCase()]=false;
});

window.addEventListener("blur", clearInputs);

// Mobile D-pad: hold to move
document.querySelectorAll(".direction[data-key]").forEach(btn => {
  const key=btn.dataset.key;

  btn.addEventListener("pointerdown",e=>{
    e.preventDefault();
    btn.setPointerCapture(e.pointerId);
    touchKeys[key]=true;
    btn.classList.add("active");
  });

  function release(e) {
    if(e) e.preventDefault();
    touchKeys[key]=false;
    btn.classList.remove("active");
  }

  btn.addEventListener("pointerup",release);
  btn.addEventListener("pointercancel",release);
  btn.addEventListener("lostpointercapture",release);
});

// Mobile action buttons
document.querySelectorAll(".touch-action[data-action]").forEach(btn=>{
  const action=btn.dataset.action;

  btn.addEventListener("pointerdown",e=>{
    e.preventDefault();
    btn.setPointerCapture(e.pointerId);
    btn.classList.add("active");

    if(state!=="playing") return;

    if(action==="dash") dash();
    if(action==="interact") interact();
  });

  function release(e) {
    if(e) e.preventDefault();
    btn.classList.remove("active");
  }

  btn.addEventListener("pointerup",release);
  btn.addEventListener("pointercancel",release);
  btn.addEventListener("lostpointercapture",release);
});

// Player and level setup
function newPlayer() {
  return {
    x:70,y:70,r:13,
    speed:205,
    health:100,
    energy:100,
    dashTime:0,
    dashCooldown:0,
    invincible:0,
    dirX:1,
    dirY:0
  };
}

function loadLevel() {
  const level=levels[levelIndex];

  player=newPlayer();
  terminalActive=false;
  terminalPulse=0;

  walls=level.walls.map(w=>({
    x:w[0],y:w[1],w:w[2],h:w[3]
  }));

  const positions=[
    [160,160],[360,90],[550,200],[760,260],
    [140,430],[360,470],[600,450],[770,400]
  ];

  crystals=positions.slice(0,level.cores).map(p=>({
    x:p[0],y:p[1],collected:false,
    phase:Math.random()*6
  }));

  const enemyPositions=[
    [450,180],[280,450],[680,330],[490,480]
  ];

  enemies=enemyPositions.slice(0,level.enemies).map(p=>({
    x:p[0],y:p[1],r:14,
    speed:55+levelIndex*9,
    stunned:0
  }));

  updateHUD();
  updateMission();
}

function showOverlay(title,message,button,symbol="◈",hint="") {
  $("overlayTitle").textContent=title;
  $("overlayText").textContent=message;
  $("mainBtn").textContent=button;
  $("overlaySymbol").textContent=symbol;
  $("overlayHint").textContent=hint;
  $("overlay").classList.remove("hidden");
}

function hideOverlay() {
  $("overlay").classList.add("hidden");
}

function startGame() {
  score=0;
  levelIndex=0;
  time=0;
  loadLevel();
  state="playing";
  clearInputs();
  hideOverlay();
  updateHUD();
  tone(500,.2);
}

$("mainBtn").addEventListener("click",()=>{
  if(["menu","gameover","victory"].includes(state)) {
    startGame();
    return;
  }

  if(state==="paused") {
    state="playing";
    clearInputs();
    hideOverlay();
    return;
  }

  if(state==="levelcomplete") {
    if(levelIndex===levels.length-1) {
      state="victory";
      saveBest();
      showOverlay(
        "MISSION ACCOMPLISHED",
        "All five sectors cleared. The Obsidian Autoclave has been secured!",
        "PLAY AGAIN","✦","FINAL SCORE: "+score
      );
    } else {
      levelIndex++;
      loadLevel();
      state="playing";
      clearInputs();
      hideOverlay();
      tone(700,.25);
    }
  }
});

function togglePause() {
  if(state==="playing") {
    state="paused";
    clearInputs();
    showOverlay("MISSION PAUSED",
      "Your progress is safe. Resume when you are ready.",
      "RESUME MISSION","Ⅱ","PRESS P TO RESUME");
  } else if(state==="paused") {
    state="playing";
    clearInputs();
    hideOverlay();
  }
}

$("pauseBtn").addEventListener("click",togglePause);
$("mobilePause").addEventListener("click",togglePause);

$("soundBtn").addEventListener("click",()=>{
  soundOn=!soundOn;
  $("soundBtn").textContent=soundOn?"♫ SOUND ON":"♫ SOUND OFF";
  if(soundOn) tone(600,.12);
});

$("restartBtn").addEventListener("click",()=>{
  if(state==="menu") {
    startGame();
    return;
  }
  loadLevel();
  state="playing";
  clearInputs();
  hideOverlay();
});

// Collision
function circleRect(x,y,r,wall) {
  const cx=Math.max(wall.x,Math.min(x,wall.x+wall.w));
  const cy=Math.max(wall.y,Math.min(y,wall.y+wall.h));
  return Math.hypot(x-cx,y-cy)<r;
}

function canMove(x,y,r=player.r) {
  if(x<r || x>W-r || y<r || y>H-r) return false;
  return !walls.some(w=>circleRect(x,y,r,w));
}

function movePlayer(dx,dy,dt) {
  const speed=player.speed*(player.dashTime>0?2.8:1);
  const nx=player.x+dx*speed*dt;
  const ny=player.y+dy*speed*dt;

  if(canMove(nx,player.y)) player.x=nx;
  if(canMove(player.x,ny)) player.y=ny;
}

function dash() {
  if(state!=="playing" || player.energy<25 || player.dashCooldown>0) return;

  let dx=0,dy=0;

  if(down("w")||down("arrowup")) dy--;
  if(down("s")||down("arrowdown")) dy++;
  if(down("a")||down("arrowleft")) dx--;
  if(down("d")||down("arrowright")) dx++;

  if(dx===0 && dy===0) {
    dx=player.dirX;
    dy=player.dirY;
  }

  const len=Math.hypot(dx,dy)||1;
  player.dirX=dx/len;
  player.dirY=dy/len;
  player.dashTime=.2;
  player.dashCooldown=.65;
  player.energy-=25;
  player.invincible=.25;

  burst(player.x,player.y,"#00eaff",13);
  tone(240,.12,"sawtooth");
}

function interact() {
  if(state!=="playing") return;

  if(Math.hypot(player.x-terminal.x,player.y-terminal.y)>58) {
    return;
  }

  const count=crystals.filter(c=>c.collected).length;

  if(count<crystals.length) {
    textFloat(terminal.x,terminal.y-35,"CORES REQUIRED","#ffd166");
    tone(180,.12);
    return;
  }

  if(!terminalActive) {
    terminalActive=true;
    score+=250;
    burst(terminal.x,terminal.y,"#5cffb0",25);
    tone(800,.3);
    updateMission();
    updateHUD();
  }
}

function collectCores() {
  crystals.forEach(c=>{
    if(c.collected) return;

    if(Math.hypot(player.x-c.x,player.y-c.y)<25) {
      c.collected=true;
      score+=100;
      burst(c.x,c.y,"#00eaff",14);
      textFloat(c.x,c.y-20,"+100","#00eaff");
      tone(650,.12);
      updateHUD();
      updateMission();
    }
  });
}

// Enemy AI
function updateEnemies(dt) {
  enemies.forEach(enemy=>{
    if(enemy.stunned>0) {
      enemy.stunned-=dt;
      return;
    }

    const dx=player.x-enemy.x;
    const dy=player.y-enemy.y;
    const dist=Math.hypot(dx,dy)||1;

    if(dist<300) {
      const nx=enemy.x+(dx/dist)*enemy.speed*dt;
      const ny=enemy.y+(dy/dist)*enemy.speed*dt;

      if(!walls.some(w=>circleRect(nx,ny,enemy.r,w))) {
        enemy.x=nx;
        enemy.y=ny;
      } else {
        if(!walls.some(w=>circleRect(nx,enemy.y,enemy.r,w))) enemy.x=nx;
        if(!walls.some(w=>circleRect(enemy.x,ny,enemy.r,w))) enemy.y=ny;
      }
    }

    if(dist<player.r+enemy.r && player.invincible<=0) {
      player.health-=12;
      player.invincible=.9;
      shake=9;
      burst(player.x,player.y,"#ff526b",12);
      tone(110,.2,"sawtooth");
      updateHUD();

      if(player.health<=0) gameOver();
    }
  });
}

function checkExit() {
  if(!terminalActive) return;

  if(Math.hypot(player.x-exit.x,player.y-exit.y)<34) {
    state="levelcomplete";
    clearInputs();
    score+=500;
    saveBest();
    updateHUD();

    showOverlay(
      "SECTOR COMPLETED!",
      levels[levelIndex].name+" cleared successfully. All energy cores recovered.",
      levelIndex===4?"FINISH MISSION":"NEXT SECTOR",
      "✦",
      "SECTOR "+(levelIndex+1)+" / 5  •  +500 BONUS"
    );

    burst(exit.x,exit.y,"#5cffb0",30);
    tone(900,.4);
  }
}

function gameOver() {
  state="gameover";
  clearInputs();
  saveBest();
  showOverlay(
    "CONTAINMENT FAILED",
    "Your integrity reached zero. The facility remains unsecured.",
    "RETRY MISSION","✕","FINAL SCORE: "+score
  );
  tone(100,.5,"sawtooth");
}

function saveBest() {
  if(score>best) {
    best=score;
    localStorage.setItem("obsidianBest",best);
  }
}

// Effects
function burst(x,y,color,n=10) {
  for(let i=0;i<n;i++) {
    const a=Math.random()*Math.PI*2;
    const speed=35+Math.random()*150;
    particles.push({
      x,y,
      vx:Math.cos(a)*speed,
      vy:Math.sin(a)*speed,
      life:.5+Math.random()*.4,
      color,
      size:2+Math.random()*3
    });
  }
}

function textFloat(x,y,text,color) {
  floating.push({x,y,text,color,life:.9});
}

function updateEffects(dt) {
  particles.forEach(p=>{
    p.x+=p.vx*dt;
    p.y+=p.vy*dt;
    p.life-=dt;
  });

  for(let i=particles.length-1;i>=0;i--) {
    if(particles[i].life<=0) particles.splice(i,1);
  }

  floating.forEach(t=>{
    t.y-=30*dt;
    t.life-=dt;
  });

  for(let i=floating.length-1;i>=0;i--) {
    if(floating[i].life<=0) floating.splice(i,1);
  }
}

// HUD
function updateHUD() {
  $("levelDisplay").textContent=
    String(levelIndex+1).padStart(2,"0")+" / 05";

  $("scoreDisplay").textContent=String(score).padStart(6,"0");
  $("bestDisplay").textContent=String(best).padStart(6,"0");

  $("healthDisplay").textContent=Math.max(0,Math.ceil(player.health))+"%";
  $("healthFill").style.width=Math.max(0,player.health)+"%";

  $("energyDisplay").textContent=Math.ceil(player.energy)+"%";
  $("energyFill").style.width=player.energy+"%";

  $("coreCount").textContent=
    "CORES "+crystals.filter(c=>c.collected).length+" / "+crystals.length;

  $("terminalStatus").textContent=
    terminalActive?"TERMINAL ACTIVE":"TERMINAL LOCKED";
}

function updateMission() {
  const count=crystals.filter(c=>c.collected).length;

  if(count<crystals.length) {
    $("missionText").textContent=
      "Collect all energy cores. Remaining: "+(crystals.length-count);
  } else if(!terminalActive) {
    $("missionText").textContent=
      "All cores recovered! Go to the yellow terminal and press F / INTERACT.";
  } else {
    $("missionText").textContent=
      "Terminal activated! Reach the green exit portal.";
  }
}

// Drawing
function glow(color,blur=15) {
  ctx.shadowColor=color;
  ctx.shadowBlur=blur;
}

function noGlow() {
  ctx.shadowBlur=0;
}

function drawBackground() {
  ctx.fillStyle="#080d18";
  ctx.fillRect(0,0,W,H);

  ctx.strokeStyle="rgba(0,234,255,.055)";
  ctx.lineWidth=1;

  for(let x=0;x<=W;x+=40) {
    ctx.beginPath();
    ctx.moveTo(x,0);
    ctx.lineTo(x,H);
    ctx.stroke();
  }

  for(let y=0;y<=H;y+=40) {
    ctx.beginPath();
    ctx.moveTo(0,y);
    ctx.lineTo(W,y);
    ctx.stroke();
  }

  ctx.strokeStyle="rgba(0,234,255,.35)";
  ctx.lineWidth=3;
  ctx.strokeRect(5,5,W-10,H-10);
}

function drawWalls() {
  walls.forEach(w=>{
    ctx.fillStyle="#131d2b";
    ctx.fillRect(w.x,w.y,w.w,w.h);
    ctx.strokeStyle="rgba(0,234,255,.5)";
    ctx.lineWidth=2;
    ctx.strokeRect(w.x,w.y,w.w,w.h);
    ctx.fillStyle="rgba(0,234,255,.12)";
    ctx.fillRect(w.x+5,w.y+5,w.w-10,w.h-10);
  });
}

function drawCrystals() {
  crystals.forEach(c=>{
    if(c.collected) return;

    const pulse=Math.sin(time*4)*3;
    ctx.save();
    ctx.translate(c.x,c.y);
    ctx.rotate(Math.PI/4);
    glow("#00eaff",17);
    ctx.fillStyle="#00eaff";
    ctx.fillRect(-8-pulse*.2,-8-pulse*.2,16+pulse*.4,16+pulse*.4);
    ctx.fillStyle="#fff";
    ctx.fillRect(-3,-3,6,6);
    noGlow();
    ctx.restore();
  });
}

function drawTerminal() {
  const color=terminalActive?"#5cffb0":"#ffd166";
  const pulse=Math.sin(terminalPulse*4)*4;

  ctx.save();
  ctx.translate(terminal.x,terminal.y);
  glow(color,20);
  ctx.strokeStyle=color;
  ctx.lineWidth=3;
  ctx.beginPath();
  ctx.arc(0,0,23+pulse,0,Math.PI*2);
  ctx.stroke();

  ctx.fillStyle=terminalActive?"#1c6044":"#66502b";
  ctx.beginPath();
  ctx.arc(0,0,15,0,Math.PI*2);
  ctx.fill();

  ctx.fillStyle=color;
  ctx.font="bold 17px Orbitron";
  ctx.textAlign="center";
  ctx.textBaseline="middle";
  ctx.fillText(terminalActive?"✓":"F",0,1);
  noGlow();

  ctx.fillStyle=color;
  ctx.font="10px Orbitron";
  ctx.fillText("TERMINAL",0,43);
  ctx.restore();
}

function drawExit() {
  const color=terminalActive?"#5cffb0":"#465469";

  ctx.save();
  ctx.translate(exit.x,exit.y);
  ctx.rotate(time*.5);
  glow(color,terminalActive?20:4);
  ctx.strokeStyle=color;
  ctx.lineWidth=4;

  for(let i=0;i<2;i++) {
    ctx.beginPath();
    ctx.arc(0,0,24-i*9,0,Math.PI*2);
    ctx.stroke();
  }

  noGlow();
  ctx.restore();

  ctx.fillStyle=color;
  ctx.font="10px Orbitron";
  ctx.textAlign="center";
  ctx.fillText("EXIT",exit.x,exit.y+43);
}

function drawEnemies() {
  enemies.forEach(e=>{
    ctx.save();
    ctx.translate(e.x,e.y);
    glow("#ff526b",16);
    ctx.fillStyle="#a82b49";
    ctx.beginPath();
    ctx.arc(0,0,e.r,0,Math.PI*2);
    ctx.fill();
    ctx.strokeStyle="#ff526b";
    ctx.stroke();

    ctx.fillStyle="#fff";
    ctx.fillRect(-7,-3,5,4);
    ctx.fillRect(3,-3,5,4);
    noGlow();
    ctx.restore();
  });
}

function drawPlayer() {
  if(player.invincible>0 && Math.floor(time*16)%2===0) return;

  ctx.save();
  ctx.translate(player.x,player.y);
  glow("#00eaff",20);
  ctx.fillStyle="#00a9d0";
  ctx.beginPath();
  ctx.arc(0,0,player.r,0,Math.PI*2);
  ctx.fill();

  ctx.strokeStyle="#b9faff";
  ctx.lineWidth=2;
  ctx.stroke();

  ctx.fillStyle="#fff";
  ctx.beginPath();
  ctx.arc(4,-4,4,0,Math.PI*2);
  ctx.fill();

  ctx.strokeStyle="#fff";
  ctx.beginPath();
  ctx.moveTo(0,0);
  ctx.lineTo(player.dirX*18,player.dirY*18);
  ctx.stroke();
  noGlow();
  ctx.restore();
}

function drawEffects() {
  particles.forEach(p=>{
    ctx.globalAlpha=Math.max(0,p.life);
    ctx.fillStyle=p.color;
    glow(p.color,8);
    ctx.beginPath();
    ctx.arc(p.x,p.y,p.size,0,Math.PI*2);
    ctx.fill();
    noGlow();
  });

  ctx.globalAlpha=1;

  floating.forEach(t=>{
    ctx.globalAlpha=Math.max(0,t.life);
    ctx.fillStyle=t.color;
    ctx.font="bold 14px Orbitron";
    ctx.textAlign="center";
    ctx.fillText(t.text,t.x,t.y);
  });

  ctx.globalAlpha=1;
}

function draw() {
  ctx.clearRect(0,0,W,H);
  ctx.save();

  if(shake>.5) {
    ctx.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake);
  }

  drawBackground();

  if(state!=="menu" && player) {
    ctx.fillStyle=levels[levelIndex].color;
    ctx.font="12px Orbitron";
    ctx.textAlign="left";
    ctx.fillText(
      "SECTOR "+String(levelIndex+1).padStart(2,"0")+
      " // "+levels[levelIndex].name,24,30
    );

    drawWalls();
    drawExit();
    drawTerminal();
    drawCrystals();
    drawEnemies();
    drawPlayer();
    drawEffects();
  } else {
    ctx.save();
    ctx.translate(450,280);

    for(let i=0;i<4;i++) {
      ctx.save();
      ctx.rotate(time*(i%2===0?.3:-.3)+i);
      ctx.strokeStyle=`rgba(0,234,255,${.4-i*.07})`;
      ctx.lineWidth=2;
      ctx.strokeRect(-35-i*17,-35-i*17,70+i*34,70+i*34);
      ctx.restore();
    }

    ctx.restore();
  }

  ctx.restore();
}

// Main game update
function update(dt) {
  if(state!=="playing") return;

  time+=dt;
  terminalPulse+=dt;
  player.invincible=Math.max(0,player.invincible-dt);
  player.dashTime=Math.max(0,player.dashTime-dt);
  player.dashCooldown=Math.max(0,player.dashCooldown-dt);
  player.energy=Math.min(100,player.energy+17*dt);
  shake*=.85;

  let dx=0,dy=0;

  if(down("w")||down("arrowup")) dy--;
  if(down("s")||down("arrowdown")) dy++;
  if(down("a")||down("arrowleft")) dx--;
  if(down("d")||down("arrowright")) dx++;

  if(dx!==0||dy!==0) {
    const len=Math.hypot(dx,dy);
    dx/=len;
    dy/=len;
    player.dirX=dx;
    player.dirY=dy;
    movePlayer(dx,dy,dt);
  }

  collectCores();
  updateEnemies(dt);
  updateEffects(dt);
  checkExit();
  updateHUD();
}

function loop(timestamp) {
  const dt=Math.min((timestamp-lastTime)/1000||0,.033);
  lastTime=timestamp;

  if(state==="playing") update(dt);
  else {
    time+=dt;
    updateEffects(dt);
  }

  draw();
  requestAnimationFrame(loop);
}

// Initialize
$("bestDisplay").textContent=String(best).padStart(6,"0");
player=newPlayer();
loadLevel();
state="menu";

showOverlay(
  "OBSIDIAN AUTOCLAVE",
  "Recover the energy cores, activate the terminal and escape the facility. Survive all five sectors.",
  "START MISSION",
  "◈",
  "WASD / ARROWS TO MOVE • SPACE TO DASH"
);

updateHUD();
requestAnimationFrame(loop);
