# Pendientes de verificar

Todo lo que el sitio marca como `[verificar]` o que todavía no está confirmado, agrupado por tema.
Los números se mantienen entre fases (el 9 ya está resuelto). Cuando resolvamos uno, pasa a «Resueltos» con su fuente.

Para ver los marcadores que quedan en las páginas:
`python3 herramientas/revisar_enlaces.py --verificar` (hoy son 9 marcas para 7 ítems).

## Abiertos

### Decisiones tuyas

| # | Ítem | Dónde aparece | Qué hace falta |
|---|---|---|---|
| 2 | Titular del copyright («Comunidad Mendoza Mesh») | `LICENSE`, `LICENSE-contenido.md` | Confirmar el nombre de la comunidad, la persona o la organización |
| 14 | Dirección de contacto (hoy `mendozamesh@example.org`, un dominio de ejemplo) | `contacto.html` (formulario y aviso de privacidad) | Una dirección real. Ver «Editar contenido» en el README |
| 15 | Canales propios de Mendoza Mesh | `comunidad.html` («Grupos y sitios») | Enlaces a los grupos de la comunidad (Telegram, WhatsApp, etc.), si existen |
| 16 | Agenda real | `comunidad.html` (las 3 actividades son de EJEMPLO) | Fechas, lugares y tipos de actividad reales |
| 17 | Relación con el canal «MendozaMesh» de la comunidad Meshtastic Argentina | `comunidad.html` («En la malla») | MeshArg publica un canal secundario llamado **MendozaMesh** (Mendoza, Long Fast). ¿Este proyecto es la misma comunidad, una aliada o una distinta? Define cómo presentarlo y si conviene otro nombre para evitar confusiones. El sitio no copia la clave: enlaza a la fuente |

### Normativa

| # | Ítem | Dónde aparece | Por qué está pendiente | Fuente sugerida |
|---|---|---|---|---|
| 5 | En qué categoría de la Res. ENACOM 4653/19 entra LoRa | `lora.html`, `preguntas.html`, `equipos.html` (alta potencia), `laboratorio.html` (calculadora) | Los límites ya están confirmados (ver «Resueltos»), pero cambian según el tipo de sistema: banda ancha digital (1 W y 4 W de PIRE, con un ancho mínimo de 500 kHz), salto de frecuencia o «otros sistemas» (200 µW de PIRE). La norma no nombra a LoRa, que usa espectro ensanchado por chirp (ni DSSS ni OFDM) y no salta de frecuencia en Meshtastic. La norma técnica de la Res. 1132/2023 dice que su lista de tecnologías «no es exhaustiva» y deja otras «a consideración de ENACOM» | Consulta a ENACOM, o el registro RAMATEL de algún equipo LoRa homologado en el país |

### La red de Cuyo

| # | Ítem | Dónde aparece | Por qué está pendiente | Fuente sugerida |
|---|---|---|---|---|
| 8 | Preset en San Juan y San Luis | `meshtastic.html` (presets) | Para Mendoza, MeshArg indica Long Fast (canal MendozaMesh). Para San Juan y San Luis no encontré datos | Hilos provinciales del Telegram de MeshArg |

## Resueltos

| Ítem | Resolución | Fuente |
|---|---|---|
| Límites de la banda 915–928 MHz (parte del ítem 5, 01/12/2026) | Res. 581/18, anexo: 30 dBm (1 W) conducidos y 36 dBm (4 W) de PIRE; con antenas de más de 6 dBi se baja la potencia en lo que excedan. Los equipos tienen que estar homologados (art. 4.3). Res. 4653/19, anexo técnico (IF-2019-39048876): banda ancha digital, 1 W y 4 W de PIRE, ancho de al menos 500 kHz y 8 dBm en 3 kHz; salto de frecuencia, 1 W y 4 W con 50 frecuencias o más, y 0,25 W y 1 W con 25 a 49; otros sistemas, 200 µW de PIRE. La Res. 1132/2023 aprobó las normas técnicas de ensayo con los mismos límites. La calculadora del Laboratorio avisa si la PIRE supera 36 dBm | https://www.enacom.gob.ar/multimedia/normativas/2018/res581MM.pdf, https://www.enacom.gob.ar/multimedia/normativas/2019/res4653.pdf y https://www.enacom.gob.ar/multimedia/normativas/2023/res1132.pdf |
| Observatorio Pierre Auger (nuevo, 01/12/2026) | La Res. 4653/19 (art. 11) obliga a evitar interferencias perjudiciales a sus estaciones. También cita la Res. 2772/98, que modificó el cuadro de bandas (CABFRA) para proteger su sistema en 902–928 y 2400–2483,5 MHz, entre los paralelos 34°40′ y 35°50′ S y los meridianos 68°30′ y 69°55′ O. Se agregó un aviso en `lora.html` | https://www.enacom.gob.ar/multimedia/normativas/2019/res4653.pdf |
| 6. Región ANZ para Argentina (01/12/2026) | En el firmware, ANZ va de 915 a 928 MHz con un límite de 30 dBm (`RDEF(ANZ, 915.0f, 928.0f, …, 30, …)`): coincide exactamente con la banda de uso compartido y con el techo de potencia conducida de ENACOM. US (902–928 MHz) incluye el tramo de 902 a 915 MHz, que queda fuera de esa banda | `src/mesh/RadioInterface.cpp` de https://github.com/meshtastic/firmware y la Res. 581/18 |
| 7. Presets Turbo (500 kHz) en Argentina (01/12/2026) | En 915–928 MHz, la Res. 4653/19 no fija un ancho máximo salvo para el salto de frecuencia (500 kHz), que Meshtastic no usa: para banda ancha digital pide un mínimo de 500 kHz y para otros sistemas no pone restricciones. El ancho no es el problema; la duda de potencia sigue en el ítem 5 | https://www.enacom.gob.ar/multimedia/normativas/2019/res4653.pdf |
| 3. Declaración de marca (01/12/2026) | La política pide incluir la declaración tal cual. El pie de las 11 páginas ahora la trae en castellano y, como «Texto original», en inglés literal, junto con el aviso de no afiliación y el enlace a meshtastic.org | https://meshtastic.org/docs/legal/licensing-and-trademark/ (fuente en GitHub: meshtastic/meshtastic, `docs/legal/licensing-and-trademark.mdx`) |
| 10. Versiones de las placas (01/12/2026) | Las 9 coinciden con las fichas oficiales actuales: Heltec V3/V3.1 y V4 (además de la variante V4-R8, ya mencionada), Wireless Tracker V2, Mesh Node T114, T-Beam Supreme, T-Echo (y Plus), RAK4631 con RAK19007, T1000-E y Solar Node P1/P1 Pro. También se cotejaron los datos de cada fila. La tabla ahora dice la fecha y remite a la lista oficial | `docs/hardware/devices/` de https://github.com/meshtastic/meshtastic |
| 13. Carga de baterías de litio bajo 0 °C (01/12/2026) | «Consumer-grade lithium-ion batteries cannot be charged below 0°C»: se deposita litio metálico en el ánodo y la degradación es permanente. El texto cita la fuente y sigue remitiendo a la hoja de datos de cada batería | https://batteryuniversity.com/article/bu-410-charging-at-high-and-low-temperatures |
| 18. App oficial de MeshCore (01/12/2026) | La publica Liam Cottle («The Official MeshCore Companion App»). Su ficha de Google Play no indica licencia ni enlaza código, y el autor no tiene un repositorio público de la app (su cliente web `meshcore-web`, MIT, está archivado). Hay clientes libres de terceros, como meshcore-open (MIT) y MeshCoreOne (GPL-3.0) | Ficha `com.liamcottle.meshcore.android` en Google Play y API de GitHub |
| Texto de marca de Meshtastic | Se usa la declaración oficial: «Meshtastic® is a registered trademark of Meshtastic LLC…» y el aviso de no afiliación pedido para sitios comunitarios | https://meshtastic.org/docs/legal/licensing-and-trademark/ |
| Licencia del sitio | Textos bajo CC BY-SA 4.0 y código bajo MIT (decisión del 20/11/2026) | Vos |
| Mecanismo del formulario de contacto | Correo prellenado (`mailto:`), ahora en `contacto.html`; falta la dirección (ítem 14) | Vos (20/11 y 23/11/2026) |
| Banda de 915–928 MHz en Argentina | Es de uso compartido sin autorización (Res. MM 581/18), con las condiciones de la Res. ENACOM 4653/19 | https://www.enacom.gob.ar/bandas-de-uso-compartido-sin-autorizacion_p680 |
| Presets, velocidades y presupuesto de enlace | Tabla oficial de presets (firmware 2.8) | https://meshtastic.org/docs/overview/radio-settings/ |
| Roles de los nodos | Lista oficial (2.8). REPEATER, obsoleto desde 2.7.11; ROUTER_CLIENT, desde 2.3.15 | https://meshtastic.org/docs/configuration/radio/device/ |
| Límite de saltos | Predeterminado 3, máximo 7; un salto = una retransmisión | https://meshtastic.org/docs/configuration/radio/lora/ y https://meshtastic.org/docs/terms/ |
| Canales y clave predeterminada | Hasta 8 canales (0 a 7); clave pública AQ==; AES-128 o AES-256 | https://meshtastic.org/docs/configuration/radio/channels/ |
| PIN de Bluetooth | Con pantalla, PIN aleatorio; sin pantalla, PIN fijo 123456 (se recomienda cambiarlo) | https://meshtastic.org/docs/configuration/radio/bluetooth/ |
| Largo de los nombres | Largo: 39 bytes; corto: 4 bytes (`max_size` 40 y 5, con el terminador) | https://github.com/meshtastic/protobufs/blob/master/meshtastic/mesh.options |
| No encender sin antena | Advertencia literal de la documentación oficial | https://meshtastic.org/docs/getting-started/ |
| Web Flasher | Requiere Chrome o Edge; nRF52 también por arrastre de UF2 | https://meshtastic.org/docs/getting-started/flashing-firmware/ |
| Versiones de las acciones de GitHub | checkout v7, configure-pages v6, upload-pages-artifact v5, deploy-pages v5 (últimas versiones al 20/11/2026), en `publicar.yml` | API de GitHub |
| Fórmulas de la calculadora | Horizonte con k = 4/3 (4,12·√h km), radio de Fresnel 8,66·√(D/f) m, pérdida en espacio libre; sensibilidad = 22 dBm − presupuesto oficial de cada preset | Fórmulas estándar de radioenlaces y https://meshtastic.org/docs/overview/radio-settings/ |
| Región ANZ según la comunidad | MeshArg: «Región: ANZ, en todo el país». Sigue abierta en el ítem 6 por tu pedido de verificar con ENACOM | https://github.com/Meshtastic-Argentina/docu |
| Versiones del firmware | «Beta» son las versiones recomendadas (hoy 2.7.26) y «Alpha», las de prueba (2.8.x). El preset Medium Turbo existe solo desde la 2.8: la tabla lo aclara, y Configurar recomienda la última Beta | https://github.com/meshtastic/firmware/releases y la documentación 2.7 |
| Grupo de Argentina en el directorio oficial | El directorio de grupos locales de Meshtastic enlaza a «Meshtastic Argentina Community» (MeshArg) | https://meshtastic.org/docs/community/local-groups/ |
| URL definitiva del sitio | https://juliocesarmarquez.github.io/mendoza-mesh/ (repositorio público juliocesarmarquez/mendoza-mesh), aplicada con `herramientas/cambiar_url.py` | Decisión tuya, 20/11/2026 |
| Ítems 4, 11 y 12 (créditos de mapa.meshtastic.es, raíz MQTT de Cuyo y licencia de los límites del IGN) | Descartados por ahora: el mapa se retiró del sitio el 23/11/2026 para rehacerlo más adelante. Si se recupera desde la etiqueta git `mapa-v1`, vuelven a quedar abiertos | Decisión tuya, 23/11/2026 |
| «OK to MQTT» desde el firmware 2.5 | El campo `Data.bitfield` (bit 0 = ok_to_mqtt) existe desde la 2.5.0, según los comentarios del protobuf oficial. Además, el firmware no sube a un broker público paquetes de otros nodos sin ese bit | https://github.com/meshtastic/protobufs/blob/master/meshtastic/mesh.proto y src/mqtt/MQTT.cpp del firmware |
| Versión de three.js | 0.186.1, la versión para la que están escritas las skills de cloudai-x/threejs-skills (r186). La última publicada al 23/11/2026 es la 0.187.0; para actualizar, cambiar `THREE_VERSION` en `herramientas/empaquetar_three.sh` y revisar la escena | npm (`npm view three`) y https://github.com/cloudai-x/threejs-skills |
| Versión de esbuild para empaquetar three.js | 0.28.2 (última al 23/11/2026), fijada en `herramientas/empaquetar_three.sh` | npm (`npm view esbuild`) |
| Características de Meshtastic en Inicio | Lista oficial: «Long range (331km record…)», «No phone required for mesh communication», «Decentralized communication», «Encrypted communication», «Excellent battery life» | https://meshtastic.org/docs/introduction/ (30/11/2026) |
| Licencias de Meshtastic, MeshCore y Reticulum | Firmware de Meshtastic: GPL-3.0. MeshCore: MIT. Reticulum: «Reticulum License», una licencia propia parecida a la MIT con restricciones de uso (no usarlo en sistemas para dañar personas ni para entrenar IA) | API de GitHub (meshtastic/firmware, meshcore-dev/MeshCore) y el archivo LICENSE de markqvist/Reticulum (30/11/2026) |
| Tipos de equipo de MeshCore | Companion (se usa con una app o cliente por BLE, USB o wifi y no retransmite), Repeater y Room Server | README de https://github.com/meshcore-dev/MeshCore y su flasher |
| Medios y apps de Reticulum | Funciona sobre LoRa con RNode, radio por paquetes, wifi, Ethernet e IP; apps Sideband, Nomad Network y MeshChatX | https://reticulum.network/ y el README de markqvist/Reticulum |
| Inundación gestionada en el explorador | Espera según SNR (los de señal débil retransmiten primero), cancelación de los CLIENT, ROUTER y ROUTER_LATE que retransmiten siempre, ACK implícito | https://meshtastic.org/docs/overview/mesh-algo/ y la tabla de roles de `meshtastic.html` |
| Coordenadas decorativas de las bandas y el pie (32°53′ S · 68°50′ O) | Ciudad de Mendoza: −32,8897, −68,8444 | Wikipedia en español, artículo «Mendoza (Argentina)» (API de coordenadas) |

### Archivo: investigación del mapa (para cuando se retome)

Estas comprobaciones se hicieron para la sección Mapa, que se retiró el 23/11/2026 (etiqueta git `mapa-v1`). Siguen valiendo como punto de partida.

| Ítem | Resolución | Fuente |
|---|---|---|
| Licencia del mapa de Liam Cottle | MIT (confirmada en la API de GitHub) | https://github.com/liamcottle/meshtastic-map |
| Recorte geográfico (lat −37,7 a −28,0; lon −70,7 a −64,3) | Contiene las tres provincias con margen: los límites del IGN van de lat −37,58 a −28,39 y de lon −70,58 a −64,88. Incluye partes de Chile y de provincias vecinas, que el mapa marca como «Fuera de Cuyo» | Capa `ign:provincia` del IGN |
| Temas MQTT y clave predeterminada | Temas `msh/REGIÓN/2/e/CANAL/!pasarela` y `msh/REGIÓN/2/map/`; clave `d4f1bb3a…6901` (AQ==); nonce = id del paquete + nodo emisor | Documentación MQTT, `src/mesh/Channels.h` y `src/mesh/CryptoEngine.cpp` del firmware |
| Qué deja pasar el broker público | En el canal predeterminado: NodeInfo, mensajes, posición, telemetría, reportes de mapa y enrutamiento; posiciones solo con 10 a 16 bits de precisión. Vecinos, traceroutes y waypoints pueden no llegar | https://meshtastic.org/docs/software/integrations/mqtt/ |
| Límites de GitHub Actions | Intervalo mínimo de 5 minutos, demoras o descartes en horas pico, desactivación tras 60 días sin actividad en repositorios públicos | https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows |
| Leaflet | 1.9.4 es la última versión estable; la 2.0 sigue en beta | https://github.com/Leaflet/Leaflet/releases |
