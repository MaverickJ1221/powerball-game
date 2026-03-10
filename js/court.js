/* ── court.js ── 3D half-court, single hoop, take-back line ── */

class Court {
    constructor(scene) {
        this.scene = scene;
        this.length = 20;          // x-axis (x=0 to x=20)
        this.width = 20;           // z-axis total
        this.hoopHeight = 3.3;
        this.rimRadius = 0.45;
        this.threePointRadius = 7.5;
        this.takeBackX = 7;

        // Single hoop — both teams score here
        this.hoopRight = new THREE.Vector3(18, this.hoopHeight, 0);

        // Rim glow state
        this.rimMesh = null;
        this.rimFlareTimer = 0;
        this.rimBaseIntensity = 0.25;

        // Court line references for pulse effects
        this.courtLines = [];
        this.linePulseTimer = 0;

        // Neon corner lights for color shifting
        this.neonLights = [];

        this.build();
    }

    build() {
        this.createFloor();
        this.createCourtLines();
        this.createHoop(1);        // single hoop (right side)
        this.createSurroundings();
        this.addNeonLights();
    }

    /* ── Floor (polished hardwood planks) ── */
    createFloor() {
        const canvas = document.createElement('canvas');
        canvas.width = 1024;
        canvas.height = 1024;
        const ctx = canvas.getContext('2d');

        // Base wood color
        ctx.fillStyle = '#6a3c14';
        ctx.fillRect(0, 0, 1024, 1024);

        // Plank pattern — alternating wood tones
        const plankHeight = 64;
        for (let i = 0; i < 1024 / plankHeight; i++) {
            const shade = i % 2 === 0 ? '#5e3410' : '#6e3e16';
            ctx.fillStyle = shade;
            ctx.fillRect(0, i * plankHeight, 1024, plankHeight);
            // Plank gap line
            ctx.strokeStyle = 'rgba(0,0,0,0.15)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(0, i * plankHeight);
            ctx.lineTo(1024, i * plankHeight);
            ctx.stroke();
        }

        // Wood grain scratches (refined)
        for (let i = 0; i < 200; i++) {
            ctx.strokeStyle = `rgba(0,0,0,${0.02 + Math.random() * 0.06})`;
            ctx.lineWidth = 0.5 + Math.random() * 1.5;
            ctx.beginPath();
            const y = Math.random() * 1024;
            ctx.moveTo(0, y);
            ctx.lineTo(1024, y + (Math.random() - 0.5) * 20);
            ctx.stroke();
        }

        const texture = new THREE.CanvasTexture(canvas);
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.repeat.set(3, 3);

        const floorGeo = new THREE.PlaneGeometry(this.length, this.width);
        const floorMat = new THREE.MeshStandardMaterial({
            map: texture,
            roughness: 0.6,
            metalness: 0.1
        });
        const floor = new THREE.Mesh(floorGeo, floorMat);
        floor.rotation.x = -Math.PI / 2;
        floor.position.set(10, 0, 0);
        floor.receiveShadow = true;
        this.scene.add(floor);
        this.floor = floor;

        // Darker area outside court
        const outerGeo = new THREE.PlaneGeometry(60, 40);
        const outerMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.95 });
        const outer = new THREE.Mesh(outerGeo, outerMat);
        outer.rotation.x = -Math.PI / 2;
        outer.position.set(10, -0.02, 0);
        outer.receiveShadow = true;
        this.scene.add(outer);
    }

    /* ── Line helpers ── */
    createLine(x, z, len, w, color) {
        color = color || 0x00ffff;
        const geo = new THREE.BoxGeometry(len, 0.02, w);
        const mat = new THREE.MeshStandardMaterial({
            color: color,
            emissive: color,
            emissiveIntensity: 0.6,
            roughness: 0.3
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(x, 0.011, z);
        this.scene.add(mesh);
        this.courtLines.push(mesh);
        return mesh;
    }

    createArc(cx, cz, radius, startAngle, endAngle, segments) {
        segments = segments || 48;
        const points = [];
        for (let i = 0; i <= segments; i++) {
            const a = startAngle + (endAngle - startAngle) * (i / segments);
            points.push(new THREE.Vector3(
                cx + Math.cos(a) * radius,
                0.012,
                cz + Math.sin(a) * radius
            ));
        }
        const geo = new THREE.BufferGeometry().setFromPoints(points);
        const mat = new THREE.LineBasicMaterial({ color: 0x00ffff });
        const line = new THREE.Line(geo, mat);
        this.scene.add(line);
        return line;
    }

    /* ── Court lines ── */
    createCourtLines() {
        const hW = this.width / 2;    // 10
        const lw = 0.12;

        // Half-court boundary
        this.createLine(10, -hW, this.length, lw);    // top sideline
        this.createLine(10, hW, this.length, lw);      // bottom sideline
        this.createLine(0, 0, lw, this.width);          // back boundary (half-court line)
        this.createLine(20, 0, lw, this.width);          // baseline

        // Take-back line (amber)
        this.createLine(this.takeBackX, 0, lw, this.width, 0xffaa00);

        // Key (paint area) — right side only
        this.createKey(1);

        // Three-point arc — right side only
        this.createArc(18, 0, this.threePointRadius, Math.PI * 0.5, Math.PI * 1.5, 40);
    }

    createKey(side) {
        const baseX = side * 20;
        const ftX = side * 14.5;
        const halfW = 2.4;
        const lw = 0.1;
        const midX = (baseX + ftX) / 2;
        const keyLen = Math.abs(baseX - ftX);

        this.createLine(midX, -halfW, keyLen, lw);
        this.createLine(midX, halfW, keyLen, lw);
        this.createLine(ftX, 0, lw, halfW * 2);

        // Free throw semicircle
        this.createArc(ftX, 0, halfW, Math.PI * 0.5, Math.PI * 1.5, 24);
    }

    /* ── Hoop (realistic backboard, thick rim, animated net) ── */
    createHoop(side) {
        const hoopX = side * 18;
        const bbX = side * 19.2;

        // ── Backboard: frosted glass with shooter's square ──
        const bbGeo = new THREE.BoxGeometry(0.12, 1.4, 2.2);
        const bbMat = new THREE.MeshStandardMaterial({
            color: 0xddddff,
            transparent: true,
            opacity: 0.65,
            roughness: 0.15,
            metalness: 0.15,
            side: THREE.DoubleSide
        });
        const backboard = new THREE.Mesh(bbGeo, bbMat);
        backboard.position.set(bbX, this.hoopHeight + 0.4, 0);

        // Metal frame (darker, more metallic)
        const frameGeo = new THREE.BoxGeometry(0.14, 1.44, 2.24);
        const frameMat = new THREE.MeshStandardMaterial({
            color: 0x222222, metalness: 0.8, roughness: 0.3
        });
        const frame = new THREE.Mesh(frameGeo, frameMat);
        frame.position.copy(backboard.position);
        this.scene.add(frame);
        this.scene.add(backboard);

        // Shooter's square (orange outline on backboard face)
        const sqGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(0.01, 0.5, 0.65));
        const sqMat = new THREE.LineBasicMaterial({ color: 0xff4400 });
        const square = new THREE.LineSegments(sqGeo, sqMat);
        square.position.set(bbX - 0.07, this.hoopHeight + 0.55, 0);
        this.scene.add(square);

        // ── Rim: thicker, more metallic ──
        const rimGeo = new THREE.TorusGeometry(this.rimRadius, 0.04, 12, 32);
        const rimMat = new THREE.MeshStandardMaterial({
            color: 0xff5500,
            emissive: 0xff2200,
            emissiveIntensity: 0.2,
            metalness: 0.8,
            roughness: 0.25
        });
        const rim = new THREE.Mesh(rimGeo, rimMat);
        rim.position.set(hoopX, this.hoopHeight, 0);
        rim.rotation.x = Math.PI / 2;
        this.scene.add(rim);
        this.rimMesh = rim;

        // Rim hooks (small pegs where net attaches)
        const hookMat = new THREE.MeshStandardMaterial({ color: 0xff4400, metalness: 0.7, roughness: 0.3 });
        for (let i = 0; i < 12; i++) {
            const angle = (i / 12) * Math.PI * 2;
            const hookGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.05, 6);
            const hook = new THREE.Mesh(hookGeo, hookMat);
            hook.position.set(
                hoopX + Math.cos(angle) * this.rimRadius,
                this.hoopHeight - 0.03,
                Math.sin(angle) * this.rimRadius
            );
            this.scene.add(hook);
        }

        // ── Animated net ──
        this.createNet(hoopX, this.hoopHeight, side);

        // ── Support structure ──
        const poleMat = new THREE.MeshStandardMaterial({ color: 0x555555, metalness: 0.6, roughness: 0.35 });
        const poleGeo = new THREE.CylinderGeometry(0.07, 0.07, this.hoopHeight + 1, 12);
        const pole = new THREE.Mesh(poleGeo, poleMat);
        pole.position.set(bbX + side * 0.15, (this.hoopHeight + 1) / 2 - 0.3, 0);
        this.scene.add(pole);

    }

    /* ── Animated Net (spring-damper mesh) ── */
    createNet(x, y, side) {
        const rings = 6;
        const segments = 12;
        const netHeight = 0.55;
        this.netSegments = segments;
        this.netRings = rings;

        // Build point grid
        this.netPoints = [];
        this.netRestPoints = [];
        this.netVelocities = [];

        for (let ring = 0; ring <= rings; ring++) {
            const t = ring / rings;
            const ringRadius = this.rimRadius * (1 - t * 0.65);
            const ringY = y - t * netHeight;
            for (let seg = 0; seg < segments; seg++) {
                const angle = (seg / segments) * Math.PI * 2;
                const px = x + Math.cos(angle) * ringRadius;
                const pz = Math.sin(angle) * ringRadius;
                this.netPoints.push(new THREE.Vector3(px, ringY, pz));
                this.netRestPoints.push(new THREE.Vector3(px, ringY, pz));
                this.netVelocities.push(new THREE.Vector3(0, 0, 0));
            }
        }

        // Vertical string lines
        const lineMat = new THREE.LineBasicMaterial({
            color: 0xffffff, transparent: true, opacity: 0.5
        });
        this.netVerticalLines = [];
        for (let seg = 0; seg < segments; seg++) {
            const pts = [];
            for (let ring = 0; ring <= rings; ring++) {
                pts.push(this.netPoints[ring * segments + seg].clone());
            }
            const geo = new THREE.BufferGeometry().setFromPoints(pts);
            const line = new THREE.Line(geo, lineMat);
            this.scene.add(line);
            this.netVerticalLines.push(line);
        }

        // Horizontal ring lines
        const ringMat = new THREE.LineBasicMaterial({
            color: 0xffffff, transparent: true, opacity: 0.35
        });
        this.netRingLines = [];
        for (let ring = 0; ring <= rings; ring++) {
            const pts = [];
            for (let seg = 0; seg <= segments; seg++) {
                pts.push(this.netPoints[ring * segments + (seg % segments)].clone());
            }
            const geo = new THREE.BufferGeometry().setFromPoints(pts);
            const line = new THREE.Line(geo, ringMat);
            this.scene.add(line);
            this.netRingLines.push(line);
        }
    }

    /* ── Net spring-damper physics ── */
    updateNet(dt) {
        if (!this.netPoints) return;
        const segments = this.netSegments;
        const rings = this.netRings;
        const stiffness = 40;
        const damping = 8;

        for (let ring = 1; ring <= rings; ring++) {
            const freedom = ring / rings;
            for (let seg = 0; seg < segments; seg++) {
                const idx = ring * segments + seg;
                const p = this.netPoints[idx];
                const rest = this.netRestPoints[idx];
                const vel = this.netVelocities[idx];

                const dx = rest.x - p.x;
                const dy = rest.y - p.y;
                const dz = rest.z - p.z;

                vel.x += (dx * stiffness - vel.x * damping) * dt * freedom;
                vel.y += (dy * stiffness - vel.y * damping) * dt * freedom;
                vel.z += (dz * stiffness - vel.z * damping) * dt * freedom;

                p.x += vel.x * dt;
                p.y += vel.y * dt;
                p.z += vel.z * dt;
            }
        }

        // Update vertical line geometries
        for (let seg = 0; seg < segments; seg++) {
            const positions = this.netVerticalLines[seg].geometry.attributes.position.array;
            for (let ring = 0; ring <= rings; ring++) {
                const pt = this.netPoints[ring * segments + seg];
                positions[ring * 3]     = pt.x;
                positions[ring * 3 + 1] = pt.y;
                positions[ring * 3 + 2] = pt.z;
            }
            this.netVerticalLines[seg].geometry.attributes.position.needsUpdate = true;
        }

        // Update horizontal ring geometries
        for (let ring = 0; ring <= rings; ring++) {
            const positions = this.netRingLines[ring].geometry.attributes.position.array;
            for (let seg = 0; seg <= segments; seg++) {
                const pt = this.netPoints[ring * segments + (seg % segments)];
                positions[seg * 3]     = pt.x;
                positions[seg * 3 + 1] = pt.y;
                positions[seg * 3 + 2] = pt.z;
            }
            this.netRingLines[ring].geometry.attributes.position.needsUpdate = true;
        }
    }

    /* ── Push net on score ── */
    pushNet(strength) {
        if (!this.netVelocities) return;
        const segments = this.netSegments;
        const rings = this.netRings;
        for (let ring = 1; ring <= rings; ring++) {
            const freedom = ring / rings;
            for (let seg = 0; seg < segments; seg++) {
                const idx = ring * segments + seg;
                this.netVelocities[idx].y -= strength * freedom * (2 + Math.random());
                this.netVelocities[idx].x += (Math.random() - 0.5) * strength * 0.3;
                this.netVelocities[idx].z += (Math.random() - 0.5) * strength * 0.3;
            }
        }
    }

    /* ── Surroundings (open-air arena — walls removed for crowd visibility) ── */
    createSurroundings() {
        // Only keep back glass wall (x=-2) — very transparent for depth
        const glassMat = new THREE.MeshStandardMaterial({
            color: 0x4488aa,
            transparent: true,
            opacity: 0.08,
            roughness: 0.1,
            metalness: 0.3,
            side: THREE.DoubleSide
        });
        const backGeo = new THREE.BoxGeometry(0.3, 4, this.width + 4);
        const backWall = new THREE.Mesh(backGeo, glassMat);
        backWall.position.set(-2, 2, 0);
        this.scene.add(backWall);

        // Baseline, side walls removed — court is open-air arena
    }

    /* ── Neon accent lights ── */
    addNeonLights() {
        const color = 0x00ccff;
        const corners = [[0, 0.5, -10], [20, 0.5, -10], [0, 0.5, 10], [20, 0.5, 10]];
        corners.forEach(p => {
            const light = new THREE.PointLight(color, 0.6, 18);
            light.position.set(...p);
            this.scene.add(light);
            this.neonLights.push(light);
        });

        // Half-court center light
        const center = new THREE.PointLight(0x0066ff, 0.3, 20);
        center.position.set(10, 0.5, 0);
        this.scene.add(center);
        this.neonLights.push(center);
    }

    /* ── Dynamic Rim Glow ── */
    rimFlare() {
        this.rimFlareTimer = 0.8;
    }

    updateRimGlow(dt) {
        if (!this.rimMesh) return;
        if (this.rimFlareTimer > 0) {
            this.rimFlareTimer -= dt;
            const t = Math.max(0, this.rimFlareTimer / 0.8);
            this.rimMesh.material.emissiveIntensity = this.rimBaseIntensity + t * 1.5;
            // Shift toward gold during flare
            const r = 1.0;
            const g = 0.5 + t * 0.5;
            const b = t * 0.1;
            this.rimMesh.material.emissive.setRGB(r, g, b);
        } else {
            // Subtle idle pulse
            const pulse = this.rimBaseIntensity + Math.sin(Date.now() * 0.004) * 0.08;
            this.rimMesh.material.emissiveIntensity = pulse;
            this.rimMesh.material.emissive.setHex(0xff2200);
        }
    }

    /* ── Court Line Pulse ── */
    pulseLines(color, duration) {
        this.linePulseTimer = duration || 0.6;
        this._linePulseColor = color || 0x00ffff;
        this._linePulseDuration = this.linePulseTimer;
    }

    updateLinePulse(dt) {
        if (this.linePulseTimer <= 0) return;
        this.linePulseTimer -= dt;
        const t = Math.max(0, this.linePulseTimer / this._linePulseDuration);

        this.courtLines.forEach(line => {
            line.material.emissiveIntensity = 0.6 + t * 1.8;
        });
    }

    /* ── Neon Light Color Shift (for timer effects) ── */
    setNeonColor(color) {
        this.neonLights.forEach(l => l.color.setHex(color));
    }

    /* ── Per-frame update ── */
    update(dt) {
        this.updateRimGlow(dt);
        this.updateLinePulse(dt);
        this.updateNet(dt);
    }

    /* ── Utilities ── */
    isInThreePointRange(pos) {
        const dx = pos.x - 18;
        const dz = pos.z;
        return Math.sqrt(dx * dx + dz * dz) > this.threePointRadius;
    }

    getTargetHoop() {
        return this.hoopRight;
    }
}
