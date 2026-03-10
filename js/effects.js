/* ── effects.js ── Particles, screen shake, visual FX ── */

class Effects {
    constructor(scene) {
        this.scene = scene;
        this.particles = [];     // active particle systems
        this.shakeAmount = 0;
        this.shakeDuration = 0;
        this.shakeDecay = 8;
        this._origCamPos = new THREE.Vector3();

        // Tracked visual meshes for active powerup effects
        this.activeVisuals = [];
    }

    update(dt, camera) {
        // Update particles
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const ps = this.particles[i];
            ps.age += dt;
            if (ps.age >= ps.lifetime) {
                this.scene.remove(ps.mesh);
                ps.mesh.geometry.dispose();
                ps.mesh.material.dispose();
                this.particles.splice(i, 1);
                continue;
            }
            this.updateParticleSystem(ps, dt);
        }

        // Update active powerup visuals
        for (let i = this.activeVisuals.length - 1; i >= 0; i--) {
            const v = this.activeVisuals[i];
            if (v.update) v.update(dt);
        }

        // Screen shake
        if (this.shakeDuration > 0 && camera) {
            this.shakeDuration -= dt;
            const intensity = this.shakeAmount * Math.max(0, this.shakeDuration);
            camera.position.x += (Math.random() - 0.5) * intensity;
            camera.position.y += (Math.random() - 0.5) * intensity * 0.5;
            camera.position.z += (Math.random() - 0.5) * intensity;
        }
    }

    /* ── Screen Shake ── */
    shake(amount, duration) {
        this.shakeAmount = Math.max(this.shakeAmount, amount);
        this.shakeDuration = Math.max(this.shakeDuration, duration);
    }

    /* ── Screen Flash (brief color overlay) ── */
    screenFlash(color) {
        let flash = document.getElementById('screen-flash');
        if (!flash) {
            flash = document.createElement('div');
            flash.id = 'screen-flash';
            flash.style.cssText = 'position:fixed;top:0;left:0;width:100vw;height:100vh;pointer-events:none;z-index:50;opacity:0;transition:opacity 0.08s ease-in;';
            document.body.appendChild(flash);
        }
        const hex = '#' + (color || 0xffffff).toString(16).padStart(6, '0');
        flash.style.background = hex;
        flash.style.opacity = '0.25';
        flash.style.transition = 'opacity 0.08s ease-in';
        setTimeout(() => {
            flash.style.transition = 'opacity 0.25s ease-out';
            flash.style.opacity = '0';
        }, 80);
    }

    /* ══════════════════════════════════════════
       SCORE EFFECTS
    ══════════════════════════════════════════ */

    /* ── Scoring Burst ── */
    scoreEffect(position, color) {
        color = color || 0xffaa00;
        this.spawnBurst(position, 30, color, {
            speed: 6, spread: 1.0, size: 0.18, lifetime: 1.2, gravity: -4
        });
        this.spawnRing(position, color, 1.0);
        this.confettiBurst(position, 25);
        this.shake(0.6, 0.3);
        this.screenFlash(0xffaa00);
    }

    /* ── Three-Pointer Effect ── */
    threePointerEffect(position) {
        this.spawnBurst(position, 50, 0xffdd00, {
            speed: 9, spread: 1.2, size: 0.22, lifetime: 1.5, gravity: -3
        });
        this.spawnBurst(position, 20, 0xff4400, {
            speed: 5, spread: 0.8, size: 0.15, lifetime: 1.0, gravity: -5
        });
        this.spawnRing(position, 0xffdd00, 1.5);
        setTimeout(() => this.spawnRing(position, 0xff4400, 1.0), 150);
        this.confettiBurst(position, 45);
        this.shake(1.2, 0.5);
        this.screenFlash(0xffdd00);
    }

    /* ── Confetti Burst (multi-color celebration) ── */
    confettiBurst(position, count) {
        const colors = [0xffffff, 0xffd700, 0xff6600, 0x00ffff, 0xff44ff, 0x44ff44];
        for (const col of colors) {
            this.spawnBurst(position, Math.ceil(count / colors.length), col, {
                speed: 4 + Math.random() * 3,
                spread: 1.5,
                size: 0.1 + Math.random() * 0.08,
                lifetime: 2.0,
                gravity: -1.5   // slow fall = fluttering confetti
            });
        }
    }

    /* ── Net Push Ring (downward expanding ring at hoop) ── */
    netPushEffect(position) {
        const geo = new THREE.RingGeometry(0.1, 0.25, 24);
        const mat = new THREE.MeshBasicMaterial({
            color: 0xffffff, transparent: true, opacity: 0.6,
            side: THREE.DoubleSide, depthWrite: false
        });
        const ring = new THREE.Mesh(geo, mat);
        ring.position.set(position.x, position.y - 0.2, position.z);
        ring.rotation.x = -Math.PI / 2;
        this.scene.add(ring);

        this.particles.push({
            mesh: ring, isNetPush: true, count: 0, velocities: [],
            age: 0, lifetime: 0.6, gravity: 0
        });
    }

    /* ══════════════════════════════════════════
       POWERUP EFFECTS
    ══════════════════════════════════════════ */

    /* ── Powerup Pickup ── */
    pickupEffect(position, color) {
        this.spawnBurst(position, 18, color, {
            speed: 4, spread: 0.8, size: 0.14, lifetime: 0.8, gravity: -2
        });
    }

    /* ── Powerup Activation (Enhanced) ── */
    activateEffect(position, color) {
        this.spawnBurst(position, 40, color, {
            speed: 7, spread: 1.2, size: 0.18, lifetime: 1.2, gravity: -3
        });
        this.spawnRing(position, color, 1.0);
        setTimeout(() => this.spawnRing(position, color, 0.8), 100);
        this.shake(0.5, 0.25);
        this.screenFlash(color);
    }

    /* ── Steal Effect (legacy, kept for compatibility) ── */
    stealEffect(position) {
        this.spawnBurst(position, 12, 0xff8800, {
            speed: 3, spread: 0.6, size: 0.12, lifetime: 0.6, gravity: -5
        });
    }

    /* ── Shove Effect: yellow-white burst + ring at chest height ── */
    shoveEffect(position) {
        this.spawnBurst(position, 16, 0xffee44, {
            speed: 5, spread: 0.8, size: 0.13, lifetime: 0.45, gravity: -4
        });
        this.spawnRing({ x: position.x, y: 1.0, z: position.z }, 0xffffff, 0.3);
    }

    /* ── Knockdown Effect: large red burst + ring at floor + screen flash ── */
    knockdownEffect(position) {
        this.spawnBurst(
            { x: position.x, y: 0.1, z: position.z },
            24, 0xff4400,
            { speed: 4, spread: 1.3, size: 0.15, lifetime: 0.9, gravity: -2 }
        );
        this.spawnRing({ x: position.x, y: 0.05, z: position.z }, 0xff6600, 0.8);
        this.shake(0.35, 0.3);
        this.screenFlash(0xff2200);
    }

    /* ── Freeze Effect ── */
    freezeEffect(position) {
        this.spawnBurst(position, 20, 0x88ddff, {
            speed: 3, spread: 1.2, size: 0.2, lifetime: 1.5, gravity: 1
        });
    }

    /* ── Fire Trail ── */
    fireTrail(position) {
        if (Math.random() > 0.4) return;
        this.spawnBurst(position, 2, 0xff4400, {
            speed: 1.5, spread: 0.3, size: 0.12, lifetime: 0.4, gravity: 2
        });
    }

    /* ══════════════════════════════════════════
       BALL EFFECTS
    ══════════════════════════════════════════ */

    /* ── Ball Trail (called per-frame while airborne) ── */
    ballTrail(position, color) {
        if (Math.random() > 0.35) return; // spawn ~65% of frames
        this.spawnBurst(position, 1, color || 0xff8800, {
            speed: 0.5, spread: 0.2, size: 0.08, lifetime: 0.4, gravity: -1
        });
    }

    /* ── Rim/Backboard Bounce Sparks ── */
    rimBounce(position) {
        this.spawnBurst(position, 10, 0xffaa44, {
            speed: 5, spread: 0.8, size: 0.1, lifetime: 0.35, gravity: -2
        });
        this.shake(0.15, 0.1);
    }

    /* ══════════════════════════════════════════
       PLAYER EFFECTS
    ══════════════════════════════════════════ */

    /* ── Sprint Dust Clouds ── */
    sprintDust(position) {
        this.spawnBurst(position, 3, 0x886644, {
            speed: 1.5, spread: 0.5, size: 0.08, lifetime: 0.35, gravity: -0.5
        });
    }

    /* ── Landing Impact ── */
    landingImpact(position) {
        this.spawnBurst(position, 6, 0xaaaaaa, {
            speed: 2.5, spread: 1.0, size: 0.1, lifetime: 0.3, gravity: -1
        });
        this.spawnRing({ x: position.x, y: 0.05, z: position.z }, 0xffffff, 0.4);
        this.shake(0.1, 0.08);
    }

    /* ══════════════════════════════════════════
       ACTIVE POWERUP VISUALS (persistent during effect)
    ══════════════════════════════════════════ */

    /* ── Shield Bubble ── */
    createShieldBubble(entity) {
        const geo = new THREE.SphereGeometry(0.85, 16, 12);
        const mat = new THREE.MeshBasicMaterial({
            color: 0x4488ff, transparent: true, opacity: 0.12,
            side: THREE.DoubleSide, depthWrite: false
        });
        const bubble = new THREE.Mesh(geo, mat);
        bubble.position.y = 0.6;
        entity.mesh.add(bubble);

        const visual = {
            id: 'shield_' + entity.position.x,
            meshes: [bubble],
            parent: entity.mesh,
            update: (dt) => {
                const pulse = 0.12 + Math.sin(Date.now() * 0.005) * 0.06;
                mat.opacity = pulse;
                bubble.scale.setScalar(1 + Math.sin(Date.now() * 0.003) * 0.05);
            }
        };
        this.activeVisuals.push(visual);
        return visual;
    }

    /* ── Speed Lines ── */
    createSpeedLines(entity) {
        const lines = [];
        const lineMat = new THREE.LineBasicMaterial({
            color: 0xffff44, transparent: true, opacity: 0.5
        });
        for (let i = 0; i < 4; i++) {
            const geo = new THREE.BufferGeometry();
            const pts = new Float32Array(6); // 2 points
            geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
            const line = new THREE.Line(geo, lineMat.clone());
            entity.mesh.add(line);
            lines.push({ mesh: line, offset: (i / 4) * Math.PI * 2 });
        }

        const visual = {
            id: 'speed_' + entity.position.x,
            meshes: lines.map(l => l.mesh),
            parent: entity.mesh,
            update: (dt) => {
                const t = Date.now() * 0.01;
                lines.forEach((l, i) => {
                    const a = l.offset + t * 0.3;
                    const r = 0.5;
                    const pos = l.mesh.geometry.attributes.position.array;
                    pos[0] = Math.cos(a) * r; pos[1] = 0.3 + i * 0.25; pos[2] = Math.sin(a) * r;
                    pos[3] = Math.cos(a) * r - 0.6; pos[4] = 0.3 + i * 0.25; pos[5] = Math.sin(a) * r;
                    l.mesh.geometry.attributes.position.needsUpdate = true;
                    l.mesh.material.opacity = 0.3 + Math.sin(t + i) * 0.2;
                });
            }
        };
        this.activeVisuals.push(visual);
        return visual;
    }

    /* ── Freeze Crystals (on frozen target) ── */
    createFreezeCrystals(entity) {
        const crystals = [];
        const crystalMat = new THREE.MeshStandardMaterial({
            color: 0x88ddff, emissive: 0x88ddff, emissiveIntensity: 0.4,
            transparent: true, opacity: 0.7
        });
        for (let i = 0; i < 5; i++) {
            const geo = new THREE.OctahedronGeometry(0.12 + Math.random() * 0.08, 0);
            const crystal = new THREE.Mesh(geo, crystalMat.clone());
            const angle = (i / 5) * Math.PI * 2;
            crystal.position.set(
                Math.cos(angle) * 0.5,
                0.3 + Math.random() * 0.8,
                Math.sin(angle) * 0.5
            );
            entity.mesh.add(crystal);
            crystals.push(crystal);
        }

        const visual = {
            id: 'freeze_' + entity.position.x,
            meshes: crystals,
            parent: entity.mesh,
            update: (dt) => {
                crystals.forEach((c, i) => {
                    c.rotation.y += 1.5 * dt;
                    c.rotation.x += 0.8 * dt;
                    c.position.y += Math.sin(Date.now() * 0.003 + i) * 0.001;
                });
            }
        };
        this.activeVisuals.push(visual);
        return visual;
    }

    /* ── Magnet Beam (ball to hoop) ── */
    createMagnetBeam() {
        const mat = new THREE.LineBasicMaterial({
            color: 0xcc44ff, transparent: true, opacity: 0.4
        });
        const geo = new THREE.BufferGeometry();
        const pts = new Float32Array(6);
        geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
        const line = new THREE.Line(geo, mat);
        line.visible = false;
        this.scene.add(line);

        const visual = {
            id: 'magnet_beam',
            meshes: [line],
            line: line,
            update: (dt) => {
                // Updated externally from main.js
                mat.opacity = 0.2 + Math.sin(Date.now() * 0.01) * 0.2;
            }
        };
        this.activeVisuals.push(visual);
        return visual;
    }

    /* ── Super Jump Ring (at feet) ── */
    createJumpRing(entity) {
        const geo = new THREE.RingGeometry(0.3, 0.5, 24);
        const mat = new THREE.MeshBasicMaterial({
            color: 0x44ff44, transparent: true, opacity: 0.3,
            side: THREE.DoubleSide, depthWrite: false
        });
        const ring = new THREE.Mesh(geo, mat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.02;
        entity.mesh.add(ring);

        const visual = {
            id: 'jump_' + entity.position.x,
            meshes: [ring],
            parent: entity.mesh,
            update: (dt) => {
                const s = 1 + Math.sin(Date.now() * 0.006) * 0.2;
                ring.scale.setScalar(s);
                mat.opacity = 0.2 + Math.sin(Date.now() * 0.008) * 0.15;
            }
        };
        this.activeVisuals.push(visual);
        return visual;
    }

    /* ── Giant Ball Glow Ring ── */
    createGiantGlow(ball) {
        const geo = new THREE.RingGeometry(0.6, 0.85, 24);
        const mat = new THREE.MeshBasicMaterial({
            color: 0xff8800, transparent: true, opacity: 0.25,
            side: THREE.DoubleSide, depthWrite: false
        });
        const ring = new THREE.Mesh(geo, mat);
        ring.rotation.x = -Math.PI / 2;
        ball.mesh.add(ring);

        const visual = {
            id: 'giant_glow',
            meshes: [ring],
            parent: ball.mesh,
            update: (dt) => {
                const s = 1 + Math.sin(Date.now() * 0.005) * 0.15;
                ring.scale.setScalar(s);
                mat.opacity = 0.15 + Math.sin(Date.now() * 0.007) * 0.1;
            }
        };
        this.activeVisuals.push(visual);
        return visual;
    }

    /* ── Remove Active Visual by ID ── */
    removeActiveVisual(id) {
        for (let i = this.activeVisuals.length - 1; i >= 0; i--) {
            const v = this.activeVisuals[i];
            if (v.id === id) {
                v.meshes.forEach(m => {
                    if (v.parent) {
                        v.parent.remove(m);
                    } else {
                        this.scene.remove(m);
                    }
                    if (m.geometry) m.geometry.dispose();
                    if (m.material) m.material.dispose();
                });
                this.activeVisuals.splice(i, 1);
                return;
            }
        }
    }

    /* ══════════════════════════════════════════
       PARTICLE SPAWNERS
    ══════════════════════════════════════════ */

    /* ── Particle System Spawner ── */
    spawnBurst(origin, count, color, opts) {
        const positions = new Float32Array(count * 3);
        const velocities = [];
        const sizes = new Float32Array(count);

        for (let i = 0; i < count; i++) {
            positions[i * 3]     = origin.x;
            positions[i * 3 + 1] = origin.y || 1.0;
            positions[i * 3 + 2] = origin.z;

            const theta = Math.random() * Math.PI * 2;
            const phi = (Math.random() - 0.5) * Math.PI;
            const sp = opts.speed * (0.5 + Math.random() * 0.5);
            velocities.push(
                Math.cos(theta) * Math.cos(phi) * sp * opts.spread,
                Math.abs(Math.sin(phi)) * sp + 1,
                Math.sin(theta) * Math.cos(phi) * sp * opts.spread
            );
            sizes[i] = opts.size * (0.5 + Math.random() * 0.5);
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geo.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

        const mat = new THREE.PointsMaterial({
            color: color,
            size: opts.size,
            transparent: true,
            opacity: 0.9,
            sizeAttenuation: true,
            depthWrite: false
        });

        const mesh = new THREE.Points(geo, mat);
        this.scene.add(mesh);

        this.particles.push({
            mesh: mesh,
            velocities: velocities,
            count: count,
            age: 0,
            lifetime: opts.lifetime,
            gravity: opts.gravity || -5
        });
    }

    /* ── Expanding Ring ── */
    spawnRing(origin, color, duration) {
        const geo = new THREE.RingGeometry(0.1, 0.3, 32);
        const mat = new THREE.MeshBasicMaterial({
            color: color,
            transparent: true,
            opacity: 0.8,
            side: THREE.DoubleSide,
            depthWrite: false
        });
        const ring = new THREE.Mesh(geo, mat);
        ring.position.set(origin.x, (origin.y || 1.0) + 0.1, origin.z);
        ring.rotation.x = -Math.PI / 2;
        this.scene.add(ring);

        this.particles.push({
            mesh: ring,
            isRing: true,
            count: 0,
            velocities: [],
            age: 0,
            lifetime: duration,
            gravity: 0
        });
    }

    /* ── Per-frame particle update ── */
    updateParticleSystem(ps, dt) {
        const t = ps.age / ps.lifetime; // 0 → 1

        if (ps.isRing) {
            const scale = 1 + t * 8;
            ps.mesh.scale.setScalar(scale);
            ps.mesh.material.opacity = 0.8 * (1 - t);
            return;
        }

        if (ps.isNetPush) {
            // Expand downward and outward
            const scale = 0.5 + t * 3;
            ps.mesh.scale.setScalar(scale);
            ps.mesh.position.y -= 2.5 * dt;
            ps.mesh.material.opacity = 0.6 * (1 - t);
            return;
        }

        // Point particles
        const pos = ps.mesh.geometry.attributes.position.array;
        for (let i = 0; i < ps.count; i++) {
            const vi = i * 3;
            ps.velocities[vi + 1] += ps.gravity * dt;
            pos[vi]     += ps.velocities[vi] * dt;
            pos[vi + 1] += ps.velocities[vi + 1] * dt;
            pos[vi + 2] += ps.velocities[vi + 2] * dt;

            // Floor collision
            if (pos[vi + 1] < 0.05) {
                pos[vi + 1] = 0.05;
                ps.velocities[vi + 1] *= -0.3;
            }
        }
        ps.mesh.geometry.attributes.position.needsUpdate = true;
        ps.mesh.material.opacity = 0.9 * (1 - t * t);
    }
}
