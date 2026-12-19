/* ==========================================================================
   NUESTRO PEQUEÑO UNIVERSO · TEXTOS EDITABLES
   --------------------------------------------------------------------------
   Este es el único archivo que necesitas tocar para cambiar los mensajes.
   No hace falta modificar ningún archivo de la escena 3D.

   Reglas para editar sin romper nada:
   - Cada texto va entre comillas invertidas:  `así`
   - Para separar párrafos, deja una línea en blanco.
   - No uses comillas invertidas (`) dentro de un texto.
   - Si un texto queda vacío o empieza con [[PENDIENTE, la experiencia mostrará
     un marcador visible en lugar de inventar un mensaje.

   Orden de aparición:
   TEXTO 1 · introduccion   → al entrar por primera vez en el universo.
   TEXTO 2 · constelacion1  → al completar la primera constelación.
   TEXTO 3 · constelacion2  → al completar la segunda constelación.
   TEXTO 4 · constelacion3  → al completar la tercera constelación.
   TEXTO 5 · final          → desenlace: lo escribe el propio universo.

   "Primera", "segunda" y "tercera" siguen el orden en que se completan, para que
   los mensajes se lean siempre en la secuencia 2 → 3 → 4, sin importar qué
   constelación se descubra antes.
   ========================================================================== */
window.UNIVERSO_TEXTOS = {

  /* ---------- TEXTO 1 · INTRODUCCIÓN ---------- */
  introduccion: `Hay universos que no necesitan estar cerca para sentirse especiales. A veces, basta con encontrar a alguien con quien puedas compartir tus pensamientos, tus días, tus risas y hasta tus silencios. Este pequeño universo guarda un poquito de lo que siento cuando estoy contigo. Explóralo, porque cada estrella tiene algo que quiero decirte.`,

  /* ---------- TEXTO 2 · PRIMERA CONSTELACIÓN ---------- */
  constelacion1: `Entre tantas personas, tantas historias y tantos caminos, coincidimos nosotros. No sé qué tan improbable era encontrarte, pero sí sé que me encanta que haya sucedido. Desde que llegaste, hay momentos cotidianos que se volvieron especiales simplemente porque puedo compartirlos contigo.`,

  /* ---------- TEXTO 3 · SEGUNDA CONSTELACIÓN ---------- */
  constelacion2: `Me gusta que podamos ser nosotros mismos. Que no tengamos que fingir ser perfectos, esconder nuestras rarezas ni tener miedo de mostrarnos como realmente somos. Nunca he querido juzgarte por ser tú, y me encanta que contigo también pueda sentirme aceptado. Quiero que siempre tengamos esa libertad de conocernos, comprendernos y querernos tal como somos.`,

  /* ---------- TEXTO 4 · TERCERA CONSTELACIÓN ---------- */
  constelacion3: `Todavía no puedo tomar tu mano, abrazarte cuando tengas un mal día o mirar las estrellas a tu lado. Hay muchas cosas que aún nos faltan por vivir en persona. Pero eso no hace que lo que siento sea menos importante. Me encanta compartir mi tiempo contigo, incluso desde una pantalla. Y aunque hoy nos separen kilómetros, me ilusiona pensar en todos esos momentos que todavía podemos vivir.`,

  /* ---------- TEXTO 5 · MENSAJE FINAL ---------- */
  final: `Si pudiera guardar algo de todo este universo, no serían sus estrellas, ni sus luces, ni siquiera su inmensidad. Guardaría la oportunidad de haberte encontrado.

Porque no necesito que nuestra historia sea perfecta para sentirme feliz de vivirla contigo. Me encanta quien eres, me encanta lo que somos y me encanta poder amarte sin tener que cambiar quién eres ni dejar de ser quien soy.

Todavía nos queda un mundo entero por descubrir, muchos abrazos pendientes, risas por compartir y momentos que algún día podremos recordar estando uno junto al otro.

No sé cuántas estrellas existen en el universo, pero entre todas las cosas que podrían haber coincidido en mi vida, me alegra muchísimo que hayas sido tú.

Te amo. Y si hay algo que deseo, es que sigamos eligiéndonos, incluso mientras llega el día en que podamos estar juntos.`
};

/* Nombres que aparecen como etiqueta pequeña sobre cada mensaje de constelación
   (puedes cambiarlos o dejarlos vacíos). El orden corresponde a las figuras del cielo:
   la luna creciente, la flor y la estrella de cinco puntas. */
window.UNIVERSO_NOMBRES = ['La Luna Creciente', 'La Flor de Invierno', 'La Estrella de Cinco Puntas'];
