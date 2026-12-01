<img src="assets/img/logo.svg" alt="" width="64" height="64">

# Mendoza Mesh

Sitio didáctico en castellano sobre **LoRa** y **Meshtastic®** para principiantes, makers y
radioaficionados de Mendoza, Argentina.

Es un sitio estático (HTML, CSS y JavaScript sin frameworks) publicado en GitHub Pages:
**https://juliocesarmarquez.github.io/mendoza-mesh/**

> **Estado:** sitio completo, con el rediseño de noviembre de 2026: interfaz renovada, escena 3D
> con three.js y página de Contacto. Desde el 30/11/2026, Inicio es un **explorador de la malla**
> nocturno e interactivo (ver [Explorador de la malla](#explorador-de-la-malla)). La sección Mapa se retiró para rehacerla más adelante (ver
> [Recuperar el mapa](#recuperar-el-mapa)). Antes de publicar, revisá la lista de
> [pendientes](#antes-de-publicar) y [`VERIFICAR.md`](VERIFICAR.md).

## Estructura

```
index.html            Inicio
lora.html             ¿Qué es LoRa?
meshtastic.html       Meshtastic y la malla (con diagrama SVG)
configurar.html       Cómo configurar un nodo (6 pasos)
glosario.html         Glosario (48 términos, con buscador)
equipos.html          Equipos recomendados
laboratorio.html      Simulador, calculadora, quiz
preguntas.html        Preguntas frecuentes (8, desplegables)
comunidad.html        Agenda y canales de la comunidad
contacto.html         Formulario de contacto (arma un correo, no envía datos a ningún servidor)
404.html              Página no encontrada
robots.txt · sitemap.xml · .nojekyll
assets/css/tokens.css Paleta, tipografías, escala tipográfica y movimiento (modo claro, oscuro y zona nocturna)
assets/css/base.css   Estilos y componentes compartidos
assets/css/portada.css  Estilos exclusivos de Inicio
assets/js/tema.js     Tema claro/oscuro (se carga en <head>)
assets/js/nav.js      Menú desplegable para pantallas angostas
assets/js/interfaz.js Cabecera, índice con la sección actual, aparición al hacer scroll y carga de la escena 3D
assets/js/escena/     Escena 3D (módulos ES): escena.js, terreno.js, materiales.js (shaders), malla.js, inundacion.js (simulador) y explorador.js (interfaz)
assets/js/glosario.js Buscador del glosario (ignora tildes y mayúsculas)
assets/js/{simulador,calculadora,quiz}.js  Elementos del laboratorio
assets/js/formulario.js  Formularios que arman un correo (mailto:), con validación accesible
assets/css/laboratorio.css  Estilos del laboratorio
.github/workflows/publicar.yml  Revisa el sitio y lo publica con cada push a main
assets/img/           Logo, favicon, imagen Open Graph, curvas de nivel y silueta de la cordillera
vendor/three/         Subconjunto de three.js 0.186.1 (MIT), generado con herramientas/empaquetar_three.sh
assets/fonts/         Atkinson Hyperlegible y Fraunces (woff2) con sus licencias OFL
herramientas/         Scripts de mantenimiento (ver abajo)
VERIFICAR.md          Todo lo que falta confirmar
```

## Ver el sitio en tu computadora

```sh
python3 -m http.server 8000
# abrí http://localhost:8000
```

## Publicar en GitHub Pages

1. Creá un repositorio **público** en GitHub (por ejemplo, `mendoza-mesh`) y subí esta carpeta:
   ```sh
   git init && git add . && git commit -m "Primera versión de Mendoza Mesh"
   git branch -M main
   git remote add origin https://github.com/<tu-usuario>/mendoza-mesh.git
   git push -u origin main
   ```
2. En *Settings → Pages → Build and deployment*, elegí **Source: GitHub Actions**. El workflow
   `.github/workflows/publicar.yml` publica el sitio con cada push a `main`. Antes de publicar
   corre `revisar_enlaces.py` y `contraste.py`: si alguno falla, queda publicada la versión anterior.
3. Reemplazá la URL provisoria por la definitiva y subí el cambio:
   ```sh
   python3 herramientas/cambiar_url.py https://<tu-usuario>.github.io/mendoza-mesh/
   ```
4. ¿Dominio propio? Creá un archivo `CNAME` con el dominio (por ejemplo, `www.tu-dominio.org`),
   configuralo en *Settings → Pages → Custom domain* y usá esa dirección en el paso 3.

El sitio usa rutas relativas, así que funciona igual en `usuario.github.io/mendoza-mesh/` que en un dominio propio.

## Antes de publicar

- [ ] Resolver los pendientes de [`VERIFICAR.md`](VERIFICAR.md): tus decisiones (titular, contacto, canales, agenda y relación con el canal MendozaMesh) y la categoría de LoRa ante ENACOM.
- [ ] Poner la dirección de contacto real (ver [Editar contenido](#editar-contenido)).
- [ ] Reemplazar la agenda de ejemplo y completar los canales de la comunidad.
- [x] Reemplazar la URL provisoria con `herramientas/cambiar_url.py` (hecho: https://juliocesarmarquez.github.io/mendoza-mesh/).
- [ ] Correr `python3 herramientas/revisar_enlaces.py --externos --verificar` y que no queden problemas.

## Editar contenido

- **Cabecera y pie:** editalos solo en `index.html` y corré `python3 herramientas/sincronizar_plantilla.py`.
- **Dirección de contacto del formulario:** en `contacto.html`, cambiá `mendozamesh@example.org` en
  el atributo `data-correo` y en el `action="mailto:…"` del formulario, en el enlace «Abrir el
  correo de nuevo» y en los dos textos `<span class="correo-contacto">`.
- **Campos del formulario:** `assets/js/formulario.js` se configura con atributos, sin tocar el
  JavaScript. Cada campo que va al correo lleva `data-etiqueta`; los obligatorios, `required` y
  `data-error-requerido`; el mensaje, `data-limite` y un `#<id>-contador`. Los motivos se
  preseleccionan con `contacto.html?motivo=<data-clave>` (por ejemplo, `?motivo=nodo`).
- **Agenda:** en `comunidad.html`, cada actividad es un `<article class="evento">` dentro de la lista
  `.agenda`. Copiá uno, cambiá la fecha (también en `<time datetime="…">`), el tipo
  (`evento__tipo--encuentro`, `--instalacion` o `--taller`), el título y la descripción. Borrá el
  aviso de «Agenda de ejemplo» cuando cargues fechas reales.
- **Preguntas frecuentes:** en `preguntas.html`, cada pregunta es un `<details>` con su `<summary>`.
- **Marcadores `[verificar]`:** son `<span class="verificar">[…]</span>`. Cuando resuelvas uno, borrá
  el span, corregí el texto si hace falta y pasá el ítem a «Resueltos» en `VERIFICAR.md`.

## Herramientas de mantenimiento

| Script | Para qué sirve |
|---|---|
| `python3 herramientas/revisar_enlaces.py` | Revisa enlaces internos y anclas, metadatos (title, description, canonical, Open Graph), títulos, `alt` e ids duplicados. Con `--externos` consulta también los enlaces externos y con `--verificar` lista los marcadores pendientes. |
| `python3 herramientas/cambiar_url.py <url>` | Reemplaza la URL provisoria en las metaetiquetas, `robots.txt` y `sitemap.xml`. Con `--probar` solo muestra qué cambiaría. |
| `python3 herramientas/contraste.py` | Comprueba el contraste WCAG de cada par de colores en modo claro, oscuro y en la zona nocturna. `--md` imprime las tablas de abajo. |
| `node herramientas/probar_inundacion.mjs` | Prueba el simulador de inundación gestionada (`assets/js/escena/inundacion.js`): límite de saltos, roles, cancelaciones, ACK implícito y determinismo. Necesita Node.js 18 o más nuevo. |
| `python3 herramientas/sincronizar_plantilla.py` | Copia la cabecera y el pie de `index.html` a todas las páginas y marca la página actual en el menú. Usalo cada vez que cambies el menú o el pie. |
| `python3 herramientas/generar_imagenes.py` | Regenera la imagen Open Graph (1200×630) y el ícono de iOS con Chrome sin interfaz. |
| `sh herramientas/empaquetar_three.sh` | Regenera `vendor/three/three.min.js` (ver [Escena 3D](#escena-3d)). Necesita Node.js y npm. |

La cabecera y el pie están repetidos en cada HTML a propósito: así el sitio funciona sin
JavaScript y sin paso de compilación. **Editalos solo en `index.html`** y después corré el
script de sincronización.

## Escena 3D

Inicio y la banda de cabecera de las páginas internas muestran la cordillera de noche, a la luz de
la luna, con una malla de nodos ficticios. En las cabeceras es **decorativa** (`aria-hidden`): los
mensajes saltan solos de nodo en nodo. En Inicio es el explorador interactivo (ver abajo).

- **El paisaje** (`terreno.js` y `materiales.js`) usa shaders propios, sin texturas ni archivos
  extra:
  - Relieve con normales suaves y detalle fino de roca (la normal se inclina con un ruido).
  - Nieve con borde irregular, que no se queda en las paredes.
  - Valle con un mosaico de fincas: viñedos con hileras, callejones y acequias.
  - Resplandor de los pueblos y una cordillera lejana detrás de la frontal.
  - Perspectiva atmosférica y bruma que se corre despacio en las quebradas.
  - Cielo con la Vía Láctea, el halo de la luna y nubes finas que pasan (tapan la luna y las
    estrellas).
  - Estrellas y luces del valle que titilan.
- **Determinista.** El ruido de los shaders es un hash, sin `Math.random`: el paisaje es el mismo en
  cada visita.

- **Cuándo se carga.** `assets/js/interfaz.js` pide `assets/js/escena/escena.js` solo si el
  navegador soporta módulos y WebGL 2, no pediste reducir el movimiento, no está activado el ahorro
  de datos y (en las cabeceras) la pantalla mide 40rem o más. Espera a que la página termine de
  cargar, a un momento libre y a que el contenedor se vea. No afecta la primera pintura.
- **Respaldo.** Mientras tanto, y si algo falla, se ve la ilustración SVG (Inicio) o las crestas de
  CSS (cabeceras). El lienzo aparece encima solo cuando el primer cuadro está listo.
- **Encuadre.** En las cabeceras, la cumbre más alta queda debajo del último renglón del texto. En
  el explorador, la malla se centra en la zona libre a la derecha del panel (`setViewOffset`) y la
  cámara se aleja hasta que entra entera, de las cumbres al valle.
- **Rendimiento.** Una llamada de dibujo por tipo de objeto, sin crear objetos dentro del bucle,
  resolución limitada (2× en computadoras, 1,5× en celulares) y 30 cuadros por segundo en
  celulares y cabeceras. En celulares y cabeceras el ruido de los shaders tiene menos octavas. Se pausa fuera de pantalla y con la pestaña oculta. Se destruye si se
  activa la reducción de movimiento o se pierde el contexto WebGL.
- **Calidad que se ajusta sola.** Si el WebGL es por software (sin placa de video), la escena no
  arranca y queda el respaldo. Si no, se mide la mediana del tiempo entre cuadros: cuando pasa 1,5
  veces la meta, la resolución del lienzo baja de a un escalón (unos ×0,75 cada vez, hasta tres, nunca por
  debajo de 0,5 píxeles por píxel CSS). Si bajarla no mejora nada, vuelve atrás. Una cabecera
  lenta se apaga. La portada, de a un paso, pasa a 30 cuadros por segundo y después al modo liviano
  (`.escena-liviana` en `<html>`: sin desenfoques ni máscara en el lienzo, paneles casi opacos con
  `--panel-liviano`). Si igual va a menos de 12 cuadros por segundo, se apaga y queda el respaldo.
  Firefox, cuando compone la página por software, iba a 15 cuadros por segundo por el desenfoque de
  los paneles sobre el lienzo; con el modo liviano, a 60.
- **Probado en** Chrome (con GPU y por software), WebKit 27 y Firefox 159 (motores de Playwright,
  sin interfaz). Falta probar en Safari y en celulares reales.
- **Colores.** Se leen de los tokens del contenedor. Dentro de la zona nocturna son siempre los de
  la noche, elijas el tema que elijas.
- **Convención de código.** Los módulos de `assets/js/escena/` usan JavaScript moderno (`const`,
  funciones flecha, `import`): es la única excepción a la regla ES5 del sitio, porque solo los
  cargan navegadores con módulos y WebGL 2.

### Explorador de la malla

El hero de Inicio funciona como un panel de control: a la izquierda, el título, cifras de Meshtastic
y la lista de nodos; a la derecha, la escena con los controles («Simulación», límite de saltos de 1
a 7, enviar al azar, pausa y pantalla completa) y la ficha de telemetría del nodo elegido.

- **La simulación** (`inundacion.js`) sigue la inundación gestionada que explica `meshtastic.html`:
  límite de saltos, espera según el SNR, cancelación de los CLIENT que escuchan otra
  retransmisión, roles ROUTER, ROUTER_LATE y CLIENT_MUTE, duplicados y ACK implícito. Es
  determinista y no tiene dependencias, así que se prueba con `node herramientas/probar_inundacion.mjs`.
- **La malla** (`malla.js`) ubica 14 nodos ficticios (9 en celulares, 7 en las cabeceras) en el
  valle, las lomas y las cumbres, con nombre, rol y batería simulada. Hay enlace donde hay línea de
  vista sobre el terreno; si un nodo queda aislado, se lo une con el enlace más corto.
- **La interfaz** (`explorador.js`) muestra la lista, la ficha (con lo que le pasó al nodo en el
  último mensaje) y anuncia el resultado de los mensajes que mandás en una región `aria-live`.
  Mientras la ficha está abierta, los mensajes automáticos esperan.
- **Interacción:** arrastrar gira la vista (doble clic la vuelve al inicio); tocar un nodo manda un
  mensaje desde él. La rueda acerca la vista solo en pantalla completa. En el celular, el gesto
  vertical sigue desplazando la página.
- **Accesibilidad:** el lienzo es `aria-hidden`; la lista de nodos (botones) hace todo lo mismo con
  el teclado, y Esc cierra la ficha. Sin escena, la lista y los controles quedan ocultos y se ve una
  invitación al simulador del Laboratorio.
- **Honestidad:** el chip dice «Simulación», los nombres son ficticios y la ficha aclara
  «Telemetría simulada».

### Regenerar three.js

`vendor/three/three.min.js` es un subconjunto de three.js 0.186.1 empaquetado con esbuild (unos
540 KB, 135 KB con gzip). Contiene solo las clases que lista `herramientas/three/entrada.js`. Si la
escena necesita otra clase, agregala ahí y corré:

```sh
sh herramientas/empaquetar_three.sh
```

El script descarga three.js y esbuild (versiones fijas) en una carpeta temporal, fuera del
repositorio. El sitio sigue sin paso de compilación: el archivo generado se sube al repositorio.

## Formulario de contacto

`contacto.html` arma un correo (`mailto:`) que la persona manda desde su propio programa de correo:
no hay servidor ni servicios de terceros. Si el programa de correo no se abre (por ejemplo, con
Gmail u Outlook en el navegador), el panel «Tu correo está listo» permite copiar el texto y la
dirección. El mensaje se limita a 1500 caracteres, porque algunos programas cortan los enlaces
`mailto:` muy largos. Sin JavaScript, el formulario se envía igual con
`enctype="text/plain"` y valida el navegador.

## Recuperar el mapa

La sección Mapa (mapa de nodos de Cuyo con Leaflet, ingesta MQTT y su workflow) se retiró el
23/11/2026 para rehacerla más adelante. Desde el 01/12/2026 el sitio cubre solo Mendoza: si vuelve,
hay que recortarla a esa provincia. Su último estado quedó en la etiqueta git `mapa-v1`:

```sh
git checkout mapa-v1 -- mapa.html assets/js/mapa.js assets/css/mapa.css vendor/leaflet data ingesta .github/workflows/actualizar-mapa.yml
```

Ese workflow también publicaba el sitio: si lo recuperás, borrá `publicar.yml` para que no haya dos
publicaciones a la vez, y volvé a agregar el ítem «Mapa» en la navegación de `index.html`.

## Cómo agregar un término al glosario

Cada término de `glosario.html` es un bloque como este, dentro de la sección de su letra y en orden alfabético:

```html
<div class="termino">
  <dt id="mi-termino"><dfn>Mi término</dfn> <span class="original">(<span lang="en">original en inglés</span>)</span></dt>
  <dd>
    <p>Explicación simple primero.</p>
    <p>Detalle técnico después.</p>
    <p class="relacionados">Relacionado: <a href="#otro-termino">Otro término</a>.</p>
  </dd>
</div>
```

El `id` es el ancla que usan las otras páginas (`glosario.html#mi-termino`): en minúsculas, sin tildes y con guiones.
El buscador lo encuentra solo, sin tocar el JavaScript.

## Diseño

- **Paleta** inspirada en el paisaje de Mendoza: vino (Malbec), ocre, verde viñedo y azul cordillera,
  sobre arena (modo claro) o noche andina (modo oscuro). Todos los colores son variables CSS en
  `assets/css/tokens.css`.
- **Tipografía:** Atkinson Hyperlegible para el texto (diseñada por el Braille Institute para
  máxima legibilidad) y Fraunces para los títulos. Las dos están alojadas en el sitio, sin pedidos
  a servidores externos.
- **Tema:** respeta la preferencia del sistema; el botón de la cabecera la cambia y la elección se
  recuerda en ese navegador.
- **Lenguaje visual:** un «cuaderno de campo de radio andino». Hay curvas de nivel de fondo, crestas
  de la cordillera como separadores (`assets/img/cordillera.svg`, usado como máscara CSS) y
  coordenadas y frecuencias en tipografía monoespaciada. También hay un grano de papel muy sutil.
  En cada página interna, la banda de cabecera muestra el cielo y la cordillera, y las páginas de
  la ruta suman una mini ruta con el paso actual.
- **Zona nocturna:** el explorador de Inicio, su cabecera y las bandas de las páginas internas son
  siempre de noche, como un panel de control (paneles de vidrio, chips y datos en monoespaciada).
  Usan su propio bloque de tokens (`.nocturno` en `tokens.css`), que no depende del tema elegido.
- **Accesibilidad:**
  - Enlace «Saltar al contenido», foco visible, menú con `aria-expanded` y cierre con Esc.
  - Un solo `h1` por página y títulos sin saltos de nivel.
  - Formularios con etiquetas, ayudas y un resumen de errores que recibe el foco.
  - Animaciones (incluida la escena 3D, la aparición al hacer scroll y la barra de lectura)
    desactivadas con `prefers-reduced-motion`.
  - Cabecera fija que nunca tapa el foco ni las anclas (`scroll-padding-top`), e índice
    «En esta página» que marca la sección actual con `aria-current`.
- **Sin dependencias externas en tiempo de ejecución:** las tipografías y todo el código están en
  el repositorio. El sitio no hace pedidos a otros servidores.

<details>
<summary><strong>Tablas de contraste (WCAG 2.x, generadas con <code>contraste.py --md</code>)</strong></summary>

| Texto / elemento | Fondo | Uso | Claro | Oscuro | Mínimo |
|---|---|---|---|---|---|
| `--texto` | `--fondo` | texto | 14.89:1 ✅ | 15.33:1 ✅ | 4.5:1 |
| `--texto` | `--superficie` | texto | 16.04:1 ✅ | 13.65:1 ✅ | 4.5:1 |
| `--texto` | `--superficie-2` | texto | 13.21:1 ✅ | 12.03:1 ✅ | 4.5:1 |
| `--texto` | `--cielo-alto` | texto | 13.18:1 ✅ | 16.26:1 ✅ | 4.5:1 |
| `--texto` | `--vino-tenue` | texto | 13.28:1 ✅ | 13.31:1 ✅ | 4.5:1 |
| `--texto-suave` | `--fondo` | texto | 7.69:1 ✅ | 9.53:1 ✅ | 4.5:1 |
| `--texto-suave` | `--superficie` | texto | 8.29:1 ✅ | 8.49:1 ✅ | 4.5:1 |
| `--texto-suave` | `--superficie-2` | texto | 6.83:1 ✅ | 7.48:1 ✅ | 4.5:1 |
| `--texto-suave` | `--cielo-alto` | texto | 6.81:1 ✅ | 10.11:1 ✅ | 4.5:1 |
| `--texto-suave` | `--vino-tenue` | texto | 6.86:1 ✅ | 8.27:1 ✅ | 4.5:1 |
| `--vino` | `--fondo` | texto | 9.32:1 ✅ | 9.46:1 ✅ | 4.5:1 |
| `--vino` | `--superficie` | texto | 10.04:1 ✅ | 8.42:1 ✅ | 4.5:1 |
| `--vino` | `--superficie-2` | texto | 8.27:1 ✅ | 7.42:1 ✅ | 4.5:1 |
| `--vino` | `--cielo-alto` | texto | 8.25:1 ✅ | 10.03:1 ✅ | 4.5:1 |
| `--vino` | `--vino-tenue` | texto | 8.32:1 ✅ | 8.21:1 ✅ | 4.5:1 |
| `--vino-hover` | `--fondo` | texto | 11.82:1 ✅ | 12.01:1 ✅ | 4.5:1 |
| `--vino-hover` | `--superficie` | texto | 12.73:1 ✅ | 10.70:1 ✅ | 4.5:1 |
| `--vino-hover` | `--superficie-2` | texto | 10.49:1 ✅ | 9.42:1 ✅ | 4.5:1 |
| `--vino-hover` | `--cielo-alto` | texto | 10.46:1 ✅ | 12.74:1 ✅ | 4.5:1 |
| `--vino-hover` | `--vino-tenue` | texto | 10.54:1 ✅ | 10.43:1 ✅ | 4.5:1 |
| `--ocre` | `--fondo` | texto | 5.91:1 ✅ | 9.10:1 ✅ | 4.5:1 |
| `--ocre` | `--superficie` | texto | 6.37:1 ✅ | 8.10:1 ✅ | 4.5:1 |
| `--ocre` | `--superficie-2` | texto | 5.25:1 ✅ | 7.14:1 ✅ | 4.5:1 |
| `--ocre` | `--cielo-alto` | texto | 5.24:1 ✅ | 9.65:1 ✅ | 4.5:1 |
| `--ocre` | `--vino-tenue` | texto | 5.28:1 ✅ | 7.90:1 ✅ | 4.5:1 |
| `--verde` | `--fondo` | texto | 5.91:1 ✅ | 10.04:1 ✅ | 4.5:1 |
| `--verde` | `--superficie` | texto | 6.37:1 ✅ | 8.94:1 ✅ | 4.5:1 |
| `--verde` | `--superficie-2` | texto | 5.25:1 ✅ | 7.88:1 ✅ | 4.5:1 |
| `--verde` | `--cielo-alto` | texto | 5.24:1 ✅ | 10.65:1 ✅ | 4.5:1 |
| `--verde` | `--vino-tenue` | texto | 5.28:1 ✅ | 8.72:1 ✅ | 4.5:1 |
| `--azul` | `--fondo` | texto | 7.22:1 ✅ | 9.68:1 ✅ | 4.5:1 |
| `--azul` | `--superficie` | texto | 7.78:1 ✅ | 8.62:1 ✅ | 4.5:1 |
| `--azul` | `--superficie-2` | texto | 6.41:1 ✅ | 7.59:1 ✅ | 4.5:1 |
| `--azul` | `--cielo-alto` | texto | 6.39:1 ✅ | 10.26:1 ✅ | 4.5:1 |
| `--azul` | `--vino-tenue` | texto | 6.44:1 ✅ | 8.40:1 ✅ | 4.5:1 |
| `--sobre-vino` | `--vino` | botón primario | 10.04:1 ✅ | 9.46:1 ✅ | 4.5:1 |
| `--sobre-vino` | `--vino-hover` | botón primario (hover) | 12.73:1 ✅ | 12.01:1 ✅ | 4.5:1 |
| `--sobre-ocre` | `--ocre-fondo` | marcador [verificar] | 7.64:1 ✅ | 9.10:1 ✅ | 4.5:1 |
| `--sobre-banda` | `--banda` | texto de la banda | 10.04:1 ✅ | 12.62:1 ✅ | 4.5:1 |
| `--banda` | `--sobre-banda` | texto del botón de la banda | 10.04:1 ✅ | 12.62:1 ✅ | 4.5:1 |
| `--sobre-banda` | `--banda` | botón de la banda sobre la banda | 10.04:1 ✅ | 12.62:1 ✅ | 3:1 |
| `--sobre-banda` | `--banda` | foco dentro de la banda | 10.04:1 ✅ | 12.62:1 ✅ | 3:1 |
| `--borde` | `--fondo` | borde de control | 3.82:1 ✅ | 4.10:1 ✅ | 3:1 |
| `--borde` | `--superficie` | borde de control | 4.12:1 ✅ | 3.65:1 ✅ | 3:1 |
| `--borde` | `--superficie-2` | borde de control | 3.39:1 ✅ | 3.22:1 ✅ | 3:1 |
| `--borde` | `--vino-tenue` | borde de control | 3.41:1 ✅ | 3.56:1 ✅ | 3:1 |
| `--foco` | `--fondo` | anillo de foco | 5.98:1 ✅ | 12.63:1 ✅ | 3:1 |
| `--foco` | `--superficie` | anillo de foco | 6.44:1 ✅ | 11.25:1 ✅ | 3:1 |
| `--foco` | `--superficie-2` | anillo de foco | 5.30:1 ✅ | 9.91:1 ✅ | 3:1 |

| Texto / elemento | Fondo | Uso | Zona nocturna | Mínimo |
|---|---|---|---|---|
| `--texto` | `--fondo` | texto | 17.07:1 ✅ | 4.5:1 |
| `--texto` | `--superficie` | texto | 15.69:1 ✅ | 4.5:1 |
| `--texto` | `--superficie-2` | texto | 13.95:1 ✅ | 4.5:1 |
| `--texto` | `--cielo-alto` | texto | 17.68:1 ✅ | 4.5:1 |
| `--texto` | `--vino-tenue` | texto | 14.36:1 ✅ | 4.5:1 |
| `--texto` | `--cielo-bajo` | texto | 16.33:1 ✅ | 4.5:1 |
| `--texto-suave` | `--fondo` | texto | 9.59:1 ✅ | 4.5:1 |
| `--texto-suave` | `--superficie` | texto | 8.81:1 ✅ | 4.5:1 |
| `--texto-suave` | `--superficie-2` | texto | 7.84:1 ✅ | 4.5:1 |
| `--texto-suave` | `--cielo-alto` | texto | 9.93:1 ✅ | 4.5:1 |
| `--texto-suave` | `--vino-tenue` | texto | 8.06:1 ✅ | 4.5:1 |
| `--texto-suave` | `--cielo-bajo` | texto | 9.17:1 ✅ | 4.5:1 |
| `--vino` | `--fondo` | texto | 10.31:1 ✅ | 4.5:1 |
| `--vino` | `--superficie` | texto | 9.47:1 ✅ | 4.5:1 |
| `--vino` | `--superficie-2` | texto | 8.42:1 ✅ | 4.5:1 |
| `--vino` | `--cielo-alto` | texto | 10.68:1 ✅ | 4.5:1 |
| `--vino` | `--vino-tenue` | texto | 8.67:1 ✅ | 4.5:1 |
| `--vino` | `--cielo-bajo` | texto | 9.86:1 ✅ | 4.5:1 |
| `--vino-hover` | `--fondo` | texto | 13.09:1 ✅ | 4.5:1 |
| `--vino-hover` | `--superficie` | texto | 12.03:1 ✅ | 4.5:1 |
| `--vino-hover` | `--superficie-2` | texto | 10.70:1 ✅ | 4.5:1 |
| `--vino-hover` | `--cielo-alto` | texto | 13.56:1 ✅ | 4.5:1 |
| `--vino-hover` | `--vino-tenue` | texto | 11.01:1 ✅ | 4.5:1 |
| `--vino-hover` | `--cielo-bajo` | texto | 12.52:1 ✅ | 4.5:1 |
| `--ocre` | `--fondo` | texto | 10.65:1 ✅ | 4.5:1 |
| `--ocre` | `--superficie` | texto | 9.79:1 ✅ | 4.5:1 |
| `--ocre` | `--superficie-2` | texto | 8.71:1 ✅ | 4.5:1 |
| `--ocre` | `--cielo-alto` | texto | 11.03:1 ✅ | 4.5:1 |
| `--ocre` | `--vino-tenue` | texto | 8.96:1 ✅ | 4.5:1 |
| `--ocre` | `--cielo-bajo` | texto | 10.19:1 ✅ | 4.5:1 |
| `--verde` | `--fondo` | texto | 10.95:1 ✅ | 4.5:1 |
| `--verde` | `--superficie` | texto | 10.06:1 ✅ | 4.5:1 |
| `--verde` | `--superficie-2` | texto | 8.95:1 ✅ | 4.5:1 |
| `--verde` | `--cielo-alto` | texto | 11.34:1 ✅ | 4.5:1 |
| `--verde` | `--vino-tenue` | texto | 9.21:1 ✅ | 4.5:1 |
| `--verde` | `--cielo-bajo` | texto | 10.47:1 ✅ | 4.5:1 |
| `--azul` | `--fondo` | texto | 10.55:1 ✅ | 4.5:1 |
| `--azul` | `--superficie` | texto | 9.69:1 ✅ | 4.5:1 |
| `--azul` | `--superficie-2` | texto | 8.62:1 ✅ | 4.5:1 |
| `--azul` | `--cielo-alto` | texto | 10.92:1 ✅ | 4.5:1 |
| `--azul` | `--vino-tenue` | texto | 8.87:1 ✅ | 4.5:1 |
| `--azul` | `--cielo-bajo` | texto | 10.09:1 ✅ | 4.5:1 |
| `--senal` | `--fondo` | texto | 12.12:1 ✅ | 4.5:1 |
| `--senal` | `--superficie` | texto | 11.14:1 ✅ | 4.5:1 |
| `--senal` | `--superficie-2` | texto | 9.91:1 ✅ | 4.5:1 |
| `--senal` | `--cielo-alto` | texto | 12.55:1 ✅ | 4.5:1 |
| `--senal` | `--vino-tenue` | texto | 10.19:1 ✅ | 4.5:1 |
| `--senal` | `--cielo-bajo` | texto | 11.59:1 ✅ | 4.5:1 |
| `--rol-router` | `--fondo` | texto | 10.65:1 ✅ | 4.5:1 |
| `--rol-router` | `--superficie` | texto | 9.79:1 ✅ | 4.5:1 |
| `--rol-router` | `--superficie-2` | texto | 8.71:1 ✅ | 4.5:1 |
| `--rol-router` | `--cielo-alto` | texto | 11.03:1 ✅ | 4.5:1 |
| `--rol-router` | `--vino-tenue` | texto | 8.96:1 ✅ | 4.5:1 |
| `--rol-router` | `--cielo-bajo` | texto | 10.19:1 ✅ | 4.5:1 |
| `--rol-router-late` | `--fondo` | texto | 10.06:1 ✅ | 4.5:1 |
| `--rol-router-late` | `--superficie` | texto | 9.24:1 ✅ | 4.5:1 |
| `--rol-router-late` | `--superficie-2` | texto | 8.22:1 ✅ | 4.5:1 |
| `--rol-router-late` | `--cielo-alto` | texto | 10.42:1 ✅ | 4.5:1 |
| `--rol-router-late` | `--vino-tenue` | texto | 8.46:1 ✅ | 4.5:1 |
| `--rol-router-late` | `--cielo-bajo` | texto | 9.62:1 ✅ | 4.5:1 |
| `--rol-client` | `--fondo` | texto | 12.12:1 ✅ | 4.5:1 |
| `--rol-client` | `--superficie` | texto | 11.14:1 ✅ | 4.5:1 |
| `--rol-client` | `--superficie-2` | texto | 9.91:1 ✅ | 4.5:1 |
| `--rol-client` | `--cielo-alto` | texto | 12.55:1 ✅ | 4.5:1 |
| `--rol-client` | `--vino-tenue` | texto | 10.19:1 ✅ | 4.5:1 |
| `--rol-client` | `--cielo-bajo` | texto | 11.59:1 ✅ | 4.5:1 |
| `--rol-client-mute` | `--fondo` | texto | 10.55:1 ✅ | 4.5:1 |
| `--rol-client-mute` | `--superficie` | texto | 9.69:1 ✅ | 4.5:1 |
| `--rol-client-mute` | `--superficie-2` | texto | 8.62:1 ✅ | 4.5:1 |
| `--rol-client-mute` | `--cielo-alto` | texto | 10.92:1 ✅ | 4.5:1 |
| `--rol-client-mute` | `--vino-tenue` | texto | 8.87:1 ✅ | 4.5:1 |
| `--rol-client-mute` | `--cielo-bajo` | texto | 10.09:1 ✅ | 4.5:1 |
| `--sobre-vino` | `--vino` | botón primario | 9.46:1 ✅ | 4.5:1 |
| `--sobre-vino` | `--vino-hover` | botón primario (hover) | 12.01:1 ✅ | 4.5:1 |
| `--sobre-ocre` | `--ocre-fondo` | marcador [verificar] | 9.10:1 ✅ | 4.5:1 |
| `--borde` | `--fondo` | borde de control | 4.75:1 ✅ | 3:1 |
| `--borde` | `--superficie` | borde de control | 4.36:1 ✅ | 3:1 |
| `--borde` | `--superficie-2` | borde de control | 3.88:1 ✅ | 3:1 |
| `--borde` | `--vino-tenue` | borde de control | 3.99:1 ✅ | 3:1 |
| `--foco` | `--fondo` | anillo de foco | 13.76:1 ✅ | 3:1 |
| `--foco` | `--superficie` | anillo de foco | 12.65:1 ✅ | 3:1 |
| `--foco` | `--superficie-2` | anillo de foco | 11.25:1 ✅ | 3:1 |
| `--sobre-senal` | `--senal` | chip «Simulación» | 10.60:1 ✅ | 4.5:1 |
| `--borde` | `--cielo-bajo` | borde de control | 4.54:1 ✅ | 3:1 |
| `--foco` | `--cielo-bajo` | anillo de foco | 13.17:1 ✅ | 3:1 |
| `--nodo` | `--cielo-bajo` | nodo de la escena | 11.59:1 ✅ | 3:1 |
| `--pulso` | `--cielo-bajo` | mensaje en vuelo | 11.93:1 ✅ | 3:1 |
| `--enlace-radio` | `--cielo-bajo` | enlace de radio | 7.36:1 ✅ | 3:1 |

</details>

## Créditos y licencias

- **Textos:** [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.es) (ver `LICENSE-contenido.md`).
- **Código:** MIT (ver `LICENSE`).
- **Tipografías:** Atkinson Hyperlegible (Braille Institute) y Fraunces (The Fraunces Project Authors), SIL OFL 1.1.
- **three.js** 0.186.1 (MIT, © three.js authors), en un subconjunto empaquetado en `vendor/three/`.
- **Escena 3D:** las prácticas de three.js r186 (incluidos los shaders propios, su salida de color y
  el rendimiento) siguen las skills de
  [cloudai-x/threejs-skills](https://github.com/cloudai-x/threejs-skills) (MIT).
- **Contenido de Inicio:** las características y el funcionamiento de la malla se basan en la
  [documentación oficial de Meshtastic](https://meshtastic.org/docs/introduction/); los pasos para
  conectarse y la comparación con MeshCore y Reticulum toman ideas de la comunidad
  [MeshArg](https://mesharg.com.ar/). Los textos son propios.
- **Marcas:** LoRa® es una marca registrada de Semtech Corporation. Meshtastic® es una marca registrada de Meshtastic LLC. Los componentes de software de
  Meshtastic se publican bajo diversas licencias; consultá GitHub para más detalles. No se ofrece
  ninguna garantía: el uso es bajo tu propio riesgo. Este sitio no está afiliado ni respaldado por el
  proyecto Meshtastic.
