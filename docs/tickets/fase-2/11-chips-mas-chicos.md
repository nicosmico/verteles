# 11 — Chips de Grupos más chicos en el teléfono

**Tipo:** AFK · **Depende de:** 05 · **Issue:** pendiente de crear · **Estado:** pedido por el dueño (29-11-2026), hecho

En el teléfono vertical, los chips de Grupos (Favoritos, Todos, Noticias…) se ven muy grandes respecto al resto de la interfaz. Hay que achicarlos (alto, padding y letra en `PhoneChannelList.module.css`, tokens `--portrait-chip-h`) manteniendo objetivos táctiles de al menos 44 px CSS. Con un área táctil invisible más alta que el chip dibujado se puede bajar el tamaño visual sin perder el área táctil.

## Criterios de aceptación

- [x] El chip dibujado mide ~60 % del anterior (52 px de lienzo contra 88), con letra mono de 20 px, menos padding y menos separación.
- [x] El área táctil sigue en ~36 CSS px (66 px de lienzo): el chip dibujado vive dentro de un botón más alto e invisible.
- [x] Los chips se siguen deslizando de lado y el activo sigue lleno de ámbar.
