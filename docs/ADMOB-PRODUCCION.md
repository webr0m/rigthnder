# Preparar anuncios reales

## Estado actual · 1 de diciembre de 2026

OnlyFachos Android quedó vinculada en AdMob a su [ficha de Google Play](https://play.google.com/store/apps/details?id=com.rigthnder.app), paquete `com.rigthnder.app`. Se conservan el App ID `ca-app-pub-8258058186888619~2716718044` y el banner `ca-app-pub-8258058186888619/3867194366` incorporados al AAB 10018.

- Play Console confirma la beta abierta **1.14 / 10018 activa y disponible para una cantidad ilimitada de verificadores**, con fecha de lanzamiento visible del 30 de noviembre y 178 países/regiones.
- AdMob encontró la ficha exacta de Rodrigo_Webrom, guardó la vinculación y confirmó **«Verificaste OnlyFachos (Android) correctamente»**.
- La app pasó a **En preparación / Publicación limitada / Revisión en curso**. Google indica que la revisión suele tardar de 2 a 3 días y puede tardar más. La verificación no equivale todavía a aprobación para servir anuncios sin la limitación de revisión.
- La página de `app-ads.txt` de AdMob confirma **«Se encontró y verificó el archivo app-ads.txt»** para `https://onlyfachos.webrom.cc/app-ads.txt`, asociado al paquete correcto. La URL pública responde 200 con el publicador autorizado.
- El mensaje europeo `OnlyFachos · privacidad europea · ES EN DE` sigue **Publicado**, en inglés, español y alemán para las dos aplicaciones de OnlyFachos. El Centro de políticas no muestra problemas actuales.
- Se inspeccionó el AAB firmado 10018: `VITE_ADMOB_ENABLED=true`, `VITE_ADMOB_TEST_MODE=false`, App ID nativo de producción y banner propio. SHA-256 `F05F25D7C01CAEBE8CC1B80D4C3BBDEBE404C14D88338301089EE39B174A73BC`. La vinculación no requiere recompilar ni volver a instalar ese paquete.

Pendiente: la decisión de preparación de AdMob y la comprobación de entrega en un dispositivo físico. No se afirma ingreso, impresión publicitaria ni publicación sin límites antes de su confirmación. No se hicieron solicitudes de anuncios artificiales ni clics sobre anuncios reales para probarlos.

Referencias: [verificación mediante app-ads.txt](https://support.google.com/admob/answer/14538460), [revisión de preparación](https://support.google.com/admob/answer/10564477).

## Historial

Android `10010` está disponible en prueba interna con los IDs propios de AdMob y anuncios no personalizados; el mismo paquete fue enviado al canal cerrado. `10009` utilizaba anuncios oficiales de prueba. Cambiar la consola de AdMob no sustituye la instalación de la actualización: los identificadores se incorporan al compilar la app. La configuración real no equivale a aprobación de AdMob ni a disponibilidad pública en Google Play.

## Estado comprobado · 28 de octubre de 2026

- OnlyFachos Android e iOS tienen App IDs y un banner cada una; los identificadores públicos están en `mobile-ads.json`.
- Android usa el bloque `Comunidad · banner adaptable Android`, `ca-app-pub-8258058186888619/3867194366`.
- `https://onlyfachos.webrom.cc/app-ads.txt` responde 200 y declara el publicador correcto.
- AdMob indica **Debe revisarse / Publicación limitada**. La búsqueda exacta de `com.rigthnder.app` no devuelve una ficha que pueda vincularse. La beta cerrada de Google Play sigue en revisión; no es una ficha pública de producción.
- Play muestra 6 verificadores inscritos y exige al menos 12 durante 14 días continuos antes de solicitar producción. [Inscripción a la prueba cerrada](https://play.google.com/apps/testing/com.rigthnder.app), solo para las cuentas o el grupo habilitado por el operador. Compartir la web o la prueba interna no satisface este requisito; no se agregaron personas ni se modificó el grupo.
- El mensaje europeo `OnlyFachos · privacidad europea · ES EN DE` está **Publicado**, limitado a sus dos apps, con inglés, español y alemán, botones de aceptar, no consentir y administrar opciones, y la política de privacidad del dominio actual. Segmentación: EEE, Reino Unido y Suiza; no se habilitó la implementación automática en unidades de anuncios de otras apps.
- La lista de proveedores del CMP se limitó a **Google como único socio en toda la cuenta**, con autorización expresa del titular. La incorporación automática de socios frecuentes y de fuentes de anuncios está desactivada. Esta lista se comparte con las demás apps de la cuenta; el mensaje publicado sigue siendo exclusivo de OnlyFachos.
- Los perfiles, mensajes, religión y datos políticos no se envían al SDK publicitario. Los anuncios siguen siendo no personalizados. La demostración no muestra anuncios reales.

## Compilar

El workflow **Build Android for Google Play** permite elegir `advertising: test` (predeterminado) o `production`, además de un `version_code` Android válido y nuevo. Solo compila: no firma ni publica automáticamente. Mantener el modo de prueba para QA y verificadores; no pulsar anuncios reales para comprobarlos.

```sh
gh workflow run android-play.yml -f advertising=production -f version_code=10010
```

La compilación verifica que el AAB contiene el App ID del modo seleccionado, el SDK AdMob, el permiso AD_ID y FCM. El número se pasa a Gradle con `-PonlyfachosVersionCode`; no cambia por sí solo las versiones instaladas ni la web. El artefacto se llama `OnlyFachos-Play-unsigned-production-10010`; requiere la clave de carga existente antes de subirlo a Play.

La compilación `10010` se completó correctamente en [GitHub Actions](https://github.com/webr0m/rigthnder/actions/runs/40752781767), incluidos los 61 tests y la verificación de componentes e ID publicitario de producción. Se firmó y verificó localmente con la clave de carga existente. SHA-256 del AAB firmado: `38E73899241F245619C04ED76626A88C5D903971332D856576FA7B5E421D4669`. **Subido y disponible en prueba interna**; el canal cerrado Alpha figura en la etapa de revisión con el mismo paquete `10010`. No se comprobó la entrega real de anuncios ni el formulario en teléfonos físicos; para QA deben configurarse dispositivos de prueba y evitar clics de prueba sobre anuncios reales.

## Para completar la monetización

1. Completar las pruebas y el acceso a producción que exige Google Play; publicar una ficha accesible que AdMob pueda encontrar.
2. Vincular esa ficha a la app existente de AdMob, sin crear otro App ID. Revisar el sitio web del desarrollador y la verificación de `app-ads.txt`.
3. El mensaje europeo UMP de OnlyFachos ya está publicado. Verificar su recepción en dispositivos físicos y configurar los mensajes adicionales que correspondan a la distribución. Mantener disponible Perfil → Ajustes → Privacidad de anuncios para cambiar o retirar consentimiento.
4. Obtener la aprobación de la app en AdMob. Verificar UMP y el banner en dispositivos físicos configurados como dispositivos de prueba.
5. `10010` ya está subido a Google Play, disponible en prueba interna y enviado a revisión cerrada. Las declaraciones de anuncios y Seguridad de datos ya contemplan AdMob, OAuth y FCM; cualquier cambio futuro debe reflejar el comportamiento efectivo. La publicación de producción sigue pendiente del acceso que conceda Google.

Fuentes: [preparación de apps en AdMob](https://support.google.com/admob/answer/10564477), [socios publicitarios del CMP](https://support.google.com/admob/answer/10113004), [mensajes europeos](https://support.google.com/admob/answer/10114014).

La vista previa del editor de Google conserva texto genérico sobre publicidad personalizada y posible geolocalización precisa aun con un único socio seleccionado. No se modificó ese texto controlado por el proveedor ni se habilitó GPS: las solicitudes de la app mantienen `npa: true` y no aportan ubicación precisa. No se ha verificado el formulario servido en un teléfono; comprobarlo antes de distribuir el paquete con anuncios reales.
