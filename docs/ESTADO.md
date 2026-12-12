# Panel administrativo web · 12 de diciembre de 2026

Publicado en **https://onlyfachos.webrom.cc/admin** dentro de la aplicación existente de Namecheap/Passenger. Es una web separada de la app, con inicio de sesión y cuenta administrativa propios: los usuarios normales y los moderadores no obtienen acceso por sus roles de la aplicación. Incluye estadísticas de registros, actividad en primer plano, usuarios, metadatos de conversaciones, auditoría y eliminación confirmada de cuentas sospechosas. No expone el contenido de mensajes ni secretos.

Respaldo `admin-2026-12-12T22-52-47-507Z`; migración ensayada, **35 tablas y 49 cuentas reales preservadas**, integridad y claves foráneas correctas, `.env` y archivo SQLite sin cambios. `/admin` HTTP 200; inicio de sesión y sesión administrativa verificados en producción. La contraseña permanece en un archivo privado fuera de la aplicación. La app Android instalada aún no envía la señal de presencia; se requiere una nueva compilación móvil. [Detalles](ADMINISTRACION-WEB.md).

# Icono oficial Android · 10021 en revisión · 2 de diciembre de 2026

**Android 10021 / `1.0.0-beta.1.16`** incorpora la F oficial instalada, corrigiendo la capa adaptativa de ejemplo de Capacitor; incluye variantes circular y temática. **Envío 17, 23:03 de Chile, En revisión**, lanzamiento completo al 100% del canal abierto existente. Google reinició la revisión y el envío 16 (10020) figura cancelado y sustituido; no se afirma aprobación ni disponibilidad. La última publicación confirmada sigue siendo 10019.

144 pruebas correctas, AAB/APK release firmados y validados; 56 archivos web idénticos a 10020, anuncios de producción, FCM, R8 y ReTrace preservados. APK instalado en emulador API 36 con F oficial visible y arranque al acceso sin errores AndroidRuntime. Sin prueba física. AAB SHA-256 `F55BBBEB16B5BBAB11F9B4216A8A06A584C31D74F7CCCFFA01D486879B29CD42`. La PWA y el backend publicados permanecen sin cambios. [Detalles](BETA-1.16.md).

# Publicación 1.16 · fases 1–7 · registro inicial 10020 · 2 de diciembre de 2026

**PWA de iOS publicada** a las 22:45 de Chile en **https://onlyfachos.webrom.cc** con `1.0.0-beta.1.16`: diseño de Comunidad, Mi perfil con Más sobre ti, preguntas para conocerse, chats con archivo privado, citas en dos pasos, referencias con moderación y registro unificado de streamers e influencers. Respaldo `onlyfachos-app-only-2026-12-03T01-45-41-985Z`, ensayo SQLite correcto y **29 cuentas reales preservadas**. Salud pública `1.0.0-beta.1.16`; iPhone 200 y Android/escritorio 403 en `/ios/`; `/app` y `/demo` redirigen a afiliados; API 403 desde web y 401 sin sesión desde origen nativo. ZIP SHA-256 `92F9A4D244755F6A5F5F29B1097F619ED6E85D093C739E9F90FD06598B7DD55F`.

**Android 10020** enviado al canal abierto a las **22:51 de Chile** (envío **16**, **En revisión**), lanzamiento completo al 100% y 178 países/regiones. La aprobación y propagación dependen de Google; la versión anterior publicada es 10019. 140 pruebas, 8 vistas WebKit/Chromium del registro unificado y las evidencias de las fases anteriores. AAB firmado con la clave del titular, SHA-256 `876FCECF7851D400FDFDD7A10880C6B9B067E73E57214584D09478C164A6A3A2`; 56 archivos web idénticos en AAB y APK, AdMob de producción, FCM, R8 y ReTrace verificados; APK optimizado llega al acceso en dos arranques en emulador API 36. [Detalles y límites](BETA-1.16.md).

# Registro más sencillo · fase 7 en revisión · 2 de diciembre de 2026

Registro unificado de streamings e influencers en un solo campo con sugerencias y botón Agregar, en la interfaz compartida de Android y la PWA de iOS. Los valores existentes se fusionan sin duplicados y se guardan en `streamers`; política y religión siguen siendo opcionales. **Sin compilar ni publicar**. 140 pruebas correctas, 8 vistas WebKit/Chromium a 320–430 px y guardado verificado por API. Portada, acceso, push y las fases aprobadas permanecen intactos. [Funciones, evidencias y límites](REGISTRO-FASE7.md).

# Referencias · fase 6 en revisión · 2 de diciembre de 2026

Referencias desde Chats, con cualidades positivas, nombre u opción anónima, resumen/lista en el perfil y gestión de recibidas/escritas. Por elección del titular, las cualidades aparecen al instante y la frase opcional solo después de revisión desde el panel privado. Desbloqueo y permisos comprobados en servidor; cambios aditivos y silenciosos. 51 pruebas correctas, 20 vistas WebKit/Chrome, tres recorridos de idiomas/altura reducida y recorrido de publicación, moderación, ocultación y retirada. **Sin compilar ni publicar**. Portada, acceso, push y citas aprobadas preservados. [Funciones, evidencias y límites](REFERENCIAS-FASE6.md).

# Flujo de citas · fase 5 aprobada · 2 de diciembre de 2026

Invitación y acuerdo diferenciados de la confirmación de día/lugar, editor en dos pasos y tarjeta fija con calendario, mapa, cambio y compartir en la interfaz compartida Android/PWA iOS. Se conservan los acuerdos previos y las reglas del servidor. 44 pruebas correctas, 20 vistas WebKit/Chrome, tres recorridos adicionales de idiomas/altura reducida y flujo completo con dos cuentas ficticias. **Sin compilar ni publicar**. Portada, acceso y push preservados. [Funciones, evidencias y límites](CITAS-FASE5.md).

# Chats · fase 4 aprobada · 2 de diciembre de 2026

Bandeja renovada con filtros y contadores, menú de opciones y archivo privado por participante. Se conservan mensajes, medios, citas y push. 38 pruebas correctas y 23 vistas/recorridos WebKit/Chrome en desarrollo, incluido audio con micrófono simulado y recuperación por mensaje entrante. **Sin compilar ni publicar**. Portada, acceso y fases aprobadas sin cambios. [Funciones, evidencias y límites](CHATS-FASE4.md).

# Preguntas para conocerse · fase 3 aprobada · 2 de diciembre de 2026

Selector de 24 preguntas, hasta tres respuestas por perfil, edición con Deshacer y guardado desde Más sobre ti. Datos anteriores conservados, validación de servidor y compatibilidad con clientes instalados. 34 pruebas correctas y 23 vistas/recorridos WebKit/Chrome en desarrollo. **Sin compilar ni publicar**. Portada, acceso, push, registro y tarjetas de Comunidad sin cambios. [Funciones, evidencias y límites](PREGUNTAS-FASE3.md).

# Mi perfil · fase 2 aprobada · 2 de diciembre de 2026

Mi perfil renovado en la interfaz compartida Android/PWA iOS, con cabecera compacta, fotos, sugerencias de completitud y editor Más sobre ti para idiomas y viajes. Se conservan afiliados, estadísticas reales y pausa del perfil. 30 pruebas correctas y 23 vistas/recorridos WebKit/Chrome, usando el servidor de desarrollo. **Sin nuevas compilaciones de producción ni publicación**. Portada, acceso, push y las tarjetas aprobadas de Comunidad sin cambios. [Cambios, evidencias y límites](PERFIL-FASE2.md).

# Comunidad · fase 1 aprobada · 2 de diciembre de 2026

Tarjetas simplificadas según los mockups en el código compartido Android/PWA iOS. 123 pruebas correctas y 20 vistas WebKit/Chrome en ambos temas; portada, acceso y push preservados. Fuente preparada para beta 1.16 / Android 10020, **sin publicación ni envío a Play**. Por indicación del titular, continuar por fases y probar antes de compilar la actualización completa. Los paquetes preliminares anteriores a esa indicación no son distribuibles. [Cambios, evidencias y límites](COMUNIDAD-FASE1.md).

# PWA iOS y Advertica · 2 de diciembre de 2026

**14:42 de Chile:** publicado el botón visible «Instalar en iPhone» en portada y PWA, con instrucciones desplegables para Safari y enlace que conserva invitaciones. Textos ES/EN/DE, apertura/cierre por teclado y ocultación en modo independiente. Build correcto y recorrido WebKit a 360, 390 y 1280 píxeles sin superposiciones ni desbordamiento. Respaldo `onlyfachos-ios-pwa-2026-12-02T17-42-08-846Z`; 27 cuentas reales preservadas.

Verificación posterior: Advertica entregó una creatividad real y su imagen HTTP 200 en WebKit con identificación iPhone, en un marco aislado con las mismas restricciones del componente, sin clics ni inicio de sesión de producción. Se detectó y corrigió el recorte de la creatividad 728 × 90 en pantallas móviles; seis comprobaciones de tamaño pasaron y la corrección quedó publicada a las **14:35 de Chile**, respaldo `onlyfachos-ios-pwa-2026-12-02T17-35-05-862Z`, con 27 cuentas reales preservadas. HTTPS, manifiesto, dimensiones de iconos, service worker activo y aviso offline verificados. El titular no tiene iPhone físico: instalación real y arranque desde el icono siguen sin verificar. [Evidencias y límites](PWA-IOS.md).

Publicada a las **14:27 de Chile** en **https://onlyfachos.webrom.cc**, con enlace iOS en la portada, acceso de iPhone/iPad a `/ios/`, instalación en pantalla de inicio y etiqueta Advertica con aviso de fallo y reintento. Respaldo `onlyfachos-ios-pwa-2026-12-02T17-27-02-382Z`; ensayo SQLite con integridad, claves foráneas y **27 cuentas reales preservadas sin cambios**. Los 29 archivos web modificados coinciden por SHA-256 con el paquete probado; salud `1.0.0-beta.1.15`, acceso iPhone HTTP 200 y bloqueo de Windows/Android HTTP 403. El service worker responde `no-store` y Cloudflare `BYPASS` tras corregir la caché de cuatro horas que aplicaba la CDN. 120 pruebas pasan y recorrido local WebKit con iPhone/iPad emulados correcto. La identificación de dispositivo puede falsificarse y no hay garantía de anuncios imposibles de bloquear. [Detalles y pendientes](PWA-IOS.md).

# Android 1.15: referidos · 1 de diciembre de 2026

Android **10019 / `1.0.0-beta.1.15`** enviado para lanzamiento al 100% del canal abierto a las **22:36 de Chile** (envío **15**, confirmado en Actividad de envío: **En revisión**). Play muestra **«Cambios en la etapa de revisión»**, con verificaciones rápidas en curso y publicación administrada desactivada. No equivale a aprobación ni disponibilidad de la actualización: la versión descargable anterior es 10018. Se conserva el canal existente, sus países/regiones y verificadores.

Incluye **Mi perfil → Programa de afiliados → Activar mi enlace**, copia del enlace y contadores de registros/cuentas confirmadas; el registro por correo o Google admite código o enlace de invitación. La versión sin anuncios y las funciones premium son beneficios futuros, con condiciones por anunciar: esta versión no desbloquea beneficios ni crea cobros.

116 pruebas y comprobaciones de sintaxis correctas; AAB y APK release optimizados compilados localmente. Firma idéntica a 10018, validación bundletool y comprobación de AdMob de producción, FCM, anotaciones R8, ReTrace, panel de referidos y exclusión del diagnóstico de CI correctas. Los 48 archivos web del AAB coinciden con el APK probado; instalación y dos arranques del APK llegan al acceso en emulador API 36. Play no informa errores ni reducción del catálogo; mantiene la advertencia de símbolos nativos del proveedor. SHA-256 AAB `7599238D4C727F4E9390871012E3FE17B952D469873193E8BF47D9306776AC45`. [Detalles y límites](BETA-1.15.md).

# Solo app: bloqueo web y beneficios · 1 de diciembre de 2026

Web **https://onlyfachos.webrom.cc** publicada a las 21:19 de Chile con `1.0.0-beta.1.15`. La web ya no abre la aplicación: `/app` y `/demo` redirigen 302 a `/#afiliados` y la API privada responde 403 (`APP_REQUIRED`) a los navegadores, mientras los orígenes nativos (`https://localhost`, `capacitor://localhost`) y el callback de Google siguen operativos. La portada presenta el programa de afiliados con la **versión sin anuncios como beneficio principal** y funciones premium por anunciar, enlaza únicamente la ficha de Google Play y muestra el código de invitación (`/r/<código>` y `?ref=`).

El despliegue creó el respaldo `onlyfachos-app-only-2026-12-02T00-19-20-335Z` y el ensayo de migración confirmó integridad, claves foráneas y las **25 cuentas reales sin cambios**. Salud pública HTTP 200 con `1.0.0-beta.1.15`; portada correcta en Chrome; redirecciones de `/app`, `/demo` y `/r/…` verificadas; login/registro/perfil bloqueados desde web y abiertos desde origen nativo. Las 116 pruebas pasan antes del despliegue. ZIP SHA-256 `27E1A84DDA48E1BE99DFBD1395DFE414E166C5B7D3615CDBC18585B1A3C3A3A5`.

# Afiliados web y Google Play · 1 de diciembre de 2026

Publicados a las 20:42 de Chile el programa de afiliados web y los enlaces de Google Play. Desde «Mi perfil → Programa de afiliados», una cuenta real puede activar y copiar su enlace y consultar registros y confirmaciones por correo o Google. Se atribuye el registro al primer enlace válido abierto en el mismo navegador durante 30 días. La beta gratuita usa el programa como sistema de referidos.

El despliegue creó el respaldo `onlyfachos-web-afiliados-2026-12-01T23-42-00-287Z` y un ensayo de migración con integridad y claves foráneas correctas, conservando 25 cuentas reales. Salud pública HTTP 200, recursos App/Marketing/enlaces idénticos al build probado, API privada de afiliados HTTP 401 sin sesión y ruta de invitaciones HTTP 302 al registro. Chrome mostró el programa y ambos enlaces de Play en la portada pública. Las 114 pruebas y el flujo local de Chrome habían pasado antes del despliegue. ZIP SHA-256 `7D718870496207D801C3FDB0E0B996B29CC0B69377A6DBB259DDA6A53F198D78`.

# Beta abierta y AdMob · 1 de diciembre de 2026

Play Console confirma **1.14 / 10018 activa y disponible para verificadores ilimitados**, con lanzamiento visible del 30 de noviembre y 178 países/regiones. [Participar en la beta](https://play.google.com/apps/testing/com.rigthnder.app). Esto reemplaza la revisión de reactivación pendiente indicada en el historial.

AdMob Android vinculada a la ficha de Google Play y al paquete `com.rigthnder.app`. Verificación de la app y `app-ads.txt` correctas; consentimiento europeo publicado y Centro de políticas sin incidencias. Estado **En preparación / Publicación limitada / Revisión en curso**: Google aún debe aprobar la preparación para retirar la limitación. El AAB 10018 ya tiene anuncios de producción y no requiere una actualización por esta vinculación. [Detalles y pendientes](ADMOB-PRODUCCION.md).

## Registro anterior

# Beta 1.14 · primera prueba abierta · 22 de noviembre de 2026

Web **https://onlyfachos.webrom.cc** publicada a las 15:13 de Chile. Misma SQLite, respaldo previo, ensayo de migración correcto y 18 cuentas reales preservadas. Corregidos plazos y orden del guardado de sesión, respuestas antiguas de chats, fotos/audio tras cambiar de conversación, diálogos de citas y resultado de búsqueda de actualizaciones. [Auditoría, evidencias y límites](BETA-1.14.md).

Android **10018**, `1.0.0-beta.1.14`: el envío original de la primera beta abierta y su ficha ES/EN/DE fue **publicado a las 15:32 de Chile** (envío 13). La revisión posterior encontró el canal **en pausa**, con 10018 marcada como sustituida, sin otro paquete en el historial. Se reactivó el canal conservando 10018 y se envió **Reanudar el segmento** a las **15:45** (envío 14): **En revisión**. La configuración muestra Activo, pero la descarga abierta efectiva sigue pendiente de que Google aplique la reactivación. Se conservan 178 países/regiones, verificadores sin límite y `admin@webrom.cc`. [Participar en la beta](https://play.google.com/apps/testing/com.rigthnder.app). La ficha ofrece instalación a la cuenta con acceso previo; no se considera prueba de distribución a cuentas nuevas. La beta 10017 continúa en Alpha e interna.

113 pruebas correctas; compilación web/servidor y AAB de producción correctos. Android optimizado recupera un fallo de conexión con un reintento y llega al acceso en segundo arranque. Puente JS/nativo, diálogo real de permiso, registro/revocación FCM y dos pruebas instrumentadas correctos. Cero vulnerabilidades conocidas en las 103 dependencias de producción revisadas. Persiste la advertencia no bloqueante de símbolos nativos del proveedor; se incorpora ReTrace.

**Push real confirmado:** un Android registrado con sesión/cuenta activas. FCM aceptó la prueba a las 10:52:29 de Chile y la app confirmó recepción medio segundo después; no hay error de envío ni avisos pendientes. No se afirma observación visual de la bandeja del teléfono. Esto reemplaza la falta de dispositivos indicada en los registros anteriores.

## Registro anterior

# Beta 1.13 · 22 de noviembre de 2026

Web **https://onlyfachos.webrom.cc** actualizada a `1.0.0-beta.1.13`, misma SQLite, respaldo y 18 cuentas reales preservadas. Android **10017 disponible para verificadores internos** desde las 10:20 de Chile. [Actualizar beta interna](https://play.google.com/apps/internaltest/4701515858079115212).

El mismo paquete está enviado a Alpha: «Cambios en la etapa de revisión», con verificaciones rápidas en curso. Se sustituyó la revisión anterior de 10016. Esto no confirma disponibilidad en Alpha ni publicación pública.

Corregido `undefined (reading receive)` al consultar el permiso push: R8 eliminaba metadatos de Capacitor 8.5.3. Se conservan las interfaces de anotación y se validan las respuestas. 110 pruebas correctas y una prueba del puente JS/nativo en un APK release optimizado que muestra el diálogo de Android, confirma el permiso y registra/revoca un token Firebase real. La credencial privada del servidor confirma el permiso IAM de envío FCM; la recepción en teléfono físico no se da por comprobada. [Causa, compilación y límites](BETA-1.13.md).

## Registro anterior

# Beta 1.12 · 22 de noviembre de 2026

Web **https://onlyfachos.webrom.cc** actualizada a `1.0.0-beta.1.12`, con respaldo y ensayo de migración; se conserva SQLite y sus 18 cuentas reales. Actualizaciones flexibles oficiales de Google Play, diagnóstico y prueba de push por dispositivo, cierre de sesión independiente y banner AdMob discreto. [Cambios, evidencias y límites](BETA-1.12.md).

Android **10016 disponible para verificadores internos**, confirmado en Play a las 09:54 de Chile. El mismo AAB se envió a Alpha; Play confirma «Cambios en la etapa de revisión», con verificaciones rápidas en curso. No se afirma disponibilidad de 10016 en Alpha hasta la aprobación. [Actualizar beta interna](https://play.google.com/apps/internaltest/4701515858079115212). Google mantiene pendiente la solicitud de acceso a producción; no es una publicación pública. AdMob sigue con publicación limitada y revisión pendiente.

109 pruebas correctas; web, servidor, Android debug, AAB optimizado e iOS simulador compilan. Dos pruebas nativas correctas de registro/revocación FCM y visualización de una notificación simulada en primer plano. El arranque release se recupera de un fallo inicial de red mediante reintento. El hosting todavía no tiene registros Android: la entrega real al teléfono y la actualización mediante una versión futura no están certificadas.

## Registro anterior

# Beta 1.11 · verificación del 22 de noviembre de 2026

Web **https://onlyfachos.webrom.cc** actualizada a `1.0.0-beta.1.11`. Misma SQLite, respaldo coherente previo y ensayo de migración que preservó las 18 cuentas reales existentes. Corregidos Google web, activación de correo, compatibilidad con clientes anteriores, sesiones, moderación, citas vencidas y apertura de chats desde notificaciones. [Auditoría](AUDITORIA-2026-11-21.md).

Android **10015** está **disponible para verificadores internos y para el grupo cerrado Alpha**, comprobado en Google Play el 22 de noviembre. No es disponibilidad pública en producción. [Actualizar la beta interna](https://play.google.com/apps/internaltest/4701515858079115212).

102 pruebas correctas en CI; web y servidor compilan. Arranque Android optimizado correcto en instalación limpia y segundo arranque; registro y revocación FCM correctos. Android debug e iOS simulador compilan. Se mantienen los límites de prueba en teléfono físico, distribución iOS/APNs, aprobación publicitaria y símbolos nativos del proveedor. [Artefactos y verificación](BETA-1.11.md).

## Registro anterior

# Beta 1.10 · 1 de noviembre de 2026

Web actualizada en **https://onlyfachos.webrom.cc**, conservando la base activa y las 79 cuentas existentes al desplegar, con respaldo coherente privado previo. Corregido el bloqueo nativo del almacenamiento seguro que impedía abrir Android sin una sesión válida y afectaba Google/push. Se completaron los pendientes de interfaz y recuperación. [Auditoría de We2 contrastada con el código](AUDITORIA-2026-11-01.md).

Android **10014** está **disponible para verificadores internos**; la misma compilación se envió a Alpha para el grupo existente. La consola confirma **Cambios en la etapa de revisión**, con verificaciones rápidas en curso. No equivale a aprobación de Alpha ni publicación pública. [Actualizar la beta interna](https://play.google.com/apps/internaltest/4701515858079115212).

73 pruebas correctas, build web y Node correctos, arranque release con AdMob de producción y registro/revocación FCM verificados. Android debug e iOS simulador compilan. Se mantienen los límites de iOS/APNs, aprobación de AdMob y símbolos nativos del proveedor. [Artefactos, hashes y validación](BETA-1.10.md).

## Registro anterior

# Beta 1.9 · 29 de octubre de 2026

Web promocional publicada en **https://onlyfachos.webrom.cc**, con portada panorámica animada, una sola página, tiendas como «Próximamente» y demo directa en [/demo](https://onlyfachos.webrom.cc/demo). El acceso existente permanece en [/app](https://onlyfachos.webrom.cc/app). Se conserva la misma base SQLite y la configuración privada, con respaldo consistente previo al despliegue.

Google dispone de 60 minutos para completar el perfil y conserva un borrador cifrado para revalidar sin reiniciar. La activación push muestra progreso, plazos y errores, confirma el registro en servidor y ofrece ajustes de Android. Se reforzaron cabeceras web, permisos privados de archivos, FileProvider y respaldos/tráfico nativos. [Cambios y verificación](BETA-1.9.md).

Android R8 **10011** está **disponible para verificadores internos** y enviado al canal cerrado Alpha al 100% del grupo existente. La consola confirma «Cambios en la etapa de revisión» con verificaciones rápidas en curso. No equivale a publicación de producción. [Actualizar para el grupo interno autorizado](https://play.google.com/apps/internaltest/4701515858079115212). [CI del AAB](https://github.com/webr0m/rigthnder/actions/runs/40807686378). SHA-256 firmado: `B5DDB9FBEB5B2879238608A1D681CD3C4216A63AB8B751B4C609CF0ED251C1F9`. Play reconoció ReTrace; queda la advertencia de símbolos de bibliotecas nativas precompiladas del proveedor.

[Prueba Android/FCM correcta](https://github.com/webr0m/rigthnder/actions/runs/40810437867): arranque del APK optimizado en emulador API 35 y prueba instrumentada separada de plugins/registro Firebase, una prueba sin errores. El token temporal no se imprime ni se envía al backend y se revoca al terminar. Las pruebas de librerías ajenas no forman parte de esta tarea; los ensayos previos del harness instrumentado sobre R8 fallaron en dependencias del runner y se sustituyeron por arranque optimizado más instrumentación debug. No se ha comprobado la recepción real en un teléfono físico.

[Android debug e iOS simulador 10011](https://github.com/webr0m/rigthnder/actions/runs/40809943899) compilan correctamente. iOS sigue sin IPA firmado, TestFlight ni configuración APNs. AdMob conserva los IDs propios y el consentimiento publicado; su aprobación y la ficha pública siguen pendientes.

## Registro anterior · beta 1.8

Web `1.0.0-beta.1.8` publicada en **https://onlyfachos.webrom.cc** y Android `10010` disponible en prueba interna. El mismo paquete `10010` fue enviado al canal cerrado Alpha; la consola confirma «Cambios en la etapa de revisión» mientras ejecuta las comprobaciones rápidas. Se conserva la misma base SQLite y sus 46 cuentas existentes al desplegar; respaldo consistente privado `onlyfachos-2026-10-28T15-38-55-649Z`. El paquete Node incluye sus dependencias auditadas y se comprobó fuera del repositorio, sin node_modules.

- Google se puede vincular de forma explícita a las cuentas de contraseña existentes, conservando su `users.id`, perfil, fotos y conversaciones. Exige contraseña, correo Google verificado coincidente y sesión vigente. No crea una base de datos nueva ni mueve las cuentas a Firebase.
- Push web y Android activado en el servidor: registro voluntario, mensajes y citas con contenido genérico, preferencias y bloqueos, revocación por sesión y cola persistente. Firebase añadido al proyecto OnlyFachos con Analytics desactivado; app Android registrada. Google validó la credencial; su clave privada se generó y permanece únicamente en el hosting. `/api/push/config` confirma ambas plataformas disponibles. iOS nativo requiere APNs/firma. [Detalles y límites](PUSH.md).
- AdMob: apps Android/iOS y banners propios creados; IDs públicos en `mobile-ads.json`. Android `10010` incluye los IDs propios y anuncios no personalizados; el modo de prueba sigue siendo el predeterminado de desarrollo. El banner espera el consentimiento y solo aparece en Comunidad, con espacio medido y separación de la navegación. Se retira en formularios, perfiles, chats, avisos de seguridad y al cerrar sesión; las respuestas tardías no pueden recuperarlo. La aprobación de AdMob y la ficha pública siguen pendientes.
- Auditoría: body-parser 2.4.0 y qs 6.17.0; `pnpm audit --prod` sin vulnerabilidades conocidas. Limitadores antes del parser, JSON comprimido rechazado y errores de JSON controlados. Respuestas antiguas, incluidas las exitosas con datos privados, no pueden sobrescribir una cuenta recién iniciada. Cerrar sesión confirma la revocación en el servidor antes de anunciar éxito y limpia las vistas privadas, tanto para cookies como para los dispositivos con push.
- 61 pruebas pasan: cuenta existente/Google, privacidad y revocación push, anuncios/consentimiento, errores de API y paquete Node ejecutado sin node_modules. Diálogo Google comprobado a 390 px sin desbordamiento y contraseña incorrecta rechazada; traducciones ES/EN/DE. Falta completar OAuth y validar recepción push y anuncios en teléfonos físicos con cuentas reales.

Android `10010` firmado: SHA-256 `38E73899241F245619C04ED76626A88C5D903971332D856576FA7B5E421D4669`, [compilación AAB](https://github.com/webr0m/rigthnder/actions/runs/40752781767). La compilación anterior `10009` con anuncios de prueba se conserva en [su CI](https://github.com/webr0m/rigthnder/actions/runs/40661327242). [Android debug e iOS simulador 10009](https://github.com/webr0m/rigthnder/actions/runs/40661331426) compilan correctamente. iOS sigue sin IPA firmado ni TestFlight. [Estado de Play](GOOGLE-PLAY.md).

AdMob de producción: el paquete Android `10010` con IDs reales está publicado en **prueba interna** y enviado a revisión cerrada. La app aún no puede vincularse a una ficha pública; Play exige completar la prueba cerrada (última consulta: 6 inscritos de 12 requeridos, durante 14 días). El consentimiento europeo está **Publicado** en ES/EN/DE para OnlyFachos Android e iOS; por autorización del titular, la lista compartida de socios se limitó a Google en toda la cuenta. [Detalles y paquete](ADMOB-PRODUCCION.md).

## Distribución anterior verificada

# Beta 1.7 · 27 de octubre de 2026

Web publicada en **https://onlyfachos.webrom.cc**, versión `1.0.0-beta.1.7`. Se conserva la base activa y se creó el respaldo privado `onlyfachos-2026-10-27T19-23-02-537Z`. Ahora se abre primero Iniciar sesión; Crear cuenta queda como alternativa.

Se usa viewport-fit=contain y SystemBars de Capacitor para reservar el área de las barras del teléfono. CSS contempla los márgenes superiores, inferiores y laterales en el acceso, registro, perfil, ajustes, navegación, chat y ventanas. QA web con anchos de 360 y 390 px, altura reducida y márgenes simulados de 44 px arriba y 34 px abajo. Los botones quedaron fuera de esas franjas y el cuadro de mensaje termina antes de la navegación. Sigue siendo necesaria la prueba en teléfonos físicos; la simulación no emula el sistema operativo ni su teclado real.

Google OAuth configurado con audiencia externa en producción, únicamente nombre y correo; secreto en .env privado del servidor. Se verificaron googleEnabled y la redirección real al selector de cuentas. No se completó un acceso real durante la prueba. [Configuración y límites](GOOGLE.md).

44 pruebas pasan. Android e iOS para simulador compilan correctamente: [compilación móvil](https://github.com/webr0m/rigthnder/actions/runs/40567747913). Android 10008 firmado y activo en prueba interna: SHA-256 `1FA0A69A5FC863413CDA4023C9A871D570605E191C1CCF0D32F787635549C123`; [validación del AAB](https://github.com/webr0m/rigthnder/actions/runs/40567741554). iOS no es un IPA firmado ni una distribución TestFlight.

## Estado anterior

# Beta 1.6 · 26 de octubre de 2026

Web publicada en **https://onlyfachos.webrom.cc**, versión `1.0.0-beta.1.6`. Se conserva la base activa y se creó el respaldo privado `onlyfachos-2026-10-26T23-15-27-679Z`. Invitaciones visibles para ambas personas, aceptación bilateral con pantalla de match y cambios de plan de mutuo acuerdo. Sexo ofrece únicamente Hombre y Mujer; no se reasignan los datos históricos. 44 pruebas pasan. Inicio de sesión persistente opcional durante 30 días en web y móvil; detalles en [SESIONES.md](SESIONES.md).

Android: AAB firmado, código `10007`, target SDK 36, SHA-256 `D8E899BD1CC09C80291CED86CEB6405B2392FB046A9E8697484236A414F0BC24`. Reemplaza al `10006` en la prueba interna activa. Esta revisión excluye el SDK nativo de AdMob y el permiso AD_ID; CI comprueba su ausencia en el AAB. [Compilación y validación](https://github.com/webr0m/rigthnder/actions/runs/40418342376). [Instalación interna](https://play.google.com/apps/internaltest/4701515858079115212), únicamente para verificadores autorizados.

La misma compilación `10007` se envió como versión 2 de **Prueba cerrada - Alpha**, con lanzamiento al 100% de ese canal. Se confirmó la solicitud de envío en la consola, que sigue mostrando «Cambios que aún no se enviaron a revisión» mientras ejecuta las verificaciones previas. No se da por aprobada ni se afirma que ya haya comenzado la revisión formal. Se conservan los países, el contacto admin@webrom.cc y el grupo de OnlyFachos. La lista de correos no equivale a personas inscritas o activas. La consola exige al menos 12 participantes inscritos de manera continua durante 14 días antes de solicitar producción; la prueba interna no inicia ese requisito.

Ficha con recursos propios e ilustraciones de demostración etiquetadas como creadas con IA; privacidad, acceso de revisión por demo, anuncios desactivados, datos recopilados, eliminación, audiencia 18+ con bloqueo de menores, clasificación, seguridad infantil, funciones financieras, salud y carácter no gubernamental completados. IARC corregido para no atribuir ubicación precisa ni moderación de chats a la app: el bloqueo y las denuncias sí están disponibles. La aceptación de IARC y la responsabilidad operativa de seguridad infantil fueron confirmadas por el titular. No hay publicación de producción; cada nueva actualización cerrada queda sujeta a revisión de Google. [Preparación de Play](GOOGLE-PLAY.md).

Contacto público: Rodrigo Olmos, admin@webrom.cc. Reenvío a Gmail configurado y mensaje de prueba recibido. Envío como admin@webrom.cc verificado en Gmail. Privacidad, eliminación y seguridad infantil públicas en el dominio .cc.

iOS: compilación para simulador correcta con el almacenamiento Keychain y build 10007. [Validación móvil](https://github.com/webr0m/rigthnder/actions/runs/40418346705). No es un IPA firmado ni una distribución TestFlight.

## Estado anterior

# Beta web 1.0.0-beta.1.3 · 22 de octubre de 2026

Publicada y verificada en **https://onlyfachos.webrom.lat**. Respaldo privado consistente: `onlyfachos-2026-10-22T21-19-25-811Z`. DNS A con proxy Cloudflare y dominio cPanel apuntando al mismo Passenger. Regla de Cloudflare «OnlyFachos - dominio anterior» activa; HTTP y HTTPS redirigen directamente con 301, conservando ruta y consulta. Ambos dominios responden en `/api/health` con `1.0.0-beta.1.3`.

- Denuncia con controles de tamaño fijo, filas alineadas y casilla de bloqueo legible.
- Mi perfil con foto circular de 136 px en móvil, sin compresión por nombres largos.
- Fecha de nacimiento validada en el primer paso, en el campo y antes de avanzar: fechas reales, de 18 a 100 años; misma regla en correo y Google.
- Nuevas denominaciones «No denominational» y «Protestante».
- Etiquetas con Enter y tecla móvil «Hecho», sin avanzar el formulario; evita duplicados por mayúsculas. «Hablemos de» reemplaza «Debate me on».
- Español, inglés y alemán; cambios de idioma conservan el borrador. Se guardan idioma y apariencia al registrarse, iniciar sesión y en Ajustes.
- Nuevo DNS y dominio en el mismo hosting; páginas del nombre anterior redirigidas con HTTP 301, conservando ruta y parámetros. API antigua disponible para clientes móviles instalados.
- 31 pruebas pasan y comprobación móvil a 320 y 390 px. Las compilaciones nativas publicadas siguen en beta 1.1; su fuente compartida incluye estos cambios para la próxima compilación.

# Corrección de carga de fotos · 22 de octubre de 2026

Web `1.0.0-beta.1.2`. Publicada en https://rigthnder.webrom.lat con respaldo privado consistente `onlyfachos-2026-10-22T06-16-37-151Z`. Verificados en el dominio público dos JPG cargados sin error y avance al paso 2 del perfil. La carga previa fallaba con «The source image cannot be decoded» incluso usando un JPG válido: el lector generaba una URL `blob:` incompatible con la política CSP de imágenes de producción. Se usa FileReader y una URL `data:` permitida por la política existente.

- JPG, PNG y WebP comprobados con el build servido por Express/Helmet: salida JPEG de hasta 720 px y avance al siguiente paso del perfil.
- Una selección mixta conserva las fotos válidas y señala en español el archivo dañado. Se procesan una a una para reducir el uso de memoria y se puede volver a seleccionar el mismo archivo.
- La política CSP del servidor y la base de usuarios se conservan. El helper compartido también corrige la carga de fotos del chat.
- Las 26 pruebas del servidor pasan. Los paquetes móviles publicados de la sección siguiente conservan su versión anterior; esta corrección se publica en la web y en el código fuente compartido.

# OnlyFachos Beta 1 · 20 de octubre de 2026

Versión `1.0.0-beta.1.1`. [Recorrido de prueba, apps y límites](BETA-1.md).

## Publicado y compilado

- Web pública: https://rigthnder.webrom.lat, Namecheap Node 24 detrás de Cloudflare. `/api/health` confirma Beta 1.
- Despliegue con copia de archivos y respaldo SQLite consistente privado `onlyfachos-2026-10-21T02-38-16-776Z`. Se conservaron `.env`, cuentas y mensajes existentes.
- Perfil completo, Mi perfil, Ajustes, temas claro/oscuro/automático, filtros, bandejas de chat, bloqueo/denuncia y propuestas de cita en dos pasos.
- Android: APK debug compilado en GitHub Actions; paquete `com.rigthnder.app`, versión `1.0.0-beta.1.1`, código `10002`.
- iOS: app compilada para iPhoneSimulator en macOS/Xcode; nombre OnlyFachos, versión `1.0.0`, build `10002`. No es un IPA firmado para iPhone físico.
- Compilaciones: https://github.com/webr0m/rigthnder/actions/runs/39534018239. Los artefactos corresponden al código del commit `8d0f031`; la corrección web del 22 de octubre se publica por separado y permanece en el código compartido.
- GitHub: https://github.com/webr0m/rigthnder. GitLab: https://gitlab.com/ridrogo/rigthnder. Ambos repositorios reciben el mismo historial y la etiqueta de Beta 1; no hay un espejo automático configurado.

## Verificado

- 26 pruebas del servidor y build web correctos. CI de GitHub correcto.
- Aceptación exclusiva por el otro participante, cambios pendientes/rechazados conservan la cita anterior, lectura por conversación, archivo, ocultación de datos desde el servidor, pausa, filtros, visitas y denuncia privada con bloqueo.
- Prueba local por navegador: edición con artistas y Debate me on, ficha completa, ajustes y propuesta → aceptación explícitamente simulada → calendario `.ics` descargado con fecha UTC y lugar escapado.
- Ambos paquetes móviles íntegros y configuración iOS inspeccionada. CORS del backend permite el origen Android `https://localhost`.
- Descargas publicadas: https://github.com/webr0m/rigthnder/releases/tag/v1.0.0-beta.1.1. No se han probado dispositivos físicos ni publicado en tiendas.

## Configuración pendiente del titular

- Google OAuth real: cliente y secreto en servidor. Apple y recuperación por correo no están activados.
- iPhone físico/TestFlight: equipo Apple Developer, certificado y perfil de firma. Android: clave estable de distribución y prueba de dispositivos antes de futuras actualizaciones públicas.
- AdMob real: IDs propios, mensajes UMP y pruebas en dispositivos. Las builds nativas incluyen anuncios de prueba por defecto; el workflow de Play los desactiva y no hay anuncios web, pagos ni PRO activo.
- Verificación de selfies, distancias GPS, locales aliados, GIFs y push no están activados. Las pantallas indican su estado real.
- Moderación y soporte: bandejas privadas y herramienta de operador disponibles; el titular debe atenderlas y completar sus datos/políticas antes de comercializar.
- Colaboración de diseño: [guía](DISENO.md), módulos de pantallas separados y licencia MIT. El archivo de Figma anterior conserva Rigthnder y no refleja esta beta; no se publicó allí el nuevo diseño.

La actualización `1.0.0-beta.1.1` incluye las propuestas y respuestas en los avisos de chat y en el menú de actividad. El dominio público y los nuevos paquetes móviles usan esta revisión de Beta 1. GitLab puede requerir minutos de CI propios; la validación y compilación de esta entrega se ejecutaron correctamente en GitHub Actions.
