// La maqueta se expresa en las mismas unidades que el campo de juego.
// Y crece hacia abajo. El eje Z apunta al norte y X al este.
// Se proyecta a 360 px y se amplía sin interpolar, como los perfiles.
class CamaraRecinto {
    constructor(angulo, retiro, altura, base, camY, bajada) {
        this.angulo = angulo;
        this.c = Math.cos(angulo);
        this.s = Math.sin(angulo);
        this.retiro = retiro;
        this.f = 1024;
        this.dist = this.f - Recinto.R + (820 + bajada * 105) * retiro;
        this.horizonte = 175 + (altura - 720) * 0.5 - (208 + 55 * bajada) * retiro;
        const frente = (base - camY) * (1 - retiro) + (altura * 0.46 - 10 * bajada) * retiro;
        // En reposo la proyección de la cara activa es 1:1. Así coinciden
        // exactamente la posición del cucharín, el dibujo y las colisiones.
        this.ojo = base - (frente - this.horizonte) * (this.dist + Recinto.R) / this.f;
    }

    punto(x, y, z) {
        const k = this.f / (this.dist + x * this.s + z * this.c);
        return { x: 360 + (x * this.c - z * this.s) * k, y: this.horizonte + (y - this.ojo) * k, k };
    }
}

class Recinto {
    static R = 324; // semilado, incluye 16 px de mampostería a cada lado
    static RUMBOS = ['Norte', 'Este', 'Sur', 'Oeste'];
    static ESQUINAS = [[-324, 324], [324, 324], [324, -324], [-324, -324]];

    // Los contactos se unen ANTES de generar las texturas y los bloques.
    // El interior de cada perfil se mantiene independiente.
    static unir(limites, cotas) {
        const margen = (Game.FIELD_W / 2 - Recinto.R) / Excavation.P;
        limites.forEach((linea, i) => {
            const izq = margen, der = linea.length - 1 - margen;
            if (cotas[i] === undefined) cotas[i] = (linea[izq] + linea[der]) / 2;
            for (const borde of [izq, der]) {
                const delta = cotas[i] - linea[borde];
                for (let j = -margen; j < 36; j++) {
                    const t = Math.max(0, j / 36);
                    linea[borde + (borde === izq ? j : -j)] += delta * (1 - t * t * (3 - 2 * t));
                }
            }
        });
    }

    constructor(paredes, sitio) {
        this.paredes = paredes;
        this.sitio = sitio;
        this.capa = document.createElement('canvas');
        this.capa.width = 360;
        this.ctx = this.capa.getContext('2d');
        this.ultima = null;
        this.rnd = Pincel.mulberry32(paredes[0].seed);
        this.panorama = this.crearPanorama();
        this.suelo = this.crearSuelo();
        this.plantas = [];
        this.polvo = this.crearPolvo();
        // La misma cota para las cuatro caras, por debajo incluso de los
        // contactos más ondulados. Ningún bloque queda oculto por el piso.
        this.pisos = paredes[0].L.map((_, n) => Math.max(
            paredes[0].meanOf(n) * 2 + 26,
            ...paredes.map(e => Math.ceil(Math.max(...e.L[n])) * 2 + 4)
        ));
    }

    // El piso que queda a la vista al terminar el estrato n (el techo del
    // siguiente). Se pinta una sola vez; debajo del último sigue la base.
    planta(n) {
        n = Math.min(n, this.sitio.pisos.length);
        return this.plantas[n] || (this.plantas[n] = Pisos.pintar(this.sitio.pisos[n - 1], this.paredes[0].seed + n));
    }

    // Franja continua del paisaje. Se mueve menos que la excavación, sin
    // pegar el cielo a las cuatro paredes ni hacer girar la interfaz. Si el
    // sitio no trae la suya, van los paisajes de los cuatro perfiles uno al
    // lado del otro: en cada unión se funden de a poco con el de al lado.
    crearPanorama() {
        const { pintarPanorama } = this.sitio.perfil;
        if (pintarPanorama) return pintarPanorama(this.paredes[0].seed, 4 * 360);
        const UNION = 16;
        const pano = document.createElement('canvas');
        pano.width = 4 * 360;
        pano.height = 60;
        const ctx = pano.getContext('2d'), img = ctx.createImageData(pano.width, 60);
        for (let x = 0; x < pano.width; x++) {
            const u = x % 360, i = Math.floor(x / 360), d = Math.min(u, 359 - u);
            const propio = this.paredes[i].fondo, vecino = this.paredes[(i + (u < 180 ? 3 : 1)) % 4].fondo;
            const f = Math.min(1, 0.5 + d / (2 * UNION));
            for (let y = 0; y < 60; y++) {
                const j = (y * pano.width + x) * 4, a = (y * 360 + u) * 4, b = (y * 360 + 359 - u) * 4;
                for (let c = 0; c < 3; c++) img.data[j + c] = propio[a + c] * f + vecino[b + c] * (1 - f);
                img.data[j + 3] = 255;
            }
        }
        ctx.putImageData(img, 0, 0);
        return pano;
    }

    // Textura cenital de la superficie que rodea al recinto: tierra y
    // pequeñas lajas. Queda fija en el espacio al girar la cámara.
    crearSuelo() {
        const r = Recinto.R;
        const p = Pincel.crear(r, r, this.paredes[0].seed);
        for (let y = 0; y < r; y++) for (let x = 0; x < r; x++) {
            const d = Math.min(x, y, r - x, r - y);
            const ruido = Pincel.noise(x, y, 19, 19) * 18 + p.rnd() * 13;
            let tono = 81 + ruido + 0.055 * (r - x) - 49 * Math.exp(-d / 12);
            if (x % 81 === 0 || y % 81 === 0) tono += 22;
            p.set(x, y, [tono, tono * 0.72, tono * 0.49]);
        }
        for (let i = 0; i < 760; i++) {
            let x = p.RI(0, r - 1), y = p.RI(0, r - 1);
            if (i < 500) {
                const d = Math.floor(42 * p.rnd() ** 2);
                if (i % 2) x = i % 4 === 1 ? d : r - d;
                else y = i % 4 === 0 ? d : r - d;
            }
            const a = p.rnd() ** 4 * 5 + 1, b = p.R(1, a);
            p.piedra(x, y, a, b, p.pick([[127, 102, 80], [115, 83, 62], [137, 111, 89], [83, 68, 56]]));
        }
        return p.img;
    }

    crearPolvo() {
        const c = document.createElement('canvas');
        c.width = c.height = 80;
        const ctx = c.getContext('2d'), g = ctx.createRadialGradient(40, 40, 0, 40, 40, 40);
        g.addColorStop(0, 'rgba(239,193,137,0.72)');
        g.addColorStop(0.45, 'rgba(212,157,102,0.33)');
        g.addColorStop(1, 'rgba(193,137,86,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 80, 80);
        return c;
    }

    prepararGiro(origen, estrato, baja) {
        const r = this.rnd, base = this.paredes[origen].meanOf(estrato - 1) * 2;
        this.restos = [];
        for (let n = 0; n < (baja ? 36 : 24); n++) {
            const lado = (origen + (n % 3 === 0 ? 1 : 0)) % 4;
            const a = Recinto.ESQUINAS[lado], b = Recinto.ESQUINAS[(lado + 1) % 4];
            const u = 0.03 + r() * 0.94;
            const x = a[0] + (b[0] - a[0]) * u, z = a[1] + (b[1] - a[1]) * u;
            const t0 = (n % 3 === 0 ? 0.8 : 0) + r() * 0.88 + (baja && n >= 24 ? 1.21 : 0);
            const y = base + r() * 72 + (baja && n >= 24 ? 103 : 0);
            for (let i = 0; i < 10; i++) {
                const v = 14 + r() * 87;
                this.restos.push({
                    x, y, z, t: t0 + r() * 0.16, nube: i === 0,
                    vx: (r() - 0.5) * 115 - x / 324 * v, vz: (r() - 0.5) * 115 - z / 324 * v,
                    vy: -r() * 90, tam: 1.6 + r() ** 3 * 7, fase: r() * 6.28,
                    color: ['#bf8659', '#caa57d', '#80593e', '#996542', '#796653'][i % 5],
                });
            }
        }
    }

    escombros(ctx, cam, t, piso, fin) {
        ctx.save();
        for (const p of this.restos) {
            const s = t - p.t;
            if (s < 0 || s > 1.32) continue;
            let y = p.y + p.vy * s + 460 * s * s;
            const choque = (-p.vy + Math.sqrt(p.vy * p.vy + 1840 * Math.max(0, piso - p.y))) / 920;
            const dt = s - choque;
            if (dt > 0) y = piso + Math.min(0, 460 * dt * (dt - choque * 0.53));
            const u = Math.min(s, choque * 1.6);
            const q = cam.punto(p.x + p.vx * u, p.nube ? Math.min(piso, p.y + s * 88) - s * 47 : y, p.z + p.vz * u);
            const alfa = Math.min(1, s * 12, (1.32 - s) * 3, (fin - t) * 5);
            if (p.nube) {
                const w = (50 + s * 150) * q.k;
                ctx.globalAlpha = alfa * 0.45;
                ctx.drawImage(this.polvo, q.x - w / 2, q.y - w * 0.34, w, w * 0.69);
            } else {
                const a = Math.max(1, p.tam * q.k);
                ctx.save();
                ctx.globalAlpha = alfa;
                ctx.translate(q.x, q.y - a / 2);
                ctx.rotate(p.fase + u * 7);
                ctx.fillStyle = '#412c22';
                ctx.fillRect(-a * 0.6, -a / 2, a * 1.2, a);
                ctx.fillStyle = p.color;
                ctx.fillRect(-a * 0.5, -a / 2, a, a * 0.72);
                ctx.restore();
            }
        }
        ctx.restore();
    }

    paisaje(ctx, cam, alto) {
        // El horizonte depende de la altura de observación, no del rumbo.
        const y = Math.round(cam.horizonte + (94 - cam.ojo) * cam.f / (cam.dist + Recinto.R) + cam.retiro * 16);
        const grad = ctx.createLinearGradient(0, 0, 0, alto);
        grad.addColorStop(0, '#201914');
        grad.addColorStop(1, '#100d0c');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 720, alto);
        if (y + 90 < 0) return;
        const c = this.paredes[0].cielo.arriba;
        const cielo = ctx.createLinearGradient(0, 0, 0, Math.max(1, y - 90));
        cielo.addColorStop(0, 'rgb(' + c.map(v => Math.round(v * 0.68)).join(',') + ')');
        cielo.addColorStop(1, 'rgb(' + c.join(',') + ')');
        ctx.fillStyle = cielo;
        ctx.fillRect(0, 0, 720, Math.max(0, y - 90));
        const x = -Math.round(cam.angulo * 720 / (Math.PI / 2)) % 2880;
        ctx.drawImage(this.panorama, x, y - 94, 2880, 120);
        ctx.drawImage(this.panorama, x + 2880, y - 94, 2880, 120);
        const bruma = ctx.createLinearGradient(0, y - 18, 0, y + 68);
        bruma.addColorStop(0, 'rgba(77,54,36,0)');
        bruma.addColorStop(0.49, '#56402e');
        bruma.addColorStop(1, '#201914');
        ctx.fillStyle = bruma;
        ctx.fillRect(0, y - 18, 720, 86);
    }

    // Proyección inversa del plano horizontal. Los cuatro bordes son los
    // mismos cuatro lados que se usan al proyectar los perfiles. Al bajar de
    // estrato (`bajar`, de 0 a 1) el piso nuevo se va destapando por manchones.
    plano(cam, piso, dst, filas, luz, n, bajar) {
        const r = Recinto.R, f = cam.f, orden = Pisos.destape();
        const viejo = this.planta(n), nuevo = bajar > 0 ? this.planta(n + 1) : viejo;
        const h = (piso - cam.ojo) * f;
        const y0 = Math.max(0, Math.floor((cam.horizonte + h / (cam.dist + r * Math.SQRT2)) / 2));
        for (let y = y0; y < filas; y++) {
            const d = h / (2 * y + 1 - cam.horizonte);
            const z = d - cam.dist;
            const dx = d / f * cam.c, dz = -d / f * cam.s;
            let a = (r + z * cam.s - 359 * dx) / 2, b = (r + z * cam.c - 359 * dz) / 2;
            for (let x = 0; x < 360; x++, a += dx, b += dz) {
                if (a < 0 || b < 0 || a >= r || b >= r) continue;
                const t = (b | 0) * r + (a | 0), j = t * 4, k = (y * 360 + x) * 4;
                const tex = orden[t] < bajar ? nuevo : viejo;
                const l = luz * (0.88 + z * 0.00038);
                dst[k] = tex[j] * l;
                dst[k + 1] = tex[j + 1] * l;
                dst[k + 2] = tex[j + 2] * l;
                dst[k + 3] = 255;
            }
        }
    }

    // Franja del terreno por detrás de la cara interior. Al mirar en diagonal
    // asoman la superficie iluminada y los cortes laterales de tierra y pirca.
    borde(cam, i, piso, dest, filas) {
        const e = this.paredes[i], r = Recinto.R;
        const a = Recinto.ESQUINAS[i], b = Recinto.ESQUINAS[(i + 1) % 4];
        const k = 360 / r;
        const p = cam.punto(a[0] * k, piso, a[1] * k), q = cam.punto(b[0] * k, piso, b[1] * k);
        if (q.x <= p.x) return;
        const inicio = Math.max(0, Math.round(p.x / 2)), fin = Math.min(360, Math.round(q.x / 2));
        for (let x = inicio; x < fin; x++) {
            const t = (2 * x + 1 - p.x) / (q.x - p.x);
            const escala = p.k + t * (q.k - p.k);
            const u = Math.min(e.W - 1, Math.floor(t * q.k * e.W / escala));
            const h = e.L[0][u], tope = Math.round((cam.horizonte + (h * 2 - cam.ojo) * escala) / 2);
            const y1 = Math.min(filas, Math.round((cam.horizonte + (piso + 90 - cam.ojo) * escala) / 2));
            const ancho = Math.max(1, Math.round((h * 2 - cam.ojo) * escala * escala * 18 / cam.f));
            for (let y = Math.max(0, tope); y < y1; y++) {
                const v = Math.floor(h + (y - tope) / escala);
                const j = (v * e.W + u) * 4, o = (y * 360 + x) * 4;
                if (y - tope < ancho) {
                    const s = ((i * 45 + Math.floor((y - tope) * 12 / ancho)) * r + u % r) * 4;
                    const m = y === tope ? 1.75 : 1.28;
                    dest[o] = this.suelo[s] * m;
                    dest[o + 1] = this.suelo[s + 1] * m;
                    dest[o + 2] = this.suelo[s + 2] * m;
                } else {
                    const m = 0.8 - 0.48 * (y - tope) / (y1 - tope);
                    dest[o] = e.base[j] * m;
                    dest[o + 1] = e.base[j + 1] * m;
                    dest[o + 2] = e.base[j + 2] * m;
                }
                dest[o + 3] = 255;
            }
        }
    }

    // Cada columna se muestrea con su profundidad propia (1/z). Las caras
    // cercanas a la cámara se recortan al ras del piso, como en una maqueta.
    pared(cam, i, piso, dest, filas, demo) {
        const e = this.paredes[i], tex = e.view.data, r = Recinto.R;
        const a = Recinto.ESQUINAS[i], b = Recinto.ESQUINAS[(i + 1) % 4];
        const p = cam.punto(a[0], piso, a[1]), q = cam.punto(b[0], piso, b[1]);
        const frente = q.x > p.x;
        const inicio = Math.max(0, Math.round(Math.min(p.x, q.x) / 2));
        const fin = Math.min(360, Math.round(Math.max(p.x, q.x) / 2));
        const ang = cam.angulo - i * Math.PI / 2;
        const luz = 0.72 + 0.28 * Math.cos(ang) - 0.14 * Math.sin(ang);
        const profundidad = this.pisos[e.estrato];
        const revelar = Math.max(0, Math.min(1, (piso - profundidad) / 56));
        const inferior = e.L[e.estrato + 1];
        for (let x = inicio; x < fin; x++) {
            const t = (2 * x + 1 - p.x) / (q.x - p.x);
            const escala = p.k + t * (q.k - p.k);
            const u = t * q.k / escala;
            const columna = Math.max(0, Math.min(e.W - 1, Math.floor(180 - r / 2 + u * r)));
            const base = cam.horizonte + (piso - cam.ojo) * escala;
            const limite = Math.max(0, Math.round(base / 2));
            const borde = Math.min(u, 1 - u) * r;
            const l = luz * (0.71 + 0.29 * Math.min(1, borde / 22));
            const techo = Math.max(0, Math.floor((cam.horizonte + (24 - cam.ojo) * escala) / 2));
            const finY = Math.min(filas, frente ? limite : Math.round((base + 90 * escala) / 2));
            const inv = 1 / escala;
            let sy = (cam.ojo + (2 * techo + 1 - cam.horizonte) * inv) / 2;
            if (frente) {
                const y1 = e.L[e.estrato][columna], y2 = inferior ? inferior[columna] : Infinity;
                for (let y = techo; y < finY; y++, sy += inv) {
                    const v = Math.floor(sy), j = v * e.W + columna;
                    if (v < 0 || v >= e.H || !e.kind[j]) continue;
                    const k = (y * 360 + x) * 4, o = j * 4;
                    const retirado = demo && v >= e.region[0] && v < e.region[1] && e.brickAt[j - e.region[0] * e.W] >= 0;
                    if (e.kind[j] === 5 && (e.dug[j] || retirado)) continue;
                    const sombra = Math.min(1, 0.46 + (limite - y) / 16);
                    const f = retirado ? 0.14 : v >= y2 ? 0.45 : v >= y1 ? 0.45 + 0.55 * revelar : 1;
                    const m = l * sombra * (e.dug[j] || retirado ? 1.14 + cam.retiro * 0.36 : 1);
                    dest[k] = (tex[o] * f + (retirado ? 20 : 0)) * m;
                    dest[k + 1] = (tex[o + 1] * f + (retirado ? 15 : 0)) * m;
                    dest[k + 2] = (tex[o + 2] * f + (retirado ? 13 : 0)) * m;
                    dest[k + 3] = 255;
                }
            } else {
                // Corte delantero: espesor visible de tierra, con borde de luz.
                for (let y = limite; y < finY; y++) {
                    const v = Math.floor(piso / 2 + (y - limite) * inv);
                    const k = (y * 360 + x) * 4, o = (v * e.W + columna) * 4;
                    const m = (y === limite ? 1.36 : 0.83 - 0.44 * (y - limite) / (finY - limite)) * l;
                    dest[k] = e.base[o] * m;
                    dest[k + 1] = e.base[o + 1] * m;
                    dest[k + 2] = e.base[o + 2] * m;
                    dest[k + 3] = 255;
                }
            }
        }
    }

    // Testigos de escala en los vértices y placas de orientación. Su ubicación
    // es espacial: giran con la esquina en lugar de flotar sobre la pantalla.
    marcas(ctx, cam, piso) {
        const esquinas = Recinto.ESQUINAS;
        const puntos = esquinas.map(([x, z]) => cam.punto(x, piso, z));
        for (let i = 0; i < 4; i++) {
            const p = puntos[i], q = puntos[(i + 1) % 4], ant = puntos[(i + 3) % 4];
            if (q.x <= p.x && p.x <= ant.x) continue;
            ctx.globalAlpha = Math.min(1, Math.max(q.x - p.x, p.x - ant.x) / 60);
            const alto = Math.min(264, piso - 50) * p.k, ancho = Math.max(3, 8 * p.k);
            ctx.fillStyle = '#261b15';
            ctx.fillRect(p.x - ancho / 2 - 2, p.y - alto - 3, ancho + 4, alto + 4);
            for (let j = 0; j < 10; j++) {
                ctx.fillStyle = j % 2 === 0 ? '#ab482d' : '#ecd7ae';
                ctx.fillRect(p.x - ancho / 2, p.y - alto + alto * j / 10, ancho, Math.ceil(alto / 10));
            }
            if (q.x - p.x < 40) continue;
            ctx.globalAlpha = Math.min(1, (q.x - p.x - 40) / 80);
            const k = p.k * 2 * q.k / (p.k + q.k);
            const cx = (p.x * q.k + q.x * p.k) / (p.k + q.k);
            const cy = cam.horizonte + (piso - cam.ojo) * k;
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(Math.atan2(q.y - p.y, q.x - p.x));
            ctx.scale(k, k);
            ctx.fillStyle = '#39271c';
            ctx.fillRect(-3, 1, 6, 24);
            ctx.fillStyle = '#201a14';
            ctx.fillRect(-21, 16, 42, 26);
            ctx.strokeStyle = '#d3aa6f';
            ctx.lineWidth = 2;
            ctx.strokeRect(-20, 17, 40, 24);
            ctx.font = 'bold 20px Courier New';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#ffdfa2';
            ctx.fillText(Recinto.RUMBOS[i][0], 0, 36);
            ctx.restore();
        }
    }

    // n: estrato que se está excavando; bajar: avance de la bajada al siguiente
    dibujar(ctx, cam, alto, piso, demoHasta, n, bajar) {
        let cambio = false;
        for (const e of this.paredes) {
            if (e.dirty) {
                e.composite();
                e.dirty = false;
                cambio = true;
            }
        }
        if (this.capa.height !== alto / 2 || !this.imagen) {
            this.capa.height = alto / 2;
            this.imagen = this.ctx.createImageData(360, alto / 2);
            cambio = true;
        }
        const clave = [cam.angulo, cam.ojo, cam.dist, piso, demoHasta, n, bajar].join('/');
        if (cambio || this.ultima !== clave) {
            this.ultima = clave;
            const buf = this.imagen.data;
            buf.fill(0);
            for (let i = 0; i < 4; i++) this.borde(cam, i, piso, buf, alto / 2);
            this.plano(cam, piso, buf, alto / 2, 0.77 + 0.28 * cam.retiro, n, bajar);
            for (let i = 0; i < 4; i++) this.pared(cam, i, piso, buf, alto / 2, i < demoHasta);
            this.ctx.putImageData(this.imagen, 0, 0);
        }
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, 720, alto);
        ctx.clip();
        ctx.imageSmoothingEnabled = false;
        this.paisaje(ctx, cam, alto);
        ctx.drawImage(this.capa, 0, 0, 720, alto);
        this.marcas(ctx, cam, piso);
        ctx.restore();
    }
}
