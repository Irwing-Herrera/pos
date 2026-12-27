import { ipcMain } from 'electron';
import { z } from 'zod';
import { IPC } from '../../../shared/types/ipc-channels';
import type { Resultado, VentaCreada } from '../../../shared/types/pos-api';
import { AplicacionError } from '../comun/errores';
import { exigirSesion } from '../comun/permisos';
import { comoResultado } from '../comun/resultado';
import type { TurnosRepository } from '../caja/application/puertos';
import type { SesionStore } from '../sesion/application/puertos';
import { crearVentasRepository } from './ventas.repository';
import { VentaRechazadaError, crearVentasService } from './ventas.service';
import type { BaseDeDatos } from '../../database/connection';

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

export interface VentasHandlerDependencias {
  readonly db: BaseDeDatos;
  readonly turnos: TurnosRepository;
  readonly sesion: SesionStore;
}

/** Canal de venta. Solo se vende con sesión abierta y turno de caja abierto (CAJ-01). */
export function registrarVentasHandlers({ db, turnos, sesion }: VentasHandlerDependencias): void {
  const servicio = crearVentasService(crearVentasRepository(db));

  ipcMain.handle(IPC.ventasCrear, (_evento, entrada: unknown): Promise<Resultado<VentaCreada>> =>
    comoResultado(() => {
      exigirSesion(sesion);
      const parseado = ventaSchema.safeParse(entrada);
      if (!parseado.success) {
        throw new AplicacionError('VALIDACION', parseado.error.issues[0]?.message ?? 'Datos inválidos.');
      }

      const turno = turnos.abierto();
      if (!turno) throw new AplicacionError('REGLA_NEGOCIO', 'Abre un turno de caja para vender.');

      try {
        return servicio.crear(parseado.data, turno.id);
      } catch (error: unknown) {
        if (error instanceof VentaRechazadaError) {
          throw new AplicacionError('REGLA_NEGOCIO', error.message);
        }
        throw error;
      }
    }),
  );
}
