# Beta 1.16 · fases 1–7 · 2 de diciembre de 2026

Paquete `com.rigthnder.app`, versión `1.0.0-beta.1.16`, código Android actual `10021` (corrección de icono sobre `10020`), build iOS `10020`.

## Corrección del icono Android · 10021

- Corregida la referencia del icono adaptativo: apuntaba a PNG de ejemplo de Capacitor, aunque el icono tradicional ya mostraba la F oficial. Ahora usa vectores derivados de `public/icon.svg`, con zona segura, variante circular y máscara monocromática para iconos temáticos.
- Generación reproducible mediante `scripts/android-icons.mjs`, integrada en `scripts/mobile.mjs` y `scripts/native-assets.mjs`; cinco densidades actualizadas.
- **144 pruebas correctas**, incluidas cuatro de regresión del icono. Compilación release con R8 correcta, firma del titular y `bundletool validate` verificados; manifiesto `10021`. Los **56 archivos web son idénticos a 10020 y al APK probado**: no se cambian funciones, PWA, acceso ni push.
- Instalación del APK firmado en emulador API 36: F oficial visible en el launcher y arranque al acceso sin errores AndroidRuntime. Evidencias `.qa/onlyfachos-launcher10021.png`, `.qa/android-icon10021-installed.png` y `.qa/verify-release10021.py`. Sin prueba en teléfono físico.
- AAB: `.deploy/play-production-code10021/OnlyFachos-10021-production.aab`, **8.354.174 bytes**, SHA-256 `F55BBBEB16B5BBAB11F9B4216A8A06A584C31D74F7CCCFFA01D486879B29CD42`. APK firmado en la misma carpeta. AdMob de producción y plugins nativos verificados; fuente de desarrollo restaurada a ID publicitario de prueba tras compilar.
- **Envío 17, 2 de diciembre de 2026 a las 23:03 de Chile: En revisión**. Lanzamiento completo al 100% del canal abierto existente, sin modificar países ni verificadores. Play reinició la revisión: el envío 16 (10020) figura **Cancelada**, sustituido por 10021. Publicación administrada desactivada; pendiente de aprobación y propagación. La última publicación confirmada sigue siendo 10019.
- Sin errores bloqueantes ni dispositivos perdidos; persiste únicamente la advertencia de símbolos de depuración de bibliotecas nativas. Notas ES/EN/DE.

El resto de este documento registra la compilación y el despliegue iniciales de 10020.

## Alcance

Mejoras por fases acordadas con el titular, en el código compartido de Android y la PWA de iOS: tarjetas de Comunidad (fase 1), Mi perfil y Más sobre ti (fase 2), preguntas para conocerse (fase 3), chats con bandeja, búsqueda y archivo privado (fase 4), citas en dos pasos con tarjeta confirmada (fase 5), referencias entre conversaciones con moderación (fase 6) y registro unificado de streamers e influencers con botón Agregar (fase 7). Portada, acceso y push se conservan. La PWA de iOS y el banner Advertica ya estaban publicados en 1.15 y se conservan.

## Compilación y validación

- 140 pruebas correctas; comprobaciones de sintaxis y compilaciones web/servidor correctas.
- AAB y APK release optimizados compilados localmente con R8, JDK 21 y SDK 36; anuncios de producción inyectados en el paquete.
- Firma de carga verificada: SHA-256 del certificado `BB4A0BF0967425C6BF00BB979953B3F2B66B1709C50FE14B0E94839E6EE54194`, idéntica a 10018/10019.
- Inspección del AAB: permisos AD_ID y notificaciones, ID publicitario propio, plugins FCM/AdMob/dispositivo/actualizaciones conservados por R8, anotaciones presentes, ReTrace incluido y diagnóstico de CI excluido.
- **56 archivos web idénticos** entre AAB y APK; en el paquete se comprueban afiliados, referencias (`/me/references`), preguntas (`Elige tu pregunta`), chats (`Archivar chat`), registro unificado (`STREAMERS E INFLUENCERS`) y API `.cc`.
- `bundletool validate` correcto; manifiesto `10020` / `1.0.0-beta.1.16`.
- APK firmado instalado en emulador API 36: dos arranques llegan al acceso (`OnlyFachosStartup: screen=access`), sin errores AndroidRuntime.
- 8 vistas WebKit/Chromium (flujo PWA iOS) del registro unificado a 320–430 px: fusión sin duplicados, sugerencias, botón Agregar y guardado verificado por API. Las fases anteriores aportan sus propios recorridos WebKit/Chrome documentados en `COMUNIDAD-FASE1.md` … `REFERENCIAS-FASE6.md`.

No se probaron teléfonos físicos ni se crearon cuentas reales durante la validación.

## Artefactos

- AAB firmado: `.deploy/play-production-code10020/OnlyFachos-10020-production.aab`, 8.382.892 bytes.
- SHA-256 AAB: `876FCECF7851D400FDFDD7A10880C6B9B067E73E57214584D09478C164A6A3A2`.
- ZIP de alojamiento: `.deploy/onlyfachos-app-only-1.16.zip`, 2.632.403 bytes.
- SHA-256 ZIP: `92F9A4D244755F6A5F5F29B1097F619ED6E85D093C739E9F90FD06598B7DD55F`.

## PWA de iOS publicada

Despliegue a las **22:45 de Chile del 2 de diciembre de 2026** mediante cPanel, con respaldo `onlyfachos-app-only-2026-12-03T01-45-41-985Z`, ensayo de migración con integridad y claves foráneas correctas y **29 cuentas reales preservadas**; `.env` y SQLite intactos.

Dominio público verificado: salud `1.0.0-beta.1.16`; `/ios/` HTTP 200 para iPhone y 403 para Android/escritorio; `/app` y `/demo` redirigen 302 a `/#afiliados`; API privada 403 (`APP_REQUIRED`) desde web y 401 sin sesión desde origen nativo; rutas de referencias responden 401 sin sesión. La portada y el botón «Instalar en iPhone» conservan su comportamiento.

## Google Play

La consola aceptó `10020 (1.0.0-beta.1.16)` con ReTrace y notas de versión ES/EN/DE. Sin errores bloqueantes ni reducción del catálogo; persiste la advertencia de símbolos de bibliotecas nativas del proveedor.

Solicitado el **lanzamiento completo (100%)** del canal abierto existente. **Envío 16, 2 de diciembre a las 22:51 de Chile, En revisión**, con publicación administrada desactivada. No se cambian países, verificadores ni políticas. La disponibilidad depende de la aprobación y propagación de Google; la versión anterior (10019, referidos) fue publicada el 1 de diciembre.

Evidencia: `.qa/onboarding-browser-result.json`, capturas de la fase 7 en `.qa/`, verificación del paquete en `.qa/verify-release10020.py`. La ficha principal sigue en https://play.google.com/store/apps/details?id=com.rigthnder.app.
