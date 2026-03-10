/* ── ball.js ── Basketball physics, charged shooting, scoring ── */

const BallState = {
    HELD: 'HELD',
    FREE: 'FREE',
    AIRBORNE: 'AIRBORNE'
};

class Ball {
    constructor(scene) {
        this.scene = scene;
        this.radius = 0.25;
        this.gravity = -22;
        this.state = BallState.FREE;
        this.velocity = new THREE.Vector3();
        this.holder = null;

        // Shot charging
        this.charging = false;
        this.chargePower = 0;
        this.maxChargeTime = 1.5;          // seconds to full charge

        // Scoring
        this.shotOrigin = null;            // where the shot was taken (for 3-pt check)
        this.scoreEvent = null;            // set on the frame a score is detected
        this.prevY = 0;                    // previous-frame Y for rim-crossing check
        this.pickupCooldown = 0;
        this._lastShooter = null;       // 'player' or 'ai' — for half-court scorer attribution

        // Mesh
        this.mesh = this.createMesh();
        this.mesh.position.set(5, this.radius, 0);
        this.scene.add(this.mesh);
        this.position = this.mesh.position;

        // Accuracy ring indicator (replaces aim line for auto-aim)
        this.accuracyRing = this.createAccuracyRing();
    }

    /* ───────────── mesh (pebbled basketball) ───────────── */
    createMesh() {
        // Canvas bump map for pebbled leather texture
        const bumpCanvas = document.createElement('canvas');
        bumpCanvas.width = 128;
        bumpCanvas.height = 128;
        const bCtx = bumpCanvas.getContext('2d');
        bCtx.fillStyle = '#808080';
        bCtx.fillRect(0, 0, 128, 128);
        for (let i = 0; i < 400; i++) {
            const bx = Math.random() * 128;
            const by = Math.random() * 128;
            const br = 1 + Math.random() * 2;
            bCtx.fillStyle = Math.random() > 0.5 ? '#909090' : '#707070';
            bCtx.beginPath();
            bCtx.arc(bx, by, br, 0, Math.PI * 2);
            bCtx.fill();
        }
        const bumpMap = new THREE.CanvasTexture(bumpCanvas);

        const geo = new THREE.SphereGeometry(this.radius, 20, 16);
        const mat = new THREE.MeshStandardMaterial({
            color: 0xee6600, roughness: 0.55, metalness: 0.05,
            bumpMap: bumpMap, bumpScale: 0.02
        });
        const sphere = new THREE.Mesh(geo, mat);
        sphere.castShadow = true;

        // Seam lines
        const seamMat = new THREE.LineBasicMaterial({ color: 0x3a2000 });
        const r = this.radius * 1.005;

        const hPts = [];
        for (let i = 0; i <= 32; i++) {
            const a = (i / 32) * Math.PI * 2;
            hPts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
        }
        sphere.add(new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(hPts), seamMat));

        const vPts = [];
        for (let i = 0; i <= 32; i++) {
            const a = (i / 32) * Math.PI * 2;
            vPts.push(new THREE.Vector3(0, Math.cos(a) * r, Math.sin(a) * r));
        }
        sphere.add(new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(vPts), seamMat));

        return sphere;
    }

    /* ───────────── accuracy ring indicator ───────────── */
    createAccuracyRing() {
        const ringGeo = new THREE.RingGeometry(0.35, 0.5, 32);
        const ringMat = new THREE.MeshBasicMaterial({
            color: 0x44ff44,
            transparent: true,
            opacity: 0.6,
            side: THREE.DoubleSide,
            depthWrite: false
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = -Math.PI / 2;
        ring.visible = false;
        this.scene.add(ring);
        return ring;
    }

    updateAccuracyRing(accuracy, hoopPos, charge) {
        this.accuracyRing.visible = true;

        // Position at hoop
        this.accuracyRing.position.set(hoopPos.x, hoopPos.y + 0.05, hoopPos.z);

        // Color: green (high accuracy) → yellow → red (low accuracy)
        const r = accuracy < 0.5 ? 1.0 : 1.0 - (accuracy - 0.5) * 2;
        const g = accuracy > 0.5 ? 1.0 : accuracy * 2;
        this.accuracyRing.material.color.setRGB(r, g, 0.1);

        // Pulse size with charge timing
        const pulse = 1 + Math.sin(Date.now() * 0.008) * 0.15;
        const baseScale = 0.7 + accuracy * 0.8;  // bigger ring = more accurate
        this.accuracyRing.scale.setScalar(baseScale * pulse);

        // Opacity based on accuracy
        this.accuracyRing.material.opacity = 0.35 + accuracy * 0.45;
    }

    /* ───────────── shot helpers ───────────── */
    calcThrowVelocity(dir, charge) {
        const hSpeed = 3 + charge * 16;                // 3 – 19
        const peakH  = 2 + charge * 4;                 // 2 – 6  (above ball)
        const vy = Math.sqrt(Math.max(0.1, 2 * Math.abs(this.gravity) * peakH));
        return new THREE.Vector3(dir.x * hSpeed, vy, dir.z * hSpeed);
    }

    idealCharge(hoopDist) {
        return Math.min(1, Math.max(0.05, (hoopDist - 2) / 25));
    }

    calcAccuracy(charge, hoopDist, isMoving, defenderDist) {
        const ideal      = this.idealCharge(hoopDist);
        const chargeDiff = Math.abs(charge - ideal);
        const chargeAcc  = Math.max(0, 1 - chargeDiff * 2.0);
        const distAcc    = Math.max(0.25, 1 - hoopDist / 45);
        const movePen    = isMoving ? 0.70 : 1.0;
        // Defender proximity: close = heavy penalty, far = no penalty
        const defPen     = defenderDist !== undefined
            ? Math.min(1.0, 0.4 + defenderDist / 5)
            : 1.0;

        // Sweet spot bonus: reward precise charge timing (additive, survives other penalties)
        const sweetSpotThreshold = 0.08;
        const sweetSpotBonus = chargeDiff < sweetSpotThreshold
            ? 0.20 * (1 - chargeDiff / sweetSpotThreshold)
            : 0;

        return Math.max(0.05, Math.min(1.0,
            chargeAcc * distAcc * movePen * defPen + sweetSpotBonus));
    }

    hoopDist(hoopPos) {
        const dx = this.mesh.position.x - hoopPos.x;
        const dz = this.mesh.position.z - hoopPos.z;
        return Math.sqrt(dx * dx + dz * dz);
    }

    /* ───────────── update ───────────── */
    update(player, input, dt, court, ai) {
        this.pickupCooldown = Math.max(0, this.pickupCooldown - dt);
        this.scoreEvent = null;

        switch (this.state) {
            case BallState.HELD:
                // Only run player-held logic if player is the holder
                if (this.holder === player) {
                    this.updateHeld(player, input, dt, court, ai);
                }
                // AI-held ball positioning is handled in ai.js
                break;
            case BallState.AIRBORNE: this.updateAirborne(dt, court); break;
            case BallState.FREE:     this.updateFree(player, dt);   break;
        }
    }

    /* ── HELD ── */
    updateHeld(player, input, dt, court, ai) {
        // Auto-aim: always target the hoop
        const aimDir = new THREE.Vector3()
            .subVectors(court.hoopRight, player.position);
        aimDir.y = 0;
        if (aimDir.lengthSq() < 0.01) aimDir.set(1, 0, 0);
        aimDir.normalize();

        // Ball follows player with subtle dribble bob
        const bob = Math.sin(Date.now() * 0.008) * 0.04;
        this.mesh.position.set(
            player.position.x + aimDir.x * 0.75,
            0.85 + bob,
            player.position.z + aimDir.z * 0.75
        );

        // Dribble sound on bob downbeat
        if (this._lastBob === undefined) this._lastBob = 0;
        const curBob = Math.sin(Date.now() * 0.008);
        if (this._lastBob >= 0 && curBob < 0) {
            if (typeof sound !== 'undefined') sound.dribble();
        }
        this._lastBob = curBob;

        // Defender distance for accuracy
        const defenderDist = ai ? player.position.distanceTo(ai.position) : Infinity;

        const spaceDown = !!input.keys['Space'];

        if (spaceDown) {
            /* ── Charging ── */
            if (!this.charging) {
                this.charging = true;
                this.chargePower = 0;
            }
            this.chargePower = Math.min(1, this.chargePower + dt / this.maxChargeTime);

            // Accuracy ring indicator at hoop (replaces aim line)
            const dist = this.hoopDist(court.hoopRight);
            const acc  = this.calcAccuracy(this.chargePower, dist, player.isMoving, defenderDist);
            this.updateAccuracyRing(acc, court.hoopRight, this.chargePower);

            // HUD power meter + sweet-spot marker
            const ideal = this.idealCharge(dist);
            hud.showShotMeter(this.chargePower, ideal);

        } else if (this.charging) {
            /* ── Release shot ── */
            this.charging = false;
            this.accuracyRing.visible = false;
            hud.hideShotMeter();

            this.shotOrigin = player.position.clone();

            // Base velocity (auto-aimed at hoop)
            const baseVel = this.calcThrowVelocity(aimDir, this.chargePower);

            // Accuracy offset (includes defender proximity)
            const dist = this.hoopDist(court.hoopRight);
            const acc  = this.calcAccuracy(this.chargePower, dist, player.isMoving, defenderDist);
            const off  = (1 - acc) * 1.8;

            this.velocity.set(
                baseVel.x + (Math.random() - 0.5) * off,
                baseVel.y + (Math.random() - 0.5) * off * 0.3,
                baseVel.z + (Math.random() - 0.5) * off
            );

            if (typeof sound !== 'undefined') sound.shotRelease();

            this._lastShooter = 'player';
            this.prevY = this.mesh.position.y;
            this.state = BallState.AIRBORNE;
            player.hasBall = false;
            this.holder = null;
            this.pickupCooldown = 1.2;

            // Trigger player jump animation on shot
            player.jumpVelocity = 6;
            player.isJumping = true;
        }
    }

    /* ── AIRBORNE ── */
    updateAirborne(dt, court) {
        this.prevY = this.mesh.position.y;

        // Gravity + movement
        this.velocity.y += this.gravity * dt;
        this.mesh.position.x += this.velocity.x * dt;
        this.mesh.position.y += this.velocity.y * dt;
        this.mesh.position.z += this.velocity.z * dt;

        // Spin
        this.mesh.rotation.x += 6 * dt;
        this.mesh.rotation.z += 2 * dt;

        // ── Scoring detection ──
        this.checkScoring(court);

        // ── Backboard collision ──
        this.checkBackboard(court);

        // ── Ground bounce ──
        if (this.mesh.position.y <= this.radius) {
            this.mesh.position.y = this.radius;
            if (Math.abs(this.velocity.y) > 1) {
                if (typeof sound !== 'undefined') sound.bounce(Math.abs(this.velocity.y));
                this.velocity.y *= -0.5;
                this.velocity.x *= 0.8;
                this.velocity.z *= 0.8;
            } else {
                this.velocity.y = 0;
                this.state = BallState.FREE;
            }
        }

        // ── Court-line boundaries (ball stays within court lines) ──
        if (Math.abs(this.mesh.position.z) > 10) {
            this.mesh.position.z = Math.sign(this.mesh.position.z) * 10;
            this.velocity.z *= -0.6;
        }
        if (this.mesh.position.x < 0) {
            this.mesh.position.x = 0;
            this.velocity.x *= -0.6;
        }
        if (this.mesh.position.x > 20) {
            this.mesh.position.x = 20;
            this.velocity.x *= -0.6;
        }
    }

    checkScoring(court) {
        const rimY = court.hoopHeight;
        if (this.velocity.y >= 0 || this.prevY < rimY || this.mesh.position.y >= rimY) return;

        // Single hoop — both teams score here
        const rx = this.mesh.position.x - court.hoopRight.x;
        const rz = this.mesh.position.z - court.hoopRight.z;
        if (Math.sqrt(rx * rx + rz * rz) < court.rimRadius * 0.95) {
            const isThree = this.shotOrigin &&
                court.isInThreePointRange(this.shotOrigin);
            if (typeof sound !== 'undefined') sound.swish();
            this.scoreEvent = {
                scorer: this._lastShooter || 'player',
                points: isThree ? 3 : 2,
                isThreePointer: !!isThree
            };
        }
    }

    checkBackboard(court) {
        const hy = court.hoopHeight;
        // Right backboard only (~x 19.2)
        if (this.velocity.x > 0 &&
            this.mesh.position.x > 18.8 && this.mesh.position.x < 19.5 &&
            this.mesh.position.y > hy - 0.3 && this.mesh.position.y < hy + 1.5 &&
            Math.abs(this.mesh.position.z) < 1.2) {
            this.velocity.x *= -0.55;
            this.mesh.position.x = 18.8;
            // Rim/backboard bounce sparks
            if (typeof effects !== 'undefined') {
                effects.rimBounce(this.mesh.position.clone());
            }
            if (typeof sound !== 'undefined') {
                sound.backboardHit();
                sound.rimHit();
            }
        }
    }

    /* ── FREE ── */
    updateFree(player, dt) {
        const friction = 1 - 3 * dt;
        this.velocity.x *= friction;
        this.velocity.z *= friction;

        this.mesh.position.x += this.velocity.x * dt;
        this.mesh.position.z += this.velocity.z * dt;
        this.mesh.position.y = this.radius;

        // Clamp free ball to court lines
        this.mesh.position.x = Math.max(0, Math.min(20, this.mesh.position.x));
        this.mesh.position.z = Math.max(-10, Math.min(10, this.mesh.position.z));

        const spd = Math.sqrt(this.velocity.x ** 2 + this.velocity.z ** 2);
        if (spd > 0.05) this.mesh.rotation.x += spd * dt * 3;

        // Auto-pickup (respects cooldown)
        if (!player.hasBall && this.pickupCooldown <= 0) {
            const dist = this.mesh.position.distanceTo(player.position);
            if (dist < 1.3) {
                this.state = BallState.HELD;
                this.holder = player;
                player.hasBall = true;
            }
        }
    }

    /* ── Reset ── */
    reset() {
        this.mesh.position.set(5, this.radius, 0);
        this.velocity.set(0, 0, 0);
        this.state = BallState.FREE;
        this.holder = null;
        this.charging = false;
        this.chargePower = 0;
        this.accuracyRing.visible = false;
        this.pickupCooldown = 0;
        this._lastShooter = null;
    }
}
