# 04 — Probar Fuentes y ordenarlas

**Tipo:** AFK · **Depende de:** 03 · **Issue:** [#81](https://github.com/nicosmico/verteles/issues/81)

## Qué construir

Que las Fuentes que responden vayan primero, sin eliminar ninguna.

- Probador en el script: `GET` del `.m3u8` (8 s de límite, 20 a la vez, sin `HEAD`); viva si responde 200 y el cuerpo empieza con `#EXTM3U`; si es una lista maestra, se pide una vez su primera variante.
- Resultado por Fuente: `ok`, `geo` (403 / 451 o página de bloqueo: se trata como desconocida) o `falla` (timeout, 404, 410, DNS, cuerpo inválido). `chile.json` guarda las **fallas seguidas** por Fuente; con 3 seguidas, la Fuente pasa al final.
- Ordenamiento puro en `chileMerge`: respondieron › desconocidas › fallando; dentro de cada grupo `https` antes que `http`, luego la prioridad del origen, la mejor calidad y las `[Geo-blocked]` al final. **Nunca se elimina una Fuente.**
- El informe resume: Fuentes que responden, `geo`, fallando, y los Canales que quedaron sin ninguna viva.

Demo: correr el script con un probador real sobre las fixtures y ver cómo cambia el orden de las Fuentes de los Principales y el resumen del informe.

## Criterios de aceptación

- [ ] Unit (TDD, con probador falso): orden por estado; `geo` no castiga; la falla pasa al final solo con 3 seguidas; una Fuente que vuelve a responder reinicia su racha; `https` antes que `http`; ninguna Fuente se pierde.
- [ ] Unit: el contador de fallas se lee del informe anterior y se escribe en el nuevo.
- [ ] El probador tiene tiempo máximo total (la corrida entera < 5 minutos con ≈ 360 Fuentes) y no deja conexiones colgadas.
- [ ] Se deja anotado en el informe que la prueba se hizo desde fuera de Chile.

## Notas

- Es la parte que más puede sorprender: una corrida real desde GitHub puede marcar como caídas Fuentes que sí andan en Chile. Por eso solo reordena, y la Fuente recordada del dispositivo (ticket 07) corrige el resto.
