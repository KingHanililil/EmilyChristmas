/* ==========================================================================
   musica/lista.js · LISTA DE CANCIONES (editable)

   · "general": suena en orden, una tras otra, en todo el recorrido
     (árbol, ECLIPSE, puzzles, cerezo y rosa). Al terminar la última vuelve
     a empezar por la primera, sin fin.
   · "exclusiva": solo suena dentro de «Nuestro pequeño universo». Al entrar
     se corta de golpe la lista general y empieza esta desde el segundo 0;
     se repite mientras sigas en esa página. Al salir, vuelve la lista general
     donde se había quedado.

   Para agregar una canción:
     1. Copia el archivo dentro de la carpeta  musica/  (FLAC, MP3, M4A u OGG).
     2. Añade una línea a "general" con el nombre EXACTO del archivo.
   El orden de la lista es el orden en que suenan.

   Copias ligeras opcionales: si pones en  musica/compatibles/  un archivo con
   el mismo nombre y extensión .m4a o .mp3 (p. ej. "Sia - Snowman.mp3"), se usa
   automáticamente en los navegadores que no puedan reproducir el original.
   ========================================================================== */
window.MUSICA_LISTA = {
  general: [
    { titulo: 'Snowman',            artista: 'Sia',             archivo: 'Sia - Snowman.flac' },
    { titulo: 'Here With Me',       artista: 'd4vd',            archivo: 'd4vd - Here With Me.flac' },
    { titulo: 'Those Eyes',         artista: 'New West',        archivo: 'New West - Those Eyes.flac' },
    { titulo: 'Until I Found You',  artista: 'Stephen Sanchez', archivo: 'Stephen Sanchez - Until I Found You.flac' }
  ],
  exclusiva: { titulo: 'Eres Tú', artista: 'Matisse, Reik', archivo: 'Matisse - Eres Tú.flac' },
  volumenInicial: 0.7
};
