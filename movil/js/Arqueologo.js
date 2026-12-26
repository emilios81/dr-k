// El arqueólogo: cuenta el dato curioso en los carteles y aparece en el
// recinto cuando se termina un estrato. No participa del juego: no choca con
// nada ni cambia vidas, puntos o tiempos.
//
// assets/arqueologo.png        cuadros de 96 × 96, una animación por fila
// assets/arqueologo_caras.png  busto de 48 × 33: normal, hablando, parpadeo
class Arqueologo {
    static CELDA = 96;
    static PIES = { x: 40, y: 92 };   // punto del cuadro que apoya en el piso
    static ANIM = {
        correr: { fila: 3, cuadros: 8, fps: 14, repite: true },
        excavar: { fila: 6, cuadros: 6, fps: 8, repite: true },
        cepillar: { fila: 7, cuadros: 6, fps: 9, repite: true },
        mostrar: { fila: 10, cuadros: 6, fps: 6, repite: false },
    };
    // La palma en cada cuadro de `mostrar`: ahí se apoya la pieza hallada
    static PALMA = [[56, 78], [60, 74], [62, 62], [61, 57], [60, 57], [60, 56]];
    // Cuánto se inclina cada pieza (radianes) para que se la vea bien
    static INCLINADA = { hueso: -0.6, maiz: -0.8 };
    static CARA = { w: 48, h: 33 };

    // ── En los carteles ──

    // Qué cara va a los t segundos de abrirse el cartel: habla un ratito y
    // después parpadea cada tanto. (En el celular lo mismo, en movil.css.)
    static cara(t) {
        if (t < 2.8) return Math.floor(t / 0.14) % 2 ? 1 : 0;
        return (t - 2.8) % 3.6 > 3.45 ? 2 : 0;
    }

    static dibujarCara(ctx, caras, x, y, t, escala) {
        const { w, h } = Arqueologo.CARA;
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(caras, Arqueologo.cara(t) * w, 0, w, h, x, y, w * escala, h * escala);
        ctx.restore();
    }

    // ── En el descenso ──

    // Qué hace a los t segundos del giro que baja de estrato. `lado` es cuánto
    // se corre del centro del recinto, hacia la derecha de la cámara. Entra
    // corriendo mientras la cámara se aleja, muestra lo que se encontró en el
    // estrato mientras gira a su alrededor, cava mientras baja el piso y sale
    // antes de que se acerque. En el último estrato cava primero y lo muestra
    // al llegar a la base. Si no se encontró nada, sigue limpiando con el pincel.
    static enDescenso(t, ultimo, hayPieza) {
        const muestra = hayPieza ? 'mostrar' : 'cepillar';
        const tramo = (desde, hasta) => (t - desde) / (hasta - desde);
        if (t < 0.12) return null;
        if (t < 1.25) return { anim: 'correr', t, lado: -330 * (1 - tramo(0.12, 1.25)) };
        if (ultimo) {
            if (t < 2.5) return { anim: 'excavar', t: t - 1.25, lado: 0 };
            return { anim: muestra, t: t - 2.5, lado: 0 };
        }
        if (t < 2.4) return { anim: muestra, t: t - 1.25, lado: 0 };
        if (t < 3.3) return { anim: 'excavar', t: t - 2.4, lado: 0 };
        return { anim: 'correr', t, lado: 420 * tramo(3.3, 4.2) };
    }

    constructor() {
        this.capa = document.createElement('canvas');
        this.capa.width = 360;
        this.ctx = this.capa.getContext('2d');
        this.piezas = {};
    }

    // La misma pieza que sube en el juego, quieta. `base` es su última fila.
    pieza(tipo) {
        if (this.piezas[tipo]) return this.piezas[tipo];
        const S = Drop.S, grid = Drop.dibujar(Drop.HALLAZGOS[tipo], Arqueologo.INCLINADA[tipo] || 0);
        let ultima = 0;
        grid.forEach((c, i) => { if (c !== null) ultima = Math.floor(i / S); });
        return this.piezas[tipo] = {
            img: PixelArt.lienzo(grid, S, S, Drop.CONTORNO),
            borde: PixelArt.aura(grid, S, S, '#f0dcae'),   // filete claro, para que no se pierda sobre la ceniza
            base: ultima + 1,
        };
    }

    // Parado sobre el piso, en el eje de giro del recinto. Se dibuja en la
    // misma grilla de 360 px que las paredes. Con la cámara lejos queda en su
    // tamaño justo, sin deformar ningún píxel. `hallada` es el tipo de la
    // pieza que muestra (o null).
    dibujar(ctx, imagen, cam, alto, piso, t, ultimo, hallada) {
        const pose = imagen && Arqueologo.enDescenso(t, ultimo, !!hallada);
        if (!pose) return;
        const k = cam.f / cam.dist, lejos = cam.f / (cam.dist + (1 - cam.retiro) * 925);
        const escala = k / lejos;
        const x = Math.round((360 + pose.lado * k) / 2), y = Math.round((cam.horizonte + (piso - cam.ojo) * k) / 2);
        const S = Arqueologo.CELDA, { x: px, y: py } = Arqueologo.PIES;
        if (y - py * escala > alto / 2 || x + S * escala < 0 || x - S * escala > 360) return;
        const a = Arqueologo.ANIM[pose.anim], n = Math.floor(pose.t * a.fps);
        const cuadro = a.repite ? n % a.cuadros : Math.min(n, a.cuadros - 1);
        const c = this.ctx;
        if (this.capa.height !== alto / 2) this.capa.height = alto / 2;
        c.clearRect(0, 0, 360, alto / 2);
        c.imageSmoothingEnabled = false;
        // sombra en el piso
        c.fillStyle = 'rgba(20, 11, 7, 0.5)';
        for (let i = -2; i <= 2; i++) {
            const w = Math.round((21 - i * i * 2.6) * escala);
            c.fillRect(x - w, y + Math.round((i - 0.5) * escala), w * 2, Math.ceil(escala));
        }
        c.drawImage(imagen, cuadro * S, a.fila * S, S, S,
            Math.round(x - px * escala), Math.round(y - py * escala), Math.round(S * escala), Math.round(S * escala));
        if (pose.anim === 'mostrar') {
            const p = this.pieza(hallada), lado = Drop.S, [mx, my] = Arqueologo.PALMA[cuadro];
            for (const dibujo of [p.borde, p.img]) {
                c.drawImage(dibujo, Math.round(x + (mx - px - lado / 2) * escala), Math.round(y + (my - py - p.base) * escala),
                    Math.round(lado * escala), Math.round(lado * escala));
            }
        }
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, 720, alto);
        ctx.clip();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(this.capa, 0, 0, 720, alto);
        ctx.restore();
    }
}
