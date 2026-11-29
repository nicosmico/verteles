# 04 — Números del control

**Tipo:** AFK · **Depende de:** 01 · **Issue:** [#32](https://github.com/nicosmico/verteles/issues/32)

## Qué construir

- Viendo TV, las teclas 0–9 muestran `CANAL 12_` arriba a la derecha, en un panel con monoespaciada.
- Salta al Canal 1,5 s después del último dígito, al tercer dígito o con OK.
- Si el número no existe, muestra `NO EXISTE EL CANAL 250` durante 2 s y se queda en el Canal actual.
- Los números son los de la Lista activa. Hasta que llegue el ticket 03, la Lista de Chile.
- La lógica está en `ui/remote/numberEntry.ts`: es pura y usa un reloj inyectado.

## Criterios de aceptación

- [x] Unit (TDD): `numberEntry` con pausa, tercer dígito, OK y número inválido, usando un reloj falso.
- [x] E2E: `1` `2` salta al Canal 12; un número que no existe muestra el aviso.
- [x] E2E Tizen: las teclas numéricas de Samsung saltan de Canal.

## Notas de implementación

- **`ui/remote/numberEntry.ts`:** pura, con reloj inyectado. Acumula dígitos y entrega el número a los 1,5 s del último dígito, al tercer dígito o con `confirm()`. "07" vale 7; un "0" solo entrega 0, y que no exista es cosa de Ver TV. Tests (TDD, de rojo a verde): pausa, tercer dígito, OK, `cancel`, cero inicial y cero solo.
- **Ver TV:** con el Selector cerrado, los dígitos van a `numberEntry`; con él abierto se ignoran. El número se busca en la Lista activa (`zapList()`) por `Channel.number`; si existe, se sintoniza con `tuneAt` y se marca `tunedByViewer`. Si no, el panel muestra "No existe el canal N" 2 s y se queda en el Canal.
- **OK:** con un número pendiente, un OK corto lo confirma en vez de abrir el Selector; mantener OK en ese momento no hace nada (no marca Favorito).
- **Panel (`NumberPanel`):** arriba a la derecha, en monoespaciada, con `aria-live="polite"` (no `role="status"`, que ya usa la pastilla de Back y rompía sus tests). Va después de la pastilla de sonido, a la que tapa si coinciden.
- **Teclas Samsung:** los códigos 48–57 ya estaban mapeados y registrados.
- Los e2e se escribieron después de la implementación; la parte pura sí fue TDD.
