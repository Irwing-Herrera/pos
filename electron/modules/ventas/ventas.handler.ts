import { ipcMain } from 'electron';
import { z } from 'zod';
import { IPC } from '../../../shared/types/ipc-channels';
import type { Resultado, VentaCreada } from '../../../shared/types/pos-api';
import type { BaseDeDatos } from '../../database/connection';
import { crearVentasRepository } from './ventas.repository';
import { VentaRechazadaError, crearVentasService } from './ventas.service';

/** Validación de entrada: todo dato que llega del renderer se valida aquí. */
const lineaSchema = z.object({
  nombre: z.string().trim().min(1).max(120),
  precioCentavos: z.number().int().nonnegative(),
  cantidad: z.number().int().positive(),
});

const ventaSchema = z.object({
  lineas: z.array(lineaSchema).min(1),
  recibidoCentavos: z.number().int().nonnegative(),
});

export function registrarVentasHandlers(db: BaseDeDatos): void {
  const servicio = crearVentasService(crearVentasRepository(db));

  ipcMain.handle(IPC.ventasCrear, (_evento, entrada: unknown): Resultado<VentaCreada> => {
    const parseado = ventaSchema.safeParse(entrada);
    if (!parseado.success) {
      return {
        ok: false,
        error: { codigo: 'VALIDACION', mensaje: parseado.error.issues[0]?.message ?? 'Datos inválidos.' },
      };
    }

    try {
      return { ok: true, data: servicio.crear(parseado.data) };
    } catch (error: unknown) {
      if (error instanceof VentaRechazadaError) {
        return { ok: false, error: { codigo: 'VENTA_RECHAZADA', mensaje: error.message } };
      }
      console.error(error);
      return { ok: false, error: { codigo: 'ERROR_INTERNO', mensaje: 'No se pudo registrar la venta.' } };
    }
  });
}
