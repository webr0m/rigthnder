# Beta 1.17 · registro con presentación · 11 de diciembre de 2026

## Alcance

- Pregunta **«¿Qué te hace diferente?»** obligatoria en el primer paso del
  registro por correo o Google. Entre 1 y 200 caracteres no blancos. Se guarda
  en el campo existente `bio`; no añade columnas ni altera cuentas existentes.
- Saltar los pasos opcionales conserva la respuesta. El servidor rechaza valores
  ausentes, vacíos, inválidos o excesivos antes de consumir el CAPTCHA.
- Introducida como presentación del perfil para clientes nuevos. Al editar una
  cuenta existente, el campo sigue siendo opcional.
- PWA y backend activados en Namecheap; el detector privado y Turnstile siguen
  configurados. La caída del detector no impide crear cuentas, pero no se registra
  como aprobación. Los rechazos explícitos permanecen vigentes.

## Despliegue web

- Commit de aplicación: `87db22bbc49902d85e2bf1a6762458aff744da15`, subido a
  GitHub y GitLab.
- Versión de `/api/health`: `1.0.0-beta.1.17`.
- Respaldo: `/home/jyscqqde/rigthnder-backups/introduction-2026-12-11T17-39-44-516Z`.
- Ensayo de migración sobre copia: 35 tablas presentes, integridad correcta,
  claves foráneas correctas, filas anteriores sin cambios.
- 49 cuentas reales preservadas; archivo/inodo SQLite y `.env` conservados.
- Turnstile y detector anunciados como configurados; `registrationFailOpen=true`.
- Prueba HTTP en producción: bio en blanco rechazada por la validación del
  servidor, sin Turnstile ni creación de cuenta. Se verificaron activos nuevos,
  rutas privadas, acceso web, PWA iOS y detector.

## Android y Google Play

- `com.rigthnder.app`, `versionCode 10022`, `versionName 1.0.0-beta.1.17`,
  target SDK 36.
- Compilación local de `bundleRelease` y `assembleRelease` correcta con R8.
- `bundletool validate` correcto. AAB/APK tienen los mismos 56 recursos web,
  incluyendo Turnstile y la presentación obligatoria. Se verificaron IDs reales
  de AdMob, permiso AD_ID, notificaciones, FCM, plugins nativos, mapa de R8 y
  ausencia del código de prueba push.
- APK de QA firmado con la clave debug local instalado en emulador Android 36;
  `MainActivity` aparece como actividad reanudada y la app llega a la pantalla de
  acceso sin crash. Esa firma es únicamente para QA y no es aceptable para Play.
- Artefacto local:
  `.deploy/play-production-code10022/OnlyFachos-10022-unsigned.aab`
  (11.143.884 bytes, SHA-256
  `68FD58168B779F6BCE6A88E10B7C0645945CF922F0B8EC79BBFD83FC1176FF6B`).
- APK de smoke:
  `.deploy/play-production-code10022/OnlyFachos-10022-unsigned.apk`
  (11.308.918 bytes, SHA-256
  `FECE464A2E3DC7BAB2B50989617DDC5AF837BAE40516E6DB561BC23D821CD950`).

**Firma preparada; Play aún no tiene aceptado el AAB.** Se revisó el proyecto
completo, los ZIP y los artefactos anteriores: no existe la clave privada original.
Con autorización del titular se generó una nueva clave de subida fuera del repo,
protegida con DPAPI en `%LOCALAPPDATA%/OnlyFachos/signing/onlyfachos-upload.p12`,
y se conservó el PEM público `upload_certificate.pem`.

AAB sin firmar: `.deploy/play-production-code10022/OnlyFachos-10022-unsigned.aab`
(SHA-256 `68FD58168B779F6BCE6A88E10B7C0645945CF922F0B8EC79BBFD83FC1176FF6B`).
AAB firmado localmente:
`.deploy/play-production-code10022/OnlyFachos-10022-production.aab`
(11.201.932 bytes, SHA-256
`31D1D569EC3F2FAE8267F301573356C04848CCB765DE75BCE728332FCFC34AA1`).
El certificado SHA-256 incluido, `76:D3:39:F9:63:E1:C1:5C:48:75:AF:03:86:B2:7F:DF:14:CF:13:56:6B:E2:BB:EC:73:8A:4A:28:D1:E7:6D:E4`,
coincide con el PEM exportado. `jarsigner` verifica integridad, pero informa
cadena no confiable/self-signed y sin timestamp; no equivale a aprobación de Play.
`bundletool validate` sobre el AAB firmado pasa correctamente.

Play **recibió la solicitud oficial «Perdí mi clave de carga»** con ese PEM.
Console informa que la nueva clave está siendo procesada y entrará en vigor el
**13 de diciembre de 2026 a las 3:06 p.m.**; hay botón **«Cancelar solicitud»**.
No es todavía confirmación de aprobación. Hasta entonces no se subió el paquete.

La consola confirmó que **10021** seguía activo en prueba abierta al 100 % y que
producción estaba inactiva. No se cambió ningún track, grupo, país o ficha.
Cuando el restablecimiento entre en vigor, verificar la huella contra el certificado
registrado, cargar `OnlyFachos-10022-production.aab`, completar verificaciones,
preparar notas ES/EN/DE y solicitar lanzamiento al 100 % en prueba abierta.

## Validación de código

- 179 pruebas de Node, 4 pruebas Python.
- `pnpm check`, compilación web/servidor y auditoría `pnpm audit` correctas.
- Chromium: pregunta visible/obligatoria fuera del bloque opcional; alta de
  prueba bloqueada si está vacía; envío de prueba correctamente normalizado y
  conservado al saltar los pasos opcionales.
- Las cuentas de prueba no usaron Google real ni el servicio de correo.
