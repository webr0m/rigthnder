# Registro más sencillo · fase 7 · 2 de diciembre de 2026

Implementado en la interfaz compartida de Android y la PWA de iOS. La fase fue aprobada por el titular y quedó publicada: PWA iOS desplegada a las 22:45 de Chile y Android 10020 enviado al canal abierto a las 22:51 (envío 16, en revisión).

## Alcance acordado

- **Unir streamings e influencers:** el paso «¿Qué consumes?» muestra un único campo «Streamers e influencers». Al editar, los streamers y creadores existentes se combinan sin duplicados (insensible a mayúsculas, tildes y espacios) y se guardan en el campo de streamers, que es el que alimenta «VE» en las tarjetas de Comunidad. No se pierden datos: los perfiles que ya tenían creadores los conservan en la vista pública y se fusionan cuando editan.
- **Botón Agregar:** cada campo de etiquetas tiene ahora un botón visible «Agregar» junto a la entrada, además de la tecla Enter. Se deshabilita con el campo vacío, un valor repetido o el máximo de 12 etiquetas. Los clics son explícitos; no se simulan pulsaciones.
- **Sugerencias:** el campo unificado sugiere los streamers existentes; el botón «+ Añadir» sigue disponible para valores propios.
- Política y religión continúan siendo opcionales, con el consentimiento explícito actual. No se hicieron obligatorias.

## Compatibilidad

La base conserva los campos separados `streamers` y `creators` para los clientes instalados; el formulario solo escribe el campo unificado. `src/watching.mjs` centraliza la combinación y la usa `Onboarding`. La deduplicación coincide con la que ya aplica la tarjeta de Comunidad.

## Verificación

- **140 pruebas** de servidor y cliente correctas, incluidas las 3 nuevas de `mergedWatching` (orden, duplicados por mayúsculas/espacios, vacíos, no mutación) y la regresión completa de las fases anteriores.
- **8 vistas de navegador** WebKit y Chromium (iPhone 13, cabecera de PWA iOS) a 320, 360, 390 y 430 px: campo unificado presente, sin campo «Influencers» separado, chips fusionados «Mises TV · La Cofradía · Agricultura · Creadora independiente», sugerencia «+ La Cofrarneta», botón Agregar deshabilitado con el campo vacío, alta de «El Xokas» y guardado verificado por API: `streamers` incluye el nuevo valor y `creators` queda vacío, sin errores de página ni desbordamiento.
- Compilación web de producción correcta. No se compilaron APK/AAB ni se publicó la PWA; falta la prueba en teléfonos físicos.

Evidencias: `.qa/onboarding-browser-result.json`, capturas `.qa/onboarding-merged-webkit-light.png` y `.qa/onboarding-merged-chromium-light.png`.

La fuente conserva la versión preparada `1.0.0-beta.1.16` / Android `10020` / build iOS `10020`. La compilación y publicación del conjunto fueron autorizadas por el titular: PWA desplegada y Android enviado a revisión el 2 de diciembre de 2026. [Publicación y evidencias](BETA-1.16.md).
