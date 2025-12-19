// --- game.js ---

const config = {
    type: Phaser.AUTO,
    width: 800,
    height: 600,
    parent: document.body,
    physics: {
        default: 'arcade',
        arcade: {
            gravity: { y: 600 },
            debug: false
        }
    },
    scene: {
        preload: preload,
        create: create,
        update: update
    }
};

const game = new Phaser.Game(config);

// --- Variables ---
let player;
let platforms;
let cursors;
let presents;
let obstacles;
let score = 0;
let scoreText;
let gameOver = false;
let audioCtx;

// --- 1. Preload (Drawing Pixel Art) ---
function preload() {
    // 1. Draw Santa
    const santaGfx = this.make.graphics({ x: 0, y: 0, add: false });
    santaGfx.fillStyle(0xd32f2f, 1); 
    santaGfx.fillRect(4, 16, 24, 24); 
    santaGfx.fillStyle(0xffccbc, 1); 
    santaGfx.fillRect(8, 6, 16, 10);
    santaGfx.fillStyle(0xffffff, 1); 
    santaGfx.fillRect(4, 36, 24, 6); 
    santaGfx.fillRect(8, 16, 16, 8); 
    santaGfx.fillStyle(0xd32f2f, 1); 
    santaGfx.fillRect(4, 0, 24, 6);
    santaGfx.generateTexture('santa', 32, 48);

    // 2. Draw Ground
    const groundGfx = this.make.graphics({ x: 0, y: 0, add: false });
    groundGfx.fillStyle(0x4fc3f7, 1); 
    groundGfx.fillRect(0, 8, 400, 24);
    groundGfx.fillStyle(0xffffff, 1); 
    groundGfx.fillRect(0, 0, 400, 8);
    groundGfx.generateTexture('ground', 400, 32);

    // 3. Draw Present
    const giftGfx = this.make.graphics({ x: 0, y: 0, add: false });
    giftGfx.fillStyle(0x2e7d32, 1); 
    giftGfx.fillRect(0, 0, 24, 24);
    giftGfx.fillStyle(0xd32f2f, 1); 
    giftGfx.fillRect(10, 0, 4, 24); 
    giftGfx.fillRect(0, 10, 24, 4); 
    giftGfx.generateTexture('present', 24, 24);

    // 4. Draw Snowball
    const snowGfx = this.make.graphics({ x: 0, y: 0, add: false });
    snowGfx.fillStyle(0xe0f7fa, 1); 
    snowGfx.fillCircle(16, 16, 16);
    snowGfx.fillStyle(0x000000, 1); 
    snowGfx.fillCircle(10, 12, 3); 
    snowGfx.fillCircle(22, 12, 3); 
    snowGfx.lineStyle(2, 0x000000, 1);
    snowGfx.beginPath();
    snowGfx.moveTo(6, 8); snowGfx.lineTo(14, 12);
    snowGfx.moveTo(18, 12); snowGfx.lineTo(26, 8);
    snowGfx.strokePath();
    snowGfx.generateTexture('snowball', 32, 32);
}

// --- 2. Create World ---
function create() {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    score = 0;
    gameOver = false;

    // Sky
    this.add.graphics()
        .fillGradientStyle(0x0277bd, 0x0277bd, 0x4fc3f7, 0x4fc3f7, 1)
        .fillRect(0, 0, 800, 600);

    // Platforms
    platforms = this.physics.add.staticGroup();
    platforms.create(400, 584, 'ground').setScale(2).refreshBody();
    platforms.create(600, 420, 'ground'); 
    platforms.create(50, 300, 'ground');  
    platforms.create(750, 220, 'ground'); 
    platforms.create(400, 140, 'ground').setScale(0.5).refreshBody(); 

    // Player
    player = this.physics.add.sprite(100, 450, 'santa');
    player.setBounce(0.1);
    player.setCollideWorldBounds(true);

    // Presents
    presents = this.physics.add.group();
    for (let i = 0; i < 5; i++) presents.create(100 + (i * 150), 100, 'present');
    for (let i = 0; i < 5; i++) presents.create(50 + (i * 180), 300, 'present');
    for (let i = 0; i < 4; i++) presents.create(200 + (i * 130), 500, 'present');

    presents.children.iterate(child => child.setBounceY(Phaser.Math.FloatBetween(0.4, 0.6)));

    // Obstacles
    obstacles = this.physics.add.group();

    // Collisions
    cursors = this.input.keyboard.createCursorKeys();
    this.physics.add.collider(player, platforms);
    this.physics.add.collider(presents, platforms);
    this.physics.add.collider(obstacles, platforms);
    this.physics.add.overlap(player, presents, collectPresent, null, this);
    this.physics.add.collider(player, obstacles, hitObstacle, null, this);

    // UI
    let totalPresents = presents.getChildren().length;
    scoreText = this.add.text(16, 16, 'Gifts: 0 / ' + (totalPresents * 10), { 
        fontSize: '32px', fill: '#fff', stroke: '#000', strokeThickness: 4, fontFamily: 'Arial Black' 
    });
}

// --- 3. Game Loop ---
function update() {
    if (gameOver) {
        if (cursors.space.isDown) {
            this.scene.restart();
        }
        return;
    }

    if (cursors.left.isDown) {
        player.setVelocityX(-160);
        player.flipX = true; 
    }
    else if (cursors.right.isDown) {
        player.setVelocityX(160);
        player.flipX = false; 
    }
    else {
        player.setVelocityX(0);
    }

    if (cursors.up.isDown && player.body.touching.down) {
        player.setVelocityY(-450);
        playSound('jump');
    }
}

// --- 4. Logic ---
function collectPresent (player, present) {
    present.disableBody(true, true);
    score += 10;
    playSound('collect');

    let totalLeft = presents.countActive(true);
    scoreText.setText('Gifts: ' + score);

    if (totalLeft === 0) {
        winGame(this);
    } else {
        // --- DIFFICULTY ADJUSTMENT HERE ---
        // 1. Spawns every 3 gifts (was 2)
        // 2. Speed is slower (200 instead of 350)
        let totalStart = 14; 
        let collected = totalStart - totalLeft;
        
        if (collected % 3 === 0) { 
            let x = (player.x < 400) ? Phaser.Math.Between(400, 800) : Phaser.Math.Between(0, 400);
            let snowball = obstacles.create(x, 16, 'snowball');
            snowball.setBounce(1);
            snowball.setCollideWorldBounds(true);
            snowball.setVelocity(Phaser.Math.Between(-200, 200), 20); // Slower speed
        }
    }
}

function hitObstacle (player, snowball) {
    this.physics.pause();
    player.setTint(0xff0000);
    
    let loseBox = this.add.graphics();
    loseBox.fillStyle(0x000000, 0.7);
    loseBox.fillRect(0, 0, 800, 600);

    this.add.text(400, 250, 'GAME OVER', { fontSize: '64px', fill: '#f44336', fontFamily: 'Arial Black' }).setOrigin(0.5);
    this.add.text(400, 350, 'Press SPACE to Restart', { fontSize: '32px', fill: '#ffffff', fontFamily: 'Arial' }).setOrigin(0.5);
    
    playSound('lose');
    gameOver = true;
}

function winGame(scene) {
    let winBox = scene.add.graphics();
    winBox.fillStyle(0x000000, 0.7);
    winBox.fillRect(0, 0, 800, 600);
    
    scene.add.text(400, 250, 'CHRISTMAS SAVED!', { fontSize: '64px', fill: '#4caf50', fontFamily: 'Arial Black' }).setOrigin(0.5);
    scene.add.text(400, 350, 'Press SPACE to Restart', { fontSize: '32px', fill: '#ffffff', fontFamily: 'Arial' }).setOrigin(0.5);
    
    scene.physics.pause();
    playSound('win');
    gameOver = true;
}

// --- 5. Sound Synthesizer ---
function playSound(type) {
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    const now = audioCtx.currentTime;

    if (type === 'jump') {
        osc.type = 'square';
        osc.frequency.setValueAtTime(150, now);
        osc.frequency.exponentialRampToValueAtTime(300, now + 0.1);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
        osc.start(now);
        osc.stop(now + 0.1);
    } 
    else if (type === 'collect') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1200, now);
        osc.frequency.exponentialRampToValueAtTime(2000, now + 0.1);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
        osc.start(now);
        osc.stop(now + 0.15);
    }
    else if (type === 'lose') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(100, now);
        osc.frequency.linearRampToValueAtTime(30, now + 0.5);
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.linearRampToValueAtTime(0.01, now + 0.5);
        osc.start(now);
        osc.stop(now + 0.5);
    }
    else if (type === 'win') {
        playNote(523.25, now, 0.2); // C5
        playNote(659.25, now + 0.2, 0.2); // E5
        playNote(783.99, now + 0.4, 0.4); // G5
    }
}

function playNote(freq, time, duration) {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    gain.gain.setValueAtTime(0.1, time);
    gain.gain.linearRampToValueAtTime(0.01, time + duration);
    
    osc.start(time);
    osc.stop(time + duration);
}