# Instalar Verteles en un televisor Samsung

Guía para instalar el build de Tizen en un televisor en modo desarrollador. Se probó el 28-11-2026 en un Samsung QN50QEF1AGXZS (2025, Tizen 9.0) desde un Mac con Apple Silicon. Los pasos 1 a 4 se hacen **una sola vez**.

## 1. Instalar el SDK de Tizen (con la extensión de VS Code)

La forma más simple de tener el SDK es la extensión **Tizen** de VS Code: instala un SDK completo en `~/.tizen-extension-platform/`, con `tz` (empaqueta y firma), `sdb` (habla con el televisor) y el gestor de certificados. Los scripts del proyecto usan ese SDK; no hace falta Tizen Studio ni Docker.

1. Instala VS Code y, dentro, la extensión **Tizen** (de Samsung).
2. Ábrela una vez y deja que descargue el SDK.
3. Comprueba que exista `~/.tizen-extension-platform/server/sdktools/data/tools/tizen-core/tz`.

Si usas otro SDK (por ejemplo Tizen Studio), define `TIZEN_SDK_DIR` y `TIZEN_PROFILES_XML` en `.env.local` (ver `.env.example`).

## 2. Activar el modo desarrollador en el televisor

En los modelos **2024 en adelante** el código ya no se ingresa en la pantalla de Apps, sino en su configuración:

1. Computador y televisor en la misma red. Anota la IP del computador (en Mac: `ipconfig getifaddr en0`).
2. En el televisor: **Home → Apps** y entra al **engranaje (configuración de Apps)** del banner superior.
3. Presiona **`123`** en el control para abrir el teclado numérico en pantalla y marca **1 2 3 4 5** rápido (hay unos 5 segundos). Si no aparece nada, prueba **0 0 0 0 0**.
4. En la ventana **Developer mode**: actívalo (**On**) y escribe la IP del computador en **Host PC IP**.
5. **Reinicio completo**: mantén presionado el botón de encendido del control hasta que el televisor se apague y vuelva a mostrar el logo.
6. En **Apps** debe verse arriba el texto **"Developer Mode"**.

Modelos anteriores a 2024: el código se marca directamente en la pantalla de Apps.

**IP del televisor**: *Configuración → General → Red → Estado de la red*. También se puede encontrar desde el computador, porque los televisores Samsung responden en el puerto 8002:

```bash
curl -sk https://<ip-candidata>:8002/api/v2/   # responde con el modelo y "developerMode"
```

## 3. Certificado de Samsung

Un televisor solo instala apps firmadas con un certificado de **autor** y uno de **distribuidor** que incluya el **DUID** del televisor. Se crean una vez con la cuenta Samsung desde la extensión (**Tizen → Certificate Manager → Samsung → TV**), con el televisor conectado para que agregue su DUID.

Dónde quedan:

- Certificados: `~/SamsungCertificate/<perfil>/author.p12` y `distributor.p12`.
- Perfil de firma (apunta a esos archivos y guarda sus contraseñas cifradas): `~/.tizen-extension-platform/server/sdktools/sdk-data/profile/profiles.xml`.
- Para ver los perfiles: `~/.tizen-extension-platform/server/sdktools/data/tools/tizen-core/tz security-profiles list`.

Nunca se suben al repo. **Respáldalos** (gestor de contraseñas o carpeta cifrada) junto con sus contraseñas: sin el certificado de autor no se puede actualizar la app instalada sin desinstalarla, y el de distribuidor solo sirve para los televisores cuyo DUID incluye.

## 4. Configurar el proyecto

Copia `.env.example` a `.env.local` (ignorado por git) y completa:

```bash
TV_IP=192.168.18.7        # IP del televisor
TIZEN_PROFILE=Verteles    # perfil del paso 3
```

## 5. Instalar y abrir (un comando)

```bash
npm ci
npm run tizen:deploy      # build de Tizen → firma → instala → abre
```

También por separado: `tizen:package` (deja `verteles.wgt` firmado), `tizen:install` y `tizen:run`.

Qué hace por dentro: `npm run build:tizen`, comprime `dist-tizen/` en un `.wgt`, lo firma con `tz pack` y el perfil, lo copia al televisor con `sdb push` y lo instala con el instalador de Samsung (`vd_appinstall`). No usa `tz install`, porque primero intenta desinstalar una app con un id deducido del nombre del archivo y se detiene si no existe.

La app abre en **Diagnóstico**, que muestra versión, modelo, firmware y versiones de Tizen y Chromium.

## Instalar una versión publicada

Cada versión tiene su tag (ADR-0011). Para instalarla tal cual se publicó:

```bash
git checkout v0.1.0
npm ci
VERTELES_VERSION=0.1.0 npm run tizen:deploy
```

En builds locales sin `VERTELES_VERSION`, Diagnóstico muestra `dev`.

## Ícono de la app

`config.xml` apunta a `icon.png`, un cuadrado de **1024×1024 px**. El launcher de Tizen 9 dibuja los íconos cuadrados, así que un PNG de 512×423 (el tamaño clásico de Smart Hub) quedaba con bandas arriba y abajo; y el panel es 4K, donde el Home dibuja los íconos a más de 512 px, por lo que uno de 512 se estiraba y se veía borroso. A 1024 el launcher reduce en vez de ampliar. `scripts/brand-icons.mjs` rasteriza `docs/design/icono-app.svg` (vectorial) directo a ese tamaño: a sangre completa, sin borde y con el contenido escalado al 72 % (se lee más nítido en el launcher 4K que al 92 %). Para regenerarlo: `node scripts/brand-icons.mjs`. Los demás íconos (web y Now Playing) se regeneran con el mismo script.

## Problemas conocidos

- **No aparece la ventana de Developer mode**: en modelos 2024+ el código va en la configuración de Apps (paso 2). Revisa también que el televisor tenga internet y sesión iniciada en la cuenta Samsung.
- **`sdb connect` no conecta** (`failed to connect` o `target not found`): el televisor solo acepta la IP configurada en *Host PC IP*, y la del computador puede cambiar (por ejemplo, al despertar de reposo). Compara `ipconfig getifaddr en0` con el `developerIP` que muestra `curl -sk https://<ip-tv>:8002/api/v2/`; si difieren, actualiza *Host PC IP* (paso 2) y reinicia el televisor. Para que no vuelva a pasar, reserva una IP fija para el computador en el router (reserva DHCP).
- **`sdb connect` sigue sin conectar con la IP correcta** (pasó el 28-11-2026 al cambiar de red): el servidor `sdb` del computador quedó con la red anterior. Reinícialo con `~/.tizen-extension-platform/server/sdktools/data/tools/sdb kill-server` y vuelve a conectar.
- **La instalación falla por la firma**: el DUID del televisor no está en el certificado de distribuidor. Vuelve a crearlo con el televisor conectado.
- **Pantalla negra al abrir**: el build de Tizen debe cargar JS como script clásico, no como módulo (lo cubre el e2e `e2e/tizen.spec.ts`).
