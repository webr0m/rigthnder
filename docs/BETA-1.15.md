# Android 1.15 · referidos · 1 de diciembre de 2026

Paquete `com.rigthnder.app`, versión `1.0.0-beta.1.15`, código Android `10019`.

## Funciones

- En una cuenta real: **Mi perfil → Programa de afiliados → Activar mi enlace**. Se puede copiar el enlace y consultar registros y cuentas confirmadas.
- Campo opcional para código o enlace de invitación al crear la cuenta por correo o Google. La invitación web explica cómo introducirlo en la app; no se presupone transferencia automática de cookies del navegador al teléfono.
- Beneficio principal previsto: versión sin anuncios. Las funciones premium y las condiciones se anunciarán después. No hay desbloqueo de beneficios, comisiones, compras ni suscripciones nuevos.
- La web es informativa: `/app` y `/demo` redirigen a afiliados; se conserva recuperación, confirmación de correo y moderación. Los enlaces de instalación apuntan únicamente a la ficha principal de Google Play.

## Compilación y validación

- Compilación local de AAB y APK release con R8, Node/Vite, JDK 21, SDK 36 y anuncios de producción.
- 116 pruebas correctas; `npm.cmd run check` correcto.
- `bundletool validate` correcto; manifiesto confirma `10019` y `1.0.0-beta.1.15`.
- Firma de carga verificada: SHA-256 del certificado `BB4A0BF0967425C6BF00BB979953B3F2B66B1709C50FE14B0E94839E6EE54194`, igual a 10018. No se publican claves ni contraseñas.
- Inspección del AAB: panel de referidos, campo de invitación, API `.cc`, IDs publicitarios propios, permisos AD_ID/notificaciones, plugins FCM/AdMob/dispositivo/actualizaciones y anotaciones necesarias conservadas por R8. Mapeo ReTrace incluido; diagnóstico de CI excluido.
- Los 48 archivos web empaquetados son idénticos en el AAB y el APK optimizado. El APK se instaló en emulador API 36 y llegó al acceso en primer y segundo arranque, confirmado por `OnlyFachosStartup: screen=access`; sin error AndroidRuntime observado.
- No se crearon cuentas reales ni se enviaron mensajes o notificaciones a usuarios durante esta validación. La activación y atribución de referidos se verifican con cuentas de prueba y SQLite aislada; no se afirma prueba manual en un teléfono físico.

AAB firmado: `.deploy/play-production-code10019/OnlyFachos-10019-production.aab`, 8.353.412 bytes.

SHA-256: `7599238D4C727F4E9390871012E3FE17B952D469873193E8BF47D9306776AC45`.

## Envío a Google Play

La consola aceptó `10019 (1.0.0-beta.1.15)` con ReTrace incorporado y notas de versión ES/EN/DE. No presenta errores bloqueantes ni reducción del catálogo de dispositivos. Persiste la advertencia conocida de símbolos de bibliotecas nativas precompiladas del proveedor.

Se solicitó el lanzamiento al 100% del **canal abierto existente**. Actividad de envío confirma el **envío 15, 1 de diciembre a las 22:36 de Chile, En revisión**. Play muestra **«Cambios en la etapa de revisión»**, con verificaciones rápidas en curso y publicación administrada desactivada. No se cambian países, verificadores, políticas, anuncios ni configuración de producción. La aprobación y propagación dependen de Google: este estado no significa que 10019 ya pueda descargarse.

Evidencia local: `.qa/play-referrals-10019-review.jpg`. La ficha principal se conserva en https://play.google.com/store/apps/details?id=com.rigthnder.app.
