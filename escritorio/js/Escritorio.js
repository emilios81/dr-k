// El escritorio dibuja los botones y el panel dentro del mismo lienzo.
class GameEscritorio extends GameRecinto {
    crearHUD() {
        return new HUDRecinto(this.width, this.height, this.levelManager, this);
    }

    handleAction(source, donde) {
        const b = this.hud.botonVista();
        if (b && donde && donde.x >= b.x && donde.x <= b.x + b.w && donde.y >= b.y && donde.y <= b.y + b.h) {
            this.verGiro();
            return;
        }
        super.handleAction(source, donde);
    }

    drawPortada() {
        if (!this.portada) {
            // sin la imagen de portada no hay inicio: se vuelve a cargar (ver index.html)
            if (!this.assets.has('portada_noa')) { window.cargaFallida(); return; }
            this.portada = new PortadaNOA(this.assets.get('portada_noa'));
            window.cargaLista();
        }
        this.hud.tituloAlto = this.portada.dibujar(this.ctx, this.canvasWidth, this.height);
    }

    drawPanel(ctx) {
        this.hud.panel(ctx, this.vistaActual);
    }
}

class HUDRecinto extends HUD {
    botonVista() {
        if (this.state === 'START') return { x: 732, y: 21, w: 151, h: 38 };
        if (this.state === 'START_LEVEL') return { x: 733, y: this.gameHeight - 50, w: 154, h: 36 };
        return null;
    }

    texto(ctx, texto, x, y, tam, color, negrita = false) {
        ctx.font = (negrita ? 'bold ' : '') + tam + 'px Courier New';
        ctx.fillStyle = color;
        ctx.fillText(texto, x, y);
    }

    draw(ctx) {
        // al abrirse un cartel, el arqueólogo empieza a hablar
        if (this.state !== this.estadoVisto) {
            this.estadoVisto = this.state;
            this.cartelDesde = performance.now();
        }
        if (this.state === 'TRANSITION') {
            this.rotulo(ctx);
            return;
        }
        super.draw(ctx);
        const b = this.botonVista();
        if (b) {
            ctx.save();
            ctx.fillStyle = '#382718';
            ctx.fillRect(b.x, b.y, b.w, b.h);
            ctx.strokeStyle = '#c49558';
            ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);
            ctx.textAlign = 'center';
            this.texto(ctx, 'Ver giro [V]', b.x + b.w / 2, b.y + 24, 16, '#ffcf87', true);
            ctx.restore();
        }
    }

    // En las paredes 2–4 se continúa con un solo toque sin repetir la
    // misma ficha de información arqueológica a cada vuelta.
    drawOverlay(ctx, titulo, sub, color, alpha) {
        if (this.state !== 'START_LEVEL') {
            super.drawOverlay(ctx, titulo, sub, color, alpha);
            return;
        }
        const i = this.game.lado;
        ctx.save();
        ctx.textAlign = 'center';
        const y = Math.round(this.gameHeight / 2) - 93;
        ctx.fillStyle = 'rgba(21,15,10,0.89)';
        ctx.fillRect(66, y, 588, 130);
        ctx.fillStyle = '#d0a061';
        ctx.fillRect(66, y, 588, 2);
        this.texto(ctx, 'ESTRATO ' + this.levelManager.getCurrentLevel().id + '   /   PARED ' + Recinto.RUMBOS[i].toUpperCase(), 360, y + 32, 16, '#e7b46d', true);
        this.texto(ctx, titulo, 360, y + 70, 28, '#fff0d4', true);
        this.texto(ctx, 'Espacio o clic para lanzar el cucharín', 360, y + 105, 17, '#d9cbb9');
        ctx.restore();
    }

    drawTriviaBox(ctx, texto) {
        if (this.state === 'START_LEVEL' && this.game.lado > 0) return;
        if (this.state === 'START_LEVEL') {
            ctx.save();
            ctx.translate(0, (this.gameHeight - 720) / 2);
            this.cartelDato(ctx, texto);
            ctx.restore();
        } else this.cartelDato(ctx, texto);
    }

    // El dato curioso, contado por el arqueólogo desde su recuadro
    cartelDato(ctx, texto) {
        const caras = this.game.assets.get('arqueologo_caras');
        if (!caras) { super.drawTriviaBox(ctx, texto); return; }
        const x = 40, y = 450, w = this.gameWidth - 80, h = 110, lado = 146, escala = 3;
        const { w: cw, h: ch } = Arqueologo.CARA;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = '#7d9c9a';
        ctx.fillRect(x, y, lado, h);
        ctx.fillStyle = '#90ada6';
        ctx.fillRect(x, y + 48, lado, h - 48);
        Arqueologo.dibujarCara(ctx, caras, x + (lado - cw * escala) / 2, y + h - ch * escala,
            (performance.now() - this.cartelDesde) / 1000, escala);
        ctx.strokeStyle = '#e29578';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, w, h);
        ctx.fillStyle = '#e29578';
        ctx.fillRect(x + lado, y, 2, h);

        // El renglón se corta según el lugar que deja el recuadro
        const cx = x + lado + (w - lado) / 2, max = w - lado - 28;
        ctx.textAlign = 'center';
        ctx.font = '16px Courier New';
        const renglones = [''];
        for (const palabra of texto.split(/\s+/)) {
            const n = renglones.length - 1, prueba = renglones[n] ? renglones[n] + ' ' + palabra : palabra;
            if (renglones[n] && ctx.measureText(prueba).width > max) renglones.push(palabra);
            else renglones[n] = prueba;
        }
        const y0 = y + (renglones.length > 2 ? 26 : 32);
        this.texto(ctx, '¿SABÍAS QUÉ?', cx, y0, 18, '#f1c40f', true);
        renglones.forEach((r, i) => this.texto(ctx, r, cx, y0 + 27 + i * 21, 16, '#ecf0f1'));
    }

    drawGameOverSummary(ctx) {
        super.drawGameOverSummary(ctx);
        this.texto(ctx, 'Pared ' + Recinto.RUMBOS[this.game.lado] + '  ·  ' + this.game.lado + ' de 4 paredes terminadas', 360, 605, 15, '#f0c48c');
    }

    rotulo(ctx) {
        const g = this.game, giro = g.giro, nombres = Recinto.RUMBOS;
        const n = this.levelManager.getCurrentLevel().estrato;
        const t = giro.tiempo;
        ctx.save();
        ctx.fillStyle = 'rgba(21,15,10,0.91)';
        ctx.fillRect(0, 0, 720, 88);
        ctx.textAlign = 'center';
        const fin = giro.baja && t > 2.25;
        const info = g.demo ? 'VISTA PREVIA   /   CLIC O ESC PARA VOLVER' :
            (giro.baja ? 'ESTRATO ' + n + ' COMPLETO' : 'ESTRATO ' + n + '   /   PARED ' + (giro.origen + 1) + ' DE 4 COMPLETA');
        this.texto(ctx, info, 360, 28, 15, '#efbb76', true);
        const texto = fin ? (giro.ultimo ? this.sitio.fin + '  ·  CAMPAÑA COMPLETA' : 'Descenso al estrato ' + (n + 1)) :
            nombres[giro.origen] + '  →  ' + nombres[giro.destino];
        this.texto(ctx, texto, 360, 63, 25, '#ffefd6', true);
        ctx.fillStyle = '#d4914f';
        ctx.fillRect(0, 85, 720 * t / giro.duracion, 3);
        if (giro.ultimo && t > giro.duracion - 0.55) {
            ctx.fillStyle = 'rgba(19,13,10,' + GameEscritorio.suavizar((t - giro.duracion + 0.55) / 0.55) + ')';
            ctx.fillRect(0, 88, 720, this.gameHeight - 88);
        }
        ctx.restore();
    }

    panel(ctx, vista) {
        const g = this.game, h = this.gameHeight, ex = g.paredes[vista.cara];
        const n = Math.min(ex.ult + 1, ex.estrato + (vista.bajar > 0.5 ? 1 : 0));
        const avance = g.giro ? g.giro.origen + 1 : g.lado;
        ctx.save();
        ctx.fillStyle = '#19130f';
        ctx.fillRect(720, 0, 180, h);
        ctx.fillStyle = '#64442a';
        ctx.fillRect(720, 0, 2, h);
        ctx.textAlign = 'left';
        this.texto(ctx, 'PARED', 734, 26, 13, '#c5ae92', true);
        this.texto(ctx, Recinto.RUMBOS[vista.cara].toUpperCase(), 734, 50, 22, '#ffcc87', true);
        const cx = 810;
        this.plano ??= new PlanoRecinto();
        this.plano.dibujar(ctx, cx, 140, vista, avance);
        ctx.textAlign = 'center';
        ctx.lineWidth = 1;
        ctx.fillStyle = '#473325';
        ctx.fillRect(734, 221, 152, 1);
        this.texto(ctx, n > ex.ult ? this.sitio.fin : 'ESTRATO ' + n + ' / ' + ex.ult, cx, 247, 15, '#e0c6a0', true);
        ex.drawColumn(ctx, 734, 263, 152, h - 329, n);
        if (!this.botonVista()) {
            const fraccion = g.giro ? (vista.bajar || vista.fase) : ex.clearedFraction();
            const texto = !g.giro ? Math.round(100 * fraccion) + '% excavado' :
                vista.bajar ? 'Descenso ' + Math.round(fraccion * 100) + '%' : 'Giro ' + Math.round(90 * fraccion) + '° / 90°';
            this.texto(ctx, texto, cx, h - 36, 15, '#d7b68b', true);
            ctx.fillStyle = '#443428';
            ctx.fillRect(734, h - 22, 152, 4);
            ctx.fillStyle = '#ecb66d';
            ctx.fillRect(734, h - 22, Math.round(152 * fraccion), 4);
        }
        ctx.restore();
    }
}
