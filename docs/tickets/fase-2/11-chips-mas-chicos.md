# 11 — Chips de Grupos más chicos en el teléfono

**Tipo:** AFK · **Depende de:** 05 · **Issue:** pendiente de crear · **Estado:** pedido por el dueño (29-11-2026), sin empezar

En el teléfono vertical, los chips de Grupos (Favoritos, Todos, Noticias…) se ven muy grandes respecto al resto de la interfaz. Hay que achicarlos (alto, padding y letra en `PhoneChannelList.module.css`, tokens `--portrait-chip-h`) manteniendo objetivos táctiles de al menos 44 px CSS. Con un área táctil invisible más alta que el chip dibujado se puede bajar el tamaño visual sin perder el área táctil.
