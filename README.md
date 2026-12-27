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
├── layout/shell/          Menú principal, barra de turno y aviso de respaldos
└── features/              Una carpeta por área, cada una con sus rutas lazy:
    ├── configuracion-inicial/
    ├── sesion/
    ├── ventas/            venta, cobro, historial y reimpresión
    ├── caja/              apertura, movimientos, corte
    ├── productos/         incluye departamentos
    ├── inventario/
    ├── reportes/          ventas por periodo, día, cajero, producto y método de pago
    ├── usuarios/
    └── configuracion/     tienda, impresora y cajón, respaldos y restauración

electron/                  Proceso principal de Electron
├── main.ts                Ventana, protocolo app://, base de datos e IPC
├── preload.ts             Expone window.pos con contextBridge (sin acceso a Node)
├── modules/               Un módulo por área (handler → caso de uso → repository)
│   ├── caja/              Turnos, movimientos, cortes y autorizaciones
│   ├── configuracion/     Datos de la tienda e instalación inicial
│   ├── impresion/         Tickets, reimpresión, cajón y configuración de impresora
│   ├── inventario/        Movimientos de existencias
│   ├── productos/         Productos y departamentos
│   ├── reportes/          Reporte de ventas por periodo
│   ├── respaldos/         Respaldos, restauración y alertas
│   ├── sesion/            Sesión en memoria
│   ├── usuarios/          Usuarios y hash de PIN con scrypt
│   └── ventas/            Cobro, folios, cancelación e historial
├── database/              Conexión y migraciones 001 a 008 (migrations/)
├── hardware/              ESC/POS, transporte a impresora (red o archivo) y contrato de impresora
└── backup/                Vacío: los respaldos van a la carpeta que elige el administrador

shared/                    Código común a Electron y Angular, sin dependencias de ninguno
├── types/                 Contrato IPC (PosApi, Resultado, canales)
├── calc/                  Cálculos puros en centavos (total, cambio)
└── reglas/                Reglas puras: caja, venta a granel, ticket, impresora, respaldos, reportes, PIN y productos

tests/
├── unit/                  Vitest: reglas y casos de uso con puertos falsos
└── e2e/                   Playwright sobre la app de Electron (arranque.spec.ts)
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

Para revisar el paquete sin firmar en macOS: `CSC_IDENTITY_AUTO_DISCOVERY=false npx electron-builder --mac --dir -c.mac.identity=null`. La firma y el instalador de Windows aún no están probados.

## Pruebas

```bash
npm test          # Angular (ng test) + reglas en Vitest
npm run e2e       # Compila y corre Playwright sobre la app de Electron
```

Las pruebas de Angular van en `src/**/*.spec.ts`; las reglas puras y los casos de uso de Electron van en `tests/unit/`; los flujos completos van en `tests/e2e/`.

Las comprobaciones contra SQLite (migraciones, cobro, cancelación, corte, reportes, respaldos y restauración) se hicieron con scripts de integración fuera del repositorio; todavía no están incluidas en `npm test`.

## Base de datos

- Archivo: `pos.db` en la carpeta de datos de usuario de Electron (`app.getPath('userData')`).
- Las migraciones están en `electron/database/migrations/`, se ejecutan en orden al arrancar y se registran con `PRAGMA user_version`.
- Migraciones actuales: 001 base, 002 usuarios y configuración, 003 productos e inventario, 004 caja y turnos, 005 ventas y cobro, 006 impresora, 007 reportes (método de pago e índice por fecha), 008 respaldos.
- Regla: nunca editar una migración existente; agregar una nueva al final de la lista en `migrations/index.ts`.
- Convenciones: dinero en centavos enteros; costos en micros; existencias en gramos o mililitros enteros; fechas de ventas en UTC, convertidas a hora local al filtrar.

## Funciones por área

Los identificadores (`VEN-01`, `CAJ-04`, etc.) corresponden a `docs/requisitos-pos.md`.

- **Ventas (`ventas/`):** cobro en efectivo con cambio y pago exacto; folio consecutivo sin huecos asignado en la misma transacción que la venta; venta a granel por peso o por importe (precio por kilo o litro); descuento de existencias al vender; cancelación solo de ventas del turno abierto, con motivo y PIN de administrador si la hace un cajero; historial por folio o fecha. El cajero solo ve sus ventas. Atajos: F2 buscar, F4 cantidad, F12 cobrar, Supr quitar, Esc limpiar.
- **Caja (`caja/`):** un turno abierto a la vez con fondo inicial; entradas y retiros con motivo (retiro del cajero con PIN de administrador); corte con efectivo esperado (fondo + ventas en efectivo + entradas − retiros − devoluciones); tolerancia de $50, arriba de eso requiere PIN; corte del día para el administrador.
- **Productos e inventario (`productos/`, `inventario/`):** productos con código, departamento, unidad (g o ml), costo, precio y caducidad; desactivar en lugar de borrar; entradas y ajustes con movimiento registrado; existencias nunca negativas.
- **Reportes (`reportes/`):** solo administrador. Resumen del periodo (máximo 366 días), canceladas aparte, desglose por día, cajero, producto y método de pago.
- **Impresión (`impresion/`):** ticket para papel de 58 u 80 mm con datos de la tienda; después de cobrar en efectivo se imprime y se abre el cajón. Si la impresora falla, la venta se conserva y se puede reimprimir desde el cobro o el historial.
- **Respaldos (`respaldos/`):** ver la sección siguiente.

## Impresora y cajón

Se configuran en **Configuración → Impresora y cajón** (solo administrador):

- **Conexión:** `Sin impresora`, `Red` (IP, con puerto 9100 por defecto) o `Dispositivo o impresora compartida` (ruta).
- **Ancho del papel:** 58 u 80 mm.
- **Cajón:** si está habilitado, se pulsa por el cable de la impresora (comando ESC/POS) al cobrar en efectivo. Una reimpresión no abre el cajón.
- **Prueba:** el botón *Imprimir prueba* envía un ticket de prueba.

El ticket se imprime en ASCII: los acentos se quitan y la `ñ` se convierte en `n`, porque no todas las térmicas tienen tabla de caracteres configurada. La compatibilidad con impresoras y cajones reales se prueba en la tienda (etapa 8).

## Respaldos y restauración

Se configuran en **Configuración → Respaldos de la base de datos** (solo administrador):

- **Carpeta:** ruta completa a una carpeta que exista y tenga permiso de escritura. Conviene que sea otro disco (USB o carpeta de red); la pantalla avisa si está en el mismo disco que la base.
- **Respaldo automático:** se revisa al arrancar y cada hora; crea un respaldo si el último exitoso tiene más de 24 horas. Se conservan los 30 más recientes.
- **Respaldo manual:** botón *Respaldar ahora*.
- **Cómo se copia:** con la API de backup de SQLite, a un archivo temporal que se renombra al terminar; la base puede estar en uso.
- **Alertas:** si no hay respaldos, si el último falló o si el último éxito tiene más de 48 horas, aparece un aviso en la parte superior de la app (solo para el administrador).
- **Restauración:** el administrador elige un respaldo, escribe su PIN y escribe `RESTAURAR`. Antes se guarda un respaldo de seguridad. La app se reinicia y, antes de abrir la base, copia el respaldo elegido. Los datos actuales se reemplazan por completo.

Cada respaldo y restauración queda en la bitácora de la pantalla. Como la bitácora está en la base que se reemplaza, el registro del respaldo de seguridad se pierde al restaurar; el archivo sí queda en la carpeta.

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

Las etapas 1 a 7 del plan de construcción (`docs/requisitos-pos.md`, sección 10) están implementadas: base, productos e inventario, caja y turnos, venta y cobro, tickets y cajón, reportes, respaldos y restauración.

Pendiente:

- **Etapa 8:** prueba en la tienda y correcciones, con impresora, cajón y lector de código reales.
- **Instaladores:** firma de la app en macOS, instalador de Windows (NSIS) y verificación del arranque del paquete.
- **Backlog:** fiado y clientes, proveedores, avisos de existencias, promociones, pagos mixtos, ventas en espera, devoluciones, CFDI y otros (lista en `docs/requisitos-pos.md`).
- **Pendientes de confirmar:** caducidad con aviso (INV-07), si el cajero ve el corte del día (CAJ-05) y las teclas de función en Mac.

## Recursos

- [Angular CLI](https://angular.dev/tools/cli)
- [Electron](https://www.electronjs.org/docs/latest)
- [better-sqlite3](https://github.com/WiseLibs/better-sqlite3)
