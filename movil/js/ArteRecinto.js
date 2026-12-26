// Arte de escritorio, celular y tablet. El título y el plano se dibujan en su
// propia grilla y se amplían en pasos enteros para conservar el pixel art.
class PortadaNOA {
    constructor(fondo) {
        this.fondo = fondo;
        this.titulo = this.crearTitulo();
    }

    crearTitulo() {
        // Letras talladas. Cada fila se lee de izquierda a derecha.
        const letras = [
            ['##########..', '###########.', '..###...####', '..###....###',
             '..###....###', '..###....###', '..###....###', '..###....###',
             '..###....###', '..###....###', '..###....###', '..###....###',
             '..###...####', '###########.', '##########..'],
            ['#####.###', '#########', '..####.##', '..###....', '..###....',
             '..###....', '..###....', '..###....', '#######..', '#######..'],
            ['###','###','###'],
            ['#######.######', '#######.######', '..###....###..', '..###...###...',
             '..###..###....', '..###.###.....', '..######......', '..#######.....',
             '..########....', '..###..####...', '..###...###...', '..###....###..',
             '..###....####.', '#######.######', '#######.######']
        ];
        const c = document.createElement('canvas');
        c.width = 150;
        c.height = 58;
        const ctx = c.getContext('2d'), mascara = new Uint8Array(c.width * c.height);
        const lleno = (x, y) => mascara[x + y * c.width];
        let x0 = 6;
        letras.forEach((letra, i) => {
            const y0 = 5 + (15 - letra.length) * 3;
            letra.forEach((fila, j) => {
                for (let x = 0; x < fila.length; x++) {
                    if (fila[x] === '.') continue;
                    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) {
                        mascara[x0 + x * 3 + a + (y0 + j * 3 + b) * c.width] = 1;
                    }
                }
            });
            x0 += (letra[0].length + [1, 0, 5, 0][i]) * 3;
        });
        // Sombra, canto de arcilla y filete exterior.
        for (const [dx, dy, ancho, color] of [[2, 4, 3, '#271521'], [1, 3, 2, '#8c4029'], [0, 0, 2, '#351b22']]) {
            ctx.fillStyle = color;
            for (let i = 0; i < mascara.length; i++) {
                if (mascara[i]) ctx.fillRect(i % c.width + dx - ancho, Math.floor(i / c.width) + dy - ancho, 2 * ancho + 1, 2 * ancho + 1);
            }
        }
        const paleta = ['#fff0af', '#ffde8b', '#ffcd72', '#f8b45c', '#ef9646'];
        for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
            if (!lleno(x, y)) continue;
            const veta = PixelArt.ruido(x, y, 17);
            let col = paleta[Math.floor((y - 5) / 9)];
            if (!lleno(x, y - 1) || !lleno(x - 1, y)) col = '#fff9d4';
            else if (!lleno(x, y + 1) || !lleno(x + 1, y)) col = '#aa4e29';
            else if (!lleno(x, y + 2) || !lleno(x + 2, y)) col = '#d57234';
            else if (veta > 0.96) col = paleta[Math.min(4, Math.floor((y - 5) / 9) + 1)];
            ctx.fillStyle = col;
            ctx.fillRect(x, y, 1, 1);
        }
        return c;
    }

    dibujar(ctx, w, h, alto = Math.min(300, Math.floor(h * 0.36))) {
        ctx.save();
        ctx.fillStyle = '#20140f';
        ctx.fillRect(0, 0, w, h);
        if (this.fondo) {
            // Recorte panorámico a sangre. Se mantienen visibles las pircas
            // y la cuadrícula incluso en las ventanas más bajas.
            const f = this.fondo, escala = Math.max(w / f.width, alto / f.height);
            const anchoSrc = w / escala, altoSrc = alto / escala;
            ctx.imageSmoothingEnabled = true;
            ctx.drawImage(f, (f.width - anchoSrc) / 2, (f.height - altoSrc) * 0.34,
                anchoSrc, altoSrc, 0, 0, w, alto);
        }
        ctx.imageSmoothingEnabled = false;
        const titulo = this.titulo;
        ctx.drawImage(titulo, w / 2 - titulo.width, Math.round(alto * 0.085), titulo.width * 2, titulo.height * 2);
        ctx.fillStyle = '#321b21';
        ctx.fillRect(0, alto - 5, w, 5);
        ctx.fillStyle = '#cf8750';
        ctx.fillRect(0, alto - 4, w, 2);
        ctx.restore();
        return alto;
    }
}

// Planta cenital de la excavación. El recinto gira con la cámara. Las letras
// se desplazan con su muro y permanecen derechas para que se lean en el giro.
class PlanoRecinto {
    static GLIFOS = {
        N: [17, 25, 25, 21, 19, 19, 17], E: [31, 16, 16, 30, 16, 16, 31],
        S: [15, 16, 16, 14, 1, 1, 30], O: [14, 17, 17, 17, 17, 17, 14],
        0: [14, 17, 19, 21, 25, 17, 14], 1: [4, 12, 4, 4, 4, 4, 14],
        2: [14, 17, 1, 2, 4, 8, 31], 3: [30, 1, 1, 14, 1, 1, 30],
        4: [2, 6, 10, 18, 31, 2, 2], '/': [1, 1, 2, 4, 8, 16, 16],
    };

    constructor() {
        this.planta = document.createElement('canvas');
        this.planta.width = this.planta.height = 52;
        this.mapa = document.createElement('canvas');
        this.mapa.width = this.mapa.height = 78;
    }

    glifo(ctx, letra, x, y, color) {
        const filas = PlanoRecinto.GLIFOS[letra];
        ctx.fillStyle = color;
        for (let j = 0; j < 7; j++) for (let i = 0; i < 5; i++) {
            if (filas[j] & (16 >> i)) ctx.fillRect(x + i - 2, y + j - 3, 1, 1);
        }
    }

    construir(cara, avance) {
        const ctx = this.planta.getContext('2d'), ruido = PixelArt.ruido;
        ctx.clearRect(0, 0, 52, 52);
        // Suelo y sombras interiores.
        for (let x = 6; x < 46; x++) for (let y = 6; y < 46; y++) {
            const r = ruido(x, y);
            ctx.fillStyle = x < 12 || y < 12 ? '#38221b' :
                r < 0.06 ? '#543327' : r > 0.93 ? '#86593a' : '#69412b';
            ctx.fillRect(x, y, 1, 1);
        }
        for (let i = 0; i < 4; i++) {
            ctx.save();
            ctx.translate(26, 26);
            ctx.rotate(i * Math.PI / 2);
            // Cada pirca tiene dos hiladas de lajas trabadas.
            const c = i < avance ? ['#163b34','#317862','#58b28c','#87d6a4','#c9f4b4'] :
                i === cara ? ['#763817','#b65b20','#f1912c','#ffbf44','#fff2a1'] :
                ['#32221f','#5d463b','#877060','#a48970','#d1b894'];
            ctx.fillStyle = '#160f0f';
            ctx.fillRect(-19, -25, 38, 9);
            ctx.fillStyle = c[0];
            ctx.fillRect(-18, -24, 36, 7);
            for (let fila = 0; fila < 2; fila++) {
                const y = -24 + fila * 4;
                for (let x = -18; x < 18;) {
                    const ancho = Math.min(18 - x, 4 + Math.floor(ruido(x, y, i) * 5));
                    ctx.fillStyle = c[1];
                    ctx.fillRect(x, y, ancho - 1, 3);
                    ctx.fillStyle = c[ruido(x, i, y) > 0.55 ? 2 : 3];
                    ctx.fillRect(x, y, ancho - 2, 2);
                    ctx.fillStyle = c[4];
                    ctx.fillRect(x + 1, y, Math.max(1, ancho - 3), 1);
                    x += ancho;
                }
            }
            // Piedras esquineras y estaca en el centro de cada una.
            ctx.fillStyle = '#160f0f';
            ctx.fillRect(-25, -25, 8, 8);
            ctx.fillStyle = '#664332';
            ctx.fillRect(-24, -24, 6, 6);
            ctx.fillStyle = '#b5895b';
            ctx.fillRect(-24, -24, 6, 1);
            ctx.fillRect(-24, -24, 1, 6);
            ctx.fillStyle = '#ffe3af';
            ctx.fillRect(-22, -22, 2, 2);
            if (i === cara) {
                ctx.fillStyle = c[4];
                for (let j = 0; j < 4; j++) ctx.fillRect(-4 + j, -16 + j, 8 - j * 2, 1);
            }
            ctx.restore();
        }
    }

    dibujar(ctx, cx, cy, vista, avance) {
        const { cam, cara } = vista;
        const clave = cara * 5 + avance;
        if (clave !== this.clave) {
            this.construir(cara, avance);
            this.clave = clave;
        }
        if (this.angulo !== cam.angulo || this.estado !== clave) {
            this.angulo = cam.angulo;
            this.estado = clave;
            const p = this.mapa.getContext('2d');
            p.clearRect(0, 0, 78, 78);
            p.save();
            p.imageSmoothingEnabled = false;
            p.translate(39, 39);
            p.rotate(-cam.angulo);
            p.drawImage(this.planta, -26, -26);
            p.restore();
            for (let i = 0; i < 4; i++) {
                const a = i * Math.PI / 2 - cam.angulo;
                const x = Math.round(39 + 32 * Math.sin(a)), y = Math.round(39 - 32 * Math.cos(a));
                const color = i < avance ? '#86d9a9' : i === cara ? '#ffcd60' : '#d5b796';
                this.glifo(p, Recinto.RUMBOS[i][0], x, y, color);
            }
            p.fillStyle = '#40291e';
            p.fillRect(27, 33, 24, 13);
            p.fillStyle = '#201719';
            p.fillRect(28, 34, 22, 10);
            this.glifo(p, avance, 32, 39, avance ? '#93e2b6' : '#fff0c2');
            this.glifo(p, '/', 39, 39, '#bd8456');
            this.glifo(p, 4, 46, 39, '#fff0c2');
        }
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(this.mapa, cx - 78, cy - 78, 156, 156);
        ctx.restore();
    }
}
