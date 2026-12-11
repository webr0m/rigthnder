# Actualizaciones de dependencias · 11 de diciembre de 2026

El proyecto ya utiliza React y Vite, con Capacitor para los proyectos nativos.

## Actualizaciones integradas

- React y React DOM `19.3.1`, Vite `8.4.1`, plugin React `6.3.1`.
- Lucide React `1.88.0`, Nodemailer `10.6.4`, express-rate-limit `8.7.5`,
  web-push `4.0.0`, Sharp `0.35.6` y Prettier `3.10.2`.
- Capacitor core/Android/iOS/CLI `8.6.3`, AdMob `8.5.1` y Google Services `4.6.0`.
  Referencias de Android y Swift Package Manager resincronizadas.
- GitHub Actions: checkout/setup-node/upload-artifact `v7`, setup-java `v6`
  y pnpm/action-setup `v6`. Se mantiene pnpm `11.25.0`, igual que el lockfile.

`web-push` 4 es ESM y no exporta un valor por defecto. El servidor y sus pruebas
utilizan ahora las exportaciones con nombre. Una regresión comprueba cifrado,
VAPID, TTL y timeout sin enviar notificaciones reales.

La prueba PWA crea su propio directorio temporal con los recursos públicos:
ya no depende de que exista `dist/` antes de ejecutar las pruebas en CI.

## Correcciones de seguridad

`pnpm-workspace.yaml` fija versiones corregidas de dependencias de compilación:
`tar` `8.1.7` para Capacitor CLI, `glob` `14.0.6`, `minimatch` `11.0.10`
y `cross-spawn` `7.1.1`. Capacitor CLI `8.6.3` usa xcode 4 y elimina el uuid
vulnerable de su cadena anterior.

No se suprimen avisos ni se excluyen dependencias de la auditoría. Las pruebas
cubren extracción de plantillas con tar, eliminación mediante glob y paso de
argumentos entre procesos con cross-spawn para validar los overrides.
CI ejecuta también `pnpm audit --audit-level=high` para bloquear nuevas
vulnerabilidades altas o críticas.

## Migraciones aplazadas

- **Capacitor 9**: el almacenamiento seguro `@aparajita/capacitor-secure-storage`
  `8.0.1` depende de Capacitor 8. No se mezclan dos generaciones del runtime.
- **Gradle 9**: el proyecto y sus plugins usan Android Gradle Plugin 8.13.0.
  Se actualiza el wrapper a Gradle 8.14.8; Gradle 9 requiere migrar
  conjuntamente la cadena nativa. El JAR del wrapper coincide con el hash
  oficial y se fija el SHA-256 oficial de la distribución.

Dependabot sigue buscando correcciones y actualizaciones compatibles cada
semana; se ignoran únicamente los saltos mayores de Capacitor y del wrapper
de Gradle. No se habilita la fusión automática.

## Validación

- Instalación con pnpm `11.25.0` y `--frozen-lockfile`.
- 148 pruebas correctas, también con Node `22.13.0`, el mínimo declarado.
- `pnpm audit`: sin vulnerabilidades conocidas en la comprobación local.
- Comprobación de sintaxis y compilaciones web y servidor correctas.
- Sincronización de Android e iOS correcta.
- APK y AAB release Android compilados con Gradle 8.14.8, JDK 21 y R8. Son artefactos locales
  de validación, sin firma de distribución ni nueva publicación.
- iOS no se compila en Windows. No se afirma validación en teléfono físico.

La release de GitHub `v1.0.0-beta.1.16` y sus binarios originales no se modifican
con esta actualización del código.
