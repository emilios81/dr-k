// El piso del recinto visto desde arriba, en pixel art generado por código.
// Al terminar un estrato queda a la vista el techo del que sigue, así que
// cada sitio tiene seis pisos distintos (Sitios.js dice cuáles y en qué
// orden). Usan los mismos colores y figuras que las paredes. Funciona en el
// navegador y en Node.
(function (root) {
    const Pincel = typeof require !== 'undefined' ? require('./Pincel.js') : root.Pincel;
    const { hash, noise, tone, C, shade, mix, mod, CARBON } = Pincel;
    const N = 324;              // píxeles del dibujo por lado (el recinto entre muros)
    const CUADRICULA = 81;      // separación de los cordeles

    const PIEDRA = ['#9a8a74', '#a8977d', '#8a7b68', '#7f7a72', '#b0a084', '#958c7f'].map(C);
    const PIEDRA_VIEJA = ['#6c7075', '#5f6368', '#787b80', '#686a6c', '#73706a'].map(C);
    const ROCA = ['#6e7277', '#7a7e83', '#64686e', '#83868a', '#5c6066'].map(C);
    const GRANITO = ['#a89a8e', '#b6a597', '#9a8d84', '#c0b0a0', '#8f857e', '#ab9c8c'].map(C);
    const CANTOS = ['#8a8c8e', '#6f7275', '#a4a29c', '#7d6f66', '#b9b2a6', '#5f5a58', '#c9c3b8', '#9a7f70'].map(C);
    const ROJO_INCA = ['#a8432a', '#b5502f', '#963a24'];
    const ROJO_BELEN = ['#9a4a2c', '#a8553a', '#8c4228'];
    const CENIZA = [150, 144, 134];

    // ── Ayudas ───────────────────────────────────────────────────────────────

    // Pinta la tierra de todo el piso: color(x, y, h) con h al azar de 0 a 1
    function tierra(p, color) {
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) p.set(x, y, color(x, y, hash(x, y, p.semilla)), 1);
    }
    const grano = (x, y, s, grande = 6) => tone(noise(x, y, grande, s) * 0.6 + noise(x, y, 2, s + 1) * 0.4, x, y);

    // Manchas grandes de borde irregular, de 0 a 1
    const mancha = (x, y, grande, s) => {
        const g = grande * 1.3;
        return noise(x + (noise(x, y, grande * 0.55, s + 90) - 0.5) * g, y + (noise(x, y, grande * 0.55, s + 91) - 0.5) * g, grande, s);
    };

    // Un punto cualquiera del piso, o uno arrimado a las paredes
    const donde = p => [p.RI(8, N - 9), p.RI(8, N - 9)];
    function contraPared(p, hasta) {
        const d = 4 + Math.floor(hasta * p.rnd() * p.rnd()), a = p.RI(4, N - 5);
        return [[a, d], [N - 1 - d, a], [a, N - 1 - d], [d, a]][p.RI(0, 3)];
    }

    // Piedras del derrumbe: amontonadas contra las paredes, sueltas al medio
    function derrumbe(p, cuantas, piedras, cantos = 0) {
        for (let k = 0; k < cuantas; k++) {
            const [x, y] = k % 4 ? contraPared(p, 120) : donde(p), r = p.RI(3, 9);
            const canto = p.rnd() < cantos;
            p.piedra(x, y, r, Math.max(3, Math.round(r * p.R(0.6, 0.95))), p.pick(canto ? CANTOS : piedras), canto);
        }
    }

    // Fogón en planta: ceniza y carbón, el borde enrojecido y piedras alrededor
    function fogon(p, cx, cy, r, piedras) {
        const sd = p.RI(1, 1e6);
        for (let y = cy - r - 9; y <= cy + r + 9; y++) for (let x = cx - r - 9; x <= cx + r + 9; x++) {
            const d = Math.hypot(x - cx, y - cy) + (noise(x, y, 7, sd) - 0.5) * 5, h = hash(x, y, sd);
            if (d < r) p.set(x, y, h < 0.2 ? CARBON : shade(CENIZA, tone(noise(x, y, 3, sd), x, y) - (d < r * 0.5 ? 1.5 : 0)), 2);
            else if (d < r + 3) p.set(x, y, mix(p.get(x, y), [176, 78, 42], 0.6));
            else if (d < r + 8 && h < 0.4) p.set(x, y, mix(p.get(x, y), CENIZA, 0.45));   // ceniza desparramada
        }
        for (let k = 0; k < piedras; k++) {
            const a = k / piedras * Math.PI * 2 + 0.4;
            p.piedra(cx + Math.cos(a) * (r + 5), cy + Math.sin(a) * (r + 5), p.RI(4, 5), p.RI(3, 4), p.pick(PIEDRA));
        }
    }

    // Boca de una vasija vista desde arriba: borde, interior en sombra
    function boca(p, cx, cy, r, color, tapada = false) {
        const base = C(color);
        p.figura(cx, cy, r + 1, (dx, dy) => dx * dx + dy * dy <= r * r + 1, (dx, dy, borde) => {
            const d = Math.hypot(dx, dy), luz = -(dx + dy) / r;
            if (borde) return [58, 26, 15];
            if (tapada) {                                                  // puco boca abajo, con guardas negras
                if (d < r * 0.3) return shade(base, 1.6);
                return mod(Math.round(Math.atan2(dy, dx) * 5), 3) === 0 && d > r * 0.45 ? [32, 18, 12] : shade(base, luz);
            }
            if (d > r - 2.4) return shade(base, 1.4 + luz);
            return luz > 0.2 ? [38, 20, 13] : [70, 36, 22];
        });
    }

    // Celdas irregulares (Voronoi): distancia al borde y cuál es la celda
    function celdas(G, s) {
        const punto = (i, j) => [i * G + 3 + hash(i, j, s) * (G - 6), j * G + 3 + hash(i, j, s + 1) * (G - 6)];
        return (x, y) => {
            const gi = Math.floor(x / G), gj = Math.floor(y / G);
            let d1 = Infinity, d2 = Infinity, dx = 0, dy = 0, id = 0;
            for (let j = gj - 1; j <= gj + 1; j++) for (let i = gi - 1; i <= gi + 1; i++) {
                const [px, py] = punto(i, j), d = Math.hypot(x - px, y - py);
                if (d < d1) { d2 = d1; d1 = d; dx = x - px; dy = y - py; id = hash(i, j, s + 2); } else if (d < d2) d2 = d;
            }
            return { borde: d2 - d1, dx, dy, id };
        };
    }

    // ── Los pisos ────────────────────────────────────────────────────────────
    const PISOS = {
        // ─ Pueblo Perdido ─
        // Techo del relleno: loess y arena que trajeron el viento y el agua,
        // con charcos secos de arcilla cuarteada
        colmatacion(p, s) {
            const LOESS = C('#b0906a'), ARENA = C('#c2a47b'), ARCILLA = C('#8e5e43');
            const grieta = celdas(13, s + 40);
            tierra(p, (x, y, h) => {
                const charco = mancha(x, y, 44, s + 3) + (noise(x, y, 9, s + 4) - 0.5) * 0.12;
                if (charco > 0.68) {
                    const g = grieta(x, y);
                    return g.borde < 1.3 && charco > 0.7 ? shade(ARCILLA, -4) : shade(ARCILLA, grano(x, y, s + 5, 9) * 0.6 + (g.borde < 2.6 ? 1 : 0));
                }
                const arena = mancha(x, y, 42, s + 6) > 0.5;
                const onda = Math.sin((x * 0.32 + y * 0.9 + noise(x, y, 30, s + 7) * 40) * 0.75);
                const k = arena ? (h < 0.06 ? 2 : h < 0.1 ? -2 : onda * 0.9) : grano(x, y, s + 8) * 0.8;
                return shade(arena ? ARENA : LOESS, k);
            });
            for (let k = 0; k < 45; k++) { const [x, y] = donde(p); p.piedra(x, y, p.RI(1, 3), p.RI(1, 2), p.pick(PIEDRA)); }
            for (let k = 0; k < 2; k++) { const [x, y] = donde(p); p.cueva(x, y, 5, 4, true); }
            for (let k = 0; k < 2; k++) { const [x, y] = donde(p); p.tiesto(x, y); }
        },

        // Techo caído y quemado: horcones, tirantes, ramillas, argamasa y ceniza
        techoQuemado(p, s) {
            const BASE = C('#3b2e26');
            tierra(p, (x, y, h) => {
                if (h < 0.1) return h < 0.05 ? [26, 22, 19] : [44, 36, 30];
                if (h < 0.115) return [150, 72, 40];
                const c = shade(BASE, grano(x, y, s + 3, 4) * 1.5), ceniza = mancha(x, y, 30, s + 4) + (h - 0.5) * 0.12;
                return ceniza > 0.62 ? mix(c, [138, 131, 121], 0.55) : c;
            });
            // los tirantes cayeron más o menos parejos; las ramillas, cruzadas
            const rumbo = p.R(-0.35, 0.35);
            for (let k = 0; k < 24; k++) { const [x, y] = donde(p); p.ramillas(x, y, p.R(22, 40), rumbo + Math.PI / 2 + p.R(-0.5, 0.5), p.RI(6, 10)); }
            for (let k = 0; k < 9; k++) { const [x, y] = donde(p); p.viga(x, y, p.R(55, 115), p.RI(5, 7), rumbo + p.R(-0.25, 0.25)); }
            for (let k = 0; k < 3; k++) { const [x, y] = donde(p); p.viga(x, y, p.R(60, 85), p.RI(8, 10), p.R(0, Math.PI)); }
            for (let k = 0; k < 26; k++) { const [x, y] = donde(p); p.argamasa(x, y, p.RI(5, 10), p.RI(4, 7)); }
            for (let k = 0; k < 9; k++) { const [x, y] = donde(p); p.tiesto(x, y); }
        },

        // Relleno con los muros caídos hacia adentro
        murosCaidos(p, s) {
            const BASE = C('#7c5c41');
            tierra(p, (x, y, h) => shade(BASE, h < 0.03 ? -2 : h > 0.98 ? 2 : grano(x, y, s + 3, 5) * 1.2));
            for (let k = 0; k < 30; k++) { const [x, y] = contraPared(p, 130); p.adobe(x, y, p.RI(5, 8), p.RI(4, 5), p.rnd() < 0.5); }
            derrumbe(p, 150, PIEDRA);
            for (let k = 0; k < 8; k++) { const [x, y] = donde(p); p.tiesto(x, y); }
        },

        // Piso de habitación: apisonado, con el fogón y las vasijas en su lugar
        habitacion(p, s) {
            const BASE = C('#b88d5f');
            tierra(p, (x, y, h) => {
                const gastado = mancha(x, y, 60, s + 3);                       // por donde más se pisó
                return shade(BASE, h < 0.008 ? -4 : tone(noise(x, y, 15, s + 4) * 0.5 + 0.25, x, y) * 0.7 + (gastado - 0.5) * 3);
            });
            fogon(p, p.RI(130, 190), p.RI(130, 190), 17, 0);
            p.vasija(p.RI(45, 85), p.RI(50, 100), 13, 9, false);
            p.vasija(p.RI(235, 280), p.RI(210, 275), 11, 8, true);
            boca(p, p.RI(230, 280), p.RI(45, 100), 9, '#9c4f2b');
            for (let k = 0; k < 22; k++) { const [x, y] = k % 2 ? contraPared(p, 90) : donde(p); p.tiesto(x, y); }
            for (let k = 0; k < 5; k++) { const [x, y] = contraPared(p, 40); p.piedra(x, y, p.RI(3, 5), 3, p.pick(PIEDRA)); }
        },

        // Construcción anterior: sus muros viejos en planta, con su propio piso
        muroViejo(p, s) {
            const BASE = C('#5d4a3b'), PISO = [150, 116, 84], x0 = p.RI(70, 90), y0 = p.RI(76, 96), g = 11;
            tierra(p, (x, y, h) => {
                if (x > x0 && y > y0) return shade(PISO, tone(noise(x, y, 12, s + 3), x, y) * 0.7 + (h < 0.01 ? -3 : 0));
                return h < 0.06 ? shade([112, 110, 106], (hash(x, y, 9) - 0.5) * 3) : shade(BASE, grano(x, y, s + 4) * 1.2);
            });
            const muro = (xa, ya, xb, yb) => {                                // dos hileras de piedra con barro al medio
                const l = Math.hypot(xb - xa, yb - ya), ux = (xb - xa) / l, uy = (yb - ya) / l;
                for (let t = 0; t <= l; t++) for (let v = -g; v <= g; v++) p.set(xa + ux * t - uy * v, ya + uy * t + ux * v, shade([61, 58, 54], grano(t | 0, v + 20, s) * 0.8), 1);
                for (const lado of [-6, 6]) for (let t = 6; t < l; t += p.RI(13, 17)) {
                    if (p.rnd() < 0.1) continue;                              // alguna piedra ya no está
                    const r = p.RI(6, 8);
                    p.piedra(xa + ux * t - uy * lado, ya + uy * t + ux * lado, Math.abs(ux) > 0.5 ? r : 5, Math.abs(ux) > 0.5 ? 5 : r, p.pick(PIEDRA_VIEJA));
                }
            };
            muro(x0, y0, N, y0);
            muro(x0, y0 - g, x0, N);
            for (let k = 0; k < 26; k++) { const [x, y] = donde(p); if (p.kindAt(x, y) === 1) p.piedra(x, y, p.RI(2, 6), p.RI(2, 4), p.pick(PIEDRA_VIEJA)); }
            for (let k = 0; k < 6; k++) { const [x, y] = donde(p); p.tiesto(x, y); }
        },

        // Roca madre: bloques fracturados, con tierra en las grietas
        rocaMadre(p, s) {
            const bloque = celdas(34, s + 3), TIERRA = C('#5d4a3b');
            tierra(p, (x, y, h) => {
                const b = bloque(x + (noise(x, y, 8, s) - 0.5) * 5, y + (noise(x, y, 8, s + 1) - 0.5) * 5);
                const base = ROCA[Math.floor(b.id * ROCA.length)];
                if (b.borde < 1.6) return noise(x, y, 18, s + 6) > 0.55 ? shade(TIERRA, -1) : [36, 38, 42];
                if (b.borde < 3.2) return shade(base, b.dx + b.dy < 0 ? 1.8 : -1.6);
                return shade(base, grano(x, y, s + 7, 5) * 0.7 - (b.dx + b.dy) / 34 * 1.3 + (h < 0.03 ? 1.6 : 0));
            });
            for (let k = 0; k < 24; k++) { const [x, y] = contraPared(p, 60); p.piedra(x, y, p.RI(2, 5), p.RI(2, 4), p.pick(ROCA)); }
        },

        // ─ El Shincal ─
        // Derrumbe de los muros: bloques de granito y cantos
        derrumbeGranito(p, s) {
            const BASE = C('#8b7560');
            tierra(p, (x, y, h) => h < 0.05 ? shade(CANTOS[Math.floor(hash(x, y, 23) * CANTOS.length)], -0.5) : shade(BASE, grano(x, y, s + 3, 7) * 1.1));
            derrumbe(p, 190, GRANITO, 0.3);
        },

        // Techo de paja caído y quemado
        techoPaja(p, s) {
            const BASE = C('#57524d');
            tierra(p, (x, y, h) => {
                if (h < 0.09) return h < 0.045 ? [24, 21, 19] : [40, 35, 31];
                if (h < 0.1) return [168, 92, 52];
                const c = shade(BASE, grano(x, y, s + 3, 4) * 1.4), ce = mancha(x, y, 30, s + 4) + (h - 0.5) * 0.12;
                return ce > 0.6 ? mix(c, [176, 170, 160], 0.5) : ce < 0.33 ? mix(c, [30, 26, 23], 0.5) : c;
            });
            const rumbo = p.R(-0.35, 0.35);
            for (let k = 0; k < 70; k++) { const [x, y] = donde(p); p.paja(x, y, p.R(14, 30), rumbo + Math.PI / 2 + p.R(-0.7, 0.7), p.RI(5, 10)); }
            for (let k = 0; k < 7; k++) { const [x, y] = donde(p); p.viga(x, y, p.R(50, 105), p.RI(5, 6), rumbo + p.R(-0.25, 0.25)); }
            for (let k = 0; k < 2; k++) { const [x, y] = donde(p); p.viga(x, y, p.R(95, 125), p.RI(8, 9), rumbo + Math.PI / 2 + p.R(-0.2, 0.2)); }
            for (let k = 0; k < 14; k++) { const [x, y] = donde(p); p.paja(x, y, p.R(12, 22), p.R(0, 3), p.RI(4, 7)); }
            for (let k = 0; k < 8; k++) { const [x, y] = donde(p); p.tiesto(x, y, ROJO_INCA); }
        },

        // Piso inca: apisonado claro que asoma bajo la tierra oscura con
        // ceniza, el fogón, el molino, marlos de maíz y tiestos
        pisoInca(p, s) {
            const PISO = C('#b89d74'), SUCIO = C('#6b5240');
            tierra(p, (x, y, h) => {
                const tapado = mancha(x, y, 40, s + 3) + (noise(x, y, 7, s + 4) - 0.5) * 0.2;
                if (tapado > 0.64) {
                    if (h < 0.035) return [34, 28, 24];
                    const c = shade(SUCIO, grano(x, y, s + 5, 5));
                    return noise(x, y, 13, s + 6) > 0.68 ? mix(c, CENIZA, 0.45) : c;
                }
                return shade(PISO, h < 0.008 ? -3 : tone(noise(x, y, 16, s + 7) * 0.5 + 0.25, x, y) * 0.7 - (tapado > 0.61 ? 1.5 : 0));
            });
            const fx = p.RI(135, 185), fy = p.RI(135, 185), mx = p.RI(235, 275), my = p.RI(60, 110);
            fogon(p, fx, fy, 16, 0);
            p.piedra(fx - 21, fy, 5, 4, p.pick(GRANITO)); p.piedra(fx + 21, fy + 2, 5, 4, p.pick(GRANITO));
            // el molino (conana), gastado al medio, con su mano
            p.piedra(mx, my, 17, 11, GRANITO[2], true);
            p.figura(mx, my, 12, (dx, dy) => (dx / 11) ** 2 + (dy / 6) ** 2 <= 1, (dx, dy, borde) => shade(GRANITO[2], borde ? -2.6 : -1.2 + dy * 0.25), 2, false);
            p.piedra(mx + p.RI(-5, 5), my, 5, 3, CANTOS[0], true);
            boca(p, p.RI(50, 95), p.RI(60, 120), 10, '#a8432a');
            for (let k = 0; k < 14; k++) { const [x, y] = k < 7 ? [fx + p.RI(-34, 34), fy + p.RI(-34, 34)] : [mx + p.RI(-32, 32), my + p.RI(-28, 28)]; if (p.kindAt(x, y) === 1) p.marlo(x, y, p.R(0, Math.PI)); }
            for (let k = 0; k < 20; k++) { const [x, y] = k % 2 ? contraPared(p, 90) : donde(p); p.tiesto(x, y, ROJO_INCA); }
            for (let k = 0; k < 7; k++) { const [x, y] = donde(p); p.huesito(x, y, p.R(0, Math.PI)); }
        },

        // Relleno de nivelación: las cestadas de tierra volcada y los cantos
        cestadas(p, s) {
            const BASE = C('#9c7a55'), OSCURA = C('#5c3a2c');
            const colores = [shade(BASE, 2), shade(BASE, -1.8), mix(BASE, [128, 100, 76], 0.7), C('#b89266'), mix(BASE, OSCURA, 0.5)];
            const montones = Array.from({ length: 75 }, () => ({ x: p.RI(0, N), y: p.RI(0, N), r: p.R(17, 34), k: p.R(0.65, 1), c: p.pick(colores) }));
            tierra(p, (x, y, h) => {
                if (h < 0.05) return shade(CANTOS[Math.floor(hash(x, y, 55) * CANTOS.length)], -0.5);
                let base = BASE, canto = 0;
                const borde = (noise(x, y, 7, s + 3) - 0.5) * 0.35;
                for (const m of montones) {
                    const e = ((x - m.x) / m.r) ** 2 + ((y - m.y) / (m.r * m.k)) ** 2 + borde;
                    if (e <= 1) { base = m.c; canto = e > 0.86 ? -1.2 : 0; }
                }
                return shade(base, grano(x, y, s + 4, 4) + canto);
            });
            for (let k = 0; k < 110; k++) { const [x, y] = donde(p), r = p.RI(2, 5); p.piedra(x, y, r, Math.max(2, Math.round(r * p.R(0.6, 0.9))), p.pick(CANTOS), true); }
            for (let k = 0; k < 9; k++) { const [x, y] = donde(p); p.piedra(x, y, p.RI(6, 8), p.RI(4, 6), p.pick(CANTOS), true); }
            for (let k = 0; k < 7; k++) { const [x, y] = donde(p); p.tiesto(x, y, ROJO_BELEN); }
        },

        // Ocupación local: tierra rojiza, un fogón y la urna en su pozo, tapada
        ocupacionLocal(p, s) {
            const BASE = C('#5c3a2c');
            tierra(p, (x, y, h) => {
                if (h < 0.035) return [30, 22, 18];
                if (h > 0.99) return [176, 96, 62];
                return shade(BASE, grano(x, y, s + 3) * 1.1 + (noise(x, y, 40, s + 4) - 0.5) * 4);
            });
            fogon(p, p.RI(80, 130), p.RI(190, 240), 14, 0);
            const ux = p.RI(200, 240), uy = p.RI(90, 140), sd = p.RI(1, 1e6);
            for (let y = -25; y <= 25; y++) for (let x = -25; x <= 25; x++) {
                const d = Math.hypot(x, y) + (noise(x + 40, y + 40, 8, sd) - 0.5) * 4;
                if (d < 22) p.set(ux + x, uy + y, d > 20.5 ? shade(BASE, -4) : shade(mix(BASE, C('#9c7a55'), 0.4), grano(x + 40, y + 40, sd, 3)));
            }
            boca(p, ux, uy, 14, '#9a4a2c', true);
            for (let k = 0; k < 16; k++) { const [x, y] = donde(p); if (p.kindAt(x, y) === 1) { p.tiesto(x, y, ROJO_BELEN); p.set(x, y, [32, 18, 12], 2); } }
            for (let k = 0; k < 6; k++) { const [x, y] = donde(p); p.huesito(x, y, p.R(0, Math.PI)); }
            for (let k = 0; k < 18; k++) { const [x, y] = donde(p); if (p.kindAt(x, y) === 1) p.piedra(x, y, p.RI(3, 5), p.RI(2, 4), p.pick(CANTOS), true); }
        },

        // Gravas del cono aluvial: cantos rodados en arena gruesa
        gravas(p, s) {
            const ARENA = C('#a39580');
            tierra(p, (x, y, h) => shade(ARENA, h < 0.12 ? -2.5 : h > 0.9 ? 1.8 : grano(x, y, s + 3, 3)));
            for (let k = 0; k < 950; k++) {
                const r = k > 900 ? p.RI(8, 11) : p.RI(2, 6);
                p.piedra(p.RI(0, N), p.RI(0, N), r, Math.max(2, Math.round(r * p.R(0.6, 0.95))), p.pick(CANTOS), true);
            }
        },
    };

    // El piso `nombre` como píxeles RGBA de N × N
    function pintar(nombre, seed) {
        const p = Pincel.crear(N, N, seed);
        p.semilla = seed;
        PISOS[nombre](p, seed);
        // lo que tienen todos: los cordeles de la cuadrícula, la sombra al pie
        // de las paredes y un poco más de luz hacia el oeste
        const img = p.img;
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
            const o = (y * N + x) * 4, d = Math.min(x, y, N - x, N - y);
            const f = (0.84 + 0.0005 * (N - x)) * (1 - 0.5 * Math.exp(-d / 12));
            const cordel = x % CUADRICULA === 0 || y % CUADRICULA === 0 ? 34 : 0;
            for (let c = 0; c < 3; c++) img[o + c] = img[o + c] * f + cordel * (1 - c * 0.15);
        }
        return img;
    }

    // En qué momento de la bajada se destapa cada punto del piso nuevo (0 a 1):
    // sale por manchones, como al ir retirando la tierra
    let orden = null;
    function destape() {
        if (orden) return orden;
        orden = new Float32Array(N * N);
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
            const v = mancha(x, y, 40, 5) * 0.62 + noise(x, y, 12, 6) * 0.26 + hash(x, y, 7) * 0.12;
            orden[y * N + x] = Math.max(0.02, Math.min(0.98, (v - 0.2) / 0.6));
        }
        return orden;
    }

    const api = { N, pintar, destape, nombres: Object.keys(PISOS) };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else root.Pisos = api;
})(this);
