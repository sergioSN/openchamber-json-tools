# JSON Tools para OpenChamber

[English](README.md) · [Descargar el ZIP instalable](https://raw.githubusercontent.com/sergioSN/openchamber-json-tools/13d86ec27d0d35901aff7360052ceddb59beb044/v1.0.1/openchamber-json-tools.zip) · [SHA-256](https://raw.githubusercontent.com/sergioSN/openchamber-json-tools/13d86ec27d0d35901aff7360052ceddb59beb044/v1.0.1/SHA256SUMS)

Pega una línea de log, pulsa **Extraer** y abre **Árbol** para localizar una excepción. La línea original se conserva en su propia pestaña. JSON Tools funciona dentro de OpenChamber y es independiente del editor de Archivos.

![Una línea de log de ejemplo y su resultado con formato en JSON Tools](docs/images/formatted-es.png)

## Instalar

1. En OpenChamber **2.11.0 o posterior**, abre **Configuración → Extensiones → Añadir extensión**.
2. Pega la dirección de Git de abajo o selecciona el [ZIP de JSON Tools 1.0.1](https://raw.githubusercontent.com/sergioSN/openchamber-json-tools/13d86ec27d0d35901aff7360052ceddb59beb044/v1.0.1/openchamber-json-tools.zip). Ambas opciones incluyen el panel compilado.
3. Pulsa **Añadir** y activa la extensión. Busca el icono `{…}` junto a **JSON Tools** en la barra lateral. Abre la extensión y pulsa **Ejemplo**.

```text
https://github.com/sergioSN/openchamber-json-tools.git
```

## Analizar un log

Prueba esta línea ficticia en **Entrada**.

```text
2026-04-08 WARN {"context":{"error":"Invalid currency","orderId":9007199254740993},"retry":false}
```

Pulsa **Extraer**, selecciona **Árbol** y busca `currency`. Copia el mensaje o su ruta JSON Pointer, `/context/error`. Cambia a **Compacto** para copiar todo el evento en una línea. El identificador del pedido se conserva como `9007199254740993`.

![Vista de árbol con la excepción del ejemplo desplegada](docs/images/tree-es.png)

| Tarea | Cómo hacerlo |
| --- | --- |
| Validar | Pega el JSON para validarlo automáticamente o pulsa **Ctrl / ⌘ + Intro**. Pulsa el error para ir a la línea y columna. El formato JSON no admite comentarios ni comas finales. |
| Leer valores largos | Alterna entre **Formato** con 2 o 4 espacios, **Compacto** y **Árbol**. Activa el ajuste de líneas o busca con **Ctrl / ⌘ + F** en cualquiera de los dos editores. |
| Comparar eventos | Pulsa **+** para abrir otra pestaña. Cada entrada tiene su propio historial de deshacer. Puedes tener hasta 12 pestañas abiertas. |
| Abrir JSON dentro de otro JSON | **Decodificar** abre una cadena que contiene un objeto o una lista en otra pestaña. En el árbol, pulsa el **+** junto a una cadena con JSON para inspeccionarla. |
| Analizar varios eventos | **Unir líneas** combina hasta 10 000 objetos o listas completos, uno por línea, en una lista en otra pestaña. |
| Copiar un campo | En el árbol puedes copiar un valor o su [ruta JSON Pointer](https://www.rfc-editor.org/rfc/rfc6901). Las cadenas se copian como texto decodificado. En Árbol, el botón principal **Copiar** copia el documento completo en formato compacto. |

Al aplicar formato se conservan el orden, las claves repetidas, los números tal como se escribieron y los escapes de las cadenas. El pie muestra cuántas claves se repiten. Una ruta JSON Pointer no distingue dos claves idénticas dentro del mismo objeto.

## Privacidad y límites

- El panel no solicita permisos de acceso al proyecto. El análisis y la búsqueda se ejecutan localmente en la extensión. El panel no envía los logs a ningún modelo de IA ni servicio externo. **Copiar** envía el contenido elegido al portapapeles mediante OpenChamber o el navegador. Si la copia automática está bloqueada, puedes copiar el texto seleccionado manualmente.
- Las pestañas solo se guardan en memoria. Copia lo que necesites antes de cerrar el panel o recargar la página. La extensión pide confirmación al cerrar una pestaña con contenido. En página completa también avisa a OpenChamber de los datos sin guardar si la versión lo permite.
- Se admiten hasta 1 000 000 de unidades UTF-16, 100 000 elementos léxicos y 128 niveles por documento. Si la sangría hace que el resultado supere los 5 000 000 de unidades, se activa **Compacto**.
- Para saltar a definiciones en el editor de código, consulta [Go to Definition](https://github.com/sergioSN/openchamber-go-to-definition). Puedes instalar cada extensión por separado.

## Desarrollo

Usa Node.js 24.14 o posterior y pnpm 12.30.1. Con Corepack, ejecuta `corepack enable pnpm` una vez para usar la versión fijada en `package.json`. Las pruebas web se han ejecutado con Node 24, OpenChamber Web 2.11.1 y Chromium.

```sh
pnpm install --frozen-lockfile
pnpm run lint
pnpm run bundle
```

El último comando ejecuta las pruebas unitarias, regenera `panel/main.js` y `NOTICE`, valida el manifiesto con el SDK de OpenChamber y comprueba el contenido de `dist/openchamber-json-tools.zip`. Encontrarás la suma de verificación en `dist/SHA256SUMS`.

Para probar la instalación necesitas Chrome o Chromium y un ejecutable de OpenChamber Web. La prueba arranca un servidor temporal en localhost, instala el ZIP desde la interfaz y copia datos ficticios al portapapeles del navegador de prueba.

```sh
mkdir -p dist/host
pnpm --dir dist/host add --ignore-workspace --ignore-scripts --save-exact @openchamber/web@2.11.1
pnpm run test:web
TEST_LOCALE=es pnpm run test:web
```

Puedes definir `OPENCHAMBER_BIN` o `CHROME_BIN` para usar una instalación existente. Usa `SCREENSHOTS=1` para actualizar las capturas del idioma seleccionado. Las [reglas del proyecto](AGENTS.md) indican la versión del arnés de desarrollo.

[Licencia MIT](LICENSE) · [Avisos de terceros](NOTICE)
