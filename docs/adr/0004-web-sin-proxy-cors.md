# La versión web no usa proxy para CORS

En el navegador, muchas Listas y streams IPTV no envían cabeceras CORS (o son `http` dentro de una página `https`) y hls.js, que carga por XHR, no los puede leer. En lugar de montar un proxy propio, que agrega costo, infraestructura y nos convierte en redistribuidores de los streams, la web hace lo que el navegador permite sin intermediario y no más:

1. hls.js para lo que sí envía CORS.
2. **El HLS propio del navegador** (`video.src = url`, que carga el medio sin CORS) cuando hls.js falla una Fuente antes del primer cuadro (sin respuesta de red, códec, manifiesto o buffer) y el navegador reproduce HLS; el host que falló sin respuesta se recuerda en la sesión para ir directo al HLS del navegador (Safari, iOS, Chrome reciente). Los Canales de Fuentes `http` dentro de una página `https` siguen sin poder reproducirse (contenido mixto).
3. Si todas las Fuentes de un Canal fallaron sin respuesta de red (puede ser CORS, pero también DNS, TLS, conexión rechazada, un bloqueador de anuncios o CSP) y el intento nativo no falló por decodificación, la tarjeta lo dice: «Este canal no se puede ver en el navegador. Probablemente funciona en la app del televisor.» Para cualquier otra causa sigue siendo **Canal no disponible**.

Tampoco hay un campo para configurar un proxy. En desarrollo local sí se permite un proxy (el del servidor de Vite) cuando haga falta. En Tizen y webOS empaquetados el problema no existe. Detalle de la medición y del orden de Fuentes: `docs/specs/fase-5-chile-completo.md`.

_Actualizado el 04-12-2026: antes la web mostraba esos Canales como Canal no disponible sin mencionar CORS y sin intentar el HLS del navegador._
