// Shoutout Kaden for helping with half of this!
// --- Art assets for OBJECTS ---
let bg;
let bossImages = []; 

// --- GAME SETTINGS ---
let state = 'START'; 
let gameMode = 'CLASSIC'; // Can be 'CLASSIC' or 'ENDLESS'
let score = 0;
let playerHealth = 300; 
let maxPlayerHealth = 300;
let currentBossIdx = 0;
let bossHealth = 400; 
let streak = 0; 
let scoreSaved = false; 

let endTime = 0; 
const RESET_DELAY = 10000; 

// --- LEADERBOARD ---
let highScores = [0, 0, 0, 0, 0]; // Default empty board

// --- FEVER MODE ---
let isFeverMode = false;
let feverMeter = 0;
const FEVER_MAX = 100;
let feverEndTime = 0;
const FEVER_DURATION = 4000; 

// --- LISTS FOR OBJECTS ---
let moles = [];       
let ripples = [];     
let projectiles = []; 
let floatingTexts = []; 
let screenShake = 0;
let parryFlash = 0; 

// --- BOSS DATA ---
const bosses = [
  { name: "Pebble Brute",  hp: 150, color: [150, 0, 255], speed: 0.015, fireRate: 0.005 },
  { name: "Boulder Fiend", hp: 300, color: [0, 200, 100], speed: 0.020, fireRate: 0.010 },
  { name: "Obsidian Titan",hp: 500, color: [255, 50, 50], speed: 0.030, fireRate: 0.015 },
  { name: "Meteor Lord",   hp: 800, color: [255, 200, 0], speed: 0.045, fireRate: 0.025 }
];

function preload() {
  bg = loadImage("background.jpg");
  bossImages[0] = loadImage("rock monster.PNG");
  bossImages[1] = loadImage("Rock 2.png");
  bossImages[2] = loadImage("Rock 3.png");
  bossImages[3] = loadImage("Rock 4.png");
}

function setup() {
  createCanvas(600, 560);
  textAlign(CENTER, CENTER);
  
  // LAG FIX
  bg.resize(width, height);
  
  // Load the saved high scores from the browser
  loadScores();
  
  resetGame(); 
}

function loadScores() {
  let saved = localStorage.getItem('bossRushScores');
  if (saved) {
    highScores = JSON.parse(saved);
  }
}

function saveScore(newScore) {
  highScores.push(newScore);
  // Sort the scores from highest to lowest
  highScores.sort((a, b) => b - a);
  // Only keep the top 5
  highScores = highScores.slice(0, 5); 
  // Save it back to the browser
  localStorage.setItem('bossRushScores', JSON.stringify(highScores));
}

function resetGame() {
  score = 0;
  streak = 0;
  
  // --- HARDCORE ENDLESS HEALTH ---
  if (gameMode === 'ENDLESS') {
    playerHealth = 100;      
    maxPlayerHealth = 100;
  } else {
    playerHealth = 300;     
    maxPlayerHealth = 300;
  }
  
  currentBossIdx = 0;
  bossHealth = getCurrentBoss().hp;
  isFeverMode = false;
  feverMeter = 0;
  scoreSaved = false;
  projectiles = [];
  ripples = [];
  floatingTexts = [];
  
  // Grid layout (80x80 blocks)
  moles = [
    { x: 140, y: 310, key: UP_ARROW,    label: '▲', active: false, timer: 0, spawnTime: 0, isFake: false },
    { x: 260, y: 310, key: RIGHT_ARROW, label: '▶', active: false, timer: 0, spawnTime: 0, isFake: false },
    { x: 140, y: 410, key: DOWN_ARROW,  label: '▼', active: false, timer: 0, spawnTime: 0, isFake: false },
    { x: 260, y: 410, key: LEFT_ARROW,  label: '◀', active: false, timer: 0, spawnTime: 0, isFake: false }
  ];
}

// HELPER FUNCTION: Calculates boss stats based on the mode
function getCurrentBoss() {
  let baseIdx = currentBossIdx % bosses.length;
  let loops = Math.floor(currentBossIdx / bosses.length);
  let base = bosses[baseIdx];

  // Endless mode multiplies starting speed by 1.5x and scales much faster per loop
  let speedMult = (gameMode === 'ENDLESS') ? 1.5 : 1.0;
  let scaleRate = (gameMode === 'ENDLESS') ? 0.025 : 0.010;

  return {
    name: loops > 0 ? base.name + " Mk." + (loops + 1) : base.name,
    hp: base.hp + (loops * (gameMode === 'ENDLESS' ? 600 : 400)), 
    color: base.color,
    speed: Math.min((base.speed * speedMult) + (loops * scaleRate), 0.25), 
    fireRate: Math.min((base.fireRate * speedMult) + (loops * scaleRate), 0.15) 
  };
}

function draw() {
  background(bg);
  
  if (state === 'START') {
    drawStartScreen();
  } else if (state === 'PLAY') {
    runGame();
  } else {
    drawEndScreen();
    if (millis() > endTime + RESET_DELAY) {
      state = 'START';
      resetGame();
    }
  }
}

function drawStartScreen() {
  fill(255);
  textSize(45); 
  text("BOSS RUSH", width / 2, height / 3 - 20);
  fill(200);
  textSize(16);
  text("Hit GREEN squares fast! Avoid RED fakes.\nParry rocks (SPACE) & Click to unleash FEVER!", width / 2, height / 2 - 20);
  
  // Check if mouse is hovering over buttons
  let hoverClassic = mouseX > 120 && mouseX < 280 && mouseY > 380 && mouseY < 440;
  let hoverEndless = mouseX > 320 && mouseX < 480 && mouseY > 380 && mouseY < 440;

  // CLASSIC BUTTON
  fill(hoverClassic ? color(0, 255, 200) : color(40));
  rect(120, 380, 160, 60, 15);
  fill(hoverClassic ? 0 : 255);
  textSize(22);
  text("CLASSIC", 200, 410);

  // ENDLESS BUTTON
  fill(hoverEndless ? color(255, 100, 100) : color(40));
  rect(320, 380, 160, 60, 15);
  fill(hoverEndless ? 0 : 255);
  text("ENDLESS", 400, 410);
}

function runGame() {
  if (screenShake > 0) {
    push();
    translate(random(-screenShake, screenShake), random(-screenShake, screenShake));
    screenShake *= 0.8;
  }

  // PLAYER DIES
  if (playerHealth <= 0) {
    if (!scoreSaved) {
      state = 'GAMEOVER';
      endTime = millis();
      // Save the score if they were playing Endless mode
      if (gameMode === 'ENDLESS') saveScore(score);
      scoreSaved = true;
    }
  }
  
  // BOSS DIES
  if (bossHealth <= 0 && state === 'PLAY') {
    if (gameMode === 'CLASSIC') {
      if (currentBossIdx < bosses.length - 1) {
        currentBossIdx++; 
        bossHealth = getCurrentBoss().hp;
        playerHealth = min(playerHealth + 100, maxPlayerHealth); 
        addFloatingText("PHASE UP!", width/2, height/2, color(0, 255, 255));
      } else {
        if (!scoreSaved) {
          state = 'WIN';
          endTime = millis();
          scoreSaved = true;
        }
      }
    } else if (gameMode === 'ENDLESS') {
      currentBossIdx++; 
      bossHealth = getCurrentBoss().hp;
      playerHealth = min(playerHealth + 50, maxPlayerHealth); // Small heal for endless
      addFloatingText("PHASE " + (currentBossIdx + 1) + "!", width/2, height/2, color(255, 100, 100));
    }
  }

  // Only run logic if they haven't died/won this frame
  if (state === 'PLAY') {
    updateLogic();   
    drawBoss();      
    drawProjectiles();
    drawRipples();
    drawGrid();
    drawFloatingTexts();
    drawUI();
  }
  
  if (screenShake > 0) pop();
}

function updateLogic() {
  if (isFeverMode && millis() > feverEndTime) {
    isFeverMode = false;
    feverMeter = 0;
  }

  let b = getCurrentBoss();
  let currentSpawnRate = isFeverMode ? 0.15 : b.speed;
  
  if (random(1) < currentSpawnRate) {
    let idx = floor(random(moles.length));
    if (!moles[idx].active) {
      moles[idx].active = true;
      moles[idx].spawnTime = millis();
      
      if (isFeverMode) {
        moles[idx].timer = millis() + 800; 
        moles[idx].isFake = false;
      } else {
        moles[idx].timer = millis() + (2000 - (currentBossIdx * 150)); 
        moles[idx].isFake = (random(1) < 0.15);
      }
    }
  }

  if (random(1) < b.fireRate) {
    let dropSpeed = random(1.5, 2.5) + (currentBossIdx * 1.0);
    projectiles.push({ x: width/2, y: 120, speed: dropSpeed, hasHit: false });
  }
}

function whack(index) {
  let m = moles[index];
  if (m.active) {
    m.active = false;
    
    if (m.isFake) {
      // --- ENDLESS DAMAGE BOOST ---
      let damage = (gameMode === 'ENDLESS') ? 25 : 10;
      playerHealth -= damage; 
      
      streak = 0;
      screenShake = 10;
      addFloatingText("OUCH!", m.x + 40, m.y, color(255, 50, 50));
      addRipple(m.x + 40, m.y + 40, color(255, 0, 0));
    } else {
      let reaction = millis() - m.spawnTime;
      let msg, col;
      
      if (reaction < 500) {
        msg = "PERFECT"; col = color(255, 255, 0); score += 30;
      } else if (reaction < 800) {
        msg = "GREAT"; col = color(0, 255, 0); score += 20;
      } else if (reaction < 1200) {
        msg = "GOOD"; col = color(0, 200, 255); score += 10;
      } else {
        msg = "OKAY"; col = color(200); score += 5;
      }
      
      streak++;
      bossHealth -= (isFeverMode ? 50 : 20);
      addFloatingText(msg, m.x + 40, m.y, col);
      addRipple(m.x + 40, m.y + 40, isFeverMode ? color(255, 255, 0) : color(0, 255, 200));
      
      if (!isFeverMode) {
        feverMeter = min(feverMeter + 10 + (streak * 2), FEVER_MAX);
      }
    }
  }
}

function tryParry() {
  let parried = false;
  for (let i = projectiles.length - 1; i >= 0; i--) {
    let p = projectiles[i];
    if (p.y > 230 && p.y < 290) {
      projectiles.splice(i, 1); 
      score += 50;
      streak++;
      parried = true;
      addRipple(p.x, p.y, color(0, 255, 255));
      addFloatingText("PARRY!", p.x, p.y - 20, color(0, 255, 255));
      if (!isFeverMode) feverMeter = min(feverMeter + 20, FEVER_MAX);
    }
  }
  
  if (!parried && projectiles.length > 0) {
     streak = max(0, streak - 1);
  }
}

function drawBoss() {
  let b = getCurrentBoss();
  let bounce = sin(frameCount * 0.1) * 15; 
  
  let imageIndex = currentBossIdx % 4; // Loops images around
  if (bossImages[imageIndex]) {
    if (isFeverMode) tint(255, random(100, 200), random(100, 200));
    else noTint();
    image(bossImages[imageIndex], 240, 40 + bounce, 120, 120);
  } else {
    fill(b.color);
    if (isFeverMode) fill(random(255), random(255), 255);
    rect(240, 40 + bounce, 120, 120, 20);
  }
  
  fill(255);
  textSize(24);
  text(b.name, width/2, 20);
  fill(50);
  rect(150, 185, 300, 15, 8);
  fill(b.color);
  rect(150, 185, map(max(0, bossHealth), 0, b.hp, 0, 300), 15, 8);
}

function drawProjectiles() {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    let p = projectiles[i];
    p.y += p.speed; 
    
    push();
    translate(p.x, p.y);
    rotate(frameCount * 0.05); 
    if (bossImages[0]) {
      imageMode(CENTER);
      image(bossImages[0], 0, 0, 35, 35); 
      imageMode(CORNER); 
    } else {
      fill(100);
      ellipse(0, 0, 25, 25);
    }
    pop();
    
    if (p.y > 290 && !p.hasHit) {
      // --- ENDLESS DAMAGE BOOST ---
      let damage = (gameMode === 'ENDLESS') ? 25 : 10;
      playerHealth -= damage; 
      
      screenShake = 10;
      parryFlash = 150; 
      streak = 0; 
      addFloatingText("MISS!", p.x, p.y - 20, color(255, 0, 0));
      p.hasHit = true;  
    }
    
    if (p.y > height) {
      projectiles.splice(i, 1);
    }
  }
}

function drawGrid() {
  for (let i = 0; i < moles.length; i++) {
    let m = moles[i];
    
    if (m.active && millis() > m.timer) {
      m.active = false;
      if (!m.isFake) {
        screenShake = 5;
        streak = 0;
        addFloatingText("MISS", m.x + 40, m.y, color(255, 50, 50));
      } else {
        score += 15;
        addFloatingText("EVADED", m.x + 40, m.y, color(100, 255, 100));
      }
    }
    
    let boxColor = color(30);
    if (m.active) {
      if (m.isFake) boxColor = color(255, 50, 50); 
      else boxColor = isFeverMode ? color(255, 255, 0) : color(0, 255, 100); 
    }
    
    fill(boxColor);
    rect(m.x, m.y, 80, 80, 15); 
    fill(m.active ? 0 : 100);
    textSize(20);
    text(m.label, m.x + 40, m.y + 40); 
  }
  
  let spaceActive = false;
  for (let i = 0; i < projectiles.length; i++) {
    if (projectiles[i].y > 230 && projectiles[i].y < 290) {
      spaceActive = true;
      break;
    }
  }
  
  // SPACE Button
  fill(spaceActive ? color(0, 255, 255) : color(40));
  rect(380, 310, 80, 80, 15); 
  fill(spaceActive ? 0 : 200);
  textSize(14);
  text("SPACE\nParry", 420, 350);
  
  // CLICK Button
  let clickReady = (feverMeter >= FEVER_MAX && !isFeverMode);
  fill(clickReady ? color(255, 200, 0) : color(40));
  rect(380, 410, 80, 80, 15); 
  fill(clickReady ? 0 : 200);
  text("CLICK\nFever", 420, 450);
}

function drawUI() {
  strokeWeight(2);
  if (parryFlash > 0) {
    stroke(255, 0, 0, parryFlash);
    fill(255, 0, 0, 40);
    parryFlash -= 10;
  } else {
    stroke(0, 255, 255, 100);
    fill(0, 255, 255, 30);
  }
  
  rect(0, 230, width, 60);
  line(0, 230, width, 230);
  line(0, 290, width, 290);
  
  noStroke();
  fill(255);
  textSize(14);
  text("PARRY ZONE", width/2, 260);
  
  // HUD Elements
  fill(255);
  textSize(14);
  text("HP", 70, 530);
  fill(40);
  rect(90, 522, 120, 15, 10);
  
  // Make the HP bar turn red when health is low in Endless mode
  let healthColor = (gameMode === 'ENDLESS' && playerHealth <= 50) ? color(255, 50, 50) : color(0, 255, 150);
  fill(healthColor);
  rect(90, 522, map(max(0, playerHealth), 0, maxPlayerHealth, 0, 120), 15, 10);
  
  fill(255);
  text("FEVER", 255, 530);
  fill(40);
  rect(285, 522, 100, 15, 10);
  fill(255, 200, 0);
  rect(285, 522, map(isFeverMode ? 100 : feverMeter, 0, 100, 0, 100), 15, 10);
  
  if (streak > 2) {
    fill(255, 100 + sin(frameCount * 0.2) * 155, 0);
    textSize(18);
    text(streak + " COMBO!", 480, 530);
  } else {
    fill(150);
    textSize(14);
    text("Streak: " + streak, 480, 530);
  }
  
  fill(255);
  textSize(16);
  text("Score: " + score, 60, 25);
}

function drawRipples() {
  for (let i = ripples.length - 1; i >= 0; i--) {
    let r = ripples[i];
    noFill();
    strokeWeight(4); 
    stroke(r.color.levels[0], r.color.levels[1], r.color.levels[2], r.alpha);
    ellipse(r.x, r.y, r.size);
    r.size += 6; 
    r.alpha -= 4; 
    if (r.alpha <= 0) ripples.splice(i, 1);
  }
  strokeWeight(1); 
}

function drawFloatingTexts() {
  for (let i = floatingTexts.length - 1; i >= 0; i--) {
    let ft = floatingTexts[i];
    fill(ft.col.levels[0], ft.col.levels[1], ft.col.levels[2], ft.alpha);
    textSize(18); 
    text(ft.txt, ft.x, ft.y);
    ft.y -= 1.5;
    ft.alpha -= 5;
    if (ft.alpha <= 0) floatingTexts.splice(i, 1);
  }
}

function addFloatingText(txt, x, y, col) {
  floatingTexts.push({ txt: txt, x: x, y: y, alpha: 255, col: col });
}

function drawEndScreen() {
  fill(state === 'WIN' ? color(0, 255, 100) : color(255, 50, 50));
  textSize(50);
  text(state === 'WIN' ? "YOU WON!" : "GAME OVER", width/2, height/2 - 120);
  
  fill(255);
  textSize(24);
  text("Score: " + score, width/2, height/2 - 70);
  
  // LEADERBOARD RENDER FOR ENDLESS MODE
  if (gameMode === 'ENDLESS') {
    fill(255, 200, 0);
    textSize(22);
    text("--- HIGH SCORES ---", width/2, height/2 - 20);
    fill(200);
    textSize(18);
    for (let i = 0; i < highScores.length; i++) {
      let rankText = (i + 1) + ". " + (highScores[i] > 0 ? highScores[i] : "---");
      // Highlight the score you just got if it's on the board
      if (highScores[i] === score && score > 0) {
        fill(0, 255, 255); 
      } else {
        fill(200);
      }
      text(rankText, width/2, height/2 + 15 + (i * 25));
    }
  }
  
  fill(150);
  textSize(16);
  let remaining = ceil((endTime + RESET_DELAY - millis()) / 1000);
  text("Returning to Menu in: " + remaining + "s", width/2, height - 40);
}

function keyPressed() {
  if (state === 'PLAY') {
    if (keyCode === 32) tryParry();
    for (let i = 0; i < moles.length; i++) {
      if (moles[i].key === keyCode) whack(i);
    }
  }
}

function mousePressed() {
  if (state === 'START') {
    // Check which button was clicked
    if (mouseX > 120 && mouseX < 280 && mouseY > 380 && mouseY < 440) {
      gameMode = 'CLASSIC';
      resetGame();
      state = 'PLAY';
    } else if (mouseX > 320 && mouseX < 480 && mouseY > 380 && mouseY < 440) {
      gameMode = 'ENDLESS';
      resetGame();
      state = 'PLAY';
    }
  } else if (state === 'PLAY') {
    if (feverMeter >= FEVER_MAX && !isFeverMode) {
      isFeverMode = true;
      feverMeter = 0;
      feverEndTime = millis() + FEVER_DURATION;
      addRipple(mouseX, mouseY, color(255, 255, 0)); 
      addFloatingText("FEVER MODE!", mouseX, mouseY - 20, color(255, 255, 0));
    }
  }
}

function addRipple(x, y, col) {
  ripples.push({ x: x, y: y, size: 0, alpha: 255, color: col });
}