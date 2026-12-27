# POS Abarrotes

Punto de venta de escritorio para tiendas de abarrotes, pensado para operar sin conexión. Angular 22 en la interfaz, Electron como contenedor de escritorio y SQLite (better-sqlite3) como base de datos local.

## Stack

| Área | Tecnología |
|------|-----------|
| Pantallas | Angular 22, componentes standalone, carga diferida por feature |
| Estado | Signals |
| Formularios | Reactive Forms |
| Escritorio | Electron 45 |
| Base de datos | better-sqlite3 (migraciones versionadas con `user_version`) |
| Validación | Zod, en los handlers IPC |
| PIN y contraseñas | scrypt (`node:crypto`) |
| Instalador | electron-builder |
| Pruebas | Vitest (reglas) y Playwright (flujos en Electron) |

## Estructura

```
src/app/                   Interfaz Angular
├── core/                  Sesión, guards (auth, turno abierto), PosApiService (acceso a window.pos)
├── shared/                Componentes, pipes y autorización reutilizables
├── layout/shell/         Menú principal y barra de turno
└── features/              Una carpeta por área, cada una con sus rutas lazy:
    ├── configuracion-inicial/
    ├── sesion/
    ├── ventas/            venta, cobro, historial
    ├── caja/              apertura, movimientos, corte
    ├── productos/         incluye departamentos
    ├── inventario/
    ├── reportes/
    ├── usuarios/
    └── configuracion/

electron/                  Proceso principal de Electron
├── main.ts                Ventana, protocolo app://, base de datos e IPC
├── preload.ts             Expone window.pos con contextBridge (sin acceso a Node)
├── modules/               Un módulo por área (handler → service → repository)
│   ├── ventas/
│   └── usuarios/          Hash de PIN con scrypt
├── database/              Conexión y migraciones (migrations/)
├── hardware/              Contratos de impresora y periféricos
└── backup/

shared/                    Código común a Electron y Angular, sin dependencias de ninguno
├── types/                 Contrato IPC (PosApi, Resultado, canales)
└── calc/                  Cálculos puros en centavos (total, cambio)

tests/
├── unit/                  Vitest
└── e2e/                   Playwright sobre la app de Electron
```

### Reglas de capas

- La interfaz solo habla con el backend a través de `PosApiService`, nunca usa `window.pos` directamente.
- En Electron, cada handler IPC valida la entrada con Zod, delega las reglas de negocio al service y el SQL vive únicamente en el repository.
- `shared/` no importa de Angular ni de Electron.
- Los importes se manejan en centavos (enteros) para evitar errores de punto flotante.

### Cómo funciona la carga de la interfaz

- En desarrollo, Electron carga `http://localhost:4200` (el servidor de `ng serve`).
- En producción, Electron sirve el build de Angular con el esquema privilegiado `app://pos/`. Chromium bloquea los módulos ES cargados desde `file://`, por eso no se usa esa ruta.
- La navegación usa rutas con hash (`#/ventas`), así funciona igual en desarrollo y en el build empaquetado.

## Requisitos

- Node.js 22 o superior
- npm 11

## Instalación

```bash
npm install
```

El `postinstall` recompila better-sqlite3 para la versión de Electron instalada (`electron-builder install-app-deps`).

## Desarrollo

```bash
npm run dev
```

Levanta en paralelo el servidor de Angular, la verificación de tipos y el empaquetado de Electron en modo watch, y abre la ventana cuando todo está listo.

Para solo el servidor de Angular en el navegador (sin Electron), usa `npm start`. En ese modo `window.pos` no existe y el servicio lanza un error claro.

## Build

```bash
npm run build
```

- `build:app` compila Angular en `dist/pos/`.
- `build:electron` verifica tipos con `tsc` y empaqueta `electron/main.ts` y `electron/preload.ts` en `dist-electron/electron/` con esbuild.

## Instalador

```bash
npm run dist
```

Genera el instalador con electron-builder (configurado en `electron-builder.yml`: DMG para macOS y NSIS para Windows). La salida queda en `release/`.

## Pruebas

```bash
npm test          # Angular (ng test) + reglas en Vitest
npm run e2e       # Compila y corre Playwright sobre la app de Electron
```

Las pruebas de Angular van en `src/**/*.spec.ts`; las reglas puras y los servicios de Electron van en `tests/unit/`; los flujos completos van en `tests/e2e/`.

## Base de datos

- Archivo: `pos.db` en la carpeta de datos de usuario de Electron (`app.getPath('userData')`).
- Las migraciones están en `electron/database/migrations/`, se ejecutan en orden al arrancar y se registran con `PRAGMA user_version`.
- Regla: nunca editar una migración existente; agregar una nueva al final de la lista en `migrations/index.ts`.

## Arquitectura (Clean Architecture y SOLID)

Cada módulo de Electron (`electron/modules/<área>/`) se separa en capas. Las dependencias apuntan hacia adentro: la lógica no conoce SQLite, scrypt ni Electron.

| Capa | Carpeta | Contenido |
|------|---------|-----------|
| Aplicación | `application/` | Casos de uso (un archivo por caso) y **puertos**: interfaces que la lógica necesita (`UsuariosRepository`, `CredencialHasher`, `SesionStore`, `UnidadDeTrabajo`). |
| Infraestructura | `infrastructure/` | Adaptadores que implementan los puertos: SQL (`*.sqlite.ts`), scrypt, sesión en memoria. |
| Presentación | `<área>.handler.ts` | Canales IPC: valida con Zod, llama al caso de uso y devuelve `Resultado`. |
| Composición | `electron/modules/index.ts` | Única función que elige los adaptadores concretos e inyecta las dependencias. |

Reglas que se aplican:

- **Responsabilidad única:** un caso de uso hace una sola operación; un repositorio solo accede a datos.
- **Abierto/cerrado:** para cambiar un adaptador (por ejemplo, otra base de datos) se cambia la composición, no los casos de uso.
- **Inversión de dependencias:** los casos de uso reciben puertos por parámetro (`crearIniciarSesion({ usuarios, hasher, sesion })`); nunca importan `better-sqlite3`.
- **Segregación de interfaces:** cada puerto expone solo lo que su consumidor usa (`UsuariosRepository` no sabe de tiendas).
- **Permisos en el caso de uso:** `exigirAdministrador(sesion)` se llama dentro del caso de uso, no solo en la interfaz.
- **Errores:** los casos de uso lanzan `AplicacionError` con un código; `comoResultado` lo convierte en `Resultado`.
- **Reglas puras compartidas:** `shared/reglas/` (por ejemplo, el PIN de 6 dígitos) se usa en Angular y en Electron.

Las pruebas de casos de uso (`tests/unit/`) usan puertos falsos y no necesitan base de datos.

## Agregar un módulo de Electron

1. Crear `electron/modules/<área>/` con `application/` (casos de uso y puertos), `infrastructure/` (adaptadores) y `<área>.handler.ts`.
2. Agregar los canales en `shared/types/ipc-channels.ts` y el contrato en `shared/types/pos-api.ts`.
3. Exponer el método en `electron/preload.ts`.
4. Conectar los adaptadores y registrar el handler en `electron/modules/index.ts`.
5. Consumirlo desde Angular con `PosApiService`, a través de un servicio de la carpeta `core/`.

## Estado actual

El proyecto está en fase de esqueleto: la arquitectura, el puente IPC, la base de datos con migraciones y las pruebas están listos. Las pantallas son placeholders y las reglas de negocio de cada área se implementarán por módulo. Quedan pendientes el hardware real (impresora, cajón), el respaldo y la firma de los instaladores.

## Recursos

- [Angular CLI](https://angular.dev/tools/cli)
- [Electron](https://www.electronjs.org/docs/latest)
- [better-sqlite3](https://github.com/WiseLibs/better-sqlite3)
