/* ── ai.js ── AI opponent with state machine (half-court) ── */

const AIState = {
    DEFEND: 'DEFEND',
    CHASE_BALL: 'CHASE_BALL',
    ATTACK: 'ATTACK',
    TAKE_BACK: 'TAKE_BACK',
    SEEK_POWERUP: 'SEEK_POWERUP',
    USE_POWERUP: 'USE_POWERUP'
};

const Difficulty = {
    ROOKIE:  { reaction: 0.8, missRate: 0.50, powerupSeek: 0.2, stealChance: 0.15, blockChance: 0.10, name: 'Rookie' },
    PRO:     { reaction: 0.4, missRate: 0.25, powerupSeek: 0.5, stealChance: 0.30, blockChance: 0.25, name: 'Pro' },
    LEGEND:  { reaction: 0.1, missRate: 0.10, powerupSeek: 0.8, stealChance: 0.45, blockChance: 0.40, name: 'Legend' }
};

class AI {
    constructor(scene, difficulty) {
        this.scene = scene;
        this.diff = difficulty || Difficulty.PRO;
        this.state = AIState.DEFEND;

        // Movement
        this.moveSpeed = 7;
        this.position = new THREE.Vector3(4, 0, 3);
        this.hasBall = false;
        this.isMoving = false;

        // Take-back (set by main.js)
        this.mustTakeBack = false;

        // Timers
        this.reactionTimer = 0;
        this.shotTimer = 0;
        this.stateTimer = 0;
        this.stealCooldown = 0;

        // Shove system
        this.shoveCooldown = 0;
        this.shoveCount = 0;
        this._knockedDown = false;
        this._knockdownTimer = 0;
        this._shoving = false;
        this._shoveAnimTimer = 0;
        this._knockbackDir = new THREE.Vector3();
        this._knockbackTimer = 0;
        this._knockbackSpeed = 0;

        // Shot settings
        this.shotDelay = 1.0 + this.diff.reaction;

        // Create mesh (red capsule)
        this.mesh = this.createMesh();
        this.mesh.position.copy(this.position);
        this.scene.add(this.mesh);
    }

    createMesh() {
        const group = new THREE.Group();
        const color = 0xff3333;
        const jerseyMat = new THREE.MeshStandardMaterial({
            color, roughness: 0.45, metalness: 0.15
        });

        // Torso (leaner, tapered)
        const bodyGeo = new THREE.CylinderGeometry(0.35, 0.38, 1.0, 12);
        const body = new THREE.Mesh(bodyGeo, jerseyMat);
        body.position.y = 0.55;
        body.castShadow = true;
        group.add(body);
        this.bodyMesh = body;  // store for glow effects

        // Shoulders (wider for athletic look)
        const shoulderGeo = new THREE.CylinderGeometry(0.48, 0.42, 0.15, 12);
        const shoulders = new THREE.Mesh(shoulderGeo, jerseyMat);
        shoulders.position.y = 1.0;
        shoulders.castShadow = true;
        group.add(shoulders);

        // Shorts (darker red)
        const shortsGeo = new THREE.CylinderGeometry(0.40, 0.34, 0.3, 12);
        const shortsMat = new THREE.MeshStandardMaterial({
            color: 0x991a1a, roughness: 0.6, metalness: 0.05
        });
        const shorts = new THREE.Mesh(shortsGeo, shortsMat);
        shorts.position.y = 0.15;
        shorts.castShadow = true;
        group.add(shorts);

        // Head
        const headGeo = new THREE.SphereGeometry(0.28, 14, 12);
        const headMat = new THREE.MeshStandardMaterial({
            color: 0x8d6e4c, roughness: 0.55, metalness: 0.05
        });
        const head = new THREE.Mesh(headGeo, headMat);
        head.position.y = 1.35;
        head.castShadow = true;
        group.add(head);

        // Visor
        const visorGeo = new THREE.BoxGeometry(0.25, 0.08, 0.12);
        const visorMat = new THREE.MeshStandardMaterial({
            color: 0xff4444, emissive: 0xff2222, emissiveIntensity: 0.7
        });
        const visor = new THREE.Mesh(visorGeo, visorMat);
        visor.position.set(0, 1.35, -0.26);
        group.add(visor);

        // Stripe
        const stripeGeo = new THREE.CylinderGeometry(0.40, 0.40, 0.06, 12);
        const stripeMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.6 });
        const stripe = new THREE.Mesh(stripeGeo, stripeMat);
        stripe.position.y = 0.7;
        group.add(stripe);

        // ── Arms (same structure as player) ──
        const skinMat = new THREE.MeshStandardMaterial({
            color: 0x8d6e4c, roughness: 0.55, metalness: 0.05
        });
        const armJerseyMat = new THREE.MeshStandardMaterial({
            color, roughness: 0.45, metalness: 0.15
        });

        // Left arm
        const leftArmGroup = new THREE.Group();
        const upperArmL = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.4, 8), armJerseyMat);
        upperArmL.position.y = -0.2;
        leftArmGroup.add(upperArmL);
        const forearmL = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.35, 8), skinMat);
        forearmL.position.y = -0.58;
        leftArmGroup.add(forearmL);
        leftArmGroup.position.set(-0.50, 0.95, 0);
        group.add(leftArmGroup);
        this.leftArm = leftArmGroup;

        // Right arm
        const rightArmGroup = new THREE.Group();
        const upperArmR = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.4, 8), armJerseyMat);
        upperArmR.position.y = -0.2;
        rightArmGroup.add(upperArmR);
        const forearmR = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.35, 8), skinMat);
        forearmR.position.y = -0.58;
        rightArmGroup.add(forearmR);
        rightArmGroup.position.set(0.50, 0.95, 0);
        group.add(rightArmGroup);
        this.rightArm = rightArmGroup;

        return group;
    }

    /* ── Main update ── */
    update(dt, ball, player, court) {
        this.stealCooldown = Math.max(0, this.stealCooldown - dt);
        this.stateTimer += dt;
        this.position.copy(this.mesh.position);

        // ── Shove cooldown & animation ticks ──
        this.shoveCooldown = Math.max(0, this.shoveCooldown - dt);
        if (this._shoveAnimTimer > 0) {
            this._shoveAnimTimer -= dt;
            if (this._shoveAnimTimer <= 0) this._shoving = false;
        }

        // ── Knockback slide ──
        if (this._knockbackTimer > 0) {
            this._knockbackTimer -= dt;
            const slideSpeed = this._knockbackSpeed * (this._knockbackTimer / 0.25);
            this.mesh.position.x += this._knockbackDir.x * slideSpeed * dt;
            this.mesh.position.z += this._knockbackDir.z * slideSpeed * dt;
        }

        // ── Knockdown: freeze AI, animate falling sideways ──
        if (this._knockedDown) {
            this._knockdownTimer -= dt;
            const progress = Math.min(1, (1.0 - this._knockdownTimer) * 3);
            this.mesh.rotation.z = (Math.PI / 2) * progress;
            this.mesh.position.y = Math.max(-0.1, this.mesh.position.y - 8 * dt);
            if (this._knockdownTimer <= 0) {
                this._knockedDown = false;
                this.shoveCount = 0;
                this.mesh.rotation.z = 0;
                this.mesh.position.y = 0;
            }
            this.position.copy(this.mesh.position);
            return;
        }

        if (this._frozen) return;

        this.reactionTimer -= dt;
        if (this.reactionTimer > 0) return;

        this.decideState(ball, player, court);

        switch (this.state) {
            case AIState.DEFEND:     this.doDefend(dt, ball, player, court); break;
            case AIState.CHASE_BALL: this.doChaseBall(dt, ball, court);      break;
            case AIState.ATTACK:     this.doAttack(dt, ball, player, court); break;
            case AIState.TAKE_BACK:  this.doTakeBack(dt, ball, court);       break;
        }

        // Clamp to court lines (slight buffer inside)
        this.mesh.position.x = Math.max(0.5, Math.min(19.5, this.mesh.position.x));
        this.mesh.position.z = Math.max(-9.5, Math.min(9.5, this.mesh.position.z));
        this.position.copy(this.mesh.position);

        this.updateFacing(dt);
        this.updateArms(dt);
    }

    /* ── Arm animation ── */
    updateArms(dt) {
        if (!this.leftArm || !this.rightArm) return;
        if (this._shoving) {
            // Both arms thrust forward — peaks at mid-animation
            const progress = 1.0 - (this._shoveAnimTimer / 0.35);
            const thrust = -1.4 * Math.sin(progress * Math.PI);
            this.leftArm.rotation.x  = thrust;
            this.rightArm.rotation.x = thrust;
            this.leftArm.rotation.z  = -0.3 * (1 - progress);
            this.rightArm.rotation.z =  0.3 * (1 - progress);
        } else if (this.isMoving) {
            const swing = Math.sin(Date.now() * 0.008) * 0.5;
            this.leftArm.rotation.x = -swing;
            this.rightArm.rotation.x = swing;
            this.leftArm.rotation.z = 0;
            this.rightArm.rotation.z = 0;
        } else {
            this.leftArm.rotation.x *= 0.9;
            this.rightArm.rotation.x *= 0.9;
            this.leftArm.rotation.z *= 0.9;
            this.rightArm.rotation.z *= 0.9;
        }
    }

    /* ── State decision ── */
    decideState(ball, player, court) {
        const ballFree = ball.state === BallState.FREE;
        const iHaveBall = this.hasBall;

        if (iHaveBall) {
            if (this.mustTakeBack) {
                this.setState(AIState.TAKE_BACK);
            } else {
                this.setState(AIState.ATTACK);
            }
        } else if (ballFree) {
            this.setState(AIState.CHASE_BALL);
        } else {
            this.setState(AIState.DEFEND);
        }
    }

    setState(newState) {
        if (this.state !== newState) {
            this.state = newState;
            this.stateTimer = 0;
            this.reactionTimer = this.diff.reaction * (0.5 + Math.random() * 0.5);
        }
    }

    /* ── TAKE_BACK: dribble behind take-back line before attacking ── */
    doTakeBack(dt, ball, court) {
        if (!this.hasBall) { this.setState(AIState.CHASE_BALL); return; }

        // Move behind take-back line (x < 7)
        const targetX = 4;
        const targetZ = this.position.z * 0.5;
        this.moveToward(targetX, targetZ, dt);

        // Check if behind the line
        if (this.position.x < court.takeBackX) {
            this.mustTakeBack = false;
            this.setState(AIState.ATTACK);
        }

        // Position ball while dribbling back
        if (ball.state === BallState.HELD && ball.holder === this) {
            ball.mesh.position.set(
                this.position.x - 0.5,
                0.85 + Math.sin(Date.now() * 0.008) * 0.04,
                this.position.z
            );
        }
    }

    /* ── DEFEND: position between player and hoop ── */
    doDefend(dt, ball, player, court) {
        // AI defends the single hoop at x=18
        const hoopX = 18;
        const targetX = (player.position.x + hoopX) / 2;
        const targetZ = player.position.z * 0.6;
        // Stay in defensive area near hoop
        const tx = Math.max(10, Math.min(19, targetX));

        this.moveToward(tx, targetZ, dt);

        // Try to shove if player is close and has ball
        if (ball.state === BallState.HELD && ball.holder === player) {
            this.tryShove(ball, player);
        }
    }

    /* ── CHASE_BALL: go get a loose ball ── */
    doChaseBall(dt, ball, court) {
        this.moveToward(ball.position.x, ball.position.z, dt, 1.1);

        if (!this.hasBall && ball.state === BallState.FREE && ball.pickupCooldown <= 0) {
            const dist = this.mesh.position.distanceTo(ball.position);
            if (dist < 1.3) {
                ball.state = BallState.HELD;
                ball.holder = this;
                this.hasBall = true;
                this.shotTimer = 0;
            }
        }
    }

    /* ── ATTACK: dribble toward hoop and shoot ── */
    doAttack(dt, ball, player, court) {
        if (!this.hasBall) { this.setState(AIState.CHASE_BALL); return; }

        this.shotTimer += dt;

        // Target: single hoop at x=18
        const hoopPos = court.hoopRight;
        const distToHoop = Math.sqrt(
            (this.position.x - hoopPos.x) ** 2 +
            (this.position.z - hoopPos.z) ** 2
        );

        if (distToHoop > 8) {
            // Approach hoop from behind (lower x)
            this.moveToward(hoopPos.x - 6, hoopPos.z, dt);
        } else if (distToHoop > 4) {
            // In shooting range — slight lateral movement
            const wobble = Math.sin(this.stateTimer * 2) * 3;
            this.moveToward(this.position.x + 1, wobble, dt, 0.5);
        }

        // Position ball in front of AI (toward hoop)
        if (ball.state === BallState.HELD && ball.holder === this) {
            const dir = new THREE.Vector3(hoopPos.x - this.position.x, 0, hoopPos.z - this.position.z).normalize();
            ball.mesh.position.set(
                this.position.x + dir.x * 0.75,
                0.85 + Math.sin(Date.now() * 0.008) * 0.04,
                this.position.z + dir.z * 0.75
            );
        }

        const inRange = distToHoop < 12;
        const waited = this.shotTimer > this.shotDelay;
        if (inRange && waited) {
            this.shoot(ball, court);
        }
    }

    /* ── Shoot ── */
    shoot(ball, court) {
        if (!this.hasBall) return;

        const hoopPos = court.hoopRight;  // single hoop
        const dx = hoopPos.x - this.position.x;
        const dz = hoopPos.z - this.position.z;
        const dist = Math.sqrt(dx * dx + dz * dz);
        const dir = new THREE.Vector3(dx / dist, 0, dz / dist);

        const idealCharge = Math.min(1, Math.max(0.1, (dist - 2) / 25));
        const chargeError = (Math.random() - 0.5) * this.diff.missRate * 0.6;
        const charge = Math.max(0.1, Math.min(1, idealCharge + chargeError));

        const hSpeed = 3 + charge * 16;
        const peakH = 2 + charge * 4;
        const vy = Math.sqrt(Math.max(0.1, 2 * 22 * peakH));

        const miss = this.diff.missRate;
        const off = miss * 2;

        ball.velocity.set(
            dir.x * hSpeed + (Math.random() - 0.5) * off,
            vy + (Math.random() - 0.5) * off * 0.3,
            dir.z * hSpeed + (Math.random() - 0.5) * off
        );

        if (typeof sound !== 'undefined') sound.shotRelease();

        ball._lastShooter = 'ai';
        ball.shotOrigin = this.position.clone();
        ball.prevY = ball.mesh.position.y;
        ball.state = BallState.AIRBORNE;
        ball.holder = null;
        ball.pickupCooldown = 1.2;
        this.hasBall = false;
        this.shotTimer = 0;
    }

    /* ── Shove attempt (replaces steal) ── */
    tryShove(ball, player) {
        if (this.shoveCooldown > 0) return;
        if (player._shielded || player._knockedDown) return;
        const dist = this.mesh.position.distanceTo(player.position);
        if (dist > 2.0) return;

        this.shoveCooldown = 1.0;
        this.startShoveAnimation();

        if (player.hasBall) {
            player.hasBall = false;
            ball.holder = null;
            ball.state = BallState.FREE;
            ball.mesh.position.set(
                player.position.x + (Math.random() - 0.5) * 0.4,
                ball.radius,
                player.position.z + (Math.random() - 0.5) * 0.4
            );
            ball.velocity.set(
                (Math.random() - 0.5) * 1.5,
                1.0,
                (Math.random() - 0.5) * 1.5
            );
            ball.state = BallState.AIRBORNE;
            ball.pickupCooldown = 0.5;
        }

        player.receiveShove(this.mesh.position);
        return true;
    }

    /* ── Trigger shove arm animation ── */
    startShoveAnimation() {
        this._shoving = true;
        this._shoveAnimTimer = 0.35;
    }

    /* ── Called when this AI is shoved by the player ── */
    receiveShove(shoverPosition) {
        if (this._knockedDown) return;
        this.shoveCount++;
        const dir = new THREE.Vector3()
            .subVectors(this.mesh.position, shoverPosition)
            .setY(0).normalize();
        if (dir.lengthSq() < 0.001) dir.set(1, 0, 0);
        this._knockbackDir.copy(dir);
        this._knockbackTimer = 0.25;
        this._knockbackSpeed = 6.0;
        if (this.shoveCount >= 3) {
            this._knockedDown = true;
            this._knockdownTimer = 1.0;
            this.shoveCount = 0;
        }
    }

    /* ── Movement helper ── */
    moveToward(tx, tz, dt, speedMult) {
        speedMult = speedMult || 1;
        const dx = tx - this.mesh.position.x;
        const dz = tz - this.mesh.position.z;
        const dist = Math.sqrt(dx * dx + dz * dz);
        if (dist < 0.2) { this.isMoving = false; return; }

        const speed = this.moveSpeed * speedMult;
        const step = Math.min(speed * dt, dist);
        this.mesh.position.x += (dx / dist) * step;
        this.mesh.position.z += (dz / dist) * step;
        this.isMoving = true;
    }

    /* ── Facing ── */
    updateFacing(dt) {
        let targetAngle = this.mesh.rotation.y;
        if (this.isMoving) {
            // Handled by moveToward direction
        }
        if (this.state === AIState.DEFEND) {
            targetAngle = 0;  // face toward hoop/player
        }
    }

    /* ── Reset ── */
    resetPosition() {
        this.mesh.position.set(4, 0, 3);
        this.position.copy(this.mesh.position);
        this.hasBall = false;
        this.state = AIState.DEFEND;
        this.shotTimer = 0;
        this.mustTakeBack = false;
        this.shoveCooldown = 0;
        this.shoveCount = 0;
        this._knockedDown = false;
        this._knockdownTimer = 0;
        this._shoving = false;
        this._shoveAnimTimer = 0;
        this._knockbackTimer = 0;
        this.mesh.rotation.z = 0;
        this.mesh.position.y = 0;
    }
}
