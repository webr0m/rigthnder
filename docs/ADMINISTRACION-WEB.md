# Administración web privada

> Tanda local adicional, aún sin desplegar: [revisión de fotos y conexión al
> mini PC privado](REANALISIS-FOTOS.md), para roles `owner` y `support`.

## Alcance y estado

Panel **web independiente** en `/admin`. Se compila en `admin-dist/`, nunca en
`dist/` (el directorio que copia Capacitor). No añade accesos, menús ni pantallas
administrativas a Android/iOS. El cliente móvil únicamente envía señales de uso.
No se crea ningún administrador predeterminado al arrancar ni se reutilizan las
cuentas de citas o sus roles de moderación.

## Despliegue del 12 de diciembre de 2026

Publicado en **https://onlyfachos.webrom.cc/admin** dentro de la aplicación
existente de Namecheap/Passenger, junto con el backend actualizado. El paquete
incluye `dist/` y **`admin-dist/`**; este último no se copia a Capacitor ni a
Android/iOS. No se publicó un APK/AAB nuevo: la versión Android ya firmada no
contiene el indicador de presencia, por lo que «en vivo» quedará vacío hasta que
se publique una compilación móvil con este código.

Respaldo previo: `/home/jyscqqde/rigthnder-backups/admin-2026-12-12T22-52-47-507Z`
(código, `.env` y copia consistente de SQLite). El ensayo de migración conservó
las **35 tablas** existentes y las **49 cuentas reales** sin cambios; integridad y
claves foráneas correctas, `.env` y archivo SQLite preservados. Se verificó un
arranque aislado antes de instalar. `/admin` responde 200 y el inicio de sesión y
la sesión administrativa se comprobaron contra producción. La contraseña se
generó en el servidor y quedó en un archivo privado `0600` fuera del directorio de
la aplicación; no se publica aquí ni en Git.
`npm run build:server` también genera `server-build/onlyfachos-admin.cjs`: se puede
llevar al servidor para provisionar acceso sin instalar `node_modules`.

## Funciones

- Tema claro y oscuro con la paleta de OnlyFachos; sigue el tema del sistema
  hasta que el operador elige uno, que se recuerda en ese navegador.
- Usuarios reales registrados, registros por periodo y fechas UTC.
- Activos únicos hoy/7 días/30 días, separados del estado «cuenta habilitada».
- Presencia de primer plano, personas y sesiones, plataforma y sección general.
  Señales cada 30 segundos; ventana de presencia de 90 segundos y refresco web
  cada 15 segundos. Deduplíca dispositivos por usuario; excluye demos, sesiones
  caducadas/revocadas y cuentas restringidas.
- Evolución diaria, ciudades declaradas, géneros e intenciones.
- Búsqueda paginada por nombre, correo, ciudad o ID; filtros de estado,
  verificación, IP exacta de registro y orden.
- Ficha con datos actuales del perfil, consentimiento, preferencias y contadores
  de interacciones. Datos originales del registro y conexión para **nuevas altas**.
- Conversaciones existentes, participantes, creación, número de mensajes,
  intercambio bilateral, comprobantes de lectura, invitaciones y propuestas
  aceptadas. Cada interacción indica la dirección `A → B` y `B → A` con la
  cantidad enviada por cada participante. Nunca expone texto, audios, fotos del
  chat ni secretos.
- Borrado de cuentas sospechosas: motivo obligatorio, ID escrito, contraseña
  administrativa y confirmación final. Es irreversible en la base activa.
  Las cuentas del equipo con rol `admin`/`moderator` están protegidas.
- Auditoría de accesos, consultas de fichas/listados, cambios de clave y borrados.
- Cambio de contraseña desde la web y revocación de todas las sesiones.

### Primera mejora posterior (local, aún no desplegada)

La sección **Denuncias** permite consultar una muestra limitada de mensajes
adjuntados a una denuncia concreta, con acceso explícito y auditado. No modifica
el listado de interacciones ni ofrece navegación general por chats. La muestra
caduca a los 90 días y no contiene fotos ni audios. Solo la cuenta administrativa
web independiente puede consultarla.

Detalles, límites y pruebas en [MEJORAS-SEGURIDAD-CHAT.md](MEJORAS-SEGURIDAD-CHAT.md).

### Seguridad y permisos posteriores (local, aún sin desplegar)

Hay segundo factor TOTP con recuperación y roles web `owner`, `support` y
`analyst`. No se activó en ninguna cuenta real. La migración preserva el acceso
anterior; las cuentas nuevas tienen privilegios mínimos por defecto. La clave
de cifrado debe prepararse fuera del proyecto antes de inscribir un factor.
Una cuenta inscrita necesita prueba nueva para borrar, cambiar credenciales o
consultar evidencia de mensajes.

Consulta [SEGURIDAD-ADMINISTRATIVA.md](SEGURIDAD-ADMINISTRATIVA.md) antes de desplegar.

### Límites de interpretación

La actividad de primer plano empieza con los clientes actualizados; **cero señales
no demuestra cero usuarios** en versiones antiguas. `last_seen` es actividad API,
que puede provenir de consultas en segundo plano: no se usa como presencia real.
La plataforma/sección se declara por el cliente, no prueba identidad.

Los totales proceden de la base activa, no son un registro histórico inmutable:
borrar cuentas o bloquear una conversación puede reducir registros/mensajes.
Las propuestas aceptadas no demuestran citas realizadas. Un comprobante de lectura
indica apertura/lectura observada, no que la persona leyera cada mensaje.
Las visitas son únicas por visitante/perfil/día según la lógica existente.
No se estima duración de uso a partir de señales incompletas.

## Arranque y cuenta

Node 24 recomendado. Primero compila y arranca el servidor con una base local:

```sh
npm run build
npm run build:admin
npm start
```

En otra consola, con `DATABASE_PATH` apuntando **a esa misma base existente**:

```powershell
$env:DATABASE_PATH = 'D:\ruta\privada\app.sqlite'
$env:ADMIN_CREDENTIALS_FILE = "$env:LOCALAPPDATA\OnlyFachos\admin\credenciales-iniciales.txt"
npm run admin -- create admin
```

Si el hosting utiliza el servidor empaquetado sin dependencias ni `package.json`,
ejecuta la herramienta empaquetada en lugar de `npm run admin`:

```sh
DATABASE_PATH=/ruta/privada/app.sqlite \
ADMIN_CREDENTIALS_FILE=/ruta/privada/credenciales-admin.txt \
node /ruta/app/onlyfachos-admin.cjs create admin
```

En Linux:

```sh
DATABASE_PATH=/ruta/privada/app.sqlite \
ADMIN_CREDENTIALS_FILE=/ruta/privada/credenciales-admin.txt \
npm run admin -- create admin
```

La herramienta genera una contraseña aleatoria de 32 caracteres (192 bits),
guarda **solo su hash scrypt con sal** en SQLite y escribe la contraseña una única
vez en el archivo privado fuera del proyecto. No imprime la contraseña, no permite
sobrescribir archivos y no acepta crear cuentas duplicadas. Permisos de archivo
`0600` y directorio nuevo `0700` en POSIX; en Windows revisa las ACL de la carpeta
privada (esos modos no sustituyen las ACL). Guarda la clave en un gestor y elimina
el archivo de entrega después.

Accede a `http://localhost:3000/admin`. El usuario normal es `admin` si se usó
ese nombre en el comando; **no hay contraseña universal ni clave en el código**.
Para desarrollo de la interfaz: `npm run dev:admin`, puerto 5174,
`http://localhost:5174/admin/`; incluye ese origen en `ALLOWED_ORIGINS`.

Recuperar/desactivar (desde el servidor, nunca mediante API pública):

```sh
npm run admin -- reset admin
npm run admin -- disable admin
```

`reset` necesita una **nueva ruta** `ADMIN_CREDENTIALS_FILE` y revoca todas las
sesiones anteriores. `disable` también las revoca. Es posible provisionar cuentas
individuales para cada operador para distinguirlos en la auditoría.

## Seguridad, conexión y privacidad

- En producción exige HTTPS y el origen web exacto en `ALLOWED_ORIGINS`.
  Se rechazan los orígenes nativos de Capacitor en la API administrativa.
- Cookie exclusiva `HttpOnly`, `Secure` en producción, `SameSite=Strict`, con
  ámbito `/api/admin`. No se almacenan credenciales/tokens en localStorage ni se
  entregan tokens de sesión al JavaScript del panel.
- Sesión máxima 8 horas; expira tras 30 minutos sin solicitudes. El refresco de
  una pestaña visible mantiene actividad de sesión. Logout revoca en servidor.
- Protección CSRF y origen en escrituras, sin caché HTTP/CDN, sin indexación,
  límite de intentos por IP y contador persistente por usuario en login.
  Cinco intentos de cambio de clave/eliminación por IP en 15 minutos.
- No hay registro público de administradores, acceso SQL, descargas masivas ni
  exportación de credenciales. Los hashes, Google `sub`, tokens push, sesiones y
  secretos no forman parte de las respuestas.
- Se recomienda proteger `/admin` y `/api/admin/*` adicionalmente con VPN o
  Cloudflare Access/MFA. La versión desplegada del 12 de diciembre no incorporaba
  factor propio; la implementación TOTP posterior descrita arriba sigue local.

**Registro y procedencia:** se guarda la IP que Express observa en `req.ip`,
el User-Agent declarado (máximo 512 caracteres), método email/Google, fecha y una
copia permitida de los campos del perfil aportados en el alta. **No se recuperan
datos de conexión de cuentas antiguas**, ni se atribuye al registro su IP actual.
La copia puede contener datos opcionales sensibles aportados por la persona.
El perfil actual y la copia original se distinguen en la interfaz.

Por defecto, el país queda desconocido. No se realizan consultas a servicios
externos de geolocalización. `REGISTRATION_TRUST_CLOUDFLARE_COUNTRY=true` permite
aceptar `CF-IPCountry` **solo si el operador ha comprobado que el origen admite
exclusivamente Cloudflare y neutraliza cabeceras de clientes**. No actives esa
opción únicamente por tener DNS en Cloudflare. Configura `TRUST_PROXY` según la
cadena real de proxies: un número incorrecto puede permitir falsificar `req.ip`.
Una IP compartida/VPN no demuestra fraude. No se calcula ciudad, coordenadas ni GPS.

Retención de conexión/copia del registro y actividad diaria: 90 días; presencia
obsoleta se depura; auditoría administrativa: 180 días. Limpieza al arrancar,
periódica cada hora y durante el uso; los datos caducados de conexión no se
devuelven aunque la limpieza física aún no haya corrido. Borrar una cuenta elimina
por cascada las nuevas tablas asociadas, revoca sesiones y desvincula su identidad
en la auditoría. No copies nombres/correos/IP al motivo de borrado. Los respaldos
separados deben seguir su propia política de conservación y no se restauran
automáticamente desde el panel.

La política de privacidad (ES/EN/DE) y la descarga de datos propia incluyen estas
nuevas categorías. Antes del despliegue revisa la declaración de seguridad de datos
de Play y el aviso de privacidad según las obligaciones aplicables. Nunca uses
estos campos sensibles para segmentación publicitaria.

## Verificación

```sh
node --test tests/administration.test.mjs tests/app-presence.test.mjs
npm test
npm run build
npm run build:admin
npm run build:server
```

Las pruebas usan bases aisladas y usuarios ficticios; no borran cuentas reales.
