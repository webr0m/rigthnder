# Registro protegido · despliegue del 11 de diciembre de 2026

## Publicado

- Backend y frontend/PWA en `https://onlyfachos.webrom.cc`, fuente
  **`e9b28de59e19a0b5bd43d56053e2dababe3af3f7`**.
- Registro simplificado y recordatorio persistente de perfil incompleto.
- Turnstile obligatorio para altas por correo y Google, con validación en servidor.
- Detector privado en el mini PC Windows, conectado por HTTPS mediante
  `https://fotos-onlyfachos.webrom.cc/v1/moderate`.
- Una caída de conexión, timeout o indisponibilidad del detector no impide
  registrarse: `PHOTO_MODERATION_REGISTRATION_FAIL_OPEN=true`.
  No se graba una aprobación falsa ni se añade esa foto a la caché.
- Los rechazos explícitos y resultados `review` siguen impidiendo publicar la
  foto. Respuestas inválidas, errores de autenticación y cuotas no se omiten.
  La edición de fotos y el chat conservan su comprobación obligatoria.

La versión informada por `/api/health` sigue siendo `1.0.0-beta.1.16`; el commit,
los nuevos assets y `/api/options` identifican este despliegue.

## Mini PC

Python 3.13 en un entorno virtual propio, modelo NudeNet fijado y checksum
verificado. Tarea `OnlyFachos-PhotoModeration` con inicio al arrancar, S4U,
privilegios limitados y prioridad inferior a la normal. No se almacenó una
contraseña de Windows para ejecutarla.

El proceso escucha solo en `127.0.0.1:8181`: no se abrió ese puerto a la LAN o
a Internet. El titular añadió la ruta del túnel existente desde Chrome.
El servicio exige un token privado, tanto para salud como para análisis.
Se actualizó el runtime Visual C++ mediante el instalador oficial firmado por
Microsoft, sin reiniciar el equipo. No se arrancó Docker ni se cambiaron los
contenedores de otros servicios.

## Respaldo y datos

Respaldo privado:

```text
/home/jyscqqde/rigthnder-backups/registration-2026-12-11T17-05-49-080Z
```

- Código y `.env` anteriores respaldados; snapshot SQLite consistente mediante
  la API de backup, sin copiar una base abierta ignorando su WAL.
- Migración ensayada sobre una copia: huellas y filas de las **30 tablas
  existentes** sin cambios.
- **49 cuentas reales** antes y después de publicar.
- `integrity_check=ok`, cero errores de claves foráneas y mismo archivo/inodo
  SQLite; no se sustituyó ni recreó la base.
- Configuración anterior de `.env` conservada. Solo se añadieron los ajustes
  del detector; permisos del archivo `0600`.
- Claves de Turnstile conservadas en el entorno de la aplicación Node.
  El token del detector se transfirió por un archivo temporal protegido, nunca
  se imprimió ni se incluyó en Git. Las copias temporales se eliminaron.
- Nuevos assets instalados manteniendo los hashes antiguos para pestañas abiertas.
  Reinicio de la aplicación Passenger existente mediante `tmp/restart.txt`;
  no se recreó la aplicación ni se modificó su base o dominio principal.

## Verificaciones

- **177 pruebas de Node y 4 de Python** correctas; sintaxis PowerShell y
  compilaciones web/servidor correctas; CI de GitHub de `e9b28de` en verde.
- Ejecución aislada del bundle nuevo con base en memoria, sin enviar correos,
  notificaciones o solicitudes OAuth reales.
- Salud autenticada y análisis real de una foto inocua desde Namecheap al mini
  PC; salud sin token devuelve **401**.
- `/api/options` confirma Turnstile configurado y detector configurado con
  `registrationFailOpen: true`. Google, recuperación y verificación de correo
  siguen habilitados.
- HTML y assets nuevos accesibles; widget de Turnstile con CSP nonce y
  ancestros restringidos. Archivos privados no accesibles públicamente.
- Se conservan las restricciones de acceso web/escritorio y la ruta iOS.

Artefacto: `onlyfachos-registro-seguro-e9b28de.zip`.
SHA-256:

```text
f52617d72ae02b689a2646971c1e68ed632a089ab602832022191e8b2007e227
```

## Pendiente móvil

No se generó ni publicó un APK/AAB nuevo en este despliegue. Los clientes Android
anteriores sin el nuevo widget necesitan actualizarse para crear cuentas con
Turnstile; el inicio de sesión de cuentas existentes no exige ese CAPTCHA.
No se probó un recorrido completo de alta con Google ni un teléfono físico.
