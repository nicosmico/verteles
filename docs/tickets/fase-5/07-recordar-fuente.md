# 07 — Recordar la Fuente que funcionó

**Tipo:** AFK · **Depende de:** — · **Issue:** [#84](https://github.com/nicosmico/verteles/issues/84)

## Qué construir

Que la app aprenda, en el propio dispositivo y desde Chile, qué Fuente le sirve.

- `domain/playback` (puro): un registro chico clave del Canal → URL de la Fuente que llegó a su primer cuadro, con tope (≈ 200, los más recientes) y una función que **pone esa Fuente primero** al ordenar las de un Canal.
- El sintonizador la usa al sintonizar (también un Favorito); si la recordada falla, sigue con el resto en el orden de siempre y la olvida. Solo escribe cuando cambia (no en cada Zapping).
- Se guarda en `Storage` bajo su propia clave; si falta o está dañado, se ignora.
- No hay pantalla ni ajuste nuevo.

Demo: un Canal cuyas dos primeras Fuentes están caídas y la tercera funciona: la primera vez tarda en conectar; la siguiente conecta directo con la tercera.

## Criterios de aceptación

- [x] Unit (TDD): la recordada va primero; se olvida si falla; el tope descarta los más viejos; registro dañado se ignora; no escribe si no cambió.
- [x] E2E web: la segunda sintonización de un Canal con Fuentes caídas conecta a la que funcionó la primera vez.
- [x] Sin cambio medible en el Zapping ni en la apertura (no agrega red ni trabajo en el arranque).

## Notas

- Es independiente del job: sirve también con Listas agregadas a mano.
