/* ── main.js ── Game loop, scene, camera, input, scoring, timer, menus, take-back ── */

const GameState = {
    MENU: 'MENU',
    COUNTDOWN: 'COUNTDOWN',
    PLAYING: 'PLAYING',
    PAUSED: 'PAUSED',
    GAME_OVER: 'GAME_OVER'
};

// ── Globals ──
let scene, camera, renderer, clock;
let court, player, ball, hud, ai, powerups, effects, crowds, spotlight, sound, arena;
let gameState = GameState.MENU;
let selectedDifficulty = 'PRO';

let playerScore = 0;
let aiScore = 0;
let gameTime = 180;            // 3 minutes

// ── Take-back tracking ──
let takeBack = {
    playerTakenBack: true,
    aiTakenBack: true,
    lastHolder: null           // reference to last entity that held the ball
};

const input = {
    keys: {}
};

// Score celebration state
let scoreCelebration = null;  // { timer, duration, hoopPos }

// Sprint dust timer
let sprintDustTimer = 0;

// ── Multiplayer globals ──
let isMultiplayer = false;
let isHost = false;
let net = null;
let guestInput = { keys: {}, mouseClick: false };
let guestState = { prev: null, next: null, lerpT: 0, tickRate: 50 };
let pendingEvents = [];

/* ── Helpers ── */
function lerp(a, b, t) { return a + (b - a) * t; }
function lerpAngle(a, b, t) {
    let diff = b - a;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * t;
}

/* ─────────────────────── INIT ─── */
function init() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x080810);
    scene.fog = new THREE.FogExp2(0x080810, 0.009);

    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding;
    document.getElementById('game-container').appendChild(renderer.domElement);

    camera = new THREE.PerspectiveCamera(
        55, window.innerWidth / window.innerHeight, 0.1, 150
    );
    camera.position.set(-6, 10, 0);

    clock = new THREE.Clock();

    // ── Lighting (upgraded for dramatic arena feel) ──
    scene.add(new THREE.AmbientLight(0x1a1a30, 0.8));

    const dirLight = new THREE.DirectionalLight(0xffeedd, 0.9);
    dirLight.position.set(10, 18, 3);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(2048, 2048);
    dirLight.shadow.camera.left   = -5;
    dirLight.shadow.camera.right  =  25;
    dirLight.shadow.camera.top    =  14;
    dirLight.shadow.camera.bottom = -14;
    dirLight.shadow.camera.near   =  1;
    dirLight.shadow.camera.far    =  35;
    scene.add(dirLight);

    const backLight = new THREE.DirectionalLight(0x4466ff, 0.3);
    backLight.position.set(-5, 8, -5);
    scene.add(backLight);

    // Warm rim light behind the hoop (dramatic backlight)
    const hoopLight = new THREE.DirectionalLight(0xff8844, 0.2);
    hoopLight.position.set(20, 6, 0);
    scene.add(hoopLight);

    // ── Ball spotlight (follows the action) ──
    spotlight = new THREE.SpotLight(0xffffff, 0.4, 30, Math.PI / 6);
    spotlight.position.set(10, 15, 0);
    scene.add(spotlight);
    scene.add(spotlight.target);

    // ── Game objects ──
    court    = new Court(scene);
    player   = new Player(scene, 0x2288ff, 4);
    ball     = new Ball(scene);
    hud      = new HUD();
    ai       = new AI(scene, Difficulty.PRO);
    powerups = new PowerupSystem(scene);
    effects  = new Effects(scene);
    crowds   = new Crowd(scene);
    arena    = new Arena(scene);
    sound    = new SoundManager();

    // ── Input ──
    setupInput();
    setupMenus();
    window.addEventListener('resize', onResize);

    // Menu camera
    camera.position.set(10, 12, 18);
    camera.lookAt(10, 1, 0);

    animate();
}

/* ─────────────────────── INPUT ─── */
function setupInput() {
    document.addEventListener('keydown', e => { input.keys[e.code] = true; });
    document.addEventListener('keyup',   e => { input.keys[e.code] = false; });
    document.addEventListener('contextmenu', e => e.preventDefault());

    // Mouse click = jump (only during gameplay)
    document.addEventListener('mousedown', e => {
        if (e.button === 0 && gameState === GameState.PLAYING) {
            input.mouseClick = true;
        }
    });
    document.addEventListener('mouseup', e => {
        if (e.button === 0) {
            input.mouseClick = false;
        }
    });
}

/* ─────────────────────── MENUS ─── */
function setupMenus() {
    document.querySelectorAll('.diff-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.diff-btn').forEach(b => b.classList.remove('selected'));
            btn.classList.add('selected');
            selectedDifficulty = btn.dataset.diff;
        });
    });

    document.getElementById('btn-play').addEventListener('click', startGame);

    document.getElementById('btn-howto').addEventListener('click', () => {
        document.getElementById('menu-buttons').style.display = 'none';
        document.getElementById('how-to-play').style.display = 'block';
    });
    document.getElementById('btn-back').addEventListener('click', () => {
        document.getElementById('menu-buttons').style.display = 'flex';
        document.getElementById('how-to-play').style.display = 'none';
    });

    document.getElementById('btn-rematch').addEventListener('click', () => {
        if (isMultiplayer) {
            if (net) net.send({ type: 'rematch' });
            startMultiplayerGame();
        } else {
            startGame();
        }
    });
    document.getElementById('btn-menu').addEventListener('click', showMainMenu);

    // ── Multiplayer menu buttons ──
    document.getElementById('btn-multi').addEventListener('click', showMultiplayerLobby);
    document.getElementById('btn-create').addEventListener('click', createMultiplayerRoom);
    document.getElementById('btn-join').addEventListener('click', () => {
        const code = document.getElementById('mp-code-input').value.trim();
        if (code.length === 4) joinMultiplayerRoom(code);
    });
    document.getElementById('btn-mp-back').addEventListener('click', () => {
        document.getElementById('mp-lobby').style.display = 'none';
        document.getElementById('main-menu').style.display = 'flex';
    });
    document.getElementById('btn-mp-cancel').addEventListener('click', cancelMultiplayer);
    document.getElementById('mp-code-input').addEventListener('keyup', e => {
        if (e.key === 'Enter') {
            const code = e.target.value.trim();
            if (code.length === 4) joinMultiplayerRoom(code);
        }
    });
}

function startGame() {
    // Init audio on first user gesture (satisfies browser autoplay policy)
    sound.init();
    isMultiplayer = false;
    isHost = false;

    const diff = Difficulty[selectedDifficulty] || Difficulty.PRO;

    playerScore = 0;
    aiScore = 0;
    gameTime = 180;

    player.mesh.position.set(4, 0, 0);
    player.hasBall = false;
    player.moveSpeed = 8;
    player.sprintSpeed = 14;
    player._frozen = false;
    player._shielded = false;
    player._slowMo = false;
    player._superJump = false;
    player.shoveCooldown = 0;  player.shoveCount = 0;
    player._knockedDown = false;  player._shoving = false;
    player._shoveAnimTimer = 0;  player._knockbackTimer = 0;
    player.mesh.rotation.z = 0;

    ball.reset();

    // Take-back reset
    takeBack.playerTakenBack = true;
    takeBack.aiTakenBack = true;
    takeBack.lastHolder = null;

    scene.remove(ai.mesh);
    ai = new AI(scene, diff);

    powerups.orbs.forEach(o => scene.remove(o.mesh));
    powerups.orbs = [];
    powerups.playerSlot = null;
    powerups.aiSlot = null;
    powerups.playerActive = null;
    powerups.aiActive = null;
    powerups.spawnTimer = 5;
    powerups.guestMode = false;
    powerups.updateSlotUI();

    hud.updateScore(0, 0);
    hud.updateTimer(gameTime);

    document.getElementById('p1-label').textContent = 'YOU';
    document.getElementById('p2-label').textContent = 'CPU';

    document.getElementById('main-menu').style.display = 'none';
    document.getElementById('game-over-screen').style.display = 'none';
    document.getElementById('hud').style.display = 'block';
    document.getElementById('controls-help').style.display = 'block';
    document.getElementById('mp-connection-status').style.display = 'none';

    // Pre-game countdown
    gameState = GameState.COUNTDOWN;
    let countdownLeft = 3;
    hud.showMessage('3', 900);
    sound.countdown();
    const countdownInterval = setInterval(() => {
        countdownLeft--;
        if (countdownLeft > 0) {
            hud.showMessage('' + countdownLeft, 900);
            sound.countdown();
        } else {
            clearInterval(countdownInterval);
            hud.showMessage('GO!', 1000);
            sound.countdownGo();
            gameState = GameState.PLAYING;
            sound.startCrowdAmbience();
        }
    }, 1000);
}

function showMainMenu() {
    gameState = GameState.MENU;
    isMultiplayer = false;
    sound.stopCrowdAmbience();
    if (net) { net.disconnect(); net = null; }
    document.getElementById('main-menu').style.display = 'flex';
    document.getElementById('game-over-screen').style.display = 'none';
    document.getElementById('mp-lobby').style.display = 'none';
    document.getElementById('hud').style.display = 'none';
    document.getElementById('controls-help').style.display = 'none';
    document.getElementById('mp-connection-status').style.display = 'none';
    document.getElementById('menu-buttons').style.display = 'flex';
    document.getElementById('how-to-play').style.display = 'none';
}

function showGameOver() {
    sound.buzzer();
    sound.stopCrowdAmbience();

    let myScore, theirScore;
    if (isMultiplayer && !isHost) {
        myScore = aiScore;
        theirScore = playerScore;
    } else {
        myScore = playerScore;
        theirScore = aiScore;
    }

    const won = myScore > theirScore;
    const tied = myScore === theirScore;
    const title = won ? 'YOU WIN!' : tied ? 'TIE GAME!' : 'YOU LOSE!';

    document.getElementById('game-over-title').textContent = title;
    document.getElementById('game-over-title').style.color = won ? '#44ff88' : tied ? '#ffdd00' : '#ff4444';
    document.getElementById('final-score').textContent = playerScore + ' - ' + aiScore;

    if (isMultiplayer) {
        document.getElementById('game-stats').innerHTML = 'Online Multiplayer';
    } else {
        document.getElementById('game-stats').innerHTML =
            'Difficulty: ' + (Difficulty[selectedDifficulty] || Difficulty.PRO).name;
    }

    document.getElementById('hud').style.display = 'none';
    document.getElementById('controls-help').style.display = 'none';
    document.getElementById('game-over-screen').style.display = 'flex';
}

/* ─────────────────────── CAMERA ─── */
function updateCamera(dt) {
    // Score celebration camera zoom
    if (scoreCelebration) {
        scoreCelebration.timer += dt;
        const t = scoreCelebration.timer / scoreCelebration.duration;
        if (t >= 1.0) {
            scoreCelebration = null;
        } else {
            // Zoom toward hoop during celebration
            const zoomT = Math.sin(t * Math.PI);  // 0→1→0 curve
            const hp = scoreCelebration.hoopPos;
            const celebTarget = new THREE.Vector3(
                hp.x - 6 + zoomT * 2,
                7 - zoomT * 1.5,
                player.position.z * 0.3
            );
            camera.position.lerp(celebTarget, 1 - Math.exp(-6 * dt));
            camera.lookAt(hp.x, hp.y, hp.z);
            return;
        }
    }

    const shooting = ball && ball.charging;
    const zoom = shooting ? 2 : 0;

    const target = new THREE.Vector3(
        player.position.x - 10 + zoom,
        9 - zoom * 0.3,
        player.position.z * 0.4
    );
    camera.position.lerp(target, 1 - Math.exp(-4 * dt));

    const look = new THREE.Vector3(
        player.position.x + 4 + (shooting ? 3 : 0),
        1.5 + (shooting ? 0.5 : 0),
        player.position.z * 0.6
    );
    camera.lookAt(look);
}

function updateMenuCamera(dt) {
    const t = Date.now() * 0.0003;
    const r = 18;
    camera.position.set(10 + Math.cos(t) * r, 10, Math.sin(t) * r);
    camera.lookAt(10, 1, 0);
}

/* ─────────────────────── SCORING ─── */
function handleScore(evt) {
    const hoopPos = court.hoopRight;  // single hoop
    if (evt.scorer === 'player') {
        playerScore += evt.points;
        const tag = evt.isThreePointer ? '3-POINTER! +3' : 'SCORE! +2';
        hud.showMessage(tag, 1500);
    } else {
        aiScore += evt.points;
        const label = isMultiplayer ? 'P2' : 'AI';
        const tag = evt.isThreePointer ? label + ' 3-POINTER!' : label + ' SCORES!';
        hud.showMessage(tag, 1500);
    }
    hud.updateScore(playerScore, aiScore);

    if (evt.isThreePointer) {
        effects.threePointerEffect(hoopPos);
        crowds.cheer(2);
        sound.crowdCheer(2);
    } else {
        effects.scoreEffect(hoopPos);
        crowds.cheer(1);
        sound.crowdCheer(1);
    }

    // Rim flare + net push + line pulse
    court.rimFlare();
    court.pushNet(evt.isThreePointer ? 4 : 3);
    court.pulseLines(evt.isThreePointer ? 0xffdd00 : 0xffaa00, 0.6);
    effects.netPushEffect(hoopPos);

    // Score celebration camera (brief zoom + slo-mo)
    scoreCelebration = {
        timer: 0,
        duration: 0.8,
        hoopPos: hoopPos.clone()
    };

    // Post-score: reset ball behind take-back line
    ball.mesh.position.set(5, ball.radius, 0);
    ball.velocity.set(0, 0, 0);
    ball.state = BallState.FREE;
    ball.holder = null;
    ball.pickupCooldown = 1.0;
    player.hasBall = false;
    ai.hasBall = false;

    // Both teams must take back after a score
    takeBack.playerTakenBack = false;
    takeBack.aiTakenBack = false;
    takeBack.lastHolder = null;
    ai.mustTakeBack = true;

    // Push event for multiplayer sync
    if (isMultiplayer && isHost) {
        pendingEvents.push({
            type: 'score', scorer: evt.scorer, points: evt.points,
            isThreePointer: evt.isThreePointer, ps: playerScore, as: aiScore
        });
    }
}

/* ─────────────────────── GAME LOOP ─── */
function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);

    if (gameState === GameState.MENU) {
        updateMenuCamera(dt);
    }

    // During countdown, render scene but don't update gameplay
    if (gameState === GameState.COUNTDOWN) {
        if (isMultiplayer && !isHost) {
            updateGuestCamera(dt);
        } else {
            updateCamera(dt);
        }
        crowds.update(dt);
        court.update(dt);
    }

    if (gameState === GameState.PLAYING) {
        if (!isMultiplayer) {
            singlePlayerUpdate(dt);
        } else if (isHost) {
            hostMultiplayerUpdate(dt);
        } else {
            guestMultiplayerUpdate(dt);
        }
    }

    renderer.render(scene, camera);
}

/* ─────────────────────── SHOVE HELPER ─── */
// Called by both singlePlayerUpdate and hostMultiplayerUpdate
function executeShove(shover, target) {
    shover.shoveCooldown = 1.0;
    shover.startShoveAnimation();
    const hadBall = target.hasBall;
    if (hadBall) {
        target.hasBall = false;
        ball.holder = null;
        ball.state = BallState.FREE;
        ball.mesh.position.set(
            target.position.x + (Math.random() - 0.5) * 0.4,
            ball.radius,
            target.position.z + (Math.random() - 0.5) * 0.4
        );
        ball.velocity.set((Math.random() - 0.5) * 1.5, 1.0, (Math.random() - 0.5) * 1.5);
        ball.state = BallState.AIRBORNE;
        ball.pickupCooldown = 0.5;
    }
    target.receiveShove(shover.position);
    effects.shoveEffect(target.position);
    effects.shake(0.2, 0.15);
    sound.steal();  // reuse steal sound until dedicated shove sound is added
    const knockdown = target._knockedDown;
    if (knockdown) {
        hud.showMessage('KNOCKDOWN!', 1100);
        effects.knockdownEffect(target.position);
    } else {
        hud.showMessage('SHOVE!', 600);
    }
    return { hadBall, knockdown };
}

/* ─────────────────────── SINGLE-PLAYER UPDATE ─── */
function singlePlayerUpdate(dt) {
    player.update(input, dt, court);
    ball.update(player, input, dt, court, ai);
    ai.update(dt, ball, player, court);
    powerups.update(dt, player, ai, ball, court);

    if (input.keys['KeyQ']) {
        input.keys['KeyQ'] = false;
        powerups.activatePlayer(player, ai, ball);
    }

    // ── Shove (KeyE): player shoves AI ──
    if (input.keys['KeyE'] && player.shoveCooldown <= 0 && !player._knockedDown) {
        const dist = player.position.distanceTo(ai.position);
        if (dist < 2.0 && !ai._shielded && !ai._knockedDown && ai.hasBall) {
            input.keys['KeyE'] = false;
            const result = executeShove(player, ai);
            if (result.hadBall) takeBack.playerTakenBack = false;
        }
    }

    if (ball.holder) {
        const currentHolder = ball.holder;
        if (currentHolder !== takeBack.lastHolder) {
            if (currentHolder === player && takeBack.lastHolder === ai) {
                takeBack.playerTakenBack = false;
            } else if (currentHolder === ai && takeBack.lastHolder === player) {
                takeBack.aiTakenBack = false;
                ai.mustTakeBack = true;
            }
            takeBack.lastHolder = currentHolder;
        }
        if (currentHolder === player && player.position.x < court.takeBackX) {
            takeBack.playerTakenBack = true;
        }
        if (currentHolder === ai && ai.position.x < court.takeBackX) {
            takeBack.aiTakenBack = true;
            ai.mustTakeBack = false;
        }
    }
    ai.mustTakeBack = !takeBack.aiTakenBack && ai.hasBall;

    let effectiveDt = dt;
    if (scoreCelebration && scoreCelebration.timer < 0.5) {
        effectiveDt = dt * 0.3;
    }

    effects.update(dt, camera);
    crowds.update(dt);
    court.update(dt);

    if (ball.state === BallState.AIRBORNE) {
        const trailColor = ball._fireShot ? 0xff4400 : (ball._magnetOwner ? 0xcc44ff : 0xff8800);
        effects.ballTrail(ball.mesh.position, trailColor);
    }
    if (ball._fireShot && ball.state === BallState.AIRBORNE) {
        effects.fireTrail(ball.mesh.position);
    }

    if (player.isMoving && player.isSprinting) {
        sprintDustTimer -= dt;
        if (sprintDustTimer <= 0) {
            effects.sprintDust(player.position);
            sprintDustTimer = 0.15;
        }
    } else {
        sprintDustTimer = 0;
    }

    if (player._justLanded) {
        player._justLanded = false;
        effects.landingImpact(player.position);
        sound.land();
    }

    if (spotlight) {
        spotlight.target.position.copy(ball.mesh.position);
    }

    if (ball.scoreEvent) {
        const evt = ball.scoreEvent;
        const takenBack = evt.scorer === 'player' ? takeBack.playerTakenBack : takeBack.aiTakenBack;
        if (takenBack) {
            handleScore(evt);
        } else {
            hud.showMessage('TAKE BACK!', 1200);
        }
    }

    gameTime -= dt;
    if (gameTime <= 0) {
        gameTime = 0;
        gameState = GameState.GAME_OVER;
        showGameOver();
    }
    hud.updateTimer(Math.max(0, gameTime));

    if (gameTime <= 10 && gameTime > 0) {
        const pulse = Math.sin(gameTime * Math.PI * 2) > 0;
        document.getElementById('timer').style.color = pulse ? '#ff4444' : '#ffffff';
        document.getElementById('timer').style.transform = pulse ? 'scale(1.15)' : 'scale(1)';
        court.setNeonColor(pulse ? 0xff2200 : 0x00ccff);
    } else if (gameTime > 10) {
        document.getElementById('timer').style.color = '';
        document.getElementById('timer').style.transform = '';
    }

    updateCamera(dt);
}

/* ─────────────────────── MULTIPLAYER LOBBY ─── */
function showMultiplayerLobby() {
    document.getElementById('main-menu').style.display = 'none';
    document.getElementById('mp-lobby').style.display = 'flex';
    document.getElementById('mp-lobby-content').style.display = 'flex';
    document.getElementById('mp-waiting').style.display = 'none';
    document.getElementById('mp-code-input').value = '';
}

function createMultiplayerRoom() {
    net = new NetworkManager();
    net.onStateChange = handleNetStateChange;
    net.onData = handleNetData;
    net.onError = handleNetError;

    document.getElementById('mp-lobby-content').style.display = 'none';
    document.getElementById('mp-waiting').style.display = 'block';
    document.getElementById('mp-status').textContent = 'Creating room...';

    net.createRoom().then(code => {
        document.getElementById('mp-room-code').textContent = code;
        document.getElementById('mp-status').textContent = 'Waiting for opponent...';
        document.getElementById('mp-status-sub').textContent = 'Share this code with your opponent';
    });
}

function joinMultiplayerRoom(code) {
    net = new NetworkManager();
    net.onStateChange = handleNetStateChange;
    net.onData = handleNetData;
    net.onError = handleNetError;

    document.getElementById('mp-lobby-content').style.display = 'none';
    document.getElementById('mp-waiting').style.display = 'block';
    document.getElementById('mp-status').textContent = 'Connecting...';
    document.getElementById('mp-room-code').textContent = code.toUpperCase();
    document.getElementById('mp-status-sub').textContent = 'Joining game...';

    net.joinRoom(code);
}

function cancelMultiplayer() {
    if (net) { net.disconnect(); net = null; }
    document.getElementById('mp-lobby-content').style.display = 'flex';
    document.getElementById('mp-waiting').style.display = 'none';
}

/* ─────────────────────── MULTIPLAYER NET CALLBACKS ─── */
function handleNetStateChange(state) {
    const statusEl = document.getElementById('mp-connection-status');

    if (state === NetState.CONNECTED) {
        document.getElementById('mp-status').textContent = 'Connected!';
        document.getElementById('mp-status-sub').textContent = 'Starting game...';
        setTimeout(() => { startMultiplayerGame(); }, 800);
    }

    if (state === NetState.IN_GAME) {
        statusEl.style.display = 'block';
        statusEl.textContent = 'CONNECTED';
        statusEl.classList.remove('error');
    } else if (state === NetState.DISCONNECTED && isMultiplayer && gameState === GameState.PLAYING) {
        statusEl.style.display = 'block';
        statusEl.textContent = 'DISCONNECTED';
        statusEl.classList.add('error');
        hud.showMessage('OPPONENT LEFT', 3000);
        setTimeout(() => {
            gameState = GameState.GAME_OVER;
            showGameOver();
        }, 2000);
    }
}

function handleNetData(data) {
    if (!isMultiplayer) return;

    if (data.type === 'rematch') {
        startMultiplayerGame();
        return;
    }

    if (isHost) {
        // Host receives guest input
        guestInput.keys = {};
        if (data.w) guestInput.keys['KeyW'] = true;
        if (data.s) guestInput.keys['KeyS'] = true;
        if (data.a) guestInput.keys['KeyA'] = true;
        if (data.d) guestInput.keys['KeyD'] = true;
        if (data.shift) guestInput.keys['ShiftLeft'] = true;
        if (data.space) guestInput.keys['Space'] = true;
        if (data.q) guestInput.keys['KeyQ'] = true;
        if (data.e) guestInput.keys['KeyE'] = true;
        guestInput.mouseClick = !!data.click;
    } else {
        // Guest receives game state from host
        guestState.prev = guestState.next;
        guestState.next = data;
        guestState.lerpT = 0;
    }
}

function handleNetError(msg) {
    if (gameState === GameState.MENU || document.getElementById('mp-lobby').style.display === 'flex') {
        document.getElementById('mp-status').textContent = msg;
        document.getElementById('mp-status-sub').textContent = 'Try again';
        setTimeout(() => {
            document.getElementById('mp-lobby-content').style.display = 'flex';
            document.getElementById('mp-waiting').style.display = 'none';
        }, 2000);
    } else {
        hud.showMessage('CONNECTION ERROR', 2000);
    }
}

/* ─────────────────────── MULTIPLAYER GAME START ─── */
function startMultiplayerGame() {
    sound.init();
    isMultiplayer = true;
    isHost = net.isHost;

    playerScore = 0;
    aiScore = 0;
    gameTime = 180;

    player.mesh.position.set(4, 0, 0);
    player.hasBall = false;
    player.moveSpeed = 8;
    player.sprintSpeed = 14;
    player._frozen = false;
    player._shielded = false;
    player._slowMo = false;
    player._superJump = false;
    player.shoveCooldown = 0;  player.shoveCount = 0;
    player._knockedDown = false;  player._shoving = false;
    player._shoveAnimTimer = 0;  player._knockbackTimer = 0;
    player.mesh.rotation.z = 0;

    ball.reset();

    takeBack.playerTakenBack = true;
    takeBack.aiTakenBack = true;
    takeBack.lastHolder = null;

    // Replace AI with second Player (guest controlled)
    scene.remove(ai.mesh);
    ai = new Player(scene, 0xff3333, 4);
    ai.mesh.position.set(4, 0, 3);
    ai.mustTakeBack = false;

    // Reset powerups
    powerups.orbs.forEach(o => scene.remove(o.mesh));
    powerups.orbs = [];
    powerups.playerSlot = null;
    powerups.aiSlot = null;
    powerups.playerActive = null;
    powerups.aiActive = null;
    powerups.spawnTimer = 5;
    powerups.guestMode = !isHost;
    powerups.updateSlotUI();

    hud.updateScore(0, 0);
    hud.updateTimer(gameTime);

    // Labels: host=YOU/P2, guest=P2/YOU
    if (isHost) {
        document.getElementById('p1-label').textContent = 'YOU';
        document.getElementById('p2-label').textContent = 'P2';
    } else {
        document.getElementById('p1-label').textContent = 'P2';
        document.getElementById('p2-label').textContent = 'YOU';
    }

    guestInput = { keys: {}, mouseClick: false };
    guestState = { prev: null, next: null, lerpT: 0, tickRate: 50 };
    pendingEvents = [];

    document.getElementById('main-menu').style.display = 'none';
    document.getElementById('mp-lobby').style.display = 'none';
    document.getElementById('game-over-screen').style.display = 'none';
    document.getElementById('hud').style.display = 'block';
    document.getElementById('controls-help').style.display = 'block';
    document.getElementById('mp-connection-status').style.display = 'block';
    document.getElementById('mp-connection-status').textContent = 'CONNECTED';
    document.getElementById('mp-connection-status').classList.remove('error');

    net._setState(NetState.IN_GAME);

    // Start network send loop
    if (isHost) {
        net.startSending(() => buildHostPacket(), 50);
    } else {
        net.startSending(() => buildGuestPacket(), 50);
    }

    // Pre-game countdown
    gameState = GameState.COUNTDOWN;
    let countdownLeft = 3;
    hud.showMessage('3', 900);
    sound.countdown();
    const countdownInterval = setInterval(() => {
        countdownLeft--;
        if (countdownLeft > 0) {
            hud.showMessage('' + countdownLeft, 900);
            sound.countdown();
        } else {
            clearInterval(countdownInterval);
            hud.showMessage('GO!', 1000);
            sound.countdownGo();
            gameState = GameState.PLAYING;
            sound.startCrowdAmbience();
        }
    }, 1000);
}

/* ─────────────────────── HOST MULTIPLAYER UPDATE ─── */
function hostMultiplayerUpdate(dt) {
    // 1. Update local player (P1)
    player.update(input, dt, court);

    // 2. Update guest player (P2 — network input)
    ai.update(guestInput, dt, court);

    // 3. Ball physics (handles player-held ball)
    ball.update(player, input, dt, court, ai);

    // 4. If ball held by guest → handle guest charging/shooting
    if (ball.state === BallState.HELD && ball.holder === ai) {
        updateGuestHeldBall(dt);
    }

    // 5. Guest ball pickup
    if (ball.state === BallState.FREE && !ai.hasBall && ball.pickupCooldown <= 0) {
        if (ball.mesh.position.distanceTo(ai.position) < 1.3) {
            ball.state = BallState.HELD;
            ball.holder = ai;
            ai.hasBall = true;
        }
    }

    // 6. Powerups
    powerups.update(dt, player, ai, ball, court);

    // 7. Player powerup activation (Q key)
    if (input.keys['KeyQ']) {
        input.keys['KeyQ'] = false;
        powerups.activatePlayer(player, ai, ball);
    }

    // 8. Guest powerup activation (Q key from network)
    if (guestInput.keys['KeyQ']) {
        guestInput.keys['KeyQ'] = false;
        powerups.activateAI(player, ai, ball);
    }

    // 9. Player shove (KeyE)
    if (input.keys['KeyE'] && player.shoveCooldown <= 0 && !player._knockedDown) {
        const dist = player.position.distanceTo(ai.position);
        if (dist < 2.0 && !ai._shielded && !ai._knockedDown && ai.hasBall) {
            input.keys['KeyE'] = false;
            const result = executeShove(player, ai);
            if (result.hadBall) takeBack.playerTakenBack = false;
            pendingEvents.push({ type: 'shove', by: 'player', knockdown: result.knockdown });
        }
    }

    // 10. Guest shove (KeyE from network)
    if (guestInput.keys['KeyE'] && ai.shoveCooldown <= 0 && !ai._knockedDown) {
        const dist = ai.position.distanceTo(player.position);
        if (dist < 2.0 && !player._shielded && !player._knockedDown && player.hasBall) {
            guestInput.keys['KeyE'] = false;
            const result = executeShove(ai, player);
            if (result.hadBall) takeBack.aiTakenBack = false;
            pendingEvents.push({ type: 'shove', by: 'ai', knockdown: result.knockdown });
        }
    }

    // 11. Take-back tracking
    if (ball.holder) {
        const currentHolder = ball.holder;
        if (currentHolder !== takeBack.lastHolder) {
            if (currentHolder === player && takeBack.lastHolder === ai) {
                takeBack.playerTakenBack = false;
            } else if (currentHolder === ai && takeBack.lastHolder === player) {
                takeBack.aiTakenBack = false;
                ai.mustTakeBack = true;
            }
            takeBack.lastHolder = currentHolder;
        }
        if (currentHolder === player && player.position.x < court.takeBackX) {
            takeBack.playerTakenBack = true;
        }
        if (currentHolder === ai && ai.position.x < court.takeBackX) {
            takeBack.aiTakenBack = true;
            ai.mustTakeBack = false;
        }
    }
    ai.mustTakeBack = !takeBack.aiTakenBack && ai.hasBall;

    // Effects & visuals
    effects.update(dt, camera);
    crowds.update(dt);
    court.update(dt);

    if (ball.state === BallState.AIRBORNE) {
        const trailColor = ball._fireShot ? 0xff4400 : (ball._magnetOwner ? 0xcc44ff : 0xff8800);
        effects.ballTrail(ball.mesh.position, trailColor);
    }
    if (ball._fireShot && ball.state === BallState.AIRBORNE) {
        effects.fireTrail(ball.mesh.position);
    }

    if (player.isMoving && player.isSprinting) {
        sprintDustTimer -= dt;
        if (sprintDustTimer <= 0) {
            effects.sprintDust(player.position);
            sprintDustTimer = 0.15;
        }
    } else {
        sprintDustTimer = 0;
    }

    if (player._justLanded) {
        player._justLanded = false;
        effects.landingImpact(player.position);
        sound.land();
    }
    if (ai._justLanded) {
        ai._justLanded = false;
        effects.landingImpact(ai.position);
        sound.land();
    }

    if (spotlight) {
        spotlight.target.position.copy(ball.mesh.position);
    }

    // Scoring
    if (ball.scoreEvent) {
        const evt = ball.scoreEvent;
        const takenBack = evt.scorer === 'player' ? takeBack.playerTakenBack : takeBack.aiTakenBack;
        if (takenBack) {
            handleScore(evt);
        } else {
            hud.showMessage('TAKE BACK!', 1200);
            pendingEvents.push({ type: 'message', text: 'TAKE BACK!', dur: 1200 });
        }
    }

    // Timer
    gameTime -= dt;
    if (gameTime <= 0) {
        gameTime = 0;
        gameState = GameState.GAME_OVER;
        pendingEvents.push({ type: 'game_over' });
        showGameOver();
    }
    hud.updateTimer(Math.max(0, gameTime));

    if (gameTime <= 10 && gameTime > 0) {
        const pulse = Math.sin(gameTime * Math.PI * 2) > 0;
        document.getElementById('timer').style.color = pulse ? '#ff4444' : '#ffffff';
        document.getElementById('timer').style.transform = pulse ? 'scale(1.15)' : 'scale(1)';
        court.setNeonColor(pulse ? 0xff2200 : 0x00ccff);
    } else if (gameTime > 10) {
        document.getElementById('timer').style.color = '';
        document.getElementById('timer').style.transform = '';
    }

    updateCamera(dt);
}

/* ─────────────────────── GUEST BALL HANDLING (HOST-SIDE) ─── */
function updateGuestHeldBall(dt) {
    const hoopPos = court.hoopRight;

    // Auto-aim at hoop
    const aimDir = new THREE.Vector3().subVectors(hoopPos, ai.position);
    aimDir.y = 0;
    if (aimDir.lengthSq() < 0.01) aimDir.set(1, 0, 0);
    aimDir.normalize();

    // Ball follows guest with dribble bob
    const bob = Math.sin(Date.now() * 0.008) * 0.04;
    ball.mesh.position.set(
        ai.position.x + aimDir.x * 0.75,
        0.85 + bob,
        ai.position.z + aimDir.z * 0.75
    );

    // Dribble sound
    if (ball._lastBob === undefined) ball._lastBob = 0;
    const curBob = Math.sin(Date.now() * 0.008);
    if (ball._lastBob >= 0 && curBob < 0) {
        if (typeof sound !== 'undefined') sound.dribble();
    }
    ball._lastBob = curBob;

    const defenderDist = player.position.distanceTo(ai.position);
    const spaceDown = !!guestInput.keys['Space'];

    if (spaceDown) {
        if (!ball.charging) {
            ball.charging = true;
            ball.chargePower = 0;
        }
        ball.chargePower = Math.min(1, ball.chargePower + dt / ball.maxChargeTime);

        const dist = ball.hoopDist(hoopPos);
        const acc = ball.calcAccuracy(ball.chargePower, dist, ai.isMoving, defenderDist);
        ball.updateAccuracyRing(acc, hoopPos, ball.chargePower);

        const ideal = ball.idealCharge(dist);
        hud.showShotMeter(ball.chargePower, ideal);

    } else if (ball.charging) {
        // Release shot
        ball.charging = false;
        ball.accuracyRing.visible = false;
        hud.hideShotMeter();

        ball.shotOrigin = ai.position.clone();
        const baseVel = ball.calcThrowVelocity(aimDir, ball.chargePower);
        const dist = ball.hoopDist(hoopPos);
        const acc = ball.calcAccuracy(ball.chargePower, dist, ai.isMoving, defenderDist);
        const off = (1 - acc) * 1.8;

        ball.velocity.set(
            baseVel.x + (Math.random() - 0.5) * off,
            baseVel.y + (Math.random() - 0.5) * off * 0.3,
            baseVel.z + (Math.random() - 0.5) * off
        );

        if (typeof sound !== 'undefined') sound.shotRelease();

        ball._lastShooter = 'ai';
        ball.prevY = ball.mesh.position.y;
        ball.state = BallState.AIRBORNE;
        ai.hasBall = false;
        ball.holder = null;
        ball.pickupCooldown = 1.2;

        // Jump animation on shot
        ai.jumpVelocity = 6;
        ai.isJumping = true;
    }
}

/* ─────────────────────── GUEST MULTIPLAYER UPDATE ─── */
function guestMultiplayerUpdate(dt) {
    applyInterpolatedState(dt);

    powerups.update(dt, player, ai, ball, court);

    effects.update(dt, camera);
    crowds.update(dt);
    court.update(dt);

    if (ball.state === BallState.AIRBORNE) {
        const trailColor = ball._fireShot ? 0xff4400 : (ball._magnetOwner ? 0xcc44ff : 0xff8800);
        effects.ballTrail(ball.mesh.position, trailColor);
    }
    if (ball._fireShot && ball.state === BallState.AIRBORNE) {
        effects.fireTrail(ball.mesh.position);
    }

    if (spotlight) {
        spotlight.target.position.copy(ball.mesh.position);
    }

    if (guestState.next) {
        hud.updateTimer(Math.max(0, guestState.next.t));
        const gt = guestState.next.t;
        if (gt <= 10 && gt > 0) {
            const pulse = Math.sin(gt * Math.PI * 2) > 0;
            document.getElementById('timer').style.color = pulse ? '#ff4444' : '#ffffff';
            document.getElementById('timer').style.transform = pulse ? 'scale(1.15)' : 'scale(1)';
            court.setNeonColor(pulse ? 0xff2200 : 0x00ccff);
        } else if (gt > 10) {
            document.getElementById('timer').style.color = '';
            document.getElementById('timer').style.transform = '';
        }
    }

    updateGuestCamera(dt);
}

/* ─────────────────────── GUEST CAMERA ─── */
function updateGuestCamera(dt) {
    if (scoreCelebration) {
        scoreCelebration.timer += dt;
        const t = scoreCelebration.timer / scoreCelebration.duration;
        if (t >= 1.0) {
            scoreCelebration = null;
        } else {
            const zoomT = Math.sin(t * Math.PI);
            const hp = scoreCelebration.hoopPos;
            const celebTarget = new THREE.Vector3(
                hp.x - 6 + zoomT * 2, 7 - zoomT * 1.5, ai.position.z * 0.3
            );
            camera.position.lerp(celebTarget, 1 - Math.exp(-6 * dt));
            camera.lookAt(hp.x, hp.y, hp.z);
            return;
        }
    }

    const guestCharging = guestState.next && guestState.next.b && guestState.next.b.charging;
    const zoom = guestCharging ? 2 : 0;

    const target = new THREE.Vector3(
        ai.position.x - 10 + zoom, 9 - zoom * 0.3, ai.position.z * 0.4
    );
    camera.position.lerp(target, 1 - Math.exp(-4 * dt));

    const look = new THREE.Vector3(
        ai.position.x + 4 + (guestCharging ? 3 : 0),
        1.5 + (guestCharging ? 0.5 : 0),
        ai.position.z * 0.6
    );
    camera.lookAt(look);
}

/* ─────────────────────── STATE INTERPOLATION (GUEST) ─── */
function applyInterpolatedState(dt) {
    if (!guestState.next) return;
    const state = guestState.next;

    guestState.lerpT = Math.min(1, guestState.lerpT + dt / (guestState.tickRate / 1000));
    const t = guestState.prev ? Math.min(1, guestState.lerpT) : 1;

    // Player 1 (host player)
    if (state.p1) {
        const p = state.p1;
        if (guestState.prev && guestState.prev.p1) {
            const pp = guestState.prev.p1;
            player.mesh.position.x = lerp(pp.x, p.x, t);
            player.mesh.position.z = lerp(pp.z, p.z, t);
            player.mesh.rotation.y = lerpAngle(pp.ry, p.ry, t);
            player.mesh.position.y = lerp(pp.jh || 0, p.jh || 0, t);
        } else {
            player.mesh.position.x = p.x;
            player.mesh.position.z = p.z;
            player.mesh.rotation.y = p.ry;
            player.mesh.position.y = p.jh || 0;
        }
        player.isMoving = p.isMoving;
        player.isSprinting = p.isSprinting;
        player.isJumping = p.isJumping;
        player.hasBall = p.hasBall;
        player._frozen = p.frozen;
        player._shielded = p.shielded;

        if (player.leftArm && player.rightArm) {
            if (p.isJumping) {
                player.leftArm.rotation.x = -0.8;
                player.rightArm.rotation.x = -0.8;
                player.leftArm.rotation.z = -0.5;
                player.rightArm.rotation.z = 0.5;
            } else if (p.isMoving) {
                const swing = Math.sin(Date.now() * 0.008) * 0.5;
                player.leftArm.rotation.x = -swing;
                player.rightArm.rotation.x = swing;
            } else {
                player.leftArm.rotation.x *= 0.9;
                player.rightArm.rotation.x *= 0.9;
            }
        }
    }

    // Player 2 (guest = ai entity)
    if (state.p2) {
        const p = state.p2;
        if (guestState.prev && guestState.prev.p2) {
            const pp = guestState.prev.p2;
            ai.mesh.position.x = lerp(pp.x, p.x, t);
            ai.mesh.position.z = lerp(pp.z, p.z, t);
            ai.mesh.rotation.y = lerpAngle(pp.ry, p.ry, t);
            ai.mesh.position.y = lerp(pp.jh || 0, p.jh || 0, t);
        } else {
            ai.mesh.position.x = p.x;
            ai.mesh.position.z = p.z;
            ai.mesh.rotation.y = p.ry;
            ai.mesh.position.y = p.jh || 0;
        }
        ai.isMoving = p.isMoving;
        ai.isSprinting = p.isSprinting;
        ai.isJumping = p.isJumping;
        ai.hasBall = p.hasBall;
        ai._frozen = p.frozen;
        ai._shielded = p.shielded;

        if (ai.leftArm && ai.rightArm) {
            if (p.isJumping) {
                ai.leftArm.rotation.x = -0.8;
                ai.rightArm.rotation.x = -0.8;
                ai.leftArm.rotation.z = -0.5;
                ai.rightArm.rotation.z = 0.5;
            } else if (p.isMoving) {
                const swing = Math.sin(Date.now() * 0.008) * 0.5;
                ai.leftArm.rotation.x = -swing;
                ai.rightArm.rotation.x = swing;
            } else {
                ai.leftArm.rotation.x *= 0.9;
                ai.rightArm.rotation.x *= 0.9;
            }
        }
    }

    // Ball
    if (state.b) {
        const b = state.b;
        if (guestState.prev && guestState.prev.b) {
            const pb = guestState.prev.b;
            ball.mesh.position.x = lerp(pb.x, b.x, t);
            ball.mesh.position.y = lerp(pb.y, b.y, t);
            ball.mesh.position.z = lerp(pb.z, b.z, t);
        } else {
            ball.mesh.position.x = b.x;
            ball.mesh.position.y = b.y;
            ball.mesh.position.z = b.z;
        }
        ball.state = b.state;
        ball.charging = b.charging;
        ball.chargePower = b.chargePower;
        if (b.scale) ball.mesh.scale.setScalar(b.scale);

        // Shot meter for guest's own charging
        if (b.charging && b.holder === 'ai') {
            const dist = ball.hoopDist(court.hoopRight);
            const ideal = ball.idealCharge(dist);
            hud.showShotMeter(b.chargePower, ideal);
        } else if (!b.charging) {
            hud.hideShotMeter();
            ball.accuracyRing.visible = false;
        }
    }

    // Scores
    if (state.s) {
        playerScore = state.s[0];
        aiScore = state.s[1];
        hud.updateScore(playerScore, aiScore);
    }

    // Game over
    if (state.gs === 'GAME_OVER' && gameState !== GameState.GAME_OVER) {
        gameState = GameState.GAME_OVER;
        showGameOver();
    }

    // Events from host
    if (state.ev && state.ev.length > 0) {
        state.ev.forEach(ev => {
            switch (ev.type) {
                case 'score': {
                    const hoopPos = court.hoopRight;
                    if (ev.isThreePointer) {
                        effects.threePointerEffect(hoopPos);
                        crowds.cheer(2);
                        sound.crowdCheer(2);
                    } else {
                        effects.scoreEffect(hoopPos);
                        crowds.cheer(1);
                        sound.crowdCheer(1);
                    }
                    court.rimFlare();
                    court.pushNet(ev.isThreePointer ? 4 : 3);
                    court.pulseLines(ev.isThreePointer ? 0xffdd00 : 0xffaa00, 0.6);
                    effects.netPushEffect(hoopPos);
                    scoreCelebration = { timer: 0, duration: 0.8, hoopPos: hoopPos.clone() };

                    // Message from guest's perspective
                    if (ev.scorer === 'ai') {
                        hud.showMessage(ev.isThreePointer ? '3-POINTER! +3' : 'SCORE! +2', 1500);
                    } else {
                        hud.showMessage(ev.isThreePointer ? 'P2 3-POINTER!' : 'P2 SCORES!', 1500);
                    }
                    sound.swish();
                    break;
                }
                case 'shove':
                    effects.shoveEffect(ev.by === 'player' ? ai.position : player.position);
                    effects.shake(0.2, 0.15);
                    if (ev.knockdown) {
                        hud.showMessage(ev.by === 'player' ? 'KNOCKDOWN!' : 'P2 KNOCKDOWN!', 1100);
                        effects.knockdownEffect(ev.by === 'player' ? ai.position : player.position);
                    } else {
                        hud.showMessage(ev.by === 'player' ? 'SHOVE!' : 'P2 SHOVES!', 600);
                    }
                    sound.steal();
                    break;
                case 'message':
                    hud.showMessage(ev.text, ev.dur || 1200);
                    break;
                case 'game_over':
                    gameState = GameState.GAME_OVER;
                    showGameOver();
                    break;
            }
        });
    }

    // Sync powerup state for guest
    if (state.pw) {
        // Sync guest's own powerup slot (host's p2Slot → guest's playerSlot)
        if (state.pw.p2Slot) {
            const type = ALL_POWERUPS.find(p => p.id === state.pw.p2Slot);
            if (type && (!powerups.playerSlot || powerups.playerSlot.type.id !== state.pw.p2Slot)) {
                powerups.playerSlot = { type: type };
                powerups.updateSlotUI();
            }
        } else if (powerups.playerSlot) {
            powerups.playerSlot = null;
            powerups.updateSlotUI();
        }

        // Reconcile orb meshes by uid so guest sees the same orbs as host
        if (state.pw.orbs) {
            const hostUids = new Set(state.pw.orbs.map(o => o.uid));
            const guestUids = new Set(powerups.orbs.map(o => o.uid));

            // Remove orbs that no longer exist on host (collected or expired)
            for (let i = powerups.orbs.length - 1; i >= 0; i--) {
                if (!hostUids.has(powerups.orbs[i].uid)) {
                    powerups.removeOrb(i);
                }
            }

            // Spawn orbs that exist on host but not yet on guest
            for (const ho of state.pw.orbs) {
                if (!guestUids.has(ho.uid)) {
                    powerups.spawnOrbAt(ho.id, ho.x, ho.z, ho.uid, ho.phase);
                }
            }
        }
    }
}

/* ─────────────────────── STATE PACKETS ─── */
function buildHostPacket() {
    return {
        t: gameTime,
        s: [playerScore, aiScore],
        gs: gameState,
        p1: {
            x: player.mesh.position.x, z: player.mesh.position.z,
            ry: player.mesh.rotation.y, isMoving: player.isMoving,
            isSprinting: player.isSprinting, isJumping: player.isJumping,
            jh: player.jumpHeight, hasBall: player.hasBall,
            frozen: !!player._frozen, shielded: !!player._shielded
        },
        p2: {
            x: ai.mesh.position.x, z: ai.mesh.position.z,
            ry: ai.mesh.rotation.y, isMoving: ai.isMoving,
            isSprinting: ai.isSprinting, isJumping: ai.isJumping,
            jh: ai.jumpHeight, hasBall: ai.hasBall,
            frozen: !!ai._frozen, shielded: !!ai._shielded
        },
        b: {
            x: ball.mesh.position.x, y: ball.mesh.position.y,
            z: ball.mesh.position.z, state: ball.state,
            charging: ball.charging, chargePower: ball.chargePower,
            scale: ball.mesh.scale.x,
            holder: ball.holder === player ? 'player' : (ball.holder === ai ? 'ai' : null)
        },
        pw: {
            p1Slot: powerups.playerSlot ? powerups.playerSlot.type.id : null,
            p2Slot: powerups.aiSlot ? powerups.aiSlot.type.id : null,
            p1Active: powerups.playerActive ? powerups.playerActive.type.id : null,
            p2Active: powerups.aiActive ? powerups.aiActive.type.id : null,
            orbs: powerups.orbs.map(o => ({
                uid: o.uid, id: o.type.id,
                x: o.mesh.position.x, z: o.mesh.position.z,
                phase: o.phase
            }))
        },
        ev: pendingEvents.splice(0)
    };
}

function buildGuestPacket() {
    return {
        w: !!input.keys['KeyW'], s: !!input.keys['KeyS'],
        a: !!input.keys['KeyA'], d: !!input.keys['KeyD'],
        shift: !!(input.keys['ShiftLeft'] || input.keys['ShiftRight']),
        space: !!input.keys['Space'], q: !!input.keys['KeyQ'],
        e: !!input.keys['KeyE'], click: !!input.mouseClick
    };
}

/* ─────────────────────── RESIZE ─── */
function onResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

/* ─────────────────────── START ─── */
init();
