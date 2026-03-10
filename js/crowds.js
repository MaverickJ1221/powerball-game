/* ── crowds.js ── Crowd figures, bleachers, cheer animations ── */

class Crowd {
    constructor(scene) {
        this.scene = scene;
        this.figures = [];
        this.time = 0;

        // Cheer state
        this.cheerTimer = 0;
        this.cheerIntensity = 0;

        // Jersey color palette
        this.colors = [
            0xff4444, 0x4444ff, 0x44ff44, 0xffff44,
            0xff8800, 0xff44ff, 0x44ffff, 0xffffff,
            0x8844ff, 0xff6688
        ];

        this.group = new THREE.Group();
        this.scene.add(this.group);

        this.buildBleachers();
        this.populateCrowd();
        this.populateUpperDeck();
    }

    /* ── Bleacher geometry (courtside — no walls blocking view) ── */
    buildBleachers() {
        const bleacherMat = new THREE.MeshStandardMaterial({
            color: 0x1a1a2e, roughness: 0.9, metalness: 0.1
        });

        // Left side bleachers (courtside, z = -11.5 to -13.5)
        for (let row = 0; row < 3; row++) {
            const step = new THREE.Mesh(
                new THREE.BoxGeometry(22, 0.4, 1.2),
                bleacherMat
            );
            step.position.set(10, 0.2 + row * 0.6, -11.5 - row * 1.0);
            step.receiveShadow = true;
            this.group.add(step);
        }

        // Right side bleachers (courtside, z = 11.5 to 13.5)
        for (let row = 0; row < 3; row++) {
            const step = new THREE.Mesh(
                new THREE.BoxGeometry(22, 0.4, 1.2),
                bleacherMat
            );
            step.position.set(10, 0.2 + row * 0.6, 11.5 + row * 1.0);
            step.receiveShadow = true;
            this.group.add(step);
        }

        // Baseline bleachers (behind hoop, x = 21.5 to 22.5)
        for (let row = 0; row < 2; row++) {
            const step = new THREE.Mesh(
                new THREE.BoxGeometry(1.2, 0.4, 18),
                bleacherMat
            );
            step.position.set(21.5 + row * 1.0, 0.2 + row * 0.6, 0);
            step.receiveShadow = true;
            this.group.add(step);
        }

        // Back wall bleachers (behind glass, visible through transparent wall)
        for (let row = 0; row < 2; row++) {
            const step = new THREE.Mesh(
                new THREE.BoxGeometry(1.2, 0.4, 16),
                bleacherMat
            );
            step.position.set(-3 - row * 1.0, 0.2 + row * 0.6, 0);
            step.receiveShadow = true;
            this.group.add(step);
        }
    }

    /* ── Create a single crowd figure ── */
    createFigure(x, y, z, color, faceDir) {
        const fig = new THREE.Group();

        // Body
        const bodyGeo = new THREE.BoxGeometry(0.3, 0.6, 0.2);
        const bodyMat = new THREE.MeshStandardMaterial({
            color: color,
            roughness: 0.7,
            metalness: 0.05
        });
        const body = new THREE.Mesh(bodyGeo, bodyMat);
        body.position.y = 0.3;
        fig.add(body);

        // Head
        const headGeo = new THREE.SphereGeometry(0.15, 8, 6);
        const skinTones = [0xf5d0a9, 0xd4a574, 0x8d6e4c, 0xc49a6c, 0xf0c8a0];
        const headMat = new THREE.MeshStandardMaterial({
            color: skinTones[Math.floor(Math.random() * skinTones.length)],
            roughness: 0.6
        });
        const head = new THREE.Mesh(headGeo, headMat);
        head.position.y = 0.75;
        fig.add(head);

        // Arms (simple boxes at sides)
        const armGeo = new THREE.BoxGeometry(0.08, 0.35, 0.1);
        const armMat = bodyMat;
        const leftArm = new THREE.Mesh(armGeo, armMat);
        leftArm.position.set(-0.22, 0.35, 0);
        fig.add(leftArm);
        const rightArm = new THREE.Mesh(armGeo, armMat);
        rightArm.position.set(0.22, 0.35, 0);
        fig.add(rightArm);

        fig.position.set(x, y, z);

        // Random scale variation for crowd variety
        const scaleVar = 0.85 + Math.random() * 0.3;
        fig.scale.setScalar(scaleVar);

        // Face toward court
        if (faceDir) {
            fig.rotation.y = Math.atan2(faceDir.x, faceDir.z);
        }

        this.group.add(fig);

        return {
            mesh: fig,
            body: body,
            leftArm: leftArm,
            rightArm: rightArm,
            baseY: y,
            phase: Math.random() * Math.PI * 2,
            cheerOffset: 0,       // vertical offset during cheer
            cheerVel: 0,
            armRaise: 0           // 0 = down, 1 = fully raised
        };
    }

    /* ── Populate all sections (courtside positions) ── */
    populateCrowd() {
        // Left side (z negative) — 2 rows, facing +z (courtside)
        for (let row = 0; row < 2; row++) {
            const count = 14 - row * 2;
            for (let i = 0; i < count; i++) {
                const x = 1 + (i / (count - 1)) * 18;
                const z = -11.5 - row * 1.0;
                const y = 0.4 + row * 0.6;
                const color = this.colors[Math.floor(Math.random() * this.colors.length)];
                this.figures.push(this.createFigure(x, y, z, color, { x: 0, z: 1 }));
            }
        }

        // Right side (z positive) — 2 rows, facing -z (courtside)
        for (let row = 0; row < 2; row++) {
            const count = 14 - row * 2;
            for (let i = 0; i < count; i++) {
                const x = 1 + (i / (count - 1)) * 18;
                const z = 11.5 + row * 1.0;
                const y = 0.4 + row * 0.6;
                const color = this.colors[Math.floor(Math.random() * this.colors.length)];
                this.figures.push(this.createFigure(x, y, z, color, { x: 0, z: -1 }));
            }
        }

        // Baseline (behind hoop) — 1 row, facing -x (courtside)
        for (let i = 0; i < 10; i++) {
            const z = -7 + (i / 9) * 14;
            const x = 21.5;
            const y = 0.4;
            const color = this.colors[Math.floor(Math.random() * this.colors.length)];
            this.figures.push(this.createFigure(x, y, z, color, { x: -1, z: 0 }));
        }

        // Behind glass (back wall) — 1 row, facing +x
        for (let i = 0; i < 8; i++) {
            const z = -5.5 + (i / 7) * 11;
            const x = -3;
            const y = 0.4;
            const color = this.colors[Math.floor(Math.random() * this.colors.length)];
            this.figures.push(this.createFigure(x, y, z, color, { x: 1, z: 0 }));
        }
    }

    /* ── Populate upper deck sections (matches arena.js step positions) ── */
    populateUpperDeck() {
        // Side upper decks — 5 rows per side, 12 figures per row
        for (let side = -1; side <= 1; side += 2) {
            const faceDir = side < 0 ? { x: 0, z: 1 } : { x: 0, z: -1 };
            for (let row = 0; row < 5; row++) {
                const z = side * (15 + row * 1.5);
                const y = 3.3 + row * 1.4;
                const count = 12;
                for (let i = 0; i < count; i++) {
                    const x = -1 + (i / (count - 1)) * 26;
                    const color = this.colors[Math.floor(Math.random() * this.colors.length)];
                    this.figures.push(this.createFigure(x, y, z, color, faceDir));
                }
            }
        }

        // Baseline upper deck (behind hoop, x-positive) — 3 rows, 8 figures per row
        for (let row = 0; row < 3; row++) {
            const x = 24 + row * 1.5;
            const y = 3.3 + row * 1.4;
            const count = 8;
            for (let i = 0; i < count; i++) {
                const z = -8 + (i / (count - 1)) * 16;
                const color = this.colors[Math.floor(Math.random() * this.colors.length)];
                this.figures.push(this.createFigure(x, y, z, color, { x: -1, z: 0 }));
            }
        }

        // Back upper deck (behind glass, x-negative) — 3 rows, 7 figures per row
        for (let row = 0; row < 3; row++) {
            const x = -5 - row * 1.5;
            const y = 3.3 + row * 1.4;
            const count = 7;
            for (let i = 0; i < count; i++) {
                const z = -7 + (i / (count - 1)) * 14;
                const color = this.colors[Math.floor(Math.random() * this.colors.length)];
                this.figures.push(this.createFigure(x, y, z, color, { x: 1, z: 0 }));
            }
        }

        // ── Corner sections (fill gaps where side meets baseline/back) ──
        // 4 corners, 4 rows each (upper rows have fewer figures)
        const cornerDefs = [
            // Baseline + z-negative corner
            { xBase: 24, xDir: 1, zSide: -1, faceDirX: -0.7, faceDirZ: 0.7 },
            // Baseline + z-positive corner
            { xBase: 24, xDir: 1, zSide: 1, faceDirX: -0.7, faceDirZ: -0.7 },
            // Back + z-negative corner
            { xBase: -2, xDir: -1, zSide: -1, faceDirX: 0.7, faceDirZ: 0.7 },
            // Back + z-positive corner
            { xBase: -2, xDir: -1, zSide: 1, faceDirX: 0.7, faceDirZ: -0.7 }
        ];
        cornerDefs.forEach(({ xBase, xDir, zSide, faceDirX, faceDirZ }) => {
            for (let row = 0; row < 4; row++) {
                const y = 3.3 + row * 1.4;
                const z = zSide * (15 + row * 1.5);
                const count = 3 - Math.floor(row / 2);  // 3, 3, 2, 2
                if (count <= 0) continue;
                for (let i = 0; i < count; i++) {
                    const stepWidth = 3.5 - row * 0.3;
                    const x = xBase + xDir * (0.5 + (i / Math.max(1, count - 1)) * (stepWidth - 1));
                    const color = this.colors[Math.floor(Math.random() * this.colors.length)];
                    this.figures.push(this.createFigure(
                        x, y, z, color,
                        { x: faceDirX, z: faceDirZ }
                    ));
                }
            }
        });
    }

    /* ── Trigger cheer animation ── */
    cheer(intensity) {
        // intensity: 1 = normal score, 2 = three-pointer
        this.cheerIntensity = intensity;
        this.cheerTimer = 1.2 + intensity * 0.4;  // duration scales with intensity

        // Give each figure a staggered jump start
        for (let i = 0; i < this.figures.length; i++) {
            const fig = this.figures[i];
            const delay = Math.random() * 0.3;  // staggered start
            fig.cheerVel = (3 + intensity * 2) * (1 + Math.random() * 0.3);
            fig.cheerOffset = -delay * fig.cheerVel;  // negative to create delay
        }
    }

    /* ── Update loop ── */
    update(dt) {
        this.time += dt;

        const cheering = this.cheerTimer > 0;
        if (cheering) {
            this.cheerTimer -= dt;
        }

        for (let i = 0; i < this.figures.length; i++) {
            const fig = this.figures[i];

            if (cheering) {
                // Jump physics
                fig.cheerVel -= 18 * dt;
                fig.cheerOffset += fig.cheerVel * dt;
                if (fig.cheerOffset < 0) {
                    fig.cheerOffset = 0;
                    // Bounce back up if still in cheer window
                    if (this.cheerTimer > 0.3) {
                        fig.cheerVel = (2 + this.cheerIntensity * 1.5) * (0.7 + Math.random() * 0.6);
                    } else {
                        fig.cheerVel = 0;
                    }
                }
                fig.mesh.position.y = fig.baseY + fig.cheerOffset;

                // Raise arms during cheer
                fig.armRaise = Math.min(1, fig.armRaise + dt * 6);
                fig.leftArm.rotation.z = fig.armRaise * 2.5;    // ~143 degrees
                fig.rightArm.rotation.z = -fig.armRaise * 2.5;
                fig.leftArm.position.y = 0.35 + fig.armRaise * 0.2;
                fig.rightArm.position.y = 0.35 + fig.armRaise * 0.2;
            } else {
                // Idle sway
                fig.mesh.rotation.z = Math.sin(this.time * 1.5 + fig.phase) * 0.03;

                // Lower arms back
                fig.armRaise = Math.max(0, fig.armRaise - dt * 3);
                fig.leftArm.rotation.z = fig.armRaise * 2.5;
                fig.rightArm.rotation.z = -fig.armRaise * 2.5;
                fig.leftArm.position.y = 0.35 + fig.armRaise * 0.2;
                fig.rightArm.position.y = 0.35 + fig.armRaise * 0.2;

                // Settle Y
                fig.cheerOffset *= (1 - 5 * dt);
                fig.mesh.position.y = fig.baseY + fig.cheerOffset;
            }
        }
    }
}
