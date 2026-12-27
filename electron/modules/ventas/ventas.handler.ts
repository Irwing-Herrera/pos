import { ipcMain } from 'electron';
import { z } from 'zod';
import { IPC } from '../../../shared/types/ipc-channels';
import { LONGITUD_PIN } from '../../../shared/reglas/credenciales';
import { CANTIDAD_MAXIMA, LONGITUD_MIN_MOTIVO_CANCELACION } from '../../../shared/reglas/venta';
import { LONGITUD_MAX_MOTIVO } from '../../../shared/reglas/producto';
import { comoResultado, validar } from '../comun/resultado';
import type { UnidadDeTrabajo } from '../comun/puertos';
import type { AutorizacionesRepository, TurnosRepository } from '../caja/application/puertos';
import type { InventarioRepository } from '../inventario/application/puertos';
import type { ProductosRepository } from '../productos/application/puertos';
import type { CredencialHasher, UsuariosRepository } from '../usuarios/application/puertos';
import type { SesionStore } from '../sesion/application/puertos';
import { crearCancelarVenta } from './application/cancelar-venta';
import { crearCrearVenta } from './application/crear-venta';
import { crearListarVentas, crearObtenerVenta } from './application/consultar-ventas';
import type { VentasRepository } from './application/puertos';

export interface VentasHandlerDependencias {
  readonly ventas: VentasRepository;
  readonly productos: ProductosRepository;
  readonly inventario: InventarioRepository;
  readonly turnos: TurnosRepository;
  readonly autorizaciones: AutorizacionesRepository;
  readonly usuarios: UsuariosRepository;
  readonly hasher: CredencialHasher;
  readonly sesion: SesionStore;
  readonly unidad: UnidadDeTrabajo;
}

const cantidadSchema = z.number().int().positive().max(CANTIDAD_MAXIMA);
const importeSchema = z.number().int().positive().max(100_000_000);

const lineaSchema = z.object({
  productoId: z.number().int().positive(),
  cantidad: cantidadSchema.nullable(),
  importeCentavos: importeSchema.nullable(),
});

const ventaSchema = z.object({
  lineas: z.array(lineaSchema).min(1, 'Agrega al menos un producto.').max(200),
  recibidoCentavos: z.number().int().nonnegative().max(1_000_000_000),
});

const filtroSchema = z.object({
  folio: z.number().int().positive().optional(),
  fecha: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha no es válida.')
    .optional(),
});

const cancelarSchema = z.object({
  id: z.number().int().positive(),
  motivo: z
    .string()
    .trim()
    .min(LONGITUD_MIN_MOTIVO_CANCELACION, `Escribe el motivo de la cancelación.`)
    .max(LONGITUD_MAX_MOTIVO),
  pinAdministrador: z
    .string()
    .regex(new RegExp(`^\\d{${LONGITUD_PIN}}$`), `El PIN debe tener ${LONGITUD_PIN} dígitos.`)
    .nullable(),
});

/** Canales de venta: cobro, historial, detalle y cancelación. */
export function registrarVentasHandlers(dependencias: VentasHandlerDependencias): void {
  const {
    ventas,
    productos,
    inventario,
    turnos,
    autorizaciones,
    usuarios,
    hasher,
    sesion,
    unidad,
  } = dependencias;
  const crear = crearCrearVenta({ ventas, productos, inventario, turnos, sesion, unidad });
  const listar = crearListarVentas({ ventas, turnos, sesion });
  const obtener = crearObtenerVenta({ ventas, turnos, sesion });
  const cancelar = crearCancelarVenta({
    ventas,
    turnos,
    productos,
    inventario,
    autorizaciones,
    usuarios,
    hasher,
    sesion,
    unidad,
  });

  ipcMain.handle(IPC.ventasCrear, (_evento, entrada: unknown) =>
    comoResultado(() => crear.ejecutar(validar(ventaSchema, entrada))),
  );
  ipcMain.handle(IPC.ventasListar, (_evento, entrada: unknown) =>
    comoResultado(() => listar.ejecutar(validar(filtroSchema, entrada ?? {}))),
  );
  ipcMain.handle(IPC.ventasObtener, (_evento, entrada: unknown) =>
    comoResultado(() => obtener.ejecutar(validar(z.number().int().positive(), entrada))),
  );
  ipcMain.handle(IPC.ventasCancelar, (_evento, entrada: unknown) =>
    comoResultado(() => cancelar.ejecutar(validar(cancelarSchema, entrada))),
  );
}
