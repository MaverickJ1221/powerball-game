/* ── player.js ── Player capsule, movement, controls ── */

class Player {
    constructor(scene, color, startX) {
        this.scene = scene;
        this.moveSpeed = 8;
        this.sprintSpeed = 14;
        this.hasBall = false;
        this.isMoving = false;
        this.isSprinting = false;

        // Jump animation
        this.jumpHeight = 0;
        this.jumpVelocity = 0;
        this.isJumping = false;
        this._justLanded = false;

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

        this.mesh = this.createMesh(color || 0x2288ff);
        this.mesh.position.set(startX || -5, 0, 0);
        this.scene.add(this.mesh);

        // Convenience reference
        this.position = this.mesh.position;
    }

    createMesh(color) {
        const group = new THREE.Group();
        const jerseyMat = new THREE.MeshStandardMaterial({
            color: color, roughness: 0.45, metalness: 0.15
        });

        // Torso (leaner, tapered cylinder)
        const bodyGeo = new THREE.CylinderGeometry(0.35, 0.38, 1.0, 12);
        const body = new THREE.Mesh(bodyGeo, jerseyMat);
        body.position.y = 0.55;
        body.castShadow = true;
        group.add(body);
        this.bodyMesh = body;  // store for glow effects (powerups depend on this)

        // Shoulders (wider for athletic look)
        const shoulderGeo = new THREE.CylinderGeometry(0.48, 0.42, 0.15, 12);
        const shoulderMat = new THREE.MeshStandardMaterial({
            color: color, roughness: 0.45, metalness: 0.15
        });
        const shoulders = new THREE.Mesh(shoulderGeo, shoulderMat);
        shoulders.position.y = 1.0;
        shoulders.castShadow = true;
        group.add(shoulders);

        // Shorts (darker version of team color)
        const shortsColor = new THREE.Color(color).multiplyScalar(0.6);
        const shortsGeo = new THREE.CylinderGeometry(0.40, 0.34, 0.3, 12);
        const shortsMat = new THREE.MeshStandardMaterial({
            color: shortsColor, roughness: 0.6, metalness: 0.05
        });
        const shorts = new THREE.Mesh(shortsGeo, shortsMat);
        shorts.position.y = 0.15;
        shorts.castShadow = true;
        group.add(shorts);

        // Head (sphere)
        const headGeo = new THREE.SphereGeometry(0.28, 14, 12);
        const headMat = new THREE.MeshStandardMaterial({
            color: 0xd4a574, roughness: 0.55, metalness: 0.05
        });
        const head = new THREE.Mesh(headGeo, headMat);
        head.position.y = 1.35;
        head.castShadow = true;
        group.add(head);

        // Visor (facing indicator)
        const visorGeo = new THREE.BoxGeometry(0.25, 0.08, 0.12);
        const visorMat = new THREE.MeshStandardMaterial({
            color: 0x00ffff, emissive: 0x00ffff, emissiveIntensity: 0.7
        });
        const visor = new THREE.Mesh(visorGeo, visorMat);
        visor.position.set(0, 1.35, -0.26);
        group.add(visor);

        // Stripe detail (number band)
        const stripeGeo = new THREE.CylinderGeometry(0.40, 0.40, 0.06, 12);
        const stripeMat = new THREE.MeshStandardMaterial({
            color: 0xffffff, roughness: 0.6
        });
        const stripe = new THREE.Mesh(stripeGeo, stripeMat);
        stripe.position.y = 0.7;
        group.add(stripe);

        // ── Arms (each: upper arm + forearm in a group) ──
        const skinMat = new THREE.MeshStandardMaterial({
            color: 0xd4a574, roughness: 0.55, metalness: 0.05
        });
        const armJerseyMat = new THREE.MeshStandardMaterial({
            color: color, roughness: 0.45, metalness: 0.15
        });

        // Left arm
        const leftArmGroup = new THREE.Group();
        const upperArmGeoL = new THREE.CylinderGeometry(0.09, 0.08, 0.4, 8);
        const upperArmL = new THREE.Mesh(upperArmGeoL, armJerseyMat);
        upperArmL.position.y = -0.2;
        leftArmGroup.add(upperArmL);
        const forearmGeoL = new THREE.CylinderGeometry(0.07, 0.06, 0.35, 8);
        const forearmL = new THREE.Mesh(forearmGeoL, skinMat);
        forearmL.position.y = -0.58;
        leftArmGroup.add(forearmL);
        leftArmGroup.position.set(-0.50, 0.95, 0);
        group.add(leftArmGroup);
        this.leftArm = leftArmGroup;

        // Right arm
        const rightArmGroup = new THREE.Group();
        const upperArmGeoR = new THREE.CylinderGeometry(0.09, 0.08, 0.4, 8);
        const upperArmR = new THREE.Mesh(upperArmGeoR, armJerseyMat);
        upperArmR.position.y = -0.2;
        rightArmGroup.add(upperArmR);
        const forearmGeoR = new THREE.CylinderGeometry(0.07, 0.06, 0.35, 8);
        const forearmR = new THREE.Mesh(forearmGeoR, skinMat);
        forearmR.position.y = -0.58;
        rightArmGroup.add(forearmR);
        rightArmGroup.position.set(0.50, 0.95, 0);
        group.add(rightArmGroup);
        this.rightArm = rightArmGroup;

        return group;
    }

    update(input, dt, court) {
        // ── Cooldown ticks ──
        this.shoveCooldown = Math.max(0, this.shoveCooldown - dt);
        if (this._shoveAnimTimer > 0) {
            this._shoveAnimTimer -= dt;
            if (this._shoveAnimTimer <= 0) this._shoving = false;
        }

        // ── Knockdown: freeze player, animate falling sideways ──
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
            return;
        }

        // ── Knockback slide ──
        if (this._knockbackTimer > 0) {
            this._knockbackTimer -= dt;
            const slideSpeed = this._knockbackSpeed * (this._knockbackTimer / 0.25);
            this.mesh.position.x += this._knockbackDir.x * slideSpeed * dt;
            this.mesh.position.z += this._knockbackDir.z * slideSpeed * dt;
        }

        // Movement direction from keys
        let dx = 0, dz = 0;
        if (input.keys['KeyW'] || input.keys['ArrowUp'])    dx += 1;
        if (input.keys['KeyS'] || input.keys['ArrowDown'])  dx -= 1;
        if (input.keys['KeyA'] || input.keys['ArrowLeft'])  dz -= 1;
        if (input.keys['KeyD'] || input.keys['ArrowRight']) dz += 1;

        // Normalize diagonal
        const len = Math.sqrt(dx * dx + dz * dz);
        if (len > 0) {
            dx /= len;
            dz /= len;
        }
        this.isMoving = len > 0;
        this.isSprinting = !!(input.keys['ShiftLeft'] || input.keys['ShiftRight']);

        // Apply speed
        const speed = this.isSprinting ? this.sprintSpeed : this.moveSpeed;
        this.mesh.position.x += dx * speed * dt;
        this.mesh.position.z += dz * speed * dt;

        // Clamp to court lines (slight buffer inside)
        this.mesh.position.x = Math.max(0.5, Math.min(19.5, this.mesh.position.x));
        this.mesh.position.z = Math.max(-9.5, Math.min(9.5, this.mesh.position.z));

        // ── Auto-rotation (no mouse aiming) ──
        let targetAngle = this.mesh.rotation.y;  // default: keep current

        if (this.isMoving) {
            // Face movement direction
            targetAngle = Math.atan2(dx, dz);
        } else if (this.hasBall && court) {
            // Stationary + holding ball → face the hoop
            const toHoop = new THREE.Vector3()
                .subVectors(court.hoopRight, this.mesh.position);
            toHoop.y = 0;
            if (toHoop.lengthSq() > 0.01) {
                targetAngle = Math.atan2(toHoop.x, toHoop.z);
            }
        }
        // else: stationary, no ball → keep last facing direction

        // Smooth rotation
        let current = this.mesh.rotation.y;
        let diff = targetAngle - current;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.mesh.rotation.y += diff * Math.min(1, 12 * dt);

        // ── Mouse click jump ──
        if (!this.isJumping && input.mouseClick) {
            const jumpPower = this._superJump ? 10 : 6;
            this.jumpVelocity = jumpPower;
            this.isJumping = true;
            input.mouseClick = false;  // consume the click
            if (typeof sound !== 'undefined') sound.jump();
        }

        // ── Jump physics ──
        if (this.isJumping) {
            this.jumpVelocity -= 20 * dt;
            this.jumpHeight += this.jumpVelocity * dt;
            if (this.jumpHeight <= 0) {
                this.jumpHeight = 0;
                this.jumpVelocity = 0;
                this.isJumping = false;
                this._justLanded = true;  // for landing effect
            }
            this.mesh.position.y = this.jumpHeight;
        }

        // ── Arm animation ──
        if (this.leftArm && this.rightArm) {
            if (this._shoving) {
                // Both arms thrust forward — peaks at mid-animation
                const progress = 1.0 - (this._shoveAnimTimer / 0.35);
                const thrust = -1.4 * Math.sin(progress * Math.PI);
                this.leftArm.rotation.x  = thrust;
                this.rightArm.rotation.x = thrust;
                this.leftArm.rotation.z  = -0.3 * (1 - progress);
                this.rightArm.rotation.z =  0.3 * (1 - progress);
            } else if (this.isJumping) {
                // Arms raise during jump
                this.leftArm.rotation.x = -0.8;
                this.rightArm.rotation.x = -0.8;
                this.leftArm.rotation.z = -0.5;
                this.rightArm.rotation.z = 0.5;
            } else if (this.isMoving) {
                // Swing arms while running
                const swing = Math.sin(Date.now() * 0.008) * 0.5;
                this.leftArm.rotation.x = -swing;
                this.rightArm.rotation.x = swing;
                this.leftArm.rotation.z = 0;
                this.rightArm.rotation.z = 0;
            } else {
                // Idle: arms hang at sides, decay smoothly
                this.leftArm.rotation.x *= 0.9;
                this.rightArm.rotation.x *= 0.9;
                this.leftArm.rotation.z *= 0.9;
                this.rightArm.rotation.z *= 0.9;
            }
        }
    }

    getForwardDir() {
        const dir = new THREE.Vector3(0, 0, 1);
        dir.applyQuaternion(this.mesh.quaternion);
        dir.y = 0;
        dir.normalize();
        return dir;
    }

    /* ── Trigger shove arm animation ── */
    startShoveAnimation() {
        this._shoving = true;
        this._shoveAnimTimer = 0.35;
    }

    /* ── Called when this player is shoved by someone else ── */
    receiveShove(shoverPosition) {
        if (this._knockedDown) return;  // can't shove a downed player
        if (this.isJumping) {
            this.jumpVelocity = -4;     // cancel jump, fall down
            this.isJumping = false;
        }
        this.shoveCount++;

        // Push target away from shover (XZ plane only)
        const dir = new THREE.Vector3()
            .subVectors(this.mesh.position, shoverPosition)
            .setY(0).normalize();
        if (dir.lengthSq() < 0.001) dir.set(1, 0, 0);  // fallback direction
        this._knockbackDir.copy(dir);
        this._knockbackTimer = 0.25;
        this._knockbackSpeed = 6.0;

        if (this.shoveCount >= 3) {
            this._knockedDown = true;
            this._knockdownTimer = 1.0;
            this.shoveCount = 0;
        }
    }
}
