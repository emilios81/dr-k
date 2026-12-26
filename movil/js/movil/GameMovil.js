// El juego en el celular y la tablet: la misma excavación que en la compu
// (GameRecinto), con el control con el dedo (InputMovil), el HUD en la página
// (HUDMovil) y la pantalla repartida en tres franjas: barra arriba, juego en
// el medio y zona para el pulgar abajo.
//
// En el celular parado no entra la columna del perfil al costado (el juego
// quedaría chiquito): el lienzo es solo el campo y la estratigrafía completa
// va en una tira angosta sobre el muro derecho, que no es zona de juego. En
// la tablet sí entra, como en la compu.
class GameMovil extends GameRecinto {
    static ANGOSTO = 0.62;     // con la zona más angosta que esto (ancho / alto) no entra la columna
    static PAD_CELULAR = 150;  // alto mínimo de la zona del pulgar (px de pantalla)
    static PAD_TABLET = 110;
    static TIRA_W = 24;        // deja libre el jalón de la esquina derecha

    crearInput(canvas) {
        return new InputMovil(canvas);
    }

    crearHUD() {
        return new HUDMovil(this.width, this.height, this.levelManager, this);
    }

    constructor(canvas) {
        super(canvas);
        this.input.zaranda = this.player;
        this.teclado = new TecladoMovil(this);
        this.estadoVisto = null;
        this.vidasVistas = this.hud.lives;
        this.bloqueo = null;   // para que la pantalla no se apague mientras se juega
        document.addEventListener('visibilitychange', () => this.mantenerPantalla());
    }

    // Cómo repartir la pantalla: si entra la columna del perfil, el alto lógico
    // del lienzo (como en la compu, entre 720 y 1080) y su tamaño en la pantalla
    static medidas() {
        const zona = document.getElementById('zona');
        const vw = zona.clientWidth, vh = zona.clientHeight;
        const apaisada = vw > vh && vw >= 600;
        const angosto = vw < 600 || vw / vh < GameMovil.ANGOSTO;
        const pad = apaisada ? 0 : (angosto ? Math.min(GameMovil.PAD_CELULAR, vh * 0.22) : GameMovil.PAD_TABLET);
        const W = angosto ? Game.FIELD_W : Game.CANVAS_W, libre = Math.max(200, vh - pad);
        const H = Math.max(720, Math.min(1080, Math.round(W * libre / vw / 8) * 8));
        const k = Math.min(vw / W, libre / H);
        return { W, H, ancho: Math.floor(W * k), alto: Math.floor(H * k), sobra: vh - Math.floor(H * k) };
    }

    fitContainer() {
        const m = GameMovil.medidas(), cont = this.canvas.parentElement;
        cont.style.width = m.ancho + 'px';
        cont.style.height = m.alto + 'px';
        document.getElementById('pad').classList.toggle('chico', m.sobra < 70);
    }

    // La pantalla cambió (se giró la tablet, apareció la barra del navegador...)
    resize() {
        const m = GameMovil.medidas();
        if (m.W !== this.canvasWidth) {
            this.canvas.width = m.W;   // con o sin la columna del perfil
            this.canvasWidth = this.hud.canvasWidth = m.W;
        }
        if (this.giro) this.pendingHeight = m.H === this.height ? null : m.H;
        else if (m.H !== this.height) this.applyHeight(m.H);
        this.fitContainer();
    }

    // El menú y los controles deben estar disponibles aunque la imagen
    // tarde o falle. La ilustración se suma en cuanto esté lista.
    start() {
        this.assetsLoaded = true;
        this.draw();
        this.lastTime = performance.now();
        requestAnimationFrame((ts) => this.loop(ts));
        this.assets.loadAll().then(() => {
            this.portada = null;
        });
    }

    drawPortada() {
        if (this.portada) return;
        this.portada = new PortadaNOA(this.assets.get('portada_noa'));
        const c = this.hud.el.titulo;
        this.portada.dibujar(c.getContext('2d'), c.width, c.height, c.height);
    }

    drawPanel(ctx) {
        if (this.canvasWidth <= this.width) {
            if (!this.giro) this.drawTira(ctx);
            return;
        }
        // La tablet mantiene el perfil completo y acompaña el cambio de cara.
        const vista = this.vistaActual, ex = this.paredes[vista.cara];
        const n = ex.estrato + (vista.bajar > 0.5 ? 1 : 0);
        ctx.save();
        ctx.fillStyle = '#19130f';
        ctx.fillRect(this.width, 0, Game.PANEL_W, this.height);
        ctx.fillStyle = '#ffcc99';
        ctx.font = 'bold 18px Courier New';
        ctx.textAlign = 'center';
        ctx.fillText(n > ex.ult ? this.sitio.fin : 'ESTRATO ' + n + ' / ' + ex.ult, 810, 34);
        ex.drawColumn(ctx, this.width + 12, 56, Game.PANEL_W - 24, this.height - 72, n);
        ctx.restore();
    }

    // Tira del perfil sobre el muro derecho: una franja del medio del recinto,
    // de la superficie a la base, con el estrato en juego recuadrado
    drawTira(ctx) {
        const ex = this.excavation, L = ex.L, w = GameMovil.TIRA_W;
        const x = this.width - w - 4, y = 10, h = this.height - 20;
        const top = Math.max(0, Math.floor(Math.min(...L[0])) - 6);
        const bottom = Math.min(ex.H, Math.ceil(ex.meanOf(ex.ult)) + 40);
        const s = h / (bottom - top), cropW = w / s;
        const e = this.levelManager.getCurrentLevel().estrato;
        const a = y + (ex.meanOf(e - 1) - top) * s, b = y + (ex.meanOf(e) - top) * s;
        ctx.save();
        ctx.fillStyle = 'rgba(10, 7, 5, 0.85)';
        ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(ex.canvas, (ex.W - cropW) / 2, top, cropW, bottom - top, x, y, w, h);
        ctx.fillStyle = 'rgba(10, 7, 5, 0.45)';            // lo que no está en juego, más apagado
        ctx.fillRect(x, y, w, a - y);
        ctx.fillRect(x, b, w, y + h - b);
        ctx.strokeStyle = '#ffcc99';
        ctx.lineWidth = 3;
        ctx.strokeRect(x - 1.5, a, w + 3, b - a);
        ctx.restore();
    }

    // Con el teclado abierto un botón no puede seguir de largo al juego
    handleAction(source, donde) {
        if (this.teclado.abierto) return;
        super.handleAction(source, donde);
    }

    togglePause() {
        this.teclado.cerrar();
        super.togglePause();
    }

    temblar(fuerza) {
        super.temblar(fuerza);
        if (fuerza >= 0.8) GameMovil.vibrar(14);
    }

    update(dt) {
        if (this.teclado.abierto) return;   // el juego espera mientras se escribe
        super.update(dt);
        const vidas = this.hud.lives;
        if (vidas < this.vidasVistas) GameMovil.vibrar([45, 35, 70]);   // se perdió el cucharín
        else if (vidas > this.vidasVistas) GameMovil.vibrar([20, 40, 20]);
        this.vidasVistas = vidas;
        if (this.hud.state !== this.estadoVisto) {
            this.estadoVisto = this.hud.state;
            this.mantenerPantalla();
        }
    }

    catchPowerup(d) {
        super.catchPowerup(d);
        GameMovil.vibrar(18);
    }

    // Mientras se juega, la pantalla no se apaga sola
    async mantenerPantalla() {
        const jugando = !document.hidden && ['PLAYING', 'START_LEVEL', 'TRANSITION'].includes(this.hud.state);
        try {
            if (jugando && !this.bloqueo && navigator.wakeLock) {
                this.bloqueo = await navigator.wakeLock.request('screen');
                this.bloqueo.addEventListener('release', () => { this.bloqueo = null; });
            } else if (!jugando && this.bloqueo) {
                await this.bloqueo.release();
                this.bloqueo = null;
            }
        } catch (e) { /* sin permiso: la pantalla se apaga como siempre */ }
    }

    static vibrar(patron) {
        try { if (navigator.vibrate) navigator.vibrate(patron); } catch (e) { /* sin vibración */ }
    }

    // Al empezar, pantalla completa en celulares y tablets (si el navegador
    // deja; instalada como app ya lo está) y, en el celular, siempre parado
    static pantallaCompleta() {
        const instalada = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
        if (instalada || !matchMedia('(pointer: coarse)').matches || document.fullscreenElement) return;
        const el = document.documentElement;
        if (!el.requestFullscreen) return;
        el.requestFullscreen({ navigationUI: 'hide' }).then(() => {
            if (Math.min(screen.width, screen.height) < 600 && screen.orientation && screen.orientation.lock) {
                screen.orientation.lock('portrait').catch(() => {});
            }
        }).catch(() => {});
    }
}
