// El ututucu (tuco-tuco, Ctenomys): el bicho que hace cuevas y mezcla los
// estratos. Sale escribiendo idkfa (ver Input). Se asoma de su cueva en una
// punta de la pared, cruza cavando toda una fila de bloques, da una voltereta
// y se vuelve a meter en la tierra. El juego no se detiene. Como toda clave,
// hace que la campaña no sume récord.
//
// La hoja (assets/ututucu.png) sale de los dibujos de Emilio: fila 0, la
// cueva (vacía, asomándose, estirado, quieto, ojos cerrados, dientes); fila 1,
// el galope; fila 2, la voltereta de a 30 grados. Mira a la izquierda.
class Ututucu {
    static CLAVE = 'idkfa';
    static CELDA = 52;
    static PIE = 48;                 // renglón de la celda que se apoya en el suelo
    static ASOMA = 1.15;             // segundos que se queda en la boca de la cueva
    static VELOCIDAD = 540;          // px por segundo cavando
    static SALTO = 0.95;
    static HUNDE = 0.45;

    constructor(juego) {
        this.juego = juego;
        this.fase = null;            // 'asoma', 'corre', 'salta' o 'hunde'; null si no está
        this.pendiente = false;      // se escribió la clave: sale en cuanto se pueda
        this.lado = Math.random() < 0.5 ? 1 : -1;
        this.cascotes = [];
        this.cartel = new CartelUtutucu(juego);
    }

    get activo() { return this.fase !== null; }

    pedir() {
        const avisos = { PLAYING: 'Mezcla los estratos · No suma récord', PAUSED: 'Sale en cuanto sigas excavando' };
        this.pendiente = true;
        this.cartel.mostrar(avisos[this.juego.hud.state] || 'Sale cuando empieces a excavar');
        this.juego.sound.init();
        this.juego.sound.ututucu();
    }

    // La fila con más bloques; si hay empate, la de más abajo
    elegirFila() {
        const ex = this.juego.excavation;
        let mejor = -1, n = 0;
        ex.bricks.forEach((fila, r) => {
            const k = fila.filter(b => b.status === 1).length;
            if (k > 0 && k >= n) { n = k; mejor = r; }
        });
        return mejor;
    }

    // Alto del suelo (el pie de la fila) en ese punto. Se saca de los bloques
    // cada vez, así sigue bien aunque cambie el alto de la pantalla.
    suelo(x) {
        const fila = this.juego.excavation.bricks[this.fila], ancho = fila[1].x - fila[0].x;
        const utiles = fila.filter(b => b.width && b.height > 8 && b.height < 1e4);
        const pie = b => b.y + b.height;
        const medio = utiles.reduce((s, b) => s + pie(b), 0) / Math.max(1, utiles.length);
        const p = Math.max(0, Math.min(fila.length - 1, (x - fila[0].x) / ancho - 0.5));
        const i = Math.floor(p), j = Math.min(fila.length - 1, i + 1);
        const [a, b] = [fila[i], fila[j]].map(q => utiles.includes(q) ? pie(q) : medio);
        return a + (b - a) * (p - i);
    }

    empezar() {
        const g = this.juego, ex = g.excavation;
        this.fila = this.elegirFila();
        if (this.fila < 0) return;
        this.pendiente = false;
        this.lado = -this.lado;      // una vez de cada lado
        this.dir = this.lado;        // hacia dónde corre
        this.xIni = this.dir > 0 ? ex.minX + 40 : ex.maxX - 40;
        this.xFin = this.dir > 0 ? ex.maxX - 34 : ex.minX + 34;
        this.x = this.xIni;
        this.pasar('asoma');
        g.conClave = true;
    }

    pasar(fase) { this.fase = fase; this.t = 0; }

    cancelar() {
        this.fase = null;
        this.cascotes = [];
    }

    avanzar(dt) {
        const g = this.juego, estado = g.hud.state;
        this.cartel.avanzar(dt);
        if (estado === 'PAUSED') return;
        this.moverCascotes(dt);
        if (estado !== 'PLAYING') {
            if (this.activo) this.cancelar();
            return;
        }
        if (!this.activo) {
            if (this.pendiente && g.excavation.activeBricks > 0) this.empezar();
            return;
        }
        this.t += dt;
        this[this.fase](dt);
    }

    asoma(dt) {
        const g = this.juego, y = this.suelo(this.x);
        if (this.t < 0.45) {
            g.temblar(0.35);
            if (Math.random() < dt * 36) this.tirar(this.x + (Math.random() - 0.5) * 48, y - 8, 1, 110);
        }
        if (this.t >= Ututucu.ASOMA) {
            this.tirar(this.x, y - 10, 12, 240);
            g.sound.salto();
            this.pasar('corre');
        }
    }

    corre() {
        const g = this.juego, largo = Math.abs(this.xFin - this.xIni);
        // arranca con impulso y va cada vez más rápido
        const d = Math.min(largo, Ututucu.VELOCIDAD * this.t * (0.72 + 0.28 * Math.min(1, this.t)));
        this.x = this.xIni + this.dir * d;
        const hocico = this.x + this.dir * 28, ex = g.excavation;
        ex.bricks[this.fila].forEach(b => {
            const c = b.x + b.width / 2;
            if (b.status !== 1 || (hocico - c) * this.dir < 0) return;
            g.sacarBloque(b);
            g.sound.brickHit();
            g.temblar(0.8);
            this.tirar(c, b.y + b.height / 2, 5, 330, [b.color]);
        });
        if (d >= largo) {
            g.sound.salto();
            g.temblar(1);
            this.dir = -this.dir;    // rebota en el muro y vuelve por el aire
            this.xSalto = this.x;
            this.xCae = this.x + this.dir * largo * 0.42;
            this.pasar('salta');
        }
    }

    salta() {
        const k = Math.min(1, this.t / Ututucu.SALTO);
        this.x = this.xSalto + (this.xCae - this.xSalto) * k;
        if (k < 1) return;
        this.tirar(this.x, this.suelo(this.x) - 6, 16, 270);
        this.juego.sound.zambullida();
        this.juego.temblar(1);
        this.pasar('hunde');
    }

    hunde() {
        if (this.t >= Ututucu.HUNDE) this.fase = null;
    }

    // Cascotes que saltan: más grandes y con más fuerza que el polvo
    tirar(x, y, n, fuerza, colores) {
        const g = this.juego, tierra = colores || [...g.player.soilColors(), '#5d3a26'];
        for (let i = 0; i < n; i++) {
            const a = -Math.PI * (0.12 + 0.76 * Math.random()), v = fuerza * (0.45 + 0.75 * Math.random());
            this.cascotes.push({
                x: x + (Math.random() - 0.5) * 26, y: y + (Math.random() - 0.5) * 16,
                vx: Math.cos(a) * v * 0.8, vy: Math.sin(a) * v, lado: 4 + 2 * Math.floor(Math.random() * 3),
                color: tierra[Math.floor(Math.random() * tierra.length)], vida: 0.7 + Math.random() * 0.5,
            });
        }
        g.particles.spawn(x, y, n, [...tierra, '#c9a27a']);
    }

    moverCascotes(dt) {
        this.cascotes = this.cascotes.filter(c => {
            c.x += c.vx * dt;
            c.y += c.vy * dt;
            c.vy += 900 * dt;
            return (c.vida -= dt) > 0;
        });
    }

    cuadro(ctx, img, fila, i, x, y, ancla, espejo) {
        const C = Ututucu.CELDA, par = v => Math.round(v / 2) * 2;
        ctx.save();
        ctx.translate(par(x), par(y));
        if (espejo) ctx.scale(-1, 1);
        ctx.drawImage(img, i * C, fila * C, C, C, -C, -ancla * 2, C * 2, C * 2);
        ctx.restore();
    }

    dibujar(ctx) {
        if (!this.activo && !this.cascotes.length) return;
        const g = this.juego, img = g.assets.get('ututucu');
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, g.width, g.height);
        ctx.clip();
        ctx.imageSmoothingEnabled = false;
        this.cascotes.forEach(c => {
            const x = Math.round(c.x / 2) * 2, y = Math.round(c.y / 2) * 2;
            ctx.globalAlpha = Math.min(1, c.vida * 4);
            ctx.fillStyle = '#1e0e12';
            ctx.fillRect(x - 2, y - 2, c.lado + 4, c.lado + 4);
            ctx.fillStyle = c.color;
            ctx.fillRect(x, y, c.lado, c.lado);
            ctx.fillStyle = 'rgba(255, 226, 180, 0.35)';
            ctx.fillRect(x, y, c.lado, 2);
        });
        ctx.globalAlpha = 1;
        if (this.activo && img) this['ver_' + this.fase](ctx, img);   // delante de la tierra, que si no lo tapa
        ctx.restore();
    }

    // La boca de la cueva vacía, que crece (k de 0 a 1) desde el suelo
    boca(ctx, img, x, k, espejo) {
        const y = this.suelo(x) + 4;
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, this.juego.width, y);
        ctx.clip();
        this.cuadro(ctx, img, 0, 0, x, y + (1 - k) * 24, Ututucu.PIE, espejo);
        ctx.restore();
    }

    ver_asoma(ctx, img) {
        const t = this.t, espejo = this.dir > 0;
        if (t < 0.22) { this.boca(ctx, img, this.x, t / 0.22, espejo); return; }
        const i = t < 0.32 ? 1 : t < 0.42 ? 2 : t < 0.5 ? 3 : t < 0.6 ? 4 : t < 0.74 ? 5 : t < 0.82 ? 6 :
            Math.floor(t * 16) % 2 ? 7 : 5;
        const tirita = t > 0.82 ? (Math.floor(t * 30) % 2) * 2 : 0;
        this.cuadro(ctx, img, 0, i, this.x + tirita, this.suelo(this.x) + 4, Ututucu.PIE, espejo);
    }

    ver_corre(ctx, img) {
        const espejo = this.dir > 0, t = this.t;
        if (t < 0.35) this.boca(ctx, img, this.xIni, Math.min(1, (0.35 - t) / 0.2), espejo);
        const paso = t * 3.6, brinco = Math.abs(Math.sin(paso * Math.PI)) * 12;
        const salida = Math.sin(Math.min(1, t / 0.3) * Math.PI) * 26;     // sale de la cueva de un salto
        this.cuadro(ctx, img, 1, Math.floor(paso * 4) % 4, this.x, this.suelo(this.x) + 2 - Math.max(brinco, salida), Ututucu.PIE, espejo);
    }

    ver_salta(ctx, img) {
        const k = Math.min(1, this.t / Ututucu.SALTO), espejo = this.dir > 0;
        const y0 = this.suelo(this.xSalto) - 26, y1 = this.suelo(this.xCae) - 14;
        const alto = Math.min(230, y0 - 150);                              // sin pasar la zaranda
        const y = y0 + (y1 - y0) * k - 4 * alto * k * (1 - k);
        this.cuadro(ctx, img, 2, Math.floor(k * 15.99) % 12, this.x, y, Ututucu.CELDA / 2, espejo);
    }

    // De cabeza a la tierra: se ve hasta la línea del suelo
    ver_hunde(ctx, img) {
        const k = Math.min(1, this.t / 0.2), espejo = this.dir > 0, y = this.suelo(this.x);
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, this.juego.width, y);
        ctx.clip();
        this.cuadro(ctx, img, 2, 4, this.x, y - 14 + k * 66, Ututucu.CELDA / 2, espejo);
        ctx.restore();
        const h = Ututucu.HUNDE;
        this.boca(ctx, img, this.x, Math.min(1, this.t / 0.08, (h - this.t) / 0.15), espejo);
    }
}

// El cartel chico del ututucu, al pie del juego: entra corriendo, no detiene
// nada y no tapa ni la zaranda ni los bloques
class CartelUtutucu {
    static W = 232;
    static H = 52;
    static P = 3;
    static DURA = 2.3;

    constructor(juego) {
        this.juego = juego;
        this.resta = 0;
        const c = this.canvas = document.createElement('canvas');
        c.width = CartelUtutucu.W * CartelUtutucu.P;
        c.height = CartelUtutucu.H * CartelUtutucu.P;
        c.setAttribute('role', 'status');
        c.style.cssText = 'position:fixed;display:none;z-index:39;pointer-events:none;image-rendering:pixelated';
        document.body.appendChild(c);
        this.ctx = c.getContext('2d');
    }

    mostrar(texto) {
        const { W, H, P } = CartelUtutucu, { ctx } = this, rex = this.juego.rex;
        this.resta = CartelUtutucu.DURA;
        this.t = 0;
        this.canvas.setAttribute('aria-label', 'Ututucu. ' + texto);
        ctx.setTransform(P, 0, 0, P, 0, 0);
        ctx.imageSmoothingEnabled = false;
        ctx.fillStyle = '#2b1a10';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#e8b860';
        ctx.fillRect(0, 0, W, 2);
        ctx.fillRect(0, H - 2, W, 2);
        const letras = rex.letras('¡UTUTUCU!', 2, true);
        ctx.drawImage(letras, Math.round((W - letras.width) / 2), 5);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.textAlign = 'center';
        ctx.font = 'bold 27px Courier New';
        ctx.fillStyle = '#ffe2a8';
        ctx.fillText(texto, W * P / 2, 134);
    }

    cerrar() {
        this.resta = 0;
        this.canvas.style.display = 'none';
    }

    avanzar(dt) {
        if (this.resta <= 0) return;
        this.t += dt;
        this.resta -= dt;
        const s = this.canvas.style;
        if (this.resta <= 0) { this.cerrar(); return; }
        const r = this.juego.canvas.getBoundingClientRect(), { W, H } = CartelUtutucu;
        const ancho = Math.min(r.width * 0.92, 640, innerWidth * 0.94), alto = ancho * H / W;
        const entra = 1 - Math.pow(1 - Math.min(1, this.t / 0.25), 3), sale = Math.min(1, this.resta / 0.2);
        s.display = 'block';
        s.width = ancho + 'px';
        s.height = alto + 'px';
        s.left = r.left + (r.width - ancho) / 2 - (1 - entra) * r.width * 0.5 + 'px';
        s.top = r.bottom - alto - r.height * 0.03 + 'px';
        s.opacity = Math.min(entra, sale);
    }
}
