# 02 — Numeración estable y `tvg-chno`

**Tipo:** AFK · **Depende de:** 01 · **Issue:** [#79](https://github.com/nicosmico/verteles/issues/79)

## Qué construir

Que cada Canal tenga un número que no cambie, seguido desde el 1 y con los Principales primero.

- `data/chile/numeracion.json` (`siguiente` + `numeros` por clave), sembrado una sola vez: los Principales en el orden aprobado en la spec (1 Canal 13, 2 Mega, 3 Chilevisión, 4 TVN…), luego el resto de los Canales de Alplox en su orden actual, luego los nuevos.
- Reglas en `chileMerge`: se respetan los números existentes; un Canal nuevo recibe `siguiente` y va al final; un Canal que desaparece **reserva** su número y, si vuelve, lo recupera. Un número nunca se reutiliza.
- `chile.m3u` emite `tvg-chno`. El **importador respeta `tvg-chno`** cuando viene (con huecos; los Canales quedan ordenados por número) y usa la posición cuando no (otras Listas, sin cambio). Se revisa que el Selector, el Zapping y las teclas de número toleren huecos, como ya pasa con los Canales ocultos.

Demo: con la Lista generada, escribir el número de un Principal en el control sintoniza ese Canal; quitar un Canal de las fixtures y volver a generar deja un hueco y no mueve a los demás.

## Criterios de aceptación

- [x] Unit (TDD): números existentes intactos; Canal nuevo al final; Canal ausente reserva su número y lo recupera; nunca se reutiliza; la semilla coincide con el orden aprobado en la spec.
- [x] Unit: el importador ordena por `tvg-chno`, tolera huecos y duplicados (el primero gana), y sin `tvg-chno` se comporta igual que hoy (tests existentes en verde).
- [x] E2E: teclear el número de un Principal lo sintoniza; teclear un número reservado dice "No existe el canal N".
- [x] Los Favoritos, Canales ocultos y el último Canal siguen funcionando (van por clave, no por número).

## Notas

- **Duplicados de `tvg-chno`:** gana el primer Canal; el que repite el número (y el que no trae ninguno) va después del número más alto, en el orden de la Lista. Un `tvg-chno` que no es un entero mayor que 0 se ignora.
- **Semilla:** `node scripts/chile.mjs --local --seed` la hizo una vez y se versionó; el script se niega a repetirla. `PRINCIPAL_KEYS` (en `chileNumbering.ts`) guarda el orden aprobado de los 26 Principales; las señales de pago de Latinoamérica (Disney, ESPN, TNT…) se reconocen por marca y van al final.
- El script escribe de vuelta `numeracion.json` cuando un Canal nuevo recibe número (el ticket 05 lo commitea desde el job).
- El cambio de números ocurre una sola vez y se avisa en las notas del Release.
