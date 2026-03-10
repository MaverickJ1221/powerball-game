/* ── arena.js ── Stadium structure: upper deck, walls, ceiling, lights, jumbotron,
   courtside furniture, stairs, tunnels, logos, branding ── */

class Arena {
    constructor(scene) {
        this.scene = scene;
        this.group = new THREE.Group();
        this.scene.add(this.group);

        // Structural shell
        this.buildUpperDeck();
        this.buildArenaWalls();
        this.buildCeiling();
        this.buildLightingRig();

        // Detailed features
        this.buildJumbotron();
        this.buildConcourse();
        this.buildBanners();
        this.buildStairs();
        this.buildTunnelEntrances();
        this.buildTeamBenches();
        this.buildScorersTable();
        this.buildMediaTable();
        this.buildLogos();
        this.buildCourtSideDetails();
    }

    /* ── Helper: add mesh without shadows (static background geometry) ── */
    _add(mesh) {
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        this.group.add(mesh);
        return mesh;
    }

    /* ═══════════════════════════════════════════════════
       UPPER DECK — Tiered seating above ground bleachers
       ═══════════════════════════════════════════════════ */
    buildUpperDeck() {
        const deckMat = new THREE.MeshStandardMaterial({
            color: 0x0a0a1e, roughness: 0.85, metalness: 0.15
        });

        // Side upper decks (z-negative and z-positive, 5 rows each)
        for (let side = -1; side <= 1; side += 2) {
            for (let row = 0; row < 5; row++) {
                const step = new THREE.Mesh(
                    new THREE.BoxGeometry(28, 0.6, 1.5),
                    deckMat
                );
                step.position.set(12, 3 + row * 1.4, side * (15 + row * 1.5));
                this._add(step);
            }
        }

        // Baseline upper deck (behind hoop, x-positive side, 3 rows)
        for (let row = 0; row < 3; row++) {
            const step = new THREE.Mesh(
                new THREE.BoxGeometry(1.5, 0.6, 22),
                deckMat
            );
            step.position.set(24 + row * 1.5, 3 + row * 1.4, 0);
            this._add(step);
        }

        // Back upper deck (behind glass, x-negative side, 3 rows)
        for (let row = 0; row < 3; row++) {
            const step = new THREE.Mesh(
                new THREE.BoxGeometry(1.5, 0.6, 20),
                deckMat
            );
            step.position.set(-5 - row * 1.5, 3 + row * 1.4, 0);
            this._add(step);
        }

        // ── Corner fill sections (bridge gaps where side deck meets end decks) ──
        // 4 corners: baseline+z-neg, baseline+z-pos, back+z-neg, back+z-pos
        const corners = [
            // Baseline corners (x-positive side, z = ±)
            { xStart: 24, xDir: 1, zSide: -1 },
            { xStart: 24, xDir: 1, zSide: 1 },
            // Back corners (x-negative side, z = ±)
            { xStart: -2, xDir: -1, zSide: -1 },
            { xStart: -2, xDir: -1, zSide: 1 }
        ];

        corners.forEach(({ xStart, xDir, zSide }) => {
            for (let row = 0; row < 5; row++) {
                const y = 3 + row * 1.4;
                const z = zSide * (15 + row * 1.5);
                // Each corner step fills the gap between side deck edge and end deck
                // Width shrinks with row (higher rows are further from court center)
                const stepWidth = 3.5 - row * 0.3;
                if (stepWidth <= 0) continue;
                const step = new THREE.Mesh(
                    new THREE.BoxGeometry(stepWidth, 0.6, 1.5),
                    deckMat
                );
                step.position.set(xStart + xDir * stepWidth / 2, y, z);
                this._add(step);
            }
        });

        // ── Corner wall fills (solid dark blocks filling the void behind corner seating) ──
        const cornerFillMat = new THREE.MeshStandardMaterial({
            color: 0x070714, roughness: 0.9, metalness: 0.15
        });
        // Baseline corners — tall fill blocks
        for (let zSide = -1; zSide <= 1; zSide += 2) {
            const fill = new THREE.Mesh(
                new THREE.BoxGeometry(4, 10, 8),
                cornerFillMat
            );
            fill.position.set(27, 5, zSide * 19);
            this._add(fill);
        }
        // Back corners — tall fill blocks
        for (let zSide = -1; zSide <= 1; zSide += 2) {
            const fill = new THREE.Mesh(
                new THREE.BoxGeometry(4, 10, 8),
                cornerFillMat
            );
            fill.position.set(-7, 5, zSide * 19);
            this._add(fill);
        }

        // Fill the gap between ground bleachers and upper deck with a dark fascia
        const fasciaMat = new THREE.MeshStandardMaterial({
            color: 0x080818, roughness: 0.9, metalness: 0.1
        });
        for (let side = -1; side <= 1; side += 2) {
            const fascia = new THREE.Mesh(
                new THREE.BoxGeometry(28, 1.5, 0.3),
                fasciaMat
            );
            fascia.position.set(12, 2.0, side * 14.2);
            this._add(fascia);
        }
    }

    /* ═══════════════════════════════════════════════════
       ARENA WALLS — Enclosure
       ═══════════════════════════════════════════════════ */
    buildArenaWalls() {
        const wallMat = new THREE.MeshStandardMaterial({
            color: 0x060612, roughness: 0.9, metalness: 0.2
        });

        // Side walls (z-negative and z-positive)
        for (let side = -1; side <= 1; side += 2) {
            const wall = new THREE.Mesh(
                new THREE.BoxGeometry(42, 18, 0.5),
                wallMat
            );
            wall.position.set(12, 10, side * 24);
            this._add(wall);
        }

        // Back wall (x-negative, behind player start)
        const backWall = new THREE.Mesh(
            new THREE.BoxGeometry(0.5, 18, 49),
            wallMat
        );
        backWall.position.set(-9, 10, 0);
        this._add(backWall);

        // Baseline wall (x-positive, behind hoop)
        const frontWall = new THREE.Mesh(
            new THREE.BoxGeometry(0.5, 18, 49),
            wallMat
        );
        frontWall.position.set(30, 10, 0);
        this._add(frontWall);
    }

    /* ═══════════════════════════════════════════════════
       CEILING + RAFTERS
       ═══════════════════════════════════════════════════ */
    buildCeiling() {
        // Main ceiling panel
        const ceilingMat = new THREE.MeshStandardMaterial({
            color: 0x0a0a18, roughness: 0.8, metalness: 0.3
        });
        const ceiling = new THREE.Mesh(
            new THREE.BoxGeometry(42, 0.5, 50),
            ceilingMat
        );
        ceiling.position.set(12, 25, 0);
        this._add(ceiling);

        // Exposed rafters/girders (dark metallic beams)
        const rafterMat = new THREE.MeshStandardMaterial({
            color: 0x222238, roughness: 0.4, metalness: 0.7,
            emissive: 0x111122, emissiveIntensity: 0.1
        });

        // Cross-court rafters (along z-axis, spaced along x)
        for (let i = 0; i < 6; i++) {
            const rafter = new THREE.Mesh(
                new THREE.BoxGeometry(0.3, 0.8, 50),
                rafterMat
            );
            rafter.position.set(-4 + i * 7, 24.3, 0);
            this._add(rafter);
        }

        // Longitudinal rafters (along x-axis, spaced along z)
        for (let i = 0; i < 4; i++) {
            const rafter = new THREE.Mesh(
                new THREE.BoxGeometry(42, 0.4, 0.3),
                rafterMat
            );
            rafter.position.set(12, 24.5, -18 + i * 12);
            this._add(rafter);
        }
    }

    /* ═══════════════════════════════════════════════════
       OVERHEAD LIGHTING RIG
       ═══════════════════════════════════════════════════ */
    buildLightingRig() {
        const fixtureMat = new THREE.MeshStandardMaterial({
            color: 0xcccccc,
            emissive: 0xffeedd,
            emissiveIntensity: 0.8,
            roughness: 0.3,
            metalness: 0.5
        });

        const supportMat = new THREE.MeshStandardMaterial({
            color: 0x333344, roughness: 0.5, metalness: 0.6
        });

        // Two main light banks (one on each side, hanging from ceiling)
        for (let side = -1; side <= 1; side += 2) {
            // Support bar
            const bar = new THREE.Mesh(
                new THREE.BoxGeometry(22, 0.15, 0.15),
                supportMat
            );
            bar.position.set(10, 20, side * 8);
            this._add(bar);

            // Light fixtures along the bar (emissive boxes)
            for (let i = 0; i < 8; i++) {
                const fixture = new THREE.Mesh(
                    new THREE.BoxGeometry(1.5, 0.3, 0.6),
                    fixtureMat
                );
                fixture.position.set(1 + i * 2.7, 19.7, side * 8);
                this._add(fixture);
            }

            // One actual PointLight per bank
            const bankLight = new THREE.PointLight(0xffeedd, 0.4, 35);
            bankLight.position.set(10, 19, side * 8);
            this.group.add(bankLight);
        }

        // Center court overhead light (SpotLight pointing down)
        const centerLight = new THREE.SpotLight(0xffffff, 0.3, 30, Math.PI / 4);
        centerLight.position.set(10, 22, 0);
        centerLight.target.position.set(10, 0, 0);
        this.group.add(centerLight);
        this.group.add(centerLight.target);
    }

    /* ═══════════════════════════════════════════════════
       JUMBOTRON / CENTER-HUNG SCOREBOARD (upgraded)
       ═══════════════════════════════════════════════════ */
    buildJumbotron() {
        const jGroup = new THREE.Group();

        // Main housing (larger)
        const housingMat = new THREE.MeshStandardMaterial({
            color: 0x111122, roughness: 0.6, metalness: 0.5
        });
        const housing = new THREE.Mesh(
            new THREE.BoxGeometry(7, 3, 5),
            housingMat
        );
        housing.castShadow = false;
        housing.receiveShadow = false;
        jGroup.add(housing);

        // Top crown (decorative trim on top)
        const crownMat = new THREE.MeshStandardMaterial({
            color: 0x222244, roughness: 0.4, metalness: 0.6,
            emissive: 0x111133, emissiveIntensity: 0.15
        });
        const crown = new THREE.Mesh(
            new THREE.BoxGeometry(7.4, 0.2, 5.4),
            crownMat
        );
        crown.position.set(0, 1.6, 0);
        jGroup.add(crown);

        // Screen panels (4 sides, emissive blue-white glow)
        const screenMat = new THREE.MeshStandardMaterial({
            color: 0x001144,
            emissive: 0x0066cc,
            emissiveIntensity: 0.7,
            roughness: 0.2,
            metalness: 0.1
        });

        // Front/back screens (facing z+ and z-)
        for (let side = -1; side <= 1; side += 2) {
            const screen = new THREE.Mesh(
                new THREE.PlaneGeometry(6.5, 2.5),
                screenMat
            );
            screen.position.set(0, 0, side * 2.51);
            screen.rotation.y = side > 0 ? 0 : Math.PI;
            jGroup.add(screen);
        }

        // Side screens (facing x+ and x-)
        for (let side = -1; side <= 1; side += 2) {
            const screen = new THREE.Mesh(
                new THREE.PlaneGeometry(4.5, 2.5),
                screenMat
            );
            screen.position.set(side * 3.51, 0, 0);
            screen.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
            jGroup.add(screen);
        }

        // LED ring around bottom edge (12 emissive segments)
        const ledMat = new THREE.MeshStandardMaterial({
            color: 0xff6600,
            emissive: 0xff6600,
            emissiveIntensity: 1.0,
            roughness: 0.3,
            metalness: 0.2
        });

        // Bottom LED strips (4 sides)
        const ledPositions = [
            { geo: [6.5, 0.15, 0.15], pos: [0, -1.55, 2.45] },
            { geo: [6.5, 0.15, 0.15], pos: [0, -1.55, -2.45] },
            { geo: [0.15, 0.15, 4.5], pos: [3.45, -1.55, 0] },
            { geo: [0.15, 0.15, 4.5], pos: [-3.45, -1.55, 0] }
        ];
        ledPositions.forEach(({ geo, pos }) => {
            const led = new THREE.Mesh(
                new THREE.BoxGeometry(...geo),
                ledMat
            );
            led.position.set(...pos);
            jGroup.add(led);
        });

        // Shot clock panels (4 at corners, angled 45°)
        const shotClockMat = new THREE.MeshStandardMaterial({
            color: 0x220000,
            emissive: 0xff0000,
            emissiveIntensity: 0.4,
            roughness: 0.3,
            metalness: 0.1
        });
        const scCorners = [
            { pos: [3.2, -0.3, 2.2], ry: Math.PI / 4 },
            { pos: [-3.2, -0.3, 2.2], ry: -Math.PI / 4 },
            { pos: [3.2, -0.3, -2.2], ry: 3 * Math.PI / 4 },
            { pos: [-3.2, -0.3, -2.2], ry: -3 * Math.PI / 4 }
        ];
        scCorners.forEach(({ pos, ry }) => {
            const sc = new THREE.Mesh(
                new THREE.PlaneGeometry(0.8, 0.6),
                shotClockMat
            );
            sc.position.set(...pos);
            sc.rotation.y = ry;
            jGroup.add(sc);
        });

        // Truss supports (4 angled beams to ceiling, replacing thin cables)
        const trussMat = new THREE.MeshStandardMaterial({
            color: 0x333344, roughness: 0.5, metalness: 0.7
        });
        const trussLength = 7.5;
        const trussCorners = [
            { px: -3, pz: -2.2, tx: -5, tz: -4 },
            { px: 3, pz: -2.2, tx: 5, tz: -4 },
            { px: -3, pz: 2.2, tx: -5, tz: 4 },
            { px: 3, pz: 2.2, tx: 5, tz: 4 }
        ];
        trussCorners.forEach(({ px, pz, tx, tz }) => {
            const truss = new THREE.Mesh(
                new THREE.BoxGeometry(0.15, trussLength, 0.15),
                trussMat
            );
            // Position at midpoint between housing corner and ceiling
            truss.position.set(
                (px + tx) / 2,
                1.5 + trussLength / 2,
                (pz + tz) / 2
            );
            // Angle the truss outward
            const angleX = Math.atan2(tz - pz, trussLength) * 0.3;
            const angleZ = Math.atan2(-(tx - px), trussLength) * 0.3;
            truss.rotation.x = angleX;
            truss.rotation.z = angleZ;
            jGroup.add(truss);
        });

        // Bottom accent light (brighter than before)
        const jLight = new THREE.PointLight(0x0066cc, 0.5, 15);
        jLight.position.set(0, -1.8, 0);
        jGroup.add(jLight);

        jGroup.position.set(10, 18, 0);
        this.group.add(jGroup);
    }

    /* ═══════════════════════════════════════════════════
       CONCOURSE / WALKWAYS (with lighting)
       ═══════════════════════════════════════════════════ */
    buildConcourse() {
        const walkwayMat = new THREE.MeshStandardMaterial({
            color: 0x0e0e1e, roughness: 0.85, metalness: 0.2
        });
        const railMat = new THREE.MeshStandardMaterial({
            color: 0x333355, roughness: 0.4, metalness: 0.6,
            emissive: 0x111133, emissiveIntensity: 0.1
        });
        const accentLightMat = new THREE.MeshStandardMaterial({
            color: 0xffeedd,
            emissive: 0xffeedd,
            emissiveIntensity: 0.6,
            roughness: 0.3,
            metalness: 0.2
        });

        // Side concourses (behind upper deck, both sides)
        for (let side = -1; side <= 1; side += 2) {
            // Walkway floor
            const walkway = new THREE.Mesh(
                new THREE.BoxGeometry(30, 0.3, 2),
                walkwayMat
            );
            walkway.position.set(12, 10, side * 23);
            this._add(walkway);

            // Railing (thin bar along front edge)
            const railing = new THREE.Mesh(
                new THREE.BoxGeometry(30, 0.08, 0.08),
                railMat
            );
            railing.position.set(12, 11.2, side * 22.2);
            this._add(railing);

            // Railing posts (vertical bars)
            for (let i = 0; i < 10; i++) {
                const post = new THREE.Mesh(
                    new THREE.BoxGeometry(0.06, 1.2, 0.06),
                    railMat
                );
                post.position.set(-2 + i * 3.3, 10.6, side * 22.2);
                this._add(post);
            }

            // Concourse accent lights (warm white emissive boxes)
            for (let i = 0; i < 6; i++) {
                const light = new THREE.Mesh(
                    new THREE.BoxGeometry(0.4, 0.15, 0.15),
                    accentLightMat
                );
                light.position.set(-1 + i * 5.2, 10.35, side * 23);
                this._add(light);
            }
        }
    }

    /* ═══════════════════════════════════════════════════
       CHAMPIONSHIP BANNERS (expanded — 12 total + ropes)
       ═══════════════════════════════════════════════════ */
    buildBanners() {
        const bannerColors = [
            0xff3333, 0x3333ff, 0xffdd00, 0x33ff33,
            0xff8800, 0xcc44ff, 0xff6688, 0x44ddff
        ];
        const ropeMat = new THREE.MeshStandardMaterial({
            color: 0x444444, roughness: 0.6, metalness: 0.3
        });

        // Side wall banners (4 per side)
        for (let side = -1; side <= 1; side += 2) {
            for (let i = 0; i < 4; i++) {
                const color = bannerColors[(i + (side > 0 ? 4 : 0)) % bannerColors.length];
                const bannerMat = new THREE.MeshStandardMaterial({
                    color: color,
                    emissive: color,
                    emissiveIntensity: 0.15,
                    roughness: 0.7,
                    metalness: 0.05,
                    side: THREE.DoubleSide
                });
                const banner = new THREE.Mesh(
                    new THREE.PlaneGeometry(1.5, 3.0),
                    bannerMat
                );
                const bx = 2 + i * 6.5;
                banner.position.set(bx, 19.5, side * 22);
                banner.rotation.y = side > 0 ? 0 : Math.PI;
                this._add(banner);

                // Rope connecting to ceiling
                const rope = new THREE.Mesh(
                    new THREE.CylinderGeometry(0.02, 0.02, 4, 4),
                    ropeMat
                );
                rope.position.set(bx, 23, side * 22);
                this._add(rope);
            }
        }

        // Baseline banners (2)
        for (let i = 0; i < 2; i++) {
            const color = bannerColors[i];
            const bannerMat = new THREE.MeshStandardMaterial({
                color: color, emissive: color, emissiveIntensity: 0.15,
                roughness: 0.7, metalness: 0.05, side: THREE.DoubleSide
            });
            const banner = new THREE.Mesh(
                new THREE.PlaneGeometry(1.5, 3.0),
                bannerMat
            );
            banner.position.set(29, 19.5, -4 + i * 8);
            banner.rotation.y = Math.PI / 2;
            this._add(banner);

            const rope = new THREE.Mesh(
                new THREE.CylinderGeometry(0.02, 0.02, 4, 4), ropeMat
            );
            rope.position.set(29, 23, -4 + i * 8);
            this._add(rope);
        }

        // Back wall banners (2)
        for (let i = 0; i < 2; i++) {
            const color = bannerColors[i + 2];
            const bannerMat = new THREE.MeshStandardMaterial({
                color: color, emissive: color, emissiveIntensity: 0.15,
                roughness: 0.7, metalness: 0.05, side: THREE.DoubleSide
            });
            const banner = new THREE.Mesh(
                new THREE.PlaneGeometry(1.5, 3.0),
                bannerMat
            );
            banner.position.set(-8.5, 19.5, -3.5 + i * 7);
            banner.rotation.y = -Math.PI / 2;
            this._add(banner);

            const rope = new THREE.Mesh(
                new THREE.CylinderGeometry(0.02, 0.02, 4, 4), ropeMat
            );
            rope.position.set(-8.5, 23, -3.5 + i * 7);
            this._add(rope);
        }
    }

    /* ═══════════════════════════════════════════════════
       STAIRS / AISLES through upper deck
       ═══════════════════════════════════════════════════ */
    buildStairs() {
        const stepMat = new THREE.MeshStandardMaterial({
            color: 0x121230, roughness: 0.8, metalness: 0.2
        });
        const stripMat = new THREE.MeshStandardMaterial({
            color: 0x222244,
            emissive: 0x222244,
            emissiveIntensity: 0.3,
            roughness: 0.5,
            metalness: 0.3
        });
        const railMat = new THREE.MeshStandardMaterial({
            color: 0x333355, roughness: 0.4, metalness: 0.6,
            emissive: 0x111133, emissiveIntensity: 0.1
        });

        // Two aisle positions along x: at x=4 and x=20
        const aisleXPositions = [4, 20];

        for (let side = -1; side <= 1; side += 2) {
            for (const aisleX of aisleXPositions) {
                // 5 steps matching the 5 upper deck rows
                for (let row = 0; row < 5; row++) {
                    const stepY = 3 + row * 1.4;
                    const stepZ = side * (15 + row * 1.5);

                    // Step tread
                    const step = new THREE.Mesh(
                        new THREE.BoxGeometry(1.0, 0.15, 1.5),
                        stepMat
                    );
                    step.position.set(aisleX, stepY + 0.08, stepZ);
                    this._add(step);

                    // Emissive edge strip (front of each step)
                    const strip = new THREE.Mesh(
                        new THREE.BoxGeometry(1.0, 0.04, 0.06),
                        stripMat
                    );
                    strip.position.set(aisleX, stepY + 0.17, stepZ - side * 0.72);
                    this._add(strip);
                }

                // Handrails (two per aisle, running alongside)
                for (let railSide = -1; railSide <= 1; railSide += 2) {
                    // Vertical posts at top and bottom of aisle
                    for (let end = 0; end < 2; end++) {
                        const row = end === 0 ? 0 : 4;
                        const postY = 3 + row * 1.4;
                        const postZ = side * (15 + row * 1.5);
                        const post = new THREE.Mesh(
                            new THREE.BoxGeometry(0.04, 1.2, 0.04),
                            railMat
                        );
                        post.position.set(aisleX + railSide * 0.52, postY + 0.6, postZ);
                        this._add(post);
                    }

                    // Angled rail bar connecting top to bottom
                    const bottomY = 3 + 0.6;
                    const topY = 3 + 4 * 1.4 + 0.6;
                    const bottomZ = side * 15;
                    const topZ = side * (15 + 4 * 1.5);
                    const railLen = Math.sqrt((topY - bottomY) ** 2 + (topZ - bottomZ) ** 2);
                    const rail = new THREE.Mesh(
                        new THREE.BoxGeometry(0.04, railLen, 0.04),
                        railMat
                    );
                    rail.position.set(
                        aisleX + railSide * 0.52,
                        (bottomY + topY) / 2,
                        (bottomZ + topZ) / 2
                    );
                    // Angle the rail to follow the stairs
                    const angle = Math.atan2(topZ - bottomZ, topY - bottomY);
                    rail.rotation.x = angle;
                    this._add(rail);
                }
            }
        }
    }

    /* ═══════════════════════════════════════════════════
       TUNNEL ENTRANCES (vomitories)
       ═══════════════════════════════════════════════════ */
    buildTunnelEntrances() {
        const tunnelMat = new THREE.MeshStandardMaterial({
            color: 0x020208, roughness: 0.95, metalness: 0.1
        });
        const frameMat = new THREE.MeshStandardMaterial({
            color: 0x111133,
            emissive: 0x111133,
            emissiveIntensity: 0.2,
            roughness: 0.5,
            metalness: 0.4
        });
        const exitMat = new THREE.MeshStandardMaterial({
            color: 0x22ff22,
            emissive: 0x22ff22,
            emissiveIntensity: 0.4,
            roughness: 0.5,
            metalness: 0.1
        });

        // Tunnel definitions: { position, rotation, width, height }
        const tunnels = [
            // Baseline wall (x=30)
            { pos: [29.5, 3, -6], rot: 0, w: 2.5, h: 3.5 },
            { pos: [29.5, 3, 6], rot: 0, w: 2.5, h: 3.5 },
            // Back wall (x=-9)
            { pos: [-8.5, 3, -5], rot: 0, w: 2.5, h: 3.5 },
            { pos: [-8.5, 3, 5], rot: 0, w: 2.5, h: 3.5 },
            // Side walls (z=±24)
            { pos: [10, 3, -23.5], rot: Math.PI / 2, w: 3, h: 3.5 },
            { pos: [10, 3, 23.5], rot: Math.PI / 2, w: 3, h: 3.5 }
        ];

        tunnels.forEach(({ pos, rot, w, h }) => {
            // Dark recessed box (the tunnel opening)
            const tunnel = new THREE.Mesh(
                new THREE.BoxGeometry(1.5, h, w),
                tunnelMat
            );
            tunnel.position.set(pos[0], pos[1] + h / 2 - 0.5, pos[2]);
            if (rot) tunnel.rotation.y = rot;
            this._add(tunnel);

            // Frame/trim around the opening
            const frameTop = new THREE.Mesh(
                new THREE.BoxGeometry(rot ? w + 0.3 : 0.2, 0.15, rot ? 0.2 : w + 0.3),
                frameMat
            );
            frameTop.position.set(pos[0], pos[1] + h - 0.3, pos[2]);
            this._add(frameTop);

            // Side trim posts
            for (let s = -1; s <= 1; s += 2) {
                const sidePost = new THREE.Mesh(
                    new THREE.BoxGeometry(rot ? 0.1 : 0.2, h, rot ? 0.2 : 0.1),
                    frameMat
                );
                if (rot) {
                    sidePost.position.set(pos[0] + s * (w / 2 + 0.05), pos[1] + h / 2 - 0.5, pos[2]);
                } else {
                    sidePost.position.set(pos[0], pos[1] + h / 2 - 0.5, pos[2] + s * (w / 2 + 0.05));
                }
                this._add(sidePost);
            }

            // EXIT sign above
            const exitSign = new THREE.Mesh(
                new THREE.BoxGeometry(0.5, 0.15, 0.08),
                exitMat
            );
            exitSign.position.set(pos[0], pos[1] + h + 0.1, pos[2]);
            if (rot) exitSign.rotation.y = rot;
            this._add(exitSign);
        });
    }

    /* ═══════════════════════════════════════════════════
       TEAM BENCHES (courtside, z-negative sideline)
       ═══════════════════════════════════════════════════ */
    buildTeamBenches() {
        const seatMat = new THREE.MeshStandardMaterial({
            color: 0x1a1a2e, roughness: 0.8, metalness: 0.1
        });
        const frameMat = new THREE.MeshStandardMaterial({
            color: 0x444455, roughness: 0.4, metalness: 0.6
        });
        const homeColor = new THREE.MeshStandardMaterial({
            color: 0x2244aa, roughness: 0.7, metalness: 0.1,
            emissive: 0x112244, emissiveIntensity: 0.1
        });
        const awayColor = new THREE.MeshStandardMaterial({
            color: 0xff3333, roughness: 0.7, metalness: 0.1,
            emissive: 0x441111, emissiveIntensity: 0.1
        });

        const benchZ = -10.8;

        // Helper to build one bench assembly
        const buildBench = (startX, length, accentMat) => {
            const cx = startX + length / 2;

            // Main bench seat
            const seat = new THREE.Mesh(
                new THREE.BoxGeometry(length, 0.12, 0.5),
                seatMat
            );
            seat.position.set(cx, 0.55, benchZ);
            this._add(seat);

            // Bench backrest
            const back = new THREE.Mesh(
                new THREE.BoxGeometry(length, 0.5, 0.08),
                seatMat
            );
            back.position.set(cx, 0.9, benchZ - 0.23);
            back.rotation.x = 0.1;  // slight lean back
            this._add(back);

            // Legs (4)
            for (let i = 0; i < 4; i++) {
                const legX = startX + 0.3 + (i / 3) * (length - 0.6);
                const leg = new THREE.Mesh(
                    new THREE.CylinderGeometry(0.03, 0.03, 0.55, 6),
                    frameMat
                );
                leg.position.set(legX, 0.275, benchZ);
                this._add(leg);
            }

            // Folding chairs in front (4-5)
            const chairCount = Math.floor(length);
            for (let i = 0; i < chairCount; i++) {
                const chairX = startX + 0.5 + i * (length - 1) / Math.max(1, chairCount - 1);

                // Chair seat
                const chairSeat = new THREE.Mesh(
                    new THREE.BoxGeometry(0.4, 0.06, 0.35),
                    accentMat
                );
                chairSeat.position.set(chairX, 0.45, benchZ + 0.6);
                this._add(chairSeat);

                // Chair back
                const chairBack = new THREE.Mesh(
                    new THREE.BoxGeometry(0.4, 0.4, 0.04),
                    accentMat
                );
                chairBack.position.set(chairX, 0.72, benchZ + 0.42);
                this._add(chairBack);

                // Chair legs (2 front, simplified)
                for (let ls = -1; ls <= 1; ls += 2) {
                    const chairLeg = new THREE.Mesh(
                        new THREE.CylinderGeometry(0.015, 0.015, 0.45, 4),
                        frameMat
                    );
                    chairLeg.position.set(chairX + ls * 0.15, 0.225, benchZ + 0.6);
                    this._add(chairLeg);
                }
            }

            // Accent stripe along bench front
            const stripe = new THREE.Mesh(
                new THREE.BoxGeometry(length, 0.06, 0.02),
                accentMat
            );
            stripe.position.set(cx, 0.55, benchZ + 0.26);
            this._add(stripe);
        };

        // Home bench (left side)
        buildBench(3, 5, homeColor);

        // Away bench (right side)
        buildBench(12, 5, awayColor);
    }

    /* ═══════════════════════════════════════════════════
       SCORER'S TABLE (between benches at midcourt)
       ═══════════════════════════════════════════════════ */
    buildScorersTable() {
        const tableMat = new THREE.MeshStandardMaterial({
            color: 0x1a1a2e, roughness: 0.7, metalness: 0.2
        });
        const frameMat = new THREE.MeshStandardMaterial({
            color: 0x444455, roughness: 0.4, metalness: 0.6
        });
        const monitorMat = new THREE.MeshStandardMaterial({
            color: 0x001122,
            emissive: 0x003388,
            emissiveIntensity: 0.5,
            roughness: 0.2,
            metalness: 0.1
        });
        const ledStripMat = new THREE.MeshStandardMaterial({
            color: 0xff4400,
            emissive: 0xff4400,
            emissiveIntensity: 0.8,
            roughness: 0.3,
            metalness: 0.2
        });

        const tableZ = -10.8;
        const tableX = 10;  // center court

        // Table top
        const tableTop = new THREE.Mesh(
            new THREE.BoxGeometry(3, 0.08, 0.8),
            tableMat
        );
        tableTop.position.set(tableX, 0.75, tableZ);
        this._add(tableTop);

        // Table legs (4)
        const legOffsets = [[-1.3, -0.3], [-1.3, 0.3], [1.3, -0.3], [1.3, 0.3]];
        legOffsets.forEach(([lx, lz]) => {
            const leg = new THREE.Mesh(
                new THREE.CylinderGeometry(0.03, 0.03, 0.75, 6),
                frameMat
            );
            leg.position.set(tableX + lx, 0.375, tableZ + lz);
            this._add(leg);
        });

        // Table skirt (front panel, for LED strip)
        const skirt = new THREE.Mesh(
            new THREE.BoxGeometry(3, 0.35, 0.04),
            tableMat
        );
        skirt.position.set(tableX, 0.55, tableZ + 0.4);
        this._add(skirt);

        // LED strip along front
        const ledStrip = new THREE.Mesh(
            new THREE.BoxGeometry(2.8, 0.08, 0.02),
            ledStripMat
        );
        ledStrip.position.set(tableX, 0.55, tableZ + 0.42);
        this._add(ledStrip);

        // Monitor props (2)
        for (let i = -1; i <= 1; i += 2) {
            const monitor = new THREE.Mesh(
                new THREE.BoxGeometry(0.5, 0.35, 0.04),
                monitorMat
            );
            monitor.position.set(tableX + i * 0.8, 0.97, tableZ - 0.05);
            monitor.rotation.x = -0.2;  // tilted toward operator
            this._add(monitor);
        }

        // Chairs behind scorer's table (3)
        for (let i = -1; i <= 1; i++) {
            const chairSeat = new THREE.Mesh(
                new THREE.BoxGeometry(0.4, 0.06, 0.35),
                tableMat
            );
            chairSeat.position.set(tableX + i * 0.8, 0.45, tableZ - 0.5);
            this._add(chairSeat);

            const chairBack = new THREE.Mesh(
                new THREE.BoxGeometry(0.4, 0.4, 0.04),
                tableMat
            );
            chairBack.position.set(tableX + i * 0.8, 0.72, tableZ - 0.65);
            this._add(chairBack);
        }
    }

    /* ═══════════════════════════════════════════════════
       MEDIA / BROADCAST TABLE (z-positive sideline)
       ═══════════════════════════════════════════════════ */
    buildMediaTable() {
        const tableMat = new THREE.MeshStandardMaterial({
            color: 0x1a1a2e, roughness: 0.7, metalness: 0.2
        });
        const frameMat = new THREE.MeshStandardMaterial({
            color: 0x444455, roughness: 0.4, metalness: 0.6
        });
        const cameraMat = new THREE.MeshStandardMaterial({
            color: 0x222222, roughness: 0.5, metalness: 0.7
        });

        const tableZ = 10.8;
        const tableX = 10;

        // Long press table
        const tableTop = new THREE.Mesh(
            new THREE.BoxGeometry(6, 0.08, 0.6),
            tableMat
        );
        tableTop.position.set(tableX, 0.75, tableZ);
        this._add(tableTop);

        // Table legs (6)
        for (let i = 0; i < 6; i++) {
            const legX = tableX - 2.5 + i * 1.0;
            const leg = new THREE.Mesh(
                new THREE.CylinderGeometry(0.025, 0.025, 0.75, 6),
                frameMat
            );
            leg.position.set(legX, 0.375, tableZ);
            this._add(leg);
        }

        // Chairs behind (4)
        for (let i = 0; i < 4; i++) {
            const chairX = tableX - 2 + i * 1.3;
            const chairSeat = new THREE.Mesh(
                new THREE.BoxGeometry(0.4, 0.06, 0.35),
                tableMat
            );
            chairSeat.position.set(chairX, 0.45, tableZ + 0.5);
            this._add(chairSeat);

            const chairBack = new THREE.Mesh(
                new THREE.BoxGeometry(0.4, 0.4, 0.04),
                tableMat
            );
            chairBack.position.set(chairX, 0.72, tableZ + 0.65);
            this._add(chairBack);
        }

        // Broadcast camera props (2 at table ends)
        for (let s = -1; s <= 1; s += 2) {
            const camX = tableX + s * 3.5;

            // Tripod (3 legs)
            for (let a = 0; a < 3; a++) {
                const angle = (a / 3) * Math.PI * 2;
                const tripodLeg = new THREE.Mesh(
                    new THREE.CylinderGeometry(0.02, 0.02, 1.2, 4),
                    frameMat
                );
                tripodLeg.position.set(
                    camX + Math.cos(angle) * 0.15,
                    0.6,
                    tableZ + Math.sin(angle) * 0.15
                );
                tripodLeg.rotation.x = Math.sin(angle) * 0.15;
                tripodLeg.rotation.z = -Math.cos(angle) * 0.15;
                this._add(tripodLeg);
            }

            // Camera body
            const camBody = new THREE.Mesh(
                new THREE.BoxGeometry(0.35, 0.25, 0.25),
                cameraMat
            );
            camBody.position.set(camX, 1.25, tableZ);
            this._add(camBody);

            // Lens
            const lens = new THREE.Mesh(
                new THREE.CylinderGeometry(0.06, 0.08, 0.2, 8),
                cameraMat
            );
            lens.position.set(camX, 1.25, tableZ - 0.2);
            lens.rotation.x = Math.PI / 2;
            this._add(lens);
        }
    }

    /* ═══════════════════════════════════════════════════
       LOGOS & BRANDING
       ═══════════════════════════════════════════════════ */
    buildLogos() {
        // ── Center court logo (ring + inner circle on floor) ──
        const logoRingMat = new THREE.MeshStandardMaterial({
            color: 0x1a3a8a,
            emissive: 0x1a3a8a,
            emissiveIntensity: 0.1,
            roughness: 0.6,
            metalness: 0.1,
            side: THREE.DoubleSide
        });
        const logoInnerMat = new THREE.MeshStandardMaterial({
            color: 0x0d2255,
            emissive: 0x0d2255,
            emissiveIntensity: 0.08,
            roughness: 0.6,
            metalness: 0.1,
            side: THREE.DoubleSide
        });

        const logoRing = new THREE.Mesh(
            new THREE.RingGeometry(2.5, 3.5, 32),
            logoRingMat
        );
        logoRing.rotation.x = -Math.PI / 2;
        logoRing.position.set(10, 0.015, 0);
        this._add(logoRing);

        const logoInner = new THREE.Mesh(
            new THREE.CircleGeometry(2.5, 32),
            logoInnerMat
        );
        logoInner.rotation.x = -Math.PI / 2;
        logoInner.position.set(10, 0.014, 0);
        this._add(logoInner);

        // "P" letter accent in center (simple cross shape suggesting "PB")
        const letterMat = new THREE.MeshStandardMaterial({
            color: 0xff6600,
            emissive: 0xff4400,
            emissiveIntensity: 0.15,
            roughness: 0.5,
            metalness: 0.1,
            side: THREE.DoubleSide
        });
        // Vertical bar of "P"
        const pVert = new THREE.Mesh(
            new THREE.PlaneGeometry(0.4, 1.8),
            letterMat
        );
        pVert.rotation.x = -Math.PI / 2;
        pVert.position.set(9.5, 0.016, 0);
        this._add(pVert);
        // Top curve of "P" (simplified as a box)
        const pCurve = new THREE.Mesh(
            new THREE.PlaneGeometry(0.8, 0.4),
            letterMat
        );
        pCurve.rotation.x = -Math.PI / 2;
        pCurve.position.set(9.9, 0.016, -0.5);
        this._add(pCurve);
        // "B" vertical
        const bVert = new THREE.Mesh(
            new THREE.PlaneGeometry(0.4, 1.8),
            letterMat
        );
        bVert.rotation.x = -Math.PI / 2;
        bVert.position.set(10.5, 0.016, 0);
        this._add(bVert);
        // "B" bumps (two horizontal bars)
        const bTop = new THREE.Mesh(
            new THREE.PlaneGeometry(0.7, 0.35),
            letterMat
        );
        bTop.rotation.x = -Math.PI / 2;
        bTop.position.set(10.85, 0.016, -0.4);
        this._add(bTop);
        const bBot = new THREE.Mesh(
            new THREE.PlaneGeometry(0.7, 0.35),
            letterMat
        );
        bBot.rotation.x = -Math.PI / 2;
        bBot.position.set(10.85, 0.016, 0.4);
        this._add(bBot);

        // ── Courtside LED advertising boards ──
        const adColors = [0xff4400, 0x0044ff, 0xffdd00];
        const adSides = [-10.3, 10.3];  // z-negative and z-positive sidelines

        adSides.forEach(adZ => {
            for (let i = 0; i < 3; i++) {
                const adMat = new THREE.MeshStandardMaterial({
                    color: adColors[i],
                    emissive: adColors[i],
                    emissiveIntensity: 0.35,
                    roughness: 0.4,
                    metalness: 0.1
                });
                const ad = new THREE.Mesh(
                    new THREE.BoxGeometry(5.5, 0.5, 0.08),
                    adMat
                );
                ad.position.set(2 + i * 6, 0.35, adZ);
                this._add(ad);

                // Dark separator between panels
                if (i < 2) {
                    const sep = new THREE.Mesh(
                        new THREE.BoxGeometry(0.1, 0.5, 0.09),
                        new THREE.MeshStandardMaterial({ color: 0x111111 })
                    );
                    sep.position.set(5 + i * 6, 0.35, adZ);
                    this._add(sep);
                }
            }
        });

        // ── Wall banners / team logos ──
        const wallLogoBgMat = new THREE.MeshStandardMaterial({
            color: 0x0d1a3a,
            emissive: 0x0d1a3a,
            emissiveIntensity: 0.1,
            roughness: 0.7,
            metalness: 0.2,
            side: THREE.DoubleSide
        });
        const wallLogoBorderMat = new THREE.MeshStandardMaterial({
            color: 0xff6600,
            emissive: 0xff4400,
            emissiveIntensity: 0.3,
            roughness: 0.5,
            metalness: 0.2,
            side: THREE.DoubleSide
        });

        // Side wall logos (z = ±23.7)
        for (let side = -1; side <= 1; side += 2) {
            // Background panel
            const bg = new THREE.Mesh(
                new THREE.PlaneGeometry(6, 4),
                wallLogoBgMat
            );
            bg.position.set(10, 14, side * 23.7);
            bg.rotation.y = side > 0 ? 0 : Math.PI;
            this._add(bg);

            // Border ring (using RingGeometry)
            const border = new THREE.Mesh(
                new THREE.RingGeometry(1.5, 1.8, 32),
                wallLogoBorderMat
            );
            border.position.set(10, 14, side * 23.65);
            border.rotation.y = side > 0 ? 0 : Math.PI;
            this._add(border);
        }

        // Baseline and back wall logos (smaller)
        const smallLogoPairs = [
            { pos: [29.65, 14, 0], ry: Math.PI / 2 },    // baseline
            { pos: [-8.65, 14, 0], ry: -Math.PI / 2 }    // back wall
        ];
        smallLogoPairs.forEach(({ pos, ry }) => {
            const bg = new THREE.Mesh(
                new THREE.PlaneGeometry(4, 3),
                wallLogoBgMat
            );
            bg.position.set(...pos);
            bg.rotation.y = ry;
            this._add(bg);

            const border = new THREE.Mesh(
                new THREE.RingGeometry(1.0, 1.2, 32),
                wallLogoBorderMat
            );
            border.position.set(pos[0], pos[1], pos[2]);
            border.rotation.y = ry;
            this._add(border);
        });

        // ── Fascia branding (between ground bleachers and upper deck) ──
        const fasciaBrandMat = new THREE.MeshStandardMaterial({
            color: 0xff6600,
            emissive: 0xff4400,
            emissiveIntensity: 0.3,
            roughness: 0.5,
            metalness: 0.1,
            side: THREE.DoubleSide
        });
        const fasciaBrandPositions = [2, 8, 14, 20];
        for (let side = -1; side <= 1; side += 2) {
            fasciaBrandPositions.forEach(fx => {
                const brand = new THREE.Mesh(
                    new THREE.PlaneGeometry(2, 0.8),
                    fasciaBrandMat
                );
                brand.position.set(fx, 2.0, side * 14.15);
                brand.rotation.y = side > 0 ? 0 : Math.PI;
                this._add(brand);
            });
        }
    }

    /* ═══════════════════════════════════════════════════
       COURTSIDE DETAILS (stanchion pad, cameras, coolers)
       ═══════════════════════════════════════════════════ */
    buildCourtSideDetails() {
        // ── Stanchion padding (around hoop pole base) ──
        const padMat = new THREE.MeshStandardMaterial({
            color: 0x222266, roughness: 0.9, metalness: 0.05,
            emissive: 0x111133, emissiveIntensity: 0.05
        });
        const pad = new THREE.Mesh(
            new THREE.BoxGeometry(0.7, 0.6, 0.7),
            padMat
        );
        // Pole is at approximately x=19.35 (bbX + 0.15), z=0
        pad.position.set(19.35, 0.3, 0);
        this._add(pad);

        // ── Courtside camera props (baseline corners) ──
        const cameraMat = new THREE.MeshStandardMaterial({
            color: 0x222222, roughness: 0.5, metalness: 0.7
        });
        const tripodMat = new THREE.MeshStandardMaterial({
            color: 0x444455, roughness: 0.4, metalness: 0.6
        });

        const cameraPositions = [
            { x: 20.5, z: -9 },
            { x: 20.5, z: 9 }
        ];
        cameraPositions.forEach(({ x, z }) => {
            // Tripod (simplified — single pole)
            const pole = new THREE.Mesh(
                new THREE.CylinderGeometry(0.03, 0.04, 1.3, 6),
                tripodMat
            );
            pole.position.set(x, 0.65, z);
            this._add(pole);

            // Camera head
            const cam = new THREE.Mesh(
                new THREE.BoxGeometry(0.3, 0.2, 0.2),
                cameraMat
            );
            cam.position.set(x, 1.35, z);
            this._add(cam);
        });

        // ── Water cooler props (near each bench) ──
        const coolerMat = new THREE.MeshStandardMaterial({
            color: 0x2244aa, roughness: 0.7, metalness: 0.1
        });
        const coolerPositions = [
            { x: 8.5, z: -10.5 },   // between home bench and scorer's table
            { x: 11.5, z: -10.5 }   // between scorer's table and away bench
        ];
        coolerPositions.forEach(({ x, z }) => {
            // Cooler body (small cylinder)
            const body = new THREE.Mesh(
                new THREE.CylinderGeometry(0.15, 0.15, 0.5, 8),
                coolerMat
            );
            body.position.set(x, 0.25, z);
            this._add(body);

            // Cooler top (cap)
            const cap = new THREE.Mesh(
                new THREE.CylinderGeometry(0.17, 0.17, 0.05, 8),
                new THREE.MeshStandardMaterial({ color: 0xcccccc, metalness: 0.5, roughness: 0.3 })
            );
            cap.position.set(x, 0.52, z);
            this._add(cap);
        });
    }
}
