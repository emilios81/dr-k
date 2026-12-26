// Común a escritorio, celular y tablet. Dentro del mismo estrato se cambia
// de pared sin tocar el nivel, las vidas, las letras ni el inventario.
class GameRecinto extends Game {
    static GIRO = 2.85;
    static DESCENSO = 4.25;
    static suavizar(t) {
        t = Math.max(0, Math.min(1, t));
        return t * t * (3 - 2 * t);
    }

    constructor(canvas) {
        super(canvas);
        this.assets.manifest = ['portada_noa', 'arqueologo', 'arqueologo_caras', 'ututucu'];
        this.arqueologo = new Arqueologo();
        this.rex = new ModoRex(this);
        this.ututucu = new Ututucu(this);
        this.input.onClave(ModoRex.CLAVE, () => this.alternarRex());
        this.input.onClave(Ututucu.CLAVE, () => this.ututucu.pedir());
        window.addEventListener('keydown', e => {
            if (e.code === 'KeyV' && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey) {
                if (this.demo) this.salirDemo();
                else this.verGiro();
            }
        });
    }

    generarRecinto() {
        const seed = Game.newSeed(), cotas = [];
        this.paredes = Array.from({length: 4}, (_, i) => {
            const e = new Excavation(this.width, this.height);
            e.generate(seed + 7919 * i, this.sitio.perfil, L => Recinto.unir(L, cotas), i);
            return e;
        });
        this.recinto = new Recinto(this.paredes, this.sitio);
        this.excavation = this.paredes[0];
        this.giro = null;
        this.demo = null;
        this.mostradas = {};          // cuándo mostró el arqueólogo cada tipo de pieza en esta campaña
    }

    initLevel() {
        const nivel = this.levelManager.getCurrentLevel();
        // Cada pared ocupa todo el ancho. Menos filas por cara evita
        // cuadruplicar la duración de los dos sitios.
        const config = { ...nivel, rows: Math.max(2, Math.ceil(nivel.rows / 2)) };
        for (const e of this.paredes) {
            e.gameHeight = this.height;
            e.loadStratum(nivel.estrato, config);
        }
        // el piso de abajo se pinta ahora, para que la bajada no se trabe
        this.recinto.planta(nivel.estrato);
        this.recinto.planta(nivel.estrato + 1);
        this.hallados = {};           // lo que se junta en este estrato: tipo → puntos
        this.activarPared(0);
    }

    activarPared(i) {
        this.lado = i;
        this.excavation = this.paredes[i];
        this.player.setSoil(this.excavation.soilColor());
        this.sinRomper = 0;
        this.input.pointerX = null;
        this.input.dy = 0;
        this.planEstrato();
    }

    // Una oportunidad de carbón por estrato, no cuatro. Se reparten los
    // premios de letras entre las paredes y siempre hay una herramienta.
    planEstrato() {
        if (this.lado === 0) this.caraVida = Math.random() < Game.LIFE_CHANCE ? Math.floor(Math.random() * 4) : -1;
        const tipos = ['letra', Math.random() < 0.65 ? 'pw_multi' : 'pw_triple'];
        if (this.lado % 2 === 0) tipos.push('pw_zaranda');
        else tipos.push('oro');
        if (this.lado === this.caraVida) tipos.push('pw_vida');
        if (this.lado === 0 || this.lado === 3) tipos.push('letra');
        for (let i = tipos.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [tipos[i], tipos[j]] = [tipos[j], tipos[i]];
        }
        this.plan = tipos.map((tipo, i) => ({ tipo, en: 0.04 + (i + 0.5) * 0.82 / tipos.length }));
    }

    catchDrop(d) {
        if (d.good && Drop.HALLAZGOS[d.type]) this.hallados[d.type] = d.value;
        super.catchDrop(d);
    }

    // Lo que muestra el arqueólogo al bajar: de lo que se juntó en el estrato,
    // lo que hace más que no muestra en la campaña y, si empatan, lo más
    // valioso. Si no se juntó nada, null. En «Ver giro» todavía no hay
    // hallazgos: muestra algo de lo que puede salir en ese estrato.
    piezaHallada() {
        if (this.demo) return this.levelManager.getCurrentLevel().loots[0];
        const cuando = t => this.mostradas[t] || 0;
        const [tipo] = Object.keys(this.hallados).sort((a, b) => cuando(a) - cuando(b) || this.hallados[b] - this.hallados[a]);
        if (!tipo) return null;
        this.mostradas[tipo] = this.excavation.estrato;
        return tipo;
    }

    // iddqd: prende o apaga el MODO REX (ver ModoRex.js). Queda puesto hasta
    // que se escribe otra vez. Si se usó jugando, la campaña no suma récord.
    alternarRex() {
        this.modoRex = !this.modoRex;
        const jugando = !['START', 'GAMEOVER'].includes(this.hud.state);
        this.conClave = this.modoRex || (jugando && this.conClave);
        this.rex.mostrar(this.modoRex);
        this.sound.init();
        this.sound.rex(this.modoRex);
    }

    handleAction(source, donde) {
        if (this.rex.visible) {
            this.rex.cerrar();
            if (this.hud.state === 'PLAYING') return;   // en pleno juego, solo saca el cartel
        }
        if (this.demo) { this.salirDemo(); return; }
        super.handleAction(source, donde);
    }

    verGiro() {
        if (!this.assetsLoaded || !['START', 'START_LEVEL'].includes(this.hud.state)) return;
        this.demo = { estado: this.hud.state };
        this.empezarGiro(this.lado);
    }

    salirDemo() {
        this.hud.state = this.demo.estado;
        this.giro = this.demo = null;
        this.input.pointerX = null;
        this.input.dy = 0;
        this.ajustarAltura();
    }

    togglePause() {
        if (this.demo) this.salirDemo();
        else super.togglePause();
    }

    iniciarTransicion() {
        if (this.ututucu.activo) return;   // si sacó la última fila, que termine su salto
        this.drops = [];
        this.player.hitTimer = 0;
        this.herramientas = this.enJuego();
        this.balls.forEach(b => b.active = false);
        this.hud.update(0); // incluye el último bloque en el récord
        this.hud.floatingTexts.length = 0;
        if (this.sound) this.sound.stopMusic();
        this.empezarGiro(this.lado);
    }

    // Las herramientas que siguen en la pared de al lado: las que estaban en
    // juego, a lo sumo una de cada una. El cucharín va siempre primero. Al
    // bajar de estrato se arranca de nuevo con el cucharín solo.
    enJuego() {
        const activas = this.balls.filter(b => b.active).map(b => b.tool);
        const extras = ['espatula', 'brocha'].filter(h => activas.includes(h));
        return ['cucharin', ...extras.slice(0, Math.max(0, activas.length - 1))];
    }

    // Cuelgan de la zaranda una al lado de la otra y salen todas juntas
    colgar(herramientas) {
        const lugares = [[0], [-25, 25], [0, -50, 50]][herramientas.length - 1];
        this.balls = herramientas.map((h, i) => {
            const b = this.newBall(h);
            b.colgada = lugares[i];
            b.reset();
            return b;
        });
    }

    empezarGiro(i) {
        const baja = i === 3;
        const ultimo = baja && this.levelManager.isLastLevel();
        this.hud.state = 'TRANSITION';
        this.giro = {
            origen: i, destino: (i + 1) % 4, tiempo: 0, baja, ultimo,
            pieza: baja ? this.piezaHallada() : null,
            duracion: baja ? GameRecinto.DESCENSO : GameRecinto.GIRO,
        };
        this.recinto.prepararGiro(i, this.excavation.estrato, baja);
        if (!this.demo && this.sound) {
            if (baja) this.sound.victory();
            else this.sound.playTone(554, 'triangle', 0.32, 0.6, 830);
            this.sonidoTierra();
        }
    }

    // Grava y roce de tierra, en el mismo canal que el resto del juego.
    sonidoTierra() {
        const audio = this.sound.ctx;
        if (!audio) return;
        const largo = this.giro.duracion - 0.35;
        const buffer = audio.createBuffer(1, Math.floor(largo * audio.sampleRate), audio.sampleRate);
        const datos = buffer.getChannelData(0);
        let bajo = 0;
        for (let i = 0; i < datos.length; i++) {
            const t = i / datos.length;
            bajo = 0.93 * bajo + 0.07 * (Math.random() * 2 - 1);
            datos[i] = bajo * Math.sin(Math.PI * t) * (0.85 + 0.19 * Math.sin(47 * t));
        }
        const fuente = audio.createBufferSource();
        fuente.buffer = buffer;
        fuente.connect(this.sound.masterGain);
        fuente.start();
    }

    update(dt) {
        if (this.rex.avanzar(dt)) return;   // el juego espera mientras se ve el cartel
        this.temblor = Math.max(0, (this.temblor || 0) - 4 * dt);
        this.ututucu.avanzar(dt);
        if (!this.giro) { super.update(dt); return; }
        this.particles.update(dt);
        const g = this.giro;
        g.tiempo += dt;
        if (g.tiempo < g.duracion) return;
        if (this.demo) {
            if (g.baja) this.salirDemo();
            else this.empezarGiro(g.destino);
            return;
        }
        this.giro = null;
        this.particles.particles.length = 0;
        this.ajustarAltura();
        if (g.baja) {
            this.startNextLevel();
            return;
        }
        this.activarPared(g.destino);
        this.player.y = Player.yFor(this.height);
        this.player.x = (this.width - this.player.width) / 2;
        this.colgar(this.herramientas);
        this.hud.brushFinish = false;
        this.hud.levelNote = null;
        this.hud.state = 'START_LEVEL';
    }

    // Saca un bloque de una, por duro que sea, con todo lo que tenga adentro
    sacarBloque(b) {
        while (!this.excavation.damage(b)) { /* hasta retirarlo */ }
        this.bloqueSacado(b, this.levelManager.getCurrentLevel());
    }

    // Sacude la pantalla (fuerza de 0 a 1); se calma sola
    temblar(fuerza) {
        this.temblor = Math.max(this.temblor || 0, fuerza);
    }

    ajustarAltura() {
        if (!this.pendingHeight) return;
        const alto = this.pendingHeight;
        this.pendingHeight = null;
        this.applyHeight(alto);
    }

    applyHeight(h) {
        super.applyHeight(h);
        for (const e of this.paredes) if (e !== this.excavation) e.relayout(h);
    }

    // Tres movimientos superpuestos: retirarse, girar alrededor del eje
    // vertical y acercarse. Sólo el cuarto recorrido descubre otra capa.
    vista() {
        const g = this.giro, t = g ? g.tiempo : 0, suave = GameRecinto.suavizar;
        const i = g ? g.origen : this.lado, e = this.paredes[i];
        const n = e.estrato;
        const fase = suave((t - 0.24) / 2.26);
        const retiro = g ? suave(t / 1.14) * suave((g.duracion - t - 0.08) / 1.16) : 0;
        const bajar = g && g.baja ? suave((t - 2.28) / 1.58) : 0;
        const siguiente = this.paredes[(i + 1) % 4];
        const destino = g && g.baja ? siguiente.cameraFor(n + 1) : siguiente.camY;
        const camY = e.camY + fase * (siguiente.camY - e.camY) + bajar * (destino - siguiente.camY);
        const norte = this.paredes[0], fondo = norte.meanOf(n) * 2;
        const otro = n < norte.ult ? norte.meanOf(n + 1) * 2 : fondo + 155;
        const base = fondo + (otro - fondo) * bajar;
        const cam = new CamaraRecinto((i + fase) * Math.PI / 2, retiro, this.height, base, camY, g && g.baja ? 1 : 0);
        const pisos = this.recinto.pisos;
        const piso = pisos[n] + ((pisos[n + 1] ?? otro + 26) - pisos[n]) * bajar;
        return { cam, piso, n, fase, bajar, cara: fase < 0.5 ? i : (i + 1) % 4 };
    }

    drawCampo(ctx) {
        this.vistaActual = this.vista();
        const { cam, piso, n, bajar } = this.vistaActual;
        this.recinto.dibujar(ctx, cam, this.height, piso, this.demo ? this.giro.origen + 1 : 0, n, bajar);
        if (this.giro) {
            if (this.giro.baja) {
                this.arqueologo.dibujar(ctx, this.assets.get('arqueologo'), cam, this.height, piso, this.giro.tiempo, this.giro.ultimo, this.giro.pieza);
            }
            ctx.save();
            ctx.beginPath();
            ctx.rect(0, 0, this.width, this.height);
            ctx.clip();
            this.recinto.escombros(ctx, cam, this.giro.tiempo, piso, this.giro.duracion);
            ctx.restore();
        }
    }

    drawZaranda(ctx) {
        if (!this.giro) {
            this.ututucu.dibujar(ctx);
            super.drawZaranda(ctx);
            return;
        }
        if (this.demo) return;
        const s = GameRecinto.suavizar(this.giro.tiempo / 0.35);
        if (s < 1) {
            ctx.save();
            ctx.translate(0, -s * (this.player.y + 40));
            super.drawZaranda(ctx);
            ctx.restore();
        }
    }
}
