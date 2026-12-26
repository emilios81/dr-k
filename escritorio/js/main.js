function startGame() {
    const canvas = document.getElementById('gameCanvas');

    // El alto lógico del canvas se elige según la ventana (compu, tablet o
    // celular); el ancho es siempre el campo más la columna del perfil.
    canvas.width = Game.CANVAS_W;
    canvas.height = Game.heightFor(window.innerWidth - 16, window.innerHeight - 16);

    const game = new GameEscritorio(canvas);
    game.fitContainer();
    game.start();

    // Al cambiar el tamaño o girar el celular se reacomoda (y se pausa)
    let espera = null;
    window.addEventListener('resize', () => {
        clearTimeout(espera);
        espera = setTimeout(() => game.resize(), 150);
    });

    // Service worker solo se registra si se sirve por HTTP/HTTPS (no file://)
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
}

// Si el documento ya está cargado, arrancamos inmediatamente.
// Si no, esperamos al evento. Esto evita perder el evento si los scripts
// terminan de cargar antes de que registremos el listener.
if (document.readyState === 'complete' || document.readyState === 'interactive') {
    startGame();
} else {
    window.addEventListener('DOMContentLoaded', startGame);
}
