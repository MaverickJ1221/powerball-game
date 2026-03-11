/* ── powerups.js ── Powerup spawning, collection, effects ── */

const PowerupType = {
    SPEED:      { id: 'speed',   name: 'Speed Boost',  color: 0xffff00, icon: '\u26A1', duration: 6 },
    GIANT_BALL: { id: 'giant',   name: 'Giant Ball',   color: 0xff8800, icon: '\uD83C\uDFC0', duration: 8 },
    FREEZE:     { id: 'freeze',  name: 'Freeze',       color: 0x88ddff, icon: '\uD83E\uDDCA', duration: 4 },
    SUPER_JUMP: { id: 'jump',    name: 'Super Jump',   color: 0x44ff44, icon: '\uD83E\uDD98', duration: 6 },
    MAGNET:     { id: 'magnet',  name: 'Magnet Ball',  color: 0xcc44ff, icon: '\uD83E\uDDF2', duration: 5 },
    FIRE_SHOT:  { id: 'fire',    name: 'Fire Shot',    color: 0xff2200, icon: '\uD83D\uDD25', duration: 5 },
    SHIELD:     { id: 'shield',  name: 'Shield',       color: 0x4488ff, icon: '\uD83D\uDEE1\uFE0F', duration: 6 },
    SLOW_MO:    { id: 'slowmo',  name: 'Slow-Motion',  color: 0xdddddd, icon: '\u23F3', duration: 5 }
};

const ALL_POWERUPS = Object.values(PowerupType);

class PowerupSystem {
    constructor(scene) {
        this.scene = scene;
        this.orbs = [];              // active orbs on court
        this.spawnTimer = 5;         // first spawn after 5s
        this.spawnInterval = [15, 20]; // random range in seconds
        this.maxOrbs = 3;

        // Player & AI powerup slots
        this.playerSlot = null;      // { type, remaining }
        this.aiSlot = null;
        this.playerActive = null;    // currently active effect
        this.aiActive = null;

        // Track active visual effect IDs for cleanup
        this._playerVisualId = null;
        this._aiVisualId = null;

        // Multiplayer
        this._uidCounter = 0;   // unique ID assigned to each spawned orb
        this.guestMode = false; // when true: animate only, no spawn/collect
    }

    update(dt, player, ai, ball, court) {
        // Spawn timer (host only — guest orbs are synced via network)
        if (!this.guestMode) {
            this.spawnTimer -= dt;
            if (this.spawnTimer <= 0 && this.orbs.length < this.maxOrbs) {
                this.spawnOrb();
                const [lo, hi] = this.spawnInterval;
                this.spawnTimer = lo + Math.random() * (hi - lo);
            }
        }

        // Animate orbs
        const time = Date.now() * 0.001;
        this.orbs.forEach(orb => {
            orb.mesh.rotation.y += 2 * dt;
            orb.spawnAge = (orb.spawnAge || 0) + dt;

            // Spawn beam animation (first 1 second)
            if (orb.spawnAge < 1.0) {
                const t = orb.spawnAge;
                // Beam fades out
                if (orb.beam) {
                    orb.beam.material.opacity = 0.4 * (1 - t);
                    orb.beam.scale.set(1 - t * 0.5, 1, 1 - t * 0.5);
                }
                // Orb scales in
                orb.sphere.scale.setScalar(t);
                orb.sphere.material.opacity = t * 0.85;
            } else {
                if (orb.beam && orb.beam.visible) {
                    orb.beam.visible = false;
                }
                orb.sphere.scale.setScalar(1);
            }

            orb.mesh.position.y = 1.0 + Math.sin(time * 2 + orb.phase) * 0.25;
            orb.glow.scale.setScalar(1 + Math.sin(time * 3 + orb.phase) * 0.15);

            // Vortex particles orbit
            if (orb.vortexParticles) {
                const vTime = time * 3 + orb.phase;
                orb.vortexParticles.forEach((p, i) => {
                    const angle = vTime + (i / orb.vortexParticles.length) * Math.PI * 2;
                    const r = 0.55;
                    p.position.set(
                        Math.cos(angle) * r,
                        0.1 + Math.sin(angle * 2 + i) * 0.2,
                        Math.sin(angle) * r
                    );
                });
            }
        });

        // Collection check (host only — guest is told by packet reconciliation)
        if (!this.guestMode) {
            this.checkCollection(player, 'player');
            this.checkCollection(ai, 'ai');
        }

        // Tick active effects
        this.tickActive(dt, player, ai, ball);

        // Update player body glow
        this.updateBodyGlow(player, this.playerActive);
        this.updateBodyGlow(ai, this.aiActive);
    }

    /* ── Spawning (with beam & vortex) ── */
    spawnOrb() {
        const type = ALL_POWERUPS[Math.floor(Math.random() * ALL_POWERUPS.length)];
        const x = 2 + Math.random() * 14;
        const z = -7 + Math.random() * 14;
        this._buildOrb(type, x, z, ++this._uidCounter, Math.random() * Math.PI * 2);
    }

    /* ── Guest-side: spawn an orb at exact coords from host packet ── */
    spawnOrbAt(typeId, x, z, uid, phase) {
        const type = ALL_POWERUPS.find(p => p.id === typeId);
        if (!type) return;
        this._buildOrb(type, x, z, uid, phase || 0);
    }

    /* ── Internal: build orb mesh and push to orbs array ── */
    _buildOrb(type, x, z, uid, phase) {
        const group = new THREE.Group();
        group.position.set(x, 1.0, z);

        // Spawn beam (vertical cylinder of light)
        const beamGeo = new THREE.CylinderGeometry(0.15, 0.3, 6, 8);
        const beamMat = new THREE.MeshBasicMaterial({
            color: type.color,
            transparent: true,
            opacity: 0.4,
            depthWrite: false
        });
        const beam = new THREE.Mesh(beamGeo, beamMat);
        beam.position.y = 3;
        group.add(beam);

        // Core sphere
        const geo = new THREE.SphereGeometry(0.35, 12, 8);
        const mat = new THREE.MeshStandardMaterial({
            color: type.color,
            emissive: type.color,
            emissiveIntensity: 0.6,
            transparent: true,
            opacity: 0.0  // starts invisible, fades in
        });
        const sphere = new THREE.Mesh(geo, mat);
        sphere.scale.setScalar(0);
        group.add(sphere);

        // Outer glow ring
        const ringGeo = new THREE.RingGeometry(0.4, 0.55, 16);
        const ringMat = new THREE.MeshBasicMaterial({
            color: type.color,
            transparent: true,
            opacity: 0.3,
            side: THREE.DoubleSide
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = Math.PI / 2;
        group.add(ring);

        // Vortex particles (8 tiny orbiting dots)
        const vortexParticles = [];
        const vpMat = new THREE.MeshBasicMaterial({
            color: type.color,
            transparent: true,
            opacity: 0.6
        });
        for (let i = 0; i < 8; i++) {
            const vp = new THREE.Mesh(
                new THREE.SphereGeometry(0.04, 4, 4),
                vpMat
            );
            group.add(vp);
            vortexParticles.push(vp);
        }

        // Point light
        const light = new THREE.PointLight(type.color, 0.5, 5);
        light.position.y = 0.5;
        group.add(light);

        this.scene.add(group);
        this.orbs.push({
            mesh: group,
            sphere: sphere,
            beam: beam,
            glow: ring,
            vortexParticles: vortexParticles,
            type: type,
            phase: phase,
            spawnAge: 0,
            uid: uid
        });
    }

    removeOrb(index) {
        const orb = this.orbs[index];
        this.scene.remove(orb.mesh);
        this.orbs.splice(index, 1);
    }

    /* ── Collection ── */
    checkCollection(entity, owner) {
        const slot = owner === 'player' ? this.playerSlot : this.aiSlot;
        if (slot) return;

        for (let i = this.orbs.length - 1; i >= 0; i--) {
            const orb = this.orbs[i];
            const dist = entity.position.distanceTo(orb.mesh.position);
            if (dist < 1.5) {
                if (owner === 'player') {
                    this.playerSlot = { type: orb.type };
                    hud.showMessage(orb.type.icon + ' ' + orb.type.name, 1000);
                } else {
                    this.aiSlot = { type: orb.type };
                }
                if (typeof effects !== 'undefined') {
                    effects.pickupEffect(orb.mesh.position, orb.type.color);
                }
                if (typeof sound !== 'undefined') sound.powerupPickup();
                this.removeOrb(i);
                this.updateSlotUI();
                return;
            }
        }
    }

    /* ── Activation ── */
    activatePlayer(player, ai, ball) {
        if (!this.playerSlot || this.playerActive) return;
        this.playerActive = {
            type: this.playerSlot.type,
            remaining: this.playerSlot.type.duration
        };
        this.applyEffect(this.playerActive.type, 'player', player, ai, ball);
        if (typeof effects !== 'undefined') {
            effects.activateEffect(player.position, this.playerActive.type.color);
        }
        if (typeof sound !== 'undefined') sound.powerupActivate();
        this.playerSlot = null;
        this.updateSlotUI();
    }

    activateAI(player, ai, ball) {
        if (!this.aiSlot || this.aiActive) return;
        this.aiActive = {
            type: this.aiSlot.type,
            remaining: this.aiSlot.type.duration
        };
        this.applyEffect(this.aiActive.type, 'ai', player, ai, ball);
        if (typeof effects !== 'undefined') {
            effects.activateEffect(ai.position, this.aiActive.type.color);
        }
        if (typeof sound !== 'undefined') sound.powerupActivate();
        this.aiSlot = null;
    }

    /* ── Apply / Remove effects ── */
    applyEffect(type, owner, player, ai, ball) {
        const user = owner === 'player' ? player : ai;
        const target = owner === 'player' ? ai : player;

        switch (type.id) {
            case 'speed':
                user._origSpeed = user.moveSpeed;
                user.moveSpeed *= 2;
                if (user.sprintSpeed) user.sprintSpeed *= 1.5;
                // Visual: speed lines
                if (typeof effects !== 'undefined') {
                    const v = effects.createSpeedLines(user);
                    this._setVisualId(owner, v.id);
                }
                break;
            case 'giant':
                ball.mesh.scale.setScalar(3);
                ball.radius = 0.25 * 3;
                // Visual: giant ball glow
                if (typeof effects !== 'undefined') {
                    const v = effects.createGiantGlow(ball);
                    this._setVisualId(owner, v.id);
                }
                break;
            case 'freeze':
                target._frozen = true;
                target._origSpeed2 = target.moveSpeed;
                target.moveSpeed = 0;
                if (target.sprintSpeed) target.sprintSpeed = 0;
                if (typeof effects !== 'undefined') {
                    effects.freezeEffect(target.position);
                    // Visual: ice crystals on frozen target
                    const v = effects.createFreezeCrystals(target);
                    this._setVisualId(owner, v.id);
                }
                break;
            case 'jump':
                user._superJump = true;
                // Visual: green ring at feet
                if (typeof effects !== 'undefined') {
                    const v = effects.createJumpRing(user);
                    this._setVisualId(owner, v.id);
                }
                break;
            case 'magnet':
                ball._magnetOwner = owner;
                // Visual: magnet beam (updated per-frame in main)
                if (typeof effects !== 'undefined') {
                    const v = effects.createMagnetBeam();
                    this._setVisualId(owner, v.id);
                }
                break;
            case 'fire':
                ball._fireShot = owner;
                break;
            case 'shield':
                user._shielded = true;
                // Visual: shield bubble
                if (typeof effects !== 'undefined') {
                    const v = effects.createShieldBubble(user);
                    this._setVisualId(owner, v.id);
                }
                break;
            case 'slowmo':
                if (owner === 'player') {
                    ai._slowMo = true;
                    ai._origSpeed3 = ai.moveSpeed;
                    ai.moveSpeed *= 0.5;
                } else {
                    player._slowMo = true;
                    player._origSpeedSM = player.moveSpeed;
                    player._origSprintSM = player.sprintSpeed;
                    player.moveSpeed *= 0.5;
                    player.sprintSpeed *= 0.5;
                }
                break;
        }
    }

    removeEffect(type, owner, player, ai, ball) {
        const user = owner === 'player' ? player : ai;
        const target = owner === 'player' ? ai : player;

        // Remove visual effect
        const visualId = owner === 'player' ? this._playerVisualId : this._aiVisualId;
        if (visualId && typeof effects !== 'undefined') {
            effects.removeActiveVisual(visualId);
        }
        this._setVisualId(owner, null);

        // Reset body glow
        if (user.bodyMesh) {
            user.bodyMesh.material.emissive.setHex(0x000000);
            user.bodyMesh.material.emissiveIntensity = 0;
        }

        switch (type.id) {
            case 'speed':
                user.moveSpeed = user._origSpeed || 8;
                user.sprintSpeed = owner === 'player' ? 14 : undefined;
                if (owner === 'ai') user.moveSpeed = 7;
                break;
            case 'giant':
                ball.mesh.scale.setScalar(1);
                ball.radius = 0.25;
                break;
            case 'freeze':
                target._frozen = false;
                target.moveSpeed = target._origSpeed2 || (target === player ? 8 : 7);
                if (target.sprintSpeed !== undefined) target.sprintSpeed = 14;
                break;
            case 'jump':
                user._superJump = false;
                break;
            case 'magnet':
                ball._magnetOwner = null;
                break;
            case 'fire':
                ball._fireShot = null;
                break;
            case 'shield':
                user._shielded = false;
                break;
            case 'slowmo':
                if (owner === 'player') {
                    ai._slowMo = false;
                    ai.moveSpeed = 7;
                } else {
                    player._slowMo = false;
                    player.moveSpeed = 8;
                    player.sprintSpeed = 14;
                }
                break;
        }
    }

    _setVisualId(owner, id) {
        if (owner === 'player') this._playerVisualId = id;
        else this._aiVisualId = id;
    }

    /* ── Body glow while powerup active ── */
    updateBodyGlow(entity, active) {
        if (!entity.bodyMesh) return;
        if (active) {
            const pulse = 0.2 + Math.sin(Date.now() * 0.005) * 0.1;
            entity.bodyMesh.material.emissive.setHex(active.type.color);
            entity.bodyMesh.material.emissiveIntensity = pulse;
        }
    }

    /* ── Tick active effects ── */
    tickActive(dt, player, ai, ball) {
        if (this.playerActive) {
            this.playerActive.remaining -= dt;
            if (this.playerActive.remaining <= 0) {
                this.removeEffect(this.playerActive.type, 'player', player, ai, ball);
                this.playerActive = null;
            }
        }
        if (this.aiActive) {
            this.aiActive.remaining -= dt;
            if (this.aiActive.remaining <= 0) {
                this.removeEffect(this.aiActive.type, 'ai', player, ai, ball);
                this.aiActive = null;
            }
        }

        // AI auto-activates powerup strategically (disabled in multiplayer)
        if (!isMultiplayer && this.aiSlot && !this.aiActive) {
            const shouldUse = ai.hasBall || ai.state === AIState.ATTACK ||
                              Math.random() < 0.005;
            if (shouldUse) this.activateAI(player, ai, ball);
        }

        // Magnet effect: curve ball toward hoop
        if (ball._magnetOwner && ball.state === BallState.AIRBORNE) {
            const hoop = court.hoopRight;
            const dx = hoop.x - ball.mesh.position.x;
            const dz = hoop.z - ball.mesh.position.z;
            const dist = Math.sqrt(dx * dx + dz * dz);
            if (dist > 0.5) {
                ball.velocity.x += (dx / dist) * 8 * dt;
                ball.velocity.z += (dz / dist) * 8 * dt;
            }
        }

        // Fire shot: guarantee score on next shot
        if (ball._fireShot && ball.state === BallState.AIRBORNE) {
            const hoop = court.hoopRight;
            const dx = hoop.x - ball.mesh.position.x;
            const dz = hoop.z - ball.mesh.position.z;
            const dist = Math.sqrt(dx * dx + dz * dz);
            if (dist > 0.3) {
                ball.velocity.x += (dx / dist) * 15 * dt;
                ball.velocity.z += (dz / dist) * 15 * dt;
            }
            if (ball.state !== BallState.AIRBORNE) {
                ball._fireShot = null;
            }
        }
    }

    /* ── Slot UI ── */
    updateSlotUI() {
        const el = document.getElementById('powerup-slot');
        if (this.playerSlot) {
            el.innerHTML = '<span style="font-size:28px;line-height:64px;display:block;text-align:center">' +
                this.playerSlot.type.icon + '</span>';
            el.style.borderColor = '#' + this.playerSlot.type.color.toString(16).padStart(6, '0');
            el.title = this.playerSlot.type.name + ' (Press Q)';
        } else {
            el.innerHTML = '';
            el.style.borderColor = 'rgba(0,255,255,0.4)';
            el.title = '';
        }
    }
}
