// MODO REX: el "modo dios" del Doom, en honor a Alberto Rex González. Se
// prende y se apaga escribiendo iddqd en cualquier momento (ver Input). Con
// él puesto no se pierden vidas y la campaña no cuenta para el récord.
//
// Acá está el cartel. Va en un lienzo propio, arriba de todo, para que se vea
// igual en la compu y en el celular (donde los textos son de la página).
// Mientras está a la vista el juego espera, así no tapa nada que haga falta.
class ModoRex {
    static CLAVE = 'iddqd';
    static DURA = { true: 3.2, false: 1.7 };   // segundos del cartel al prender y al apagar
    static W = 300;                            // en píxeles del dibujo; cada uno se ve de 3x3
    static H = 176;
    static P = 3;

    static LETRAS = {
        M: ['##.....##', '###...###', '####.####', '#########', '##.###.##', '##..#..##', '##.....##', '##.....##', '##.....##', '##.....##', '##.....##'],
        O: ['.#######.', '#########', '###...###', '##.....##', '##.....##', '##.....##', '##.....##', '##.....##', '###...###', '#########', '.#######.'],
        D: ['#######..', '########.', '##...####', '##.....##', '##.....##', '##.....##', '##.....##', '##.....##', '##...####', '########.', '#######..'],
        R: ['########.', '#########', '##.....##', '##.....##', '##.....##', '#########', '########.', '##..###..', '##...###.', '##....###', '##.....##'],
        E: ['#########', '#########', '##.......', '##.......', '#######..', '#######..', '##.......', '##.......', '##.......', '#########', '#########'],
        U: ['##.....##', '##.....##', '##.....##', '##.....##', '##.....##', '##.....##', '##.....##', '##.....##', '###...###', '#########', '.#######.'],
        T: ['#########', '#########', '...###...', '...###...', '...###...', '...###...', '...###...', '...###...', '...###...', '...###...', '...###...'],
        C: ['.#######.', '#########', '###...###', '##.....##', '##.......', '##.......', '##.......', '##.....##', '###...###', '#########', '.#######.'],
        '!': ['...###...', '...###...', '...###...', '...###...', '...###...', '...###...', '...###...', '.........', '.........', '...###...', '...###...'],
        '¡': ['...###...', '...###...', '.........', '.........', '...###...', '...###...', '...###...', '...###...', '...###...', '...###...', '...###...'],
        X: ['##.....##', '###...###', '.###.###.', '..#####..', '...###...', '...###...', '...###...', '..#####..', '.###.###.', '###...###', '##.....##'],
    };

    constructor(juego) {
        this.juego = juego;
        this.resta = 0;        // segundos que le quedan al cartel
        this.t = 0;
        this.fondos = {};
        const c = this.canvas = document.createElement('canvas');
        c.width = ModoRex.W * ModoRex.P;
        c.height = ModoRex.H * ModoRex.P;
        c.setAttribute('role', 'status');
        c.style.cssText = 'position:fixed;display:none;z-index:40;pointer-events:none;image-rendering:pixelated';
        document.body.appendChild(c);
        this.ctx = c.getContext('2d');
    }

    get visible() { return this.resta > 0; }

    mostrar(prendido) {
        this.prendido = prendido;
        this.resta = ModoRex.DURA[prendido];
        this.t = 0;
        this.canvas.setAttribute('aria-label', prendido ? 'Modo Rex: no se pierden vidas' : 'Modo Rex apagado');
    }

    cerrar() {
        this.resta = 0;
        this.canvas.style.display = 'none';
    }

    // Avanza el cartel. Devuelve true mientras el juego tiene que esperar.
    avanzar(dt) {
        if (!this.visible) return false;
        this.t += dt;
        this.resta -= dt;
        if (!this.visible) { this.cerrar(); return false; }
        this.dibujar();
        return true;
    }

    dibujar() {
        const { ctx, t, prendido } = this, { W, H, P } = ModoRex;
        // centrado sobre el juego, entra de golpe y se va apagando
        const r = this.juego.canvas.getBoundingClientRect();
        const ancho = Math.min(r.width * 0.94, r.height * 0.8 * W / H, innerWidth * 0.96), alto = ancho * H / W;
        const s = this.canvas.style, a = Math.min(1, t / 0.32);
        const salto = 1 + 2.2 * (a - 1) ** 3 + 1.2 * (a - 1) ** 2;
        s.display = 'block';
        s.width = ancho + 'px';
        s.height = alto + 'px';
        s.left = r.left + (r.width - ancho) / 2 + 'px';
        s.top = r.top + (r.height - alto) / 2 + 'px';
        s.transform = `scale(${Math.max(0.05, salto)})`;
        s.opacity = Math.min(1, this.resta / 0.3);

        ctx.setTransform(P, 0, 0, P, 0, 0);
        ctx.imageSmoothingEnabled = false;
        this.tablero(ctx, prendido, t);
        this.palabra(ctx, 'MODO', 3, 24, prendido);
        this.palabra(ctx, 'REX', 6, 63, prendido);
        if (prendido) this.destellos(ctx, t);

        // los renglones, con la misma letra que el resto del juego
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        const linea = (texto, y, tam, color) => {
            ctx.font = `bold ${tam}px Courier New`;
            ctx.fillStyle = '#120b07';
            ctx.fillText(texto, W * P / 2 + 2, y + 3);
            ctx.fillStyle = color;
            ctx.fillText(texto, W * P / 2, y);
        };
        if (prendido) {
            linea('En honor a Alberto Rex González', 431, 39, '#ffe2a8');
            linea('No perdés vidas · No suma récord', 470, 35, '#e29578');
        } else {
            linea('Apagado', 431, 39, '#d9cbb9');
            linea('Las vidas vuelven a contar', 470, 35, '#b9a48c');
        }
    }

    // Fondo de tierra con rayos y una guarda escalonada arriba y abajo
    tablero(ctx, prendido, t) {
        const { W, H } = ModoRex, cx = W / 2, cy = 82;
        ctx.fillStyle = prendido ? '#2b1a10' : '#211a15';
        ctx.fillRect(0, 0, W, H);
        if (prendido) {
            ctx.fillStyle = '#47290f';
            const n = 14, giro = t * 0.22;
            for (let y = 0; y < H; y += 2) {
                let desde = -1;
                for (let x = 0; x <= W; x += 2) {
                    const ang = (Math.atan2(y + 1 - cy, x + 1 - cx) + giro) / (2 * Math.PI) * n;
                    const rayo = x < W && ang - Math.floor(ang) < 0.5;
                    if (rayo && desde < 0) desde = x;
                    if (!rayo && desde >= 0) { ctx.fillRect(desde, y, x - desde, 2); desde = -1; }
                }
            }
        }
        this.guarda(ctx, 5, 1, prendido);
        this.guarda(ctx, H - 5, -1, prendido);
        ctx.fillStyle = prendido ? '#e8b860' : '#7a6a58';
        ctx.fillRect(0, 0, W, 2);
        ctx.fillRect(0, H - 2, W, 2);
        ctx.fillRect(0, 0, 2, H);
        ctx.fillRect(W - 2, 0, 2, H);
        ctx.fillStyle = '#120b07';
        ctx.fillRect(2, 2, W - 4, 1);
        ctx.fillRect(2, H - 3, W - 4, 1);
        ctx.fillRect(2, 2, 1, H - 4);
        ctx.fillRect(W - 3, 2, 1, H - 4);
    }

    // Pirámides de tres escalones; dir = hacia dónde apuntan
    guarda(ctx, y, dir, prendido) {
        const { W } = ModoRex, paso = 21, n = Math.floor((W - 12) / paso), x0 = (W - n * paso) / 2;
        for (let i = 0; i < n; i++) {
            const x = x0 + i * paso;
            ctx.fillStyle = prendido ? (i % 2 ? '#c85a17' : '#ead9b8') : (i % 2 ? '#5d4a3c' : '#80715f');
            for (let k = 0; k < 3; k++) {
                const alto = 3, yy = dir > 0 ? y + k * alto : y - (k + 1) * alto;
                ctx.fillRect(x + 1 + k * 3, yy, paso - 2 - k * 6, alto);
            }
        }
    }

    // Letras grandes en relieve: contorno oscuro, canto con luz arriba y a la
    // izquierda, canto en sombra abajo y a la derecha, y el oro en franjas
    palabra(ctx, texto, k, y, prendido) {
        const img = this.letras(texto, k, prendido);
        ctx.drawImage(img, Math.round((ModoRex.W - img.width) / 2), y - 2);
    }

    letras(texto, k, prendido) {
        return this.fondos[texto + k + prendido] ??= this.fundir(texto, k, prendido);
    }

    fundir(texto, k, prendido) {
        const ancho = (texto.length * 11 - 2) * k + 7, alto = 11 * k + 7;
        const hay = (x, y) => {
            const c = Math.floor((x - 2) / k), f = Math.floor((y - 2) / k);
            const letra = Math.floor(c / 11), dentro = c - letra * 11;
            if (c < 0 || f < 0 || f > 10 || letra >= texto.length || dentro > 8) return false;
            return ModoRex.LETRAS[texto[letra]][f][dentro] === '#';
        };
        const franjas = prendido ? ['#ffe9a6', '#ffd35c', '#f4b233', '#dc8b1f', '#b9651a'] : ['#b7ab9b', '#a3968a', '#8f8276', '#7c6f64', '#6a5e54'];
        const luz = prendido ? '#fff8dc' : '#d6ccbf', sombra = prendido ? '#7d3a10' : '#4a4039', borde = '#160c06';
        const c = document.createElement('canvas');
        c.width = ancho;
        c.height = alto;
        const g = c.getContext('2d'), b = k > 4 ? 2 : 1;
        const punto = (x, y, color) => { g.fillStyle = color; g.fillRect(x, y, 1, 1); };
        for (let y = 0; y < alto; y++) {
            for (let x = 0; x < ancho; x++) {
                if (!hay(x, y)) {
                    // contorno de 2 píxeles y sombra corrida hacia abajo a la derecha
                    let cerca = false;
                    for (let dy = -4; dy <= 2 && !cerca; dy++) {
                        for (let dx = -4; dx <= 2; dx++) if (hay(x + dx, y + dy)) { cerca = true; break; }
                    }
                    if (cerca) punto(x, y, borde);
                    continue;
                }
                if (!hay(x - b, y) || !hay(x, y - b)) punto(x, y, luz);
                else if (!hay(x + b, y) || !hay(x, y + b)) punto(x, y, sombra);
                else {
                    // entre franja y franja, un renglón de puntos salteados
                    const f = (y - 2) / (11 * k) * franjas.length, i = Math.min(franjas.length - 1, Math.floor(f));
                    const salteado = f - i > 0.8 && (x + y) % 2 === 0 && i < franjas.length - 1;
                    punto(x, y, franjas[i + (salteado ? 1 : 0)]);
                }
            }
        }
        return c;
    }

    destellos(ctx, t) {
        [[62, 70, 0], [241, 66, 0.5], [88, 30, 0.9], [214, 40, 1.3], [232, 120, 1.7], [66, 118, 2.1]].forEach(([x, y, d]) => {
            const f = ((t - 0.3 - d) % 2.4) / 0.5;
            if (f < 0 || f > 1) return;
            const l = f < 0.5 ? Math.ceil(f * 8) : Math.ceil((1 - f) * 8);
            ctx.fillStyle = '#fff8dc';
            ctx.fillRect(x - l, y, l * 2 + 1, 1);
            ctx.fillRect(x, y - l, 1, l * 2 + 1);
            ctx.fillRect(x - 1, y - 1, 3, 3);
        });
    }
}
