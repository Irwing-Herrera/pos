import { ipcMain } from 'electron';
import { z } from 'zod';
import { IPC } from '../../../shared/types/ipc-channels';
import { LONGITUD_MAX_MOTIVO, fechaCaducidadValida } from '../../../shared/reglas/producto';
import { comoResultado, validar } from '../comun/resultado';
import type { UnidadDeTrabajo } from '../comun/puertos';
import type { ProductosRepository } from '../productos/application/puertos';
import type { SesionStore } from '../sesion/application/puertos';
import { crearListarMovimientos } from './application/listar-movimientos';
import { crearRegistrarMovimiento } from './application/registrar-movimiento';
import type { InventarioRepository } from './application/puertos';

export interface InventarioHandlerDependencias {
  readonly productos: ProductosRepository;
  readonly inventario: InventarioRepository;
  readonly sesion: SesionStore;
  readonly unidad: UnidadDeTrabajo;
}

const registrarSchema = z.object({
  productoId: z.number().int().positive(),
  tipo: z.enum(['entrada', 'ajuste']),
  cantidad: z.number().int('La cantidad debe ser un número entero.').max(1_000_000_000),
  motivo: z.string().trim().min(1, 'Escribe el motivo del movimiento.').max(LONGITUD_MAX_MOTIVO),
  caducaEn: z
    .string()
    .refine(fechaCaducidadValida, 'La fecha de caducidad no es válida.')
    .nullable(),
});

/** Canales de inventario: registrar entradas y ajustes, consultar el historial. */
export function registrarInventarioHandlers(dependencias: InventarioHandlerDependencias): void {
  const { productos, inventario, sesion, unidad } = dependencias;
  const registrar = crearRegistrarMovimiento({ productos, inventario, sesion, unidad });
  const movimientos = crearListarMovimientos({ productos, inventario, sesion });

  ipcMain.handle(IPC.inventarioRegistrar, (_evento, entrada: unknown) =>
    comoResultado(() => registrar.ejecutar(validar(registrarSchema, entrada))),
  );
  ipcMain.handle(IPC.inventarioMovimientos, (_evento, entrada: unknown) =>
    comoResultado(() => movimientos.ejecutar(validar(z.number().int().positive(), entrada))),
  );
}
