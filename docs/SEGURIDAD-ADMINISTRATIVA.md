# Tercera entrega: segundo factor y permisos web

Estado: código local, **sin desplegar ni activar 2FA en producción**. No se han
cambiado contraseñas, cuentas, claves, `.env`, SQLite ni artefactos de Play reales.

## Permisos independientes de las cuentas de citas

| Función | Analítica | Soporte | Propietario |
| --- | --- | --- | --- |
| Estadísticas agregadas | Sí | Sí | Sí |
| Presencia individual, usuarios y datos de registro | No | Sí | Sí |
| Metadatos de interacciones | No | Sí | Sí |
| Denuncias y evidencia limitada, con auditoría | No | Sí | Sí |
| Auditoría administrativa | No | No | Sí |
| Borrar cuentas sospechosas | No | No | Sí |
| Gestionar contraseña y 2FA propios | Sí | Sí | Sí |

Los permisos se verifican en servidor, incluso al invocar directamente la API.
Las rutas administrativas no incluidas en la lista permitida se rechazan. Ocultar
menús no sustituye esta autorización. Los roles normales `admin`/`moderator` de
la app de citas siguen sin dar acceso a `/api/admin`.

La migración conserva **una sola vez** las facultades de administradores web
anteriores (`owner`), sin cambiar sus hashes o contraseñas. Una cuenta posterior
sin permiso asignado recibe solo analítica, también después de reiniciar.

La CLI crea el primer administrador como propietario; los siguientes, como
analítica salvo que el operador indique un rol. No hay cambios de roles desde
la web ni alta pública de administradores:

```sh
npm run admin -- create operador support
npm run admin -- role operador analyst
```

Cambiar un rol revoca todas las sesiones de esa cuenta y queda auditado. La
herramienta sigue requiriendo `DATABASE_PATH` a una base existente y, al crear o
restablecer contraseña, `ADMIN_CREDENTIALS_FILE` nuevo fuera del proyecto.

## Segundo factor TOTP

- App autenticadora con clave manual, SHA-1, 6 dígitos y paso de 30 segundos
  (RFC 6238). Admite desviación de un paso, sin reutilizar contadores anteriores.
- No usa SMS, biometría, correo ni generadores QR de terceros.
- Preparar el alta exige contraseña y sesión web con CSRF. La preparación dura
  10 minutos y pertenece a esa sesión. Solo confirmar un código de la app activa
  el segundo factor; preparar, cerrar o dejar caducar no bloquea el acceso.
- Cada código TOTP solo puede utilizarse una vez globalmente por cuenta. Para
  otra operación sensible hay que esperar el siguiente o usar recuperación.
- Ocho códigos de recuperación de 128 bits, de un solo uso. Se muestran una
  vez y solo quedan hashes en el servidor. No se guardan en localStorage ni en
  auditoría. Los códigos no sustituyen a la contraseña.
- El secreto TOTP se cifra con AES-256-GCM y datos autenticados ligados al
  administrador, con una clave externa a SQLite y al repositorio.
- Activar/desactivar 2FA o renovar los códigos revoca todas las sesiones y crea
  una nueva sesión confirmada para el navegador que realizó la operación.
- Una sesión antigua no se convierte en sesión 2FA automáticamente. La marca de
  verificación debe coincidir con la versión del factor habilitado.

**Despliegue gradual:** no se impone una inscripción automática a las cuentas
existentes. Mientras una cuenta no lo active, conserva acceso por contraseña y
la interfaz lo advierte. Una vez activado, todos sus inicios de sesión requieren
contraseña más TOTP/recuperación; los borrados, cambios de contraseña, gestión de
2FA y consulta de evidencia exigen además prueba nueva de autenticación.

Los controles actuales de origen web, cookie `HttpOnly`/`SameSite`, CSRF, HTTPS
en producción, caducidad y separación del cliente Android/iOS se mantienen.
Hay límites persistentes por cuenta para intentos de login y confirmación:
cinco fallos por ventana de 15 minutos, además de los límites por IP. La
verificación y el gasto de códigos son transaccionales; los fallos revierten
cambios de credenciales, sesiones, auditoría y consumo de recuperación.

## Preparar la clave (solo cuando se apruebe desplegar)

Antes de activar cuentas, configura una ruta privada **fuera del proyecto**:

```powershell
$env:ADMIN_MFA_KEY_FILE = 'D:\ruta\privada\admin-mfa.key'
npm run admin -- mfa-key
```

Linux:

```sh
ADMIN_MFA_KEY_FILE=/ruta/privada/admin-mfa.key npm run admin -- mfa-key
```

Si se usa el servidor empaquetado:

```sh
ADMIN_MFA_KEY_FILE=/ruta/privada/admin-mfa.key node /ruta/app/onlyfachos-admin.cjs mfa-key
```

La herramienta no imprime la clave y se niega a sobrescribir un archivo. Usa
permisos `0600`/carpeta `0700` en POSIX; revisa las ACL en Windows. Conserva esa
ruta en la configuración privada del backend, **nunca con prefijo `VITE_`**,
y reinicia de forma controlada: la clave se carga al arrancar el proceso.

Después, entra en **Seguridad**, prepara el factor, introduce la clave manual en
tu app autenticadora y confirma con un código. Guarda los códigos de recuperación
en un gestor seguro antes de cerrar la pantalla. Si se pierde la respuesta de
activación, se puede entrar con el autenticador y renovar la recuperación.

## Respaldos y recuperación

Respalda la clave de cifrado de forma segura y separada, junto con el procedimiento
de restauración de SQLite. No regeneres ni sustituyas esa clave mientras existan
secretos cifrados: esta entrega no implementa rotación de la clave maestra.
Todos los procesos deben usar la misma clave y un reloj sincronizado.

Si falta o cambia la clave, una cuenta ya inscrita **no entra solo con contraseña**
ni mediante recuperación sin poder descifrar su inscripción. Restaura la clave
correcta. Si también se perdió el autenticador y la recuperación, el operador del
servidor dispone de un restablecimiento explícito:

```sh
npm run admin -- reset-mfa operador CONFIRMAR-2FA
```

Se audita, elimina únicamente el factor y sus códigos y revoca sesiones. Conserva
la contraseña y los permisos; la cuenta debe volver a inscribirse. **`reset`
de contraseña no elimina 2FA**, y cambiar de rol tampoco lo elimina. No se
ejecutó ninguno de estos comandos sobre producción durante esta entrega.

## Pruebas

`tests/admin-security.test.mjs` cubre vectores RFC, alta temporal y ligada a sesión,
cifrado y aislamiento entre administradores, falta/cambio de clave, recuperación,
reutilización y concurrencia, límites persistentes, permisos directos, migración,
borrados, pruebas nuevas de autenticación, rollback y CLI.

El panel sigue compilándose en `admin-dist/`, fuera de `dist/` y del cliente móvil.

Validación local completada: **243 pruebas correctas** (19 nuevas, incluidos
subcasos), comprobación de sintaxis y compilaciones de app, panel y servidor.
Con dos administradores ficticios y SQLite en memoria se comprobó en el navegador
la inscripción y confirmación TOTP, la renovación de sesión, la entrada con un
código de recuperación y su consumo. La cuenta de analítica mostró únicamente
Resumen/Seguridad, no consultó presencia individual y recibió `403` al solicitar
usuarios directamente. No hubo errores JavaScript inesperados.
