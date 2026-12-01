# 09 — Zapping dentro del Grupo elegido

**Tipo:** AFK · **Depende de:** 03, 05 · **Issue:** [#43](https://github.com/nicosmico/verteles/issues/43) · **Estado:** hecho

Cambia una decisión de la spec de la fase 2 ("los Grupos no filtran el Zapping"), a pedido del dueño del TV (29-11-2026).

## Comportamiento acordado

- Anterior/Siguiente (y ▲▼ / CH± en el TV) recorren el Grupo desde el que se eligió el Canal:
  - Desde *Noticias*, solo Noticias.
  - Desde *Favoritos*, solo Favoritos.
  - Desde *Todos*, toda la Lista.
- La app lo recuerda al reabrir.
- El Número del Banner sigue siendo el de la Lista (`CANAL 007`).
- Las teclas de número saltan al Número de la Lista completa y, desde ahí, el Zapping vuelve a *Todos*.

## Diseño

- **Parte 1, hecha:** `src/domain/playback/zapScope.ts`, con tests.
  - Tipo `ZapScope = { list: 'chile'; group: string | null } | { list: 'favorites' }`, más `ALL_CHANNELS`.
  - `scopeChannels(scope, channels, favoriteKeys)` da los Canales a recorrer. Un Grupo conserva los Números de la Lista; Favoritos numera desde 1.
  - `readZapScope(stored)` lee lo guardado y acepta los strings `'chile'` y `'favorites'` de versiones anteriores.
- **Parte 2, hecha:**
  - `selectorModel` recibe `scope` en vez de `activeList`. Abre en el Grupo del scope (o en *Todos* si ese Grupo ya no está en la Lista). Su acción pasa a ser `{ tune, scope }`, donde `scope` es el Grupo desde el que se eligió.
  - Tests que agregar en `selectorModel.test.ts`:
    - elegir desde un Grupo devuelve `scope: { list: 'chile', group: 'news' }`;
    - abre en el Grupo del scope;
    - si el Grupo ya no está, abre en *Todos*.
  - `Shell` guarda el scope en Storage (clave `activeList`, ahora con un objeto) y lo pasa a `TvScreen` (`scope` / `onScope`).
  - `TvScreen`: `zapList = scopeChannels(scope, channels, favoriteKeys)`. Las teclas de número buscan en la Lista completa y ponen `ALL_CHANNELS`. El Banner muestra `★ FAVORITO NN` solo si `scope.list === 'favorites'`.
  - `PhoneChannelList` y `ChannelSelector` usan el mismo scope.
  - Actualizar la spec (tabla de comportamiento), `CONTEXT.md` (nuevo término **Alcance del Zapping**) y la guía visual.

## Criterios de aceptación

- [x] Unit (TDD): `zapScope`.
- [x] Unit (TDD): `selectorModel` con scope.
- [x] E2E (`e2e/zap-scope.spec.ts`):
  - elegir desde un Grupo hace que Siguiente se quede en ese Grupo;
  - desde *Todos* recorre toda la Lista;
  - se recuerda al reabrir;
  - un número vuelve a *Todos*.
- [x] Teléfono (`e2e/phone-list.spec.ts`), puntero y control remoto se comportan igual.
