# 06 — Agregar una Lista por URL (teléfono y computador)

**Tipo:** AFK · **Depende de:** 04 · **Issue:** pendiente

## Qué construir

- En **Agregar Lista**, teléfono y puntero ven un campo "Dirección de la Lista (M3U)" y otro para el nombre (opcional: se toma el host).
- Valida: `http` o `https`, no vacía, no repetida; descarga con cancelar y tope de tamaño; la Lista debe traer al menos un Canal. Cada error tiene su mensaje claro (sin hablar de CORS: "No se pudo descargar la Lista" y qué probar, ADR-0004).
- Al terminar, queda agregada y activa.
- **En el televisor no se ofrece**: el panel dice "Para agregar una dirección, usa el teléfono o el computador". El teclado en pantalla es de la fase 8 y el QR, de "Después" (ver spec).

Demo: pegar la URL de una Lista en el computador y ver sus Canales.

## Criterios de aceptación

- [ ] Unit (TDD): validación de URL (esquema, vacía, repetida), Lista sin Canales, nombre por defecto.
- [ ] E2E teléfono y puntero: URL válida, inválida, caída y repetida.
- [ ] E2E Tizen: el campo no aparece y se muestra el mensaje.
- [ ] Autocompletar y pegar funcionan en el teléfono (teclado del sistema, sin zoom por tamaño de fuente).
