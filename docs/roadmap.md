# Roadmap

La web funciona en computador y en teléfono (ADR-0010). Dirección visual: [`design/guia-visual.md`](design/guia-visual.md) (*Archivo ámbar* desde la fase 2).

Cada fase termina en un **lanzamiento**: versión web en GitHub Pages y `.wgt` adjunto a un GitHub Release (más adelante también `.ipk` y APK). La versión final se publicará en Firebase Hosting por su dominio.

Cada fase se trabaja así: **spec → tickets → TDD** (ver `AGENTS.md`).

| Fase | Versión | Nombre | Entrega |
|---|---|---|---|
| 0 | `v0.1.x` | Prueba de concepto ✅ | Stack validado en el televisor real. [Spec](specs/fase-0-prueba-de-concepto.md) · [Resultados](specs/fase-0-resultados.md) |
| 1 | `v0.2.x` | Ver TV ✅ | [Spec](specs/fase-1-ver-tv.md) · [Tickets](tickets/fase-1/README.md) · [Resultados](specs/fase-1-resultados.md). Lista de Chile guardada, abre en el último Canal, Banner de canal con el diseño nuevo, tres formas de uso. |
| 2 | `v0.3.x` | Navegar ✅ | [Spec](specs/fase-2-navegar.md) · [Tickets](tickets/fase-2/README.md) · [Resultados](specs/fase-2-resultados.md). Sin release propio: salió dentro de `v0.4.x`. Selector de canales con columna de Grupos; Favoritos como Lista activable; números del control; dirección visual *Archivo ámbar*. |
| 3 | `v0.4.0` | Mis Listas ✅ | [Spec](specs/fase-3-mis-listas.md) · [Tickets](tickets/fase-3/README.md) · [Resultados](specs/fase-3-resultados.md). Releases `v0.4.0` a `v0.4.3`, probada en el televisor (03-12-2026). Agregar Listas por URL, cambiar, eliminar y actualizar; Favoritos globales; ocultar Canales; Ajustes. Catálogo de iptv-org (v0.4.1). |
| 4 | `v0.5.0` | App instalable (PWA) | [Spec](specs/fase-4-app-instalable.md) · [Tickets](tickets/fase-4/README.md). La web es también una Progressive Web App: se instala en el teléfono y el computador, abre a pantalla completa con su ícono y arranca sin red con la Lista guardada. |
| 5 | `v0.6.0` | Chile completo | [Spec](specs/fase-5-chile-completo.md) · [Tickets](tickets/fase-5/README.md) · [Issue #77](https://github.com/nicosmico/verteles/issues/77). Lista **Verteles Chile**. Una sola Lista de Chile con la mayor cantidad de Canales y Fuentes: unifica la Lista de Alplox, la de iptv-org y otras listas públicas con canales chilenos; reconoce el mismo Canal aunque cambie su nombre (limpieza de nombres y tabla de equivalencias); numera primero los Canales principales; prueba las Fuentes y pone primero las que responden. |
| 6 | `v0.7.0` | Publicación del TV | El pipeline firma el `.wgt` (certificado de Samsung como secreto de GitHub) y lo adjunta a cada Release; un comando instala en el televisor la versión de un Release, sin compilar en el computador. |
| 7 | `v0.8.0` | LG | Plataforma webOS. |
| 8 | `v0.9.0` | Android TV | Wrapper nativo con adaptador `Player` sobre ExoPlayer. |
| 9 | `v0.10.0` | Buscar | Teclado propio en pantalla con resultados en vivo. |
| 10 | — | Tienda de Samsung | Evaluar publicar en la tienda de Samsung (Seller Office): requisitos, revisión y costos. Solo investigación. |

**Análisis de mejoras (al final):** tiempo hasta el primer cuadro al abrir y al hacer Zapping. La app pide el Canal a los ~0,6 s; el resto (1,4–3,3 s en el televisor) es de AVPlay y del servidor del Canal. Probar el *buffering* inicial de AVPlay (`setBufferingParam`) y medir en el televisor. Ver [resultados de la fase 1](specs/fase-1-resultados.md).

**Después:** ordenar Listas (y con eso los Números de canal), EPG, pistas de audio y subtítulos, Formato de imagen por canal (Original, Estirar, Zoom; un primer intento en v0.4.5 se quitó porque en el iPhone la imagen no cambiaba), calidad manual, agregar Listas con un QR desde el celular, publicación en Firebase, y una sección de aviso legal en la app: Verteles es solo un reproductor de IPTV y cada persona es responsable de las Listas que carga.

## Modelo de control remoto (base para las fases 1, 2 y 9)

- La app abre en el último Canal visto, en pantalla completa.
- **↑/↓ o CH+/CH−**: Zapping con Banner de canal (4 s).
- **OK**: abre el Selector de canales con el foco en el Canal actual. ↑↓ recorre, OK sintoniza, **←** pasa a la columna de Grupos (Favoritos, Todos, Grupos de la Lista; al final *Listas* y *Ajustes*).
- **Back**: cierra lo que esté abierto; en pantalla completa, dos veces sale de la app.
- **Números**: salto directo por Número de canal.
- **Favorito**: tecla de color o mantener OK.
