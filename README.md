# OnlyFachos

**Código `1.0.0-beta.1.17`**, con registro simplificado, «¿Qué te hace diferente?» obligatoria, Turnstile y detector privado en el mini PC. Android `10022` está compilado y firmado localmente; la solicitud oficial de restablecimiento de clave de carga ya se ha enviado. La versión en prueba abierta de Google Play sigue siendo `10021 / 1.16` hasta que Google activa la clave y se sube el paquete. Ver [beta 1.17](docs/BETA-1.17.md), [registro protegido](docs/SEGURIDAD-REGISTRO-FOTOS.md), [PWA iOS](docs/PWA-IOS.md), [monetización](docs/ADMOB-PRODUCCION.md) y [estado de Google Play](docs/GOOGLE-PLAY.md). Las compilaciones de desarrollo usan anuncios de prueba por defecto.

**Sin swipes. Solo conversación.** Comunidad de citas para mayores de 18 años: feed vertical, perfiles con referentes, chat directo y citas aceptadas por ambas personas. Rediseño de Rigthnder a partir de los mockups claro/oscuro aportados por el usuario. MIT.

Web: **https://onlyfachos.webrom.cc**. Las nuevas compilaciones móviles usan este dominio; el dominio .lat anterior ya no se usa como API predeterminada. Los repositorios y el identificador móvil se conservan.

Interfaz en español, inglés y alemán: selector antes y durante el registro y en Ajustes. Se guardan idioma y apariencia en la cuenta. Los mensajes, biografías, nombres y etiquetas personales mantienen su texto original.

## Probar

Node.js 24 LTS (mínimo 22.13), pnpm 11.25.0:

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm start
```

Abre http://localhost:3000 para la portada informativa. `/app` y `/demo` redirigen a la explicación del programa. La comunidad y la activación de referidos se abren desde la app Android o, en iPhone/iPad, desde la PWA `/ios/`. Para desarrollar: `pnpm dev`, interfaz en http://localhost:5173 y API en 3000. Si otro proyecto ocupa 3000, configura `PORT=3100` y `API_PROXY_URL=http://127.0.0.1:3100` antes de ejecutar el comando. [Acceso iOS, anuncios y validación](docs/PWA-IOS.md).

## Cómo funciona

1. **Crear perfil:** correo/contraseña o Google configurado. Nombre, fecha de nacimiento, dos fotos propias y «¿Qué te hace diferente?» son obligatorios. Los demás pasos se pueden saltar. Política, religión y referentes son opcionales y requieren consentimiento explícito. Desmarcarlo limpia esos campos antes de guardar.
2. **Scrollear:** perfiles completos en una lista vertical. No hay tarjetas que se descarten, likes ni swipes en la interfaz. Se cargan más perfiles al acercarse al final y también mediante un botón accesible. Navegar al chat y volver conserva la posición del feed.
3. **Encontrar:** «Para ti» ordena por coincidencias declaradas; «En línea» usa actividad en los últimos tres minutos; «Ven lo mismo» exige referentes compartidos; «Cerca» compara la ciudad declarada, sin GPS. Hay búsqueda por nombre/ciudad/ocupación y filtros de edad y género. No se infieren afinidades de fotos, nacionalidad o religión.
4. **Conversar:** «Escribir» abre un chat directo sin match previo. Hay texto, fotos comprimidas, stickers, reacciones y grabación de voz de hasta 60 segundos en navegadores compatibles, con permiso al micrófono. Fotos y audio se validan y persisten. El chat actualiza mensajes periódicamente.
5. **Proponer:** la racha cuenta días consecutivos en que ambos escribieron (calendario de Chile). Desde tres días se sugiere invitar o dar luz verde. También se puede hacer antes desde el encabezado. Una señal expresa interés; nunca inventa disponibilidad ni acepta por la persona.
6. **Quedar:** quien propone ya expresa su consentimiento. Solo la otra persona puede aceptar o rechazar. Se confirma la cita cuando acepta; ambos pueden coordinar día, hora y lugar en el chat. Rechazar conserva la conversación. Usuarios externos no pueden ver ni responder invitaciones.
7. **Controlar:** bloquear y denunciar desde cualquier perfil/chat; editar el perfil, descargar datos o eliminar la cuenta desde «Perfil». El bloqueo retira la conversación y sus registros asociados.
8. **Invitar desde la app (Android 10019):** en «Mi perfil → Programa de afiliados», activa y comparte tu enlace personal. El panel muestra los registros atribuidos y cuántos confirmaron la cuenta por correo o Google. La persona invitada introduce el código o enlace al crear su cuenta en la app. El principal beneficio previsto es una versión sin anuncios, junto con funciones premium que se anunciarán en su momento. Las condiciones de acceso se comunicarán más adelante.

La recuperación por correo está en «Inicia sesión → Olvidé mi contraseña». El enlace vence en 30 minutos y cierra las sesiones anteriores al cambiar la contraseña. Desde «Perfil → Ajustes» se puede cambiar la contraseña: exige la actual, conserva la sesión solicitante y revoca las anteriores. Las cuentas de correo/contraseña deben confirmar su dirección antes del primer acceso; Google queda verificado automáticamente y la confirmación no inicia sesión. [Configurar recuperación](docs/RECUPERACION.md) · [Verificación de correo](docs/VERIFICACION.md) · [Sesiones](docs/SESIONES.md).

## Demo y límites

La portada explica el programa de referidos y enlaza a la [ficha de Google Play](https://play.google.com/store/apps/details?id=com.rigthnder.app) y a la PWA para iPhone/iPad. La demo no es accesible desde la web; su código y perfiles ficticios se conservan para pruebas aisladas, separados de las cuentas reales. Sus perfiles, información política y religiosa, fotos ilustrativas y respuestas no atribuyen opiniones a personas reales. No hay IPA ni distribución en App Store/TestFlight; la PWA tiene una publicación independiente, documentada en [PWA iOS](docs/PWA-IOS.md).

Los modos claro y oscuro se cambian con el sol/luna; se guarda únicamente la preferencia de apariencia en el navegador. En producción la demo requiere `DEMO_ENABLED=true`.

Apple, GIFs y PRO no están habilitados; no hay cobros ni suscripciones. Google requiere credenciales OAuth privadas y puede vincularse desde Perfil → Ajustes tras confirmar la contraseña. AdMob se incluye con anuncios de prueba en las nuevas compilaciones nativas; el SDK espera a que UMP permita solicitar anuncios. La PWA usa un banner de Advertica aislado del contenido de la aplicación, sin enviar perfiles, mensajes u opiniones al proveedor. Push necesita configuración del servidor y autorización de cada dispositivo; consulta [notificaciones](docs/PUSH.md). La publicación real y las compilaciones de Play se detallan en [Estado](docs/ESTADO.md).

El MVP ya incluye un panel privado de moderación en `/moderation`, con estados de denuncia, suspensión/bloqueo y auditoría de decisiones. Todavía requiere límites de abuso a escala, contacto y políticas definitivas del operador, respaldos y pruebas de dispositivos para un lanzamiento abierto. La edad es declarada y los mensajes no tienen cifrado de extremo a extremo. [Operación](docs/OPERACION.md).

### Administración web

Panel independiente en `/admin`: estadísticas de registros y actividad, presencia en
primer plano, fichas de usuarios, metadatos de conversaciones y borrado auditado de
cuentas sospechosas. Acceso con usuario y contraseña exclusivos, sin acceso desde
la app ni cuentas administrativas predeterminadas. Se compila aparte con
`npm run build:admin`; `admin-dist/` no se incluye en Android/iOS. La IP y los datos
originales del registro solo se recogen para nuevas altas, durante 90 días.
[Provisionar acceso y desplegar](docs/ADMINISTRACION-WEB.md). Publicado en
https://onlyfachos.webrom.cc/admin con una cuenta administrativa independiente.

## Configuración y colaboración

- Copia `.env.example` a `.env`. Secretos solo en el servidor; las variables `VITE_*` son públicas.
- [Recuperación por correo](docs/RECUPERACION.md), [Google](docs/GOOGLE.md), [móvil y AdMob](docs/MOVIL-Y-ADMOB.md), [Namecheap y Cloudflare](docs/DESPLIEGUE.md).
- [Diseñar con un amigo](docs/DISENO.md), [contribuir](CONTRIBUTING.md), [créditos](docs/CREDITOS.md).
- GitHub principal: https://github.com/webr0m/rigthnder. GitLab: https://gitlab.com/ridrogo/rigthnder. Sincronizar con pushes normales; no hay espejo automático.

## Verificación y migración

El registro nuevo incluye Cloudflare Turnstile y límites persistentes; las fotos
nuevas se analizan en un servicio privado. **Antes de desplegar en producción,
configura las claves de Turnstile**. El detector privado puede ejecutarse en un
mini PC: sus caídas no impiden registrarse por defecto, pero nunca cuentan como
una aprobación de fotos. Las ediciones de fotos y las imágenes de chat mantienen
el control obligatorio. [Configuración y alcance](docs/SEGURIDAD-REGISTRO-FOTOS.md).

```sh
pnpm check
pnpm test
pnpm build
```

Las pruebas cubren cuentas, edad, OAuth simulado y vinculación sin duplicados, recuperación, sesiones y respuestas atrasadas, privacidad, chat, citas bilaterales, bloqueo, archivos, feed, anuncios/consentimiento y revocación/reintentos de push. El paquete Node se prueba sin node_modules para verificar sus dependencias incluidas. La grabación y los SDK móviles aún requieren pruebas en teléfonos físicos.

La migración SQLite es aditiva y conserva usuarios y mensajes. La tabla histórica `matches` almacena las conversaciones; `date_invitations` representa las citas. Los endpoints `/api/swipes` y `/api/matches` permanecen como compatibilidad técnica y no se usan en la interfaz nueva. Antes de desplegar, crea un respaldo consistente de SQLite y conserva `.env` y el directorio de datos fuera del paquete.
