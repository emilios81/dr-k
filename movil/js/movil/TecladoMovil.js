// Teclado para escribir las claves en el celular y la tablet. Es propio y no
// el del teléfono: así no achica la pantalla (que pausaría y reacomodaría el
// juego), no corrige lo escrito ni saca de la pantalla completa. Se abre con
// el botón de la barra; mientras está abierto, el juego espera.
class TecladoMovil {
    static FILAS = ['QWERTYUIOP', 'ASDFGHJKLÑ', 'ZXCVBNM'];
    static LARGO = 5;            // letras de una clave

    constructor(juego) {
        this.juego = juego;
        this.texto = '';
        this.abierto = false;
        this.lista = false;          // hay una clave completa, falta levantar el dedo
        this.caja = document.getElementById('teclado');
        this.boton = document.getElementById('b-teclado');
        this.lugares = document.getElementById('t-letras');
        this.aviso = document.getElementById('t-aviso');
        const teclas = document.getElementById('t-teclas');
        TecladoMovil.FILAS.forEach((fila, i) => {
            const div = document.createElement('div');
            [...fila].forEach(letra => div.appendChild(this.tecla(letra, letra, () => this.escribir(letra))));
            if (i === 2) div.appendChild(this.tecla('⌫', 'Borrar', () => this.borrar(), 'ancha'));
            teclas.appendChild(div);
        });
        this.boton.addEventListener('click', () => (this.abierto ? this.cerrar() : this.abrir()));
        document.getElementById('t-cerrar').addEventListener('click', () => this.cerrar());
        // tocar afuera de las teclas también cierra
        this.caja.addEventListener('click', e => { if (e.target === this.caja) this.cerrar(); });
        // Escape cierra el teclado y nada más: que no llegue a pausar el juego
        window.addEventListener('keydown', e => {
            if (!this.abierto || e.code !== 'Escape') return;
            e.stopImmediatePropagation();
            this.cerrar();
        }, true);
        // La clave se cumple al levantar el dedo: si el teclado se fuera antes,
        // ese mismo toque caería sobre el botón que haya quedado abajo
        ['pointerup', 'pointercancel'].forEach(ev =>
            window.addEventListener(ev, () => { if (this.lista) setTimeout(() => this.cumplir(), 160); }));
        juego.input.alCumplir = () => this.cerrar();
    }

    // Responde al apoyar el dedo (así se puede escribir rápido, a dos pulgares)
    tecla(texto, nombre, hacer, clase = '') {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = texto;
        b.className = clase;
        b.setAttribute('aria-label', nombre);
        b.addEventListener('pointerdown', e => { e.preventDefault(); hacer(); });
        b.addEventListener('click', e => {   // con Enter o el lector de pantalla
            if (e.detail !== 0) return;
            hacer();
            this.cumplir();
        });
        return b;
    }

    abrir() {
        this.juego.sound.init();
        this.juego.sound.stopMusic();
        this.juego.rex.cerrar();             // que ningún cartel quede encima de las teclas
        this.juego.ututucu.cartel.cerrar();
        this.abierto = true;
        this.caja.hidden = false;
        this.boton.setAttribute('aria-expanded', 'true');
        this.decir('Escribí una clave');
        this.poner('');
    }

    cerrar() {
        if (!this.abierto) return;
        this.abierto = false;
        this.lista = false;
        this.caja.hidden = true;
        this.boton.setAttribute('aria-expanded', 'false');
        this.boton.blur();
        if (this.juego.hud.state === 'PLAYING') this.juego.sound.startMusic();
    }

    escribir(letra) {
        if (!this.abierto || this.lista) return;
        GameMovil.vibrar(8);
        if (this.texto.length >= TecladoMovil.LARGO) this.texto = '';
        this.poner(this.texto + letra);
        this.decir('Escribí una clave');
        if (this.texto.length < TecladoMovil.LARGO) return;
        if (this.juego.input.claves.has(this.texto.toLowerCase())) {
            this.lista = true;
            this.decir('¡Esa es!');
        } else {
            this.decir('Esa no es una clave', true);
            GameMovil.vibrar([30, 40, 30]);
        }
    }

    // Cumple la clave ya escrita; al cumplirse, el teclado se cierra solo
    cumplir() {
        if (!this.lista) return;
        this.lista = false;
        this.juego.input.probarClave(this.texto.toLowerCase());
    }

    borrar() {
        if (this.lista) return;
        GameMovil.vibrar(8);
        this.decir('Escribí una clave');
        this.poner(this.texto.slice(0, -1));
    }

    poner(texto) {
        this.texto = texto;
        this.lugares.innerHTML = Array.from({ length: TecladoMovil.LARGO },
            (_, i) => `<i${texto[i] ? ' class="ok"' : ''}>${texto[i] || ''}</i>`).join('');
        this.lugares.setAttribute('aria-label', 'Escrito: ' + (texto || 'nada'));
    }

    decir(texto, mal = false) {
        this.aviso.textContent = texto;
        this.lugares.classList.toggle('mal', mal);
    }
}
