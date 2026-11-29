# Spec — Fase 2: Navegar

**Versión:** `v0.3.0` · **Estado:** borrador para revisión (28-11-2026)

## Problema

La fase 1 dejó una app que se usa de verdad, pero solo para avanzar o retroceder un Canal a la vez. Para llegar al Canal 60 hay que apretar ▲ 59 veces. No se ve qué Canales hay ni de qué tipo son, y no hay forma de tener a mano los que más se ven. Además, la interfaz todavía usa la dirección visual de la fase 1 (*Cristal*, pizarra). El 28-11-2026 se eligió una nueva: **Archivo ámbar**.

## Solución

Tres maneras nuevas de llegar a un Canal, con la dirección visual nueva:

- **Selector de canales**: OK abre un panel con los Grupos y los Canales de la Lista. El foco empieza en el Canal actual y OK sintoniza.
- **Favoritos**: mantener OK marca o desmarca un Canal. Favoritos es una Lista más. Si se elige un Canal desde Favoritos, el Zapping recorre solo los Favoritos.
- **Números del control**: escribir un Número de canal salta a ese Canal.

Todo funciona en las tres formas de uso (ADR-0012). Diseño: [`docs/design/guia-visual.md`](../design/guia-visual.md) y [lienzo](https://claude.ai/artifact/GKqrF9XPChGnr7BEd2bViz), página **3 · Archivo ámbar**.

## Historias

1. Como espectador, quiero abrir una lista de Canales con OK y elegir uno sin pasar por todos los anteriores.
2. Como espectador, quiero filtrar la lista por Grupo (Noticias, Música…) para encontrar más rápido lo que busco.
3. Como espectador, quiero que la lista abra donde estoy, con el Canal actual a la vista, y que Back la cierre sin cambiar nada.
4. Como espectador, quiero marcar mis Canales favoritos manteniendo OK y tenerlos juntos.
5. Como espectador, quiero zapear solo entre mis Favoritos cuando elijo uno desde ahí.
6. Como espectador, quiero escribir el número de un Canal con el control e ir directo a él.
7. Como espectador en el teléfono, quiero ver la lista bajo el video y tocar un Canal, sin abrir nada.
8. Como espectador en el computador, quiero un botón "Canales" en la barra de controles.
9. Como espectador, quiero que la app tenga la nueva identidad visual (Archivo ámbar) en todas sus pantallas.

## Comportamiento

| Situación | Comportamiento |
|---|---|
| OK viendo TV | Abre el Selector con el foco en el Canal actual, dentro del Grupo **Todos** (o **Favoritos** si la Lista activa es Favoritos) |
| ▲▼ en el Selector | Recorre la columna con foco. Mantener ▼ recorre fluido (lista virtualizada) |
| ◀ / ▶ | Cambia entre las columnas Grupos y Canales. Cada columna recuerda su posición |
| Foco en un Grupo | La columna Canales muestra los de ese Grupo. *Todos* = la Lista completa. Al final de la columna, *Listas* y *Ajustes* aparecen deshabilitados hasta la fase 3 |
| OK sobre un Canal | Lo sintoniza y cierra el Selector. Desde Favoritos, la Lista activa pasa a ser Favoritos; desde Todos o cualquier Grupo, pasa a ser la Lista de Chile |
| Back en el Selector | Cierra sin cambiar nada |
| Mantener OK (~0,8 s) sobre un Canal del Selector, o viendo TV | Marca o desmarca el Canal como Favorito. Muestra la pastilla "★ Agregado a Favoritos" o "Quitado de Favoritos". No sintoniza ni abre nada |
| Zapping | Recorre la Lista activa completa. Los Grupos no filtran el Zapping |
| Lista activa = Favoritos | El Número de canal es la posición en Favoritos (★ 1, ★ 2…). El Banner lo indica con ★ antes del Número |
| Favoritos vacío | El Grupo Favoritos muestra "Mantén OK sobre un canal para agregarlo aquí" |
| Se desmarca el Canal que se está viendo con Favoritos activa | Sigue en pantalla. El próximo Zapping parte desde su posición anterior |
| Teclas 0–9 viendo TV | Muestra `CANAL 12_` arriba a la derecha. Salta 1,5 s después del último dígito, al tercer dígito, o con OK |
| Número que no existe | `NO EXISTE EL CANAL 250` durante 2 s; se queda en el Canal actual |
| Teléfono vertical | La lista vive bajo el video: chips de Grupos deslizables y filas tocables con ★. No hay que abrir nada |
| Puntero / teléfono horizontal | Botón **Canales** en la barra de controles abre el Selector. Cada fila tiene ★ al pasar el mouse |
| Reapertura | Recuerda la Lista activa y el último Canal (ticket 07 de la fase 1) |

## Decisiones de implementación

- **Favoritos** (`domain/favorites/favorites.ts`, puro): guarda la Identidad de canal de cada Favorito, en el orden en que se marcaron. Una función resuelve esa lista contra la Lista importada y numera desde 1. Un Favorito que ya no está en la Lista no se muestra, pero no se borra (puede volver en la próxima descarga). Se guarda en `Storage` (`favorites`).
- **Lista activa** (`activePlaylist`: `'chile' | 'favorites'`), guardada en `Storage`. El Zapping, los Números y el Banner usan los Canales de la Lista activa.
- **Mantener OK**: las plataformas entregan también el evento de soltar la tecla (`keyup`). La lógica es pura y usa un reloj inyectado (`ui/input/longPress.ts`):
  - si se suelta antes de 0,8 s, es OK normal (abrir el Selector o sintonizar);
  - si se mantiene, es Favorito.
  - Consecuencia: el OK normal actúa al **soltar**. Hay que verificar en el TV que no se sienta lento.
- **Números** (`ui/remote/numberEntry.ts`, puro, con reloj inyectado): acumula dígitos y emite el salto por pausa, por tercer dígito o por OK.
- **Selector** (`ui/selector/`): usa el gestor de foco de la fase 0 (`focusMap`, ADR-0008) con dos zonas, y `VirtualList` para la columna de Canales. Las teclas nunca leen el layout.
- **Estilo Archivo ámbar**:
  - `tokens.css` cambia a la paleta nueva y suma `--color-line`.
  - Se agrega **IBM Plex Mono** 400–600 como woff2 propio con subconjunto latino (OFL).
  - Se reestilizan el Banner, las pastillas, la carga, el error, la tarjeta de *Canal no disponible*, Diagnóstico y los controles.
  - Nuevo **logo VTL** (guía visual, *Marca*): reemplaza `docs/design/logo.svg`, el ícono del televisor y el favicon, con la sigla convertida a trazos.
- Presupuesto de JS inicial sin cambio: 60 KiB gzip. Si hace falta, el Selector se carga al primer OK.

## Decisiones de testing

Seams (TDD):

- **Unit**:
  - `favorites`: marcar, desmarcar, orden, resolver contra la Lista y Favoritos que desaparecen.
  - `longPress`: corto y largo con reloj falso.
  - `numberEntry`: pausa, tercer dígito, OK y número inválido.
  - Navegación del Selector sobre `focusMap`: columnas, memoria de posición y foco inicial en el Canal actual.
- **E2E web**:
  - OK abre el Selector en el Canal actual; ▼ y OK sintonizan; Back cierra sin cambiar nada.
  - Un Grupo filtra los Canales.
  - Mantener Enter marca un Favorito y Favoritos lo muestra.
  - Elegir desde Favoritos cambia el Zapping a Favoritos y lo recuerda al reabrir.
  - Escribir `1` `2` salta al Canal 12; un número inexistente muestra el aviso.
  - En el teléfono vertical, tocar una fila sintoniza y la ★ marca.
  - Con puntero, el botón Canales abre el Selector.
- **E2E Tizen**: OK abre el Selector; las teclas numéricas de Samsung saltan de Canal.
- **En el televisor (HITL)**:
  - mantener OK en el control real;
  - que OK al soltar no se sienta lento;
  - recorrer el Selector manteniendo ▼;
  - legibilidad de la monoespaciada desde el sillón.

## Fuera de alcance

- Gestión de Listas, *Listas* y *Ajustes* (fase 3).
- Reordenar Favoritos.
- Búsqueda (fase 6).
- EPG.
- El tiempo de AVPlay hasta el primer cuadro (análisis de mejoras al final del roadmap).

## Criterios de salida (televisor real)

| | Umbral |
|---|---|
| Abrir el Selector | En el mismo cuadro en que se suelta OK |
| Recorrer el Selector manteniendo ▼ | ≥ 50 FPS de promedio; ningún cuadro > 100 ms (la Lista 2000 de la fase 0 dio 56 FPS) |
| Mantener OK | Marca Favorito en el control real, sin abrir el Selector por error |
| Números del control | Saltan al Canal correcto |
| JS inicial | < 60 KiB gzip |

## Tickets (borrador)

| # | Ticket | Tipo | Lo implementa |
|---|---|---|---|
| 01 | Estilo Archivo ámbar en lo existente (tokens, Plex Mono, Banner, pastillas, estados, Diagnóstico) y logo VTL | AFK | Sonnet (alto) + revisión |
| 02 | Selector de canales en el TV (Grupos, Canales virtualizados, foco, OK y Back) | AFK | Principal |
| 03 | Favoritos y Lista activa (mantener OK, ★, Zapping por Favoritos) | AFK | Principal |
| 04 | Números del control | AFK | Sonnet (medio) + revisión |
| 05 | Selector en teléfono y con puntero (lista bajo el video, chips, botón Canales) | AFK | Sonnet (alto) + revisión |
| 06 | Lanzamiento v0.3.0 y prueba en el TV | HITL | Principal + dueño del TV |
