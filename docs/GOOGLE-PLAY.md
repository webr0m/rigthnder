# OnlyFachos en Google Play

## Actualización 10022 · beta 1.17 · preparación del 11 de diciembre de 2026

Se confirmó en Play Console que `10021` está **disponible en prueba abierta al
100 %** desde el 2 de diciembre; producción sigue inactiva. Se prepara `10022`
para actualizar ese mismo canal, sin cambiar países ni verificadores, con el
registro simplificado, Turnstile y «¿Qué te hace diferente?» obligatoria.

No apareció la clave original. Con autorización específica se generó una nueva
clave de subida protegida, se conservó su certificado público PEM y se firmó el
AAB localmente. Se presentó la solicitud oficial **Request upload key reset /
Perdí mi clave de carga**. Play informa «procesando» y activación el
**13 de diciembre de 2026 a las 3:06 p.m.**; todavía no admite la subida.
La clave de firma de la app gestionada por Google no se sustituye.

Artefacto local compilado, validado y firmado:
`.deploy/play-production-code10022/OnlyFachos-10022-production.aab`, SHA-256
`31D1D569EC3F2FAE8267F301573356C04848CCB765DE75BCE728332FCFC34AA1`. Se conserva el
original sin firmar. El canal abierto `10021` permanece sin cambios; `10022` no se
ha enviado. Detalles: [beta 1.17](BETA-1.17.md).

## Referencia histórica · envío de 10021

Paquete Android: `com.rigthnder.app`, target SDK 36. **10021 / `1.0.0-beta.1.16` enviado a revisión del canal abierto el 2 de diciembre de 2026 a las 23:03 de Chile** (envío 17, lanzamiento completo solicitado al 100%), con icono oficial instalado y las fases 1–7 en la interfaz compartida Android/PWA iOS. Sustituye el envío 16 de 10020, cuya revisión se reinició y figura cancelada. La disponibilidad depende de Google; la versión anterior publicada es `10019`. [Estado y validación actuales](BETA-1.16.md). API: `https://onlyfachos.webrom.cc`. Incluye AdMob con IDs propios, anuncios no personalizados y FCM; no hay compras ni suscripciones. `10009` usaba anuncios de prueba y `10008` excluía el SDK publicitario. Se actualizaron Anuncios, ID publicitario y Seguridad de datos con identificadores, IP/ubicación aproximada inferida por el SDK, interacciones y diagnósticos; publicidad/medición/prevención de fraude, además de los tokens FCM para funcionalidad de notificaciones. No se recoge GPS ni se comparten perfiles políticos, religión o conversaciones con anunciantes.

Referencia del proveedor: [datos del Google Mobile Ads SDK](https://developers.google.com/admob/android/privacy/play-data-disclosure). Las nuevas compilaciones deben reflejar su configuración efectiva, aun usando anuncios de prueba.

## Actualización 10014 · beta 1.10 · 1 de noviembre de 2026

Corregido el bloqueo de inicio nativo, Google y push. La consola confirma **Disponible para verificadores internos**. El mismo AAB fue promovido a Alpha al 100% del grupo existente y se confirmó su envío: **Cambios en la etapa de revisión**, con verificaciones rápidas en curso. No equivale a publicación pública ni a aprobación final.

73 pruebas; arranque optimizado con configuración AdMob de producción y prueba FCM correctos. La prueba exige llegar al acceso después del renderizado; la comprobación antigua de que existía el proceso Android era insuficiente para detectar este fallo. El AAB y el APK probado tienen los mismos 36 archivos web. [Hashes, CI y límites de validación](BETA-1.10.md), [auditoría completa](AUDITORIA-2026-11-01.md).

Continúa la advertencia no bloqueante de símbolos de `libdatastore_shared_counter.so`, que el proveedor ya distribuye sin símbolos de depuración; el mapeo ReTrace de R8 está incluido. No se reduce el catálogo de dispositivos y se conserva la protección de Play.

## Actualización 10012 · 1 de noviembre de 2026

- AAB `10012` compilado con AdMob de producción (`ca-app-pub-8258058186888619~2716718044` y banner `/3867194366`), firmado localmente y subido a la prueba cerrada Alpha al 100%. SHA-256 `3D8B20A039851994D5A710ED42FB4CEBDEA39AA95F5871782CB9030C48CE257D`.
- El artefacto de CI (`advertising=production`, `version_code=10012`) terminó correctamente en la [ejecución 41271857179](https://github.com/webr0m/rigthnder/actions/runs/41271857179); la firma de carga se aplicó después con la clave del titular. `strings.xml` del repositorio conserva el ID de prueba: el ID real solo lo inyecta `scripts/mobile.mjs` cuando `VITE_ADMOB_TEST_MODE=false`.
- La consola confirma **«Cambios en la etapa de revisión»** y ejecuta verificaciones rápidas antes de enviar el paquete a Google. No equivale a aprobación ni a publicación de producción.
- Advertencia no bloqueante: el App Bundle contiene código nativo sin símbolos de depuración. No se detectó reducción del catálogo de dispositivos.
- AdMob: la app existente `ca-app-pub-8258058186888619~2716718044` sigue activa, pero la vinculación con Google Play no está disponible porque `com.rigthnder.app` aún no tiene ficha pública (la URL de Play devuelve 404). La confirmación de AdMob podrá completarse cuando la app se publique; no se creó una app nueva para no invalidar el ID compilado.

## Actualización beta 1.9 · 29 de octubre de 2026

- AAB `10011` firmado, publicado y **disponible para verificadores internos**. Google Play reconoció automáticamente el mapeo de ReTrace incluido: ya no aparece la advertencia de desofuscación.
- Validación: una advertencia por símbolos de depuración de bibliotecas nativas precompiladas. No se detectó reducción del catálogo de dispositivos.
- Se activó R8 y se añadieron protecciones de archivos/red, control de insets, activación push con errores/plazos y registro Google recuperable. Los hallazgos de APIs obsoletas en SDKs se revisarán cuando Play analice el nuevo paquete; no se declaran eliminados de antemano.
- El mismo `10011` fue promovido a Alpha al 100% del grupo actual y enviado a Google. La consola confirma **«Cambios en la etapa de revisión»**; no equivale a aprobación ni producción. Se conservaron los verificadores.
- Registro FCM y plugins verificados en emulador, más arranque del APK optimizado. [CI correcta](https://github.com/webr0m/rigthnder/actions/runs/40810437867), [detalles y límites](BETA-1.9.md).

## Estado anterior · 28 de octubre de 2026

- `10010 · OnlyFachos · publicidad y privacidad` está **disponible para verificadores internos**. [Instalar o actualizar para el grupo autorizado](https://play.google.com/apps/internaltest/4701515858079115212).
- Prueba cerrada Alpha: el mismo paquete `10010`, lanzamiento al 100% del canal, guardado y enviado. La consola confirma **«Cambios en la etapa de revisión»**, con verificaciones rápidas en curso. El grupo de verificadores se conserva. No equivale a aprobación ni publicación de producción.
- AAB firmado SHA-256 `38E73899241F245619C04ED76626A88C5D903971332D856576FA7B5E421D4669`; [compilación con los IDs propios](https://github.com/webr0m/rigthnder/actions/runs/40752781767). Google Play verificó el código `10010`; no hubo errores bloqueantes, solo las advertencias de desofuscación y símbolos nativos ya conocidas.
- El mensaje europeo de consentimiento está publicado en ES/EN/DE para las dos apps OnlyFachos. La lista compartida de socios está limitada a Google por autorización del titular. AdMob aún requiere vincular una ficha pública y completar su aprobación; configurar IDs reales no elimina esas condiciones. No se ha verificado la entrega de anuncios ni el formulario en teléfonos físicos.

## Distribución anterior · código 10009

- `10009 · OnlyFachos beta 1.8` disponible para verificadores internos. [Instalar para el grupo autorizado](https://play.google.com/apps/internaltest/4701515858079115212).
- Prueba cerrada Alpha: mismo paquete `10009`, lanzamiento al 100% del canal. Se enviaron los tres cambios (versión, anuncios y Seguridad de datos); la consola confirma **«Cambios en la etapa de revisión»**, con verificaciones rápidas todavía en curso. No equivale a aprobación ni publicación de producción. Se conservó el grupo de verificadores.
- AAB firmado SHA-256 `BA48EAFF453F540230D8D0D873D6857AE631F7EEFD5DF2A5FE8C023A8E7AADD0`. [CI](https://github.com/webr0m/rigthnder/actions/runs/40661327242) comprueba SDK AdMob, FCM, permiso AD_ID e identificadores de anuncios de prueba.
- En prueba interna se aceptó la excepción de validación AD_ID **solo para esta versión** porque aún existían artefactos antiguos activos sin SDK ni permiso publicitario; la compilación nueva sí incluye el permiso. La declaración global sigue indicando uso de ID publicitario. No se modificó la configuración para ocultar su uso.
- Anuncios: sí. ID publicitario: publicidad, estadísticas y prevención de fraude. Seguridad de datos incluye OAuth y recopila/comparte solo las categorías de SDK pertinentes; no comparte personalización ni datos sensibles del perfil con anunciantes. Las declaraciones guardadas están sujetas a la revisión de Google.
- Advertencias no bloqueantes de Play: sin archivo de desofuscación ni símbolos nativos de terceros. No se presenta la prueba interna como publicación de producción.

## Estado del envío · 27 de octubre de 2026

- Prueba interna: código `10008` activo, [enlace de instalación para el grupo autorizado](https://play.google.com/apps/internaltest/4701515858079115212).
- Prueba cerrada Alpha: paquete `10008`, actualización con márgenes seguros y Google, guardado y solicitud de envío confirmada. La consola aún muestra el cambio previo a revisión mientras ejecuta comprobaciones automáticas. Todavía no equivale a aprobación de esta actualización ni publicación de producción.
- Se utiliza el grupo de OnlyFachos, sin agregar listas de otros proyectos. Última comprobación: 5 direcciones; deben reunirse al menos 12 personas que acepten participar en la **prueba cerrada** durante 14 días continuos. Google contabiliza las inscripciones reales, no solo correos agregados a una lista.
- IARC: términos confirmados por el titular, clasificación guardada y corregida para no indicar ubicación precisa compartida ni moderación de chats. Se conservan bloqueo y denuncia. Seguridad infantil: normas públicas y responsable operativo confirmados.
- Gmail recibe el correo de admin@webrom.cc. Enviar como esa dirección desde Gmail ya está verificado.

## Ficha propuesta

- Nombre: OnlyFachos
- Idioma inicial: Español (Latinoamérica); la app también incluye inglés y alemán.
- Categoría: Citas. Gratuita. Exclusivamente mayores de 18 años.
- Descripción breve: «Conecta por tus valores. Chat directo y citas cuando ambos dicen que sí.»
- Descripción: «OnlyFachos es una comunidad de citas para personas adultas que quieren conectar por sus valores e intereses. Explora perfiles en un feed vertical, descubre referentes en común e inicia una conversación. Tanto mujeres como hombres pueden dar el primer paso, invitar, aceptar o sugerir otro plan. El match de la cita se confirma cuando la otra persona acepta; el día y el lugar requieren acuerdo de ambos. Puedes bloquear o denunciar desde perfiles y chats. Incluye español, inglés y alemán, temas claro y oscuro, recuperación de contraseña por correo y eliminación de cuenta. Los datos de política y religión son opcionales y tú eliges compartirlos. La beta contiene una demostración con perfiles ficticios, separada de las cuentas reales.»
- Responsable: Rodrigo Olmos
- Contacto público de soporte y seguridad infantil: admin@webrom.cc
- Web: https://onlyfachos.webrom.cc
- Privacidad: https://onlyfachos.webrom.cc/privacidad
- Eliminación: https://onlyfachos.webrom.cc/eliminar-cuenta
- Seguridad infantil: https://onlyfachos.webrom.cc/seguridad-infantil

## Compilación y firma

Ejecuta el workflow `Build Android for Google Play`. Produce un AAB **sin firmar**; no debe subirse así a Play. La firma de carga se aplica localmente con `jarsigner`, con una clave privada del titular. No publiques la clave ni su contraseña en Git, artefactos, logs o releases. Conserva una copia privada segura de la clave y del medio necesario para desbloquearla: la contraseña protegida con DPAPI solo se abre en el mismo usuario de Windows.

La clave de carga local se encuentra en `%LOCALAPPDATA%/OnlyFachos/signing/onlyfachos-upload.p12`; su contraseña está protegida con DPAPI en `password.dpapi`. El certificado público puede compartirse con Play App Signing. Esto no sustituye los respaldos privados del titular.

## Declaraciones que debe revisar el titular

La creación de la app requiere confirmar las políticas del programa y certificar el cumplimiento de las leyes de exportación de EE.UU. No se debe certificar automáticamente en nombre del titular sin su confirmación específica.

Seguridad de datos debe reflejar los datos reales: correo, nombre, identificador de usuario, edad/fecha de nacimiento, ciudad declarada (sin GPS), perfil, fotos, mensajes, audio y contenido opcional de política/religión. Se guardan en el backend para prestar el servicio. Desde `10009`, AdMob de prueba y FCM se declaran según su comportamiento y las instrucciones del proveedor; se contemplan los identificadores, diagnósticos, interacciones y ubicación aproximada del SDK publicitario aunque no se soliciten anuncios personalizados. No declarar que no se recopilan datos. El modo demo no sustituye pruebas con dos cuentas reales del operador.

La app permite eliminar datos desde Perfil → Ajustes y dispone de solicitud externa por correo. Hay denuncias dentro de la app, bloqueo y estándares públicos contra CSAE/CSAM. El responsable debe operar la moderación y atender ese correo. No declarar verificación documental o moderación automática que la app no tiene.

Las cuentas personales nuevas pueden necesitar una prueba cerrada con al menos 12 personas inscritas de forma continua durante 14 días antes de solicitar producción. La consola determina los pasos pendientes y Google revisa la publicación; subir una prueba interna no equivale a aparecer públicamente en la tienda.

Referencias oficiales: [API objetivo](https://support.google.com/googleplay/android-developer/answer/11926878), [pruebas de cuentas personales](https://support.google.com/googleplay/android-developer/answer/14151465), [seguridad infantil](https://support.google.com/googleplay/android-developer/answer/14747720), [restricción de menores en citas](https://support.google.com/googleplay/android-developer/answer/16302250).
