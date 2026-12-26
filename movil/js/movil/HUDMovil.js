// El HUD del celular y la tablet. En la compu los textos se dibujan sobre el
// juego, pero en una pantalla chica quedarían ilegibles: acá van en la barra
// de arriba y en capas de la página, con letra de tamaño real y botones
// grandes para el dedo. En el lienzo quedan solo los textos que saltan al
// juntar algo. La página se toca solo cuando algo cambió (ver poner).
class HUDMovil extends HUD {
    constructor(gameWidth, gameHeight, levelManager, game) {
        super(gameWidth, gameHeight, levelManager, game);
        const $ = id => document.getElementById(id);
        this.el = {
            plano: $('b-plano'), rumbo: $('b-rumbo'), titulo: $('i-titulo'), giro: $('i-giro'),
            nivel: $('b-nivel'), puntos: $('b-puntos'), record: $('b-record'), vidas: $('b-vidas'),
            letras: $('b-letras'), sonido: $('b-sonido'), capa: $('capa'),
            inicio: $('inicio'), sitio: $('i-sitio'), tarjetas: $('i-tarjetas'), excavar: $('i-excavar'),
        };
        this.visto = {};   // lo último que se puso en cada lugar
        this.tarjetasListas = false;
        this.plano = new PlanoRecinto();
        this.el.giro.addEventListener('click', () => this.game.verGiro());

        this.el.excavar.addEventListener('click', () => {
            GameMovil.pantallaCompleta();
            this.game.handleAction('toque', null);
        });
        this.el.sonido.addEventListener('click', () => {
            this.game.sound.init();
            this.game.sound.toggleMute();
        });
        this.el.capa.addEventListener('click', (e) => {
            const b = e.target.closest('button[data-accion]');
            if (b) this.accion(b.dataset.accion);
        });
    }

    // Botones de las capas: seguir después de la pausa, otra campaña o volver a la portada
    accion(a) {
        const g = this.game;
        if (a === 'giro') { g.verGiro(); return; }
        g.sound.init();
        if (a === 'seguir') {
            if (this.state === 'PAUSED') g.togglePause();
        } else if (a === 'otra') {
            g.resetGame();
            g.enterLevel();
        } else if (a === 'inicio') {
            g.sound.stopMusic();
            g.resetGame();
            this.state = 'START';
        }
    }

    // ── En el lienzo: los textos que saltan, más grandes que en la compu ──
    draw(ctx) {
        const angosto = this.canvasWidth <= this.gameWidth, k = angosto ? 1.5 : 1.25, W = this.gameWidth;
        ctx.save();
        ctx.textAlign = 'center';
        ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
        ctx.shadowBlur = 4;
        this.floatingTexts.forEach(ft => {
            let size = Math.round(ft.size * k);
            ctx.font = `bold ${size}px Courier New`;
            let ancho = ctx.measureText(ft.text).width;
            if (ancho > W - 24) {                       // que entre en el campo
                size = Math.floor(size * (W - 24) / ancho);
                ctx.font = `bold ${size}px Courier New`;
                ancho = ctx.measureText(ft.text).width;
            }
            const x = Math.max(12 + ancho / 2, Math.min(W - 12 - ancho / 2, ft.x));
            ctx.fillStyle = ft.color;
            ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
            ctx.fillText(ft.text, x, ft.y);
        });
        ctx.restore();
        this.pintarPagina();
    }

    // ── En la página ──
    pintarPagina() {
        const g = this.game, enInicio = this.state === 'START';
        if (this.visto.inicio !== enInicio) {
            this.el.inicio.hidden = !enInicio;
            this.visto.inicio = enInicio;
        }
        if (enInicio) this.pintarInicio();
        else this.pintarPlano();

        const lvl = this.levelManager.getCurrentLevel(), ciclo = this.levelManager.currentCycle;
        this.poner('nivel', `${lvl.id}. ${lvl.name}` + (ciclo > 1 ? ` · camp. ${ciclo}` : ''));
        this.poner('puntos', 'Puntos ' + this.formatScore(this.score));
        this.poner('record', 'Récord ' + this.formatScore(this.highScore));
        this.poner('vidas', g.modoRex ? '♥ ∞ REX' : '♥ ' + this.lives);
        this.poner('sonido', g.sound && g.sound.muted ? '🔇' : '🔊');
        this.ponerHTML('letras', this.letrasHTML());

        const capa = this.capa();
        this.ponerHTML('capa', capa.html);
        this.el.capa.hidden = !capa.html;
        this.el.capa.className = capa.liviana ? 'liviana' : '';
    }

    pintarPlano() {
        const g = this.game, vista = g.vistaActual, i = vista.cara;
        const rumbo = Recinto.RUMBOS[i], avance = g.giro ? g.giro.origen + 1 : g.lado;
        this.poner('rumbo', 'Pared ' + rumbo);
        const estado = [vista.cam.angulo, i, avance].join('/');
        if (this.visto.plano === estado) return;
        this.visto.plano = estado;
        const c = this.el.plano, ctx = c.getContext('2d');
        ctx.clearRect(0, 0, c.width, c.height);
        this.plano.dibujar(ctx, c.width / 2, c.height / 2, vista, avance);
        c.setAttribute('aria-label', 'Pared ' + rumbo + ', ' + avance + ' de 4 paredes terminadas');
    }

    poner(clave, texto) {
        if (this.visto[clave] === texto) return;
        this.el[clave].textContent = texto;
        this.visto[clave] = texto;
    }

    ponerHTML(clave, html) {
        if (this.visto[clave] === html) return;
        this.el[clave].innerHTML = html;
        this.visto[clave] = html;
    }

    // Las palabras del sitio (la que está en juego, más marcada) y el secreto dorado
    letrasHTML() {
        const g = this.game, activa = g.activeWord();
        const palabras = Object.keys(g.wordsDef).map(w =>
            `<span class="palabra${w === activa ? ' activa' : ''}">` +
            [...w].map((ch, i) => `<i${g.wordProgress[w][i] ? ' class="ok"' : ''}>${ch}</i>`).join('') + '</span>');
        const secreto = '<span class="secreto">' +
            [...this.sitio.secreto].map((ch, i) => `<i${g.secretoProgress[i] ? ' class="ok"' : ''}>${ch}</i>`).join('') + '</span>';
        return palabras.join('') + secreto;
    }

    // Lo que va sobre el juego en cada momento ({ html, liviana })
    capa() {
        const dato = t => t ? `<div class="dato"><i class="busto"></i><b>¿Sabías qué?</b>${HUDMovil.texto(t)}</div>` : '';
        switch (this.state) {
            case 'START_LEVEL': {
                const lvl = this.levelManager.getCurrentLevel(), i = this.game.lado;
                return { html: `<p class="rumbo">Estrato ${lvl.estrato} · Pared ${Recinto.RUMBOS[i]}</p>` +
                    `<h2>${lvl.name}</h2>` +
                    (this.levelNote ? `<p class="nota">${HUDMovil.texto(this.levelNote)}</p>` : '') +
                    (i === 0 ? dato(this.levelTrivia) : '') +
                    '<p class="pista">Tocá para lanzar el cucharín</p>' +
                    '<button type="button" data-accion="giro">Ver giro</button>' };
            }
            case 'PAUSED':
                return { html: '<h2>Pausa</h2>' + dato(this.currentTrivia) +
                    '<div class="botonera"><button type="button" class="principal" data-accion="seguir">▶ Seguir</button>' +
                    '<button type="button" data-accion="inicio">Salir al inicio</button></div>' };
            case 'TRANSITION': {
                const g = this.game, giro = g.giro, n = g.excavation.estrato;
                const fin = giro.baja && giro.tiempo > 2.25;
                const aviso = g.demo ? 'Vista previa · Tocá para volver' :
                    giro.baja ? 'Estrato ' + n + ' completo' : 'Pared ' + (giro.origen + 1) + ' de 4 completa';
                const texto = fin ? (giro.ultimo ? this.sitio.fin + ' · Campaña completa' : 'Descenso al estrato ' + (n + 1)) :
                    Recinto.RUMBOS[giro.origen] + ' → ' + Recinto.RUMBOS[giro.destino];
                return { liviana: true, html: `<div class="giro"><p>${aviso}</p><strong>${texto}</strong></div>` };
            }
            case 'GAMEOVER':
                return { html: '<h2 class="rojo">Excavación fallida</h2>' + this.resumenHTML() +
                    '<div class="botonera"><button type="button" class="principal" data-accion="otra">Otra campaña</button>' +
                    '<button type="button" data-accion="inicio">Volver al inicio</button></div>' };
        }
        return { html: '' };
    }

    resumenHTML() {
        const g = this.game, lvl = this.levelManager.getCurrentLevel(), ciclo = this.levelManager.currentCycle;
        const nuevo = Math.floor(this.highScore) > Math.floor(this.runStartHighScore);
        const finds = g.stats.finds;
        return '<div class="resumen">' +
            `<div class="total">Puntaje final: ${this.formatScore(this.score)}</div>` +
            `<div>Récord: ${this.formatScore(this.highScore)}${nuevo ? ' <span class="nuevo">¡nuevo récord!</span>' : g.conClave ? ' (con claves no suma)' : ''}</div>` +
            `<div>Estrato ${lvl.id} · ${lvl.name} · Pared ${Recinto.RUMBOS[g.lado]}${ciclo > 1 ? ` (campaña ${ciclo})` : ''}</div>` +
            `<div>Palabras: ${g.stats.words} · Secretos ${this.sitio.secreto}: ${g.stats.secretos}</div>` +
            '<div>' + this.sitio.hallazgos.map(([t, nombre]) => `${finds[t] || 0} ${nombre}`).join(' · ') + '</div>' +
            '</div>';
    }

    // ── La portada: una tarjeta por sitio, con el perfil de su recinto en chico ──
    pintarInicio() {
        if (!this.tarjetasListas) this.armarTarjetas();
        this.poner('sitio', this.sitio.nombre);
        const clave = this.sitio.id + ':' + Sitios.orden.map(id => this.recordDe(Sitios[id])).join(',');
        if (this.visto.tarjetas === clave) return;
        this.visto.tarjetas = clave;
        this.el.tarjetas.querySelectorAll('.tarjeta').forEach(b => {
            const s = Sitios[b.dataset.sitio];
            b.classList.toggle('elegida', s === this.sitio);
            b.setAttribute('aria-pressed', s === this.sitio ? 'true' : 'false');
            b.querySelector('.t-record').textContent = 'Récord: ' + this.formatScore(this.recordDe(s));
        });
    }

    armarTarjetas() {
        this.tarjetasListas = true;
        Sitios.orden.forEach(id => {
            const s = Sitios[id], b = document.createElement('button');
            b.type = 'button';
            b.className = 'tarjeta';
            b.dataset.sitio = id;
            b.innerHTML = '<canvas width="222" height="408"></canvas><span class="t-texto">' +
                `<span class="t-nombre">${s.lineas.join('<br>')}</span>` +
                `<span class="t-detalle">${s.detalle.join('<br>')}</span><span class="t-record"></span></span>`;
            // el perfil completo del recinto, de la superficie a la base
            const m = this.game.miniatura(s), c = b.querySelector('canvas'), ctx = c.getContext('2d'), est = m.estratos;
            const top = Math.max(0, est[0] - 14), bottom = Math.min(m.canvas.height, est[est.length - 1] + 40);
            const k = c.height / (bottom - top);
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(m.canvas, 0, top, c.width / k, bottom - top, 0, 0, c.width, c.height);
            b.addEventListener('click', () => {
                this.game.sound.init();
                this.game.elegirSitio(s);
            });
            this.el.tarjetas.appendChild(b);
        });
    }

    // Texto común como HTML (los datos curiosos traen saltos de línea pensados para la compu)
    static texto(t) {
        return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\n/g, ' ');
    }
}
