# 04 — Números del control

**Tipo:** AFK · **Depende de:** 01 · **Issue:** [#32](https://github.com/nicosmico/verteles/issues/32)

## Qué construir

- Viendo TV, las teclas 0–9 muestran `CANAL 12_` arriba a la derecha, en un panel con monoespaciada.
- Salta al Canal 1,5 s después del último dígito, al tercer dígito o con OK.
- Si el número no existe, muestra `NO EXISTE EL CANAL 250` durante 2 s y se queda en el Canal actual.
- Los números son los de la Lista activa. Hasta que llegue el ticket 03, la Lista de Chile.
- La lógica está en `ui/remote/numberEntry.ts`: es pura y usa un reloj inyectado.

## Criterios de aceptación

- [ ] Unit (TDD): `numberEntry` con pausa, tercer dígito, OK y número inválido, usando un reloj falso.
- [ ] E2E: `1` `2` salta al Canal 12; un número que no existe muestra el aviso.
- [ ] E2E Tizen: las teclas numéricas de Samsung saltan de Canal.
