# 01 — Fusionar Listas con tabla de equivalencias

**Tipo:** AFK · **Depende de:** — · **Issue:** [#78](https://github.com/nicosmico/verteles/issues/78)

## Qué construir

El núcleo de la fase, puro y sin red: unir Listas de varios orígenes en una sola Lista de Chile.

- **ADR-0013** «La Lista de Chile se arma en la nube, no en el televisor»: el job programado, la URL permanente de `chile.m3u`, y que ADR-0009 sigue valiendo para las demás Listas. Con el visto bueno del dueño.
- `domain/playlist/chileMerge.ts` (TypeScript puro, ES2020): normaliza nombres (minúsculas, sin tildes, sin `(n)`, calidad ni banderas, sin `[CL]`, `HD`, `Canal`, `Ⓖ`/`Ⓢ`, puntuación; reutiliza `iptvOrg.ts`), busca el Canal en la tabla (nombre o alias) y une las Fuentes sin repetir URLs. Lo que no coincide crea un Canal nuevo con clave `<nombre normalizado> [cl]`.
- `data/chile/canales.json` con el formato de la spec, sembrado con los 106 Canales de Alplox (su clave actual) y los alias de los Principales (T13, Canal 13, Chilevisión/CHV, Meganoticias, U de Chile TV, UCV TV, Pingüino TV…).
- Escribe un M3U en el formato del importador (`tvg-id` = clave, nombre con `[CL]`, `group-title` en español, una entrada por Fuente).
- `chile.json` mínimo con los **posibles duplicados** (nombres parecidos que no se unieron).
- Las Listas de ejemplo (Alplox del 26-11-2026, iptv-org `cl.m3u`, Free-TV) se guardan como *fixtures*.

Demo: `node scripts/chile.mjs --local` genera `chile.m3u` desde las fixtures; se agrega a la app por URL (Mis Listas → Agregar lista) y se ven los Canales unidos, con sus Fuentes.

## Criterios de aceptación

- [ ] Unit (TDD): normalización y alias; Canal desconocido crea uno nuevo; `excluir`; unión sin URLs repetidas; `T13 - Teletrece` y `T13 En Vivo` son un Canal; Grupos en español.
- [ ] **Compatibilidad de claves**: los 106 Canales de la fixture de Alplox salen con la misma clave que les da hoy `importPlaylist`.
- [ ] La salida se importa con `importPlaylist` sin errores y con la cantidad esperada de Canales y Fuentes (≈ 270 Canales con las fixtures y la tabla de ejemplo).
- [ ] ADR-0013 escrito y aprobado; `CONTEXT.md` actualizado si aparece un término nuevo.
- [ ] `domain/` sigue sin Solid, DOM ni `fetch`; la app no importa `chileMerge`.

## Notas

- Los alias los revisa el dueño con el informe de posibles duplicados; no se intenta adivinar con coincidencias aproximadas.
