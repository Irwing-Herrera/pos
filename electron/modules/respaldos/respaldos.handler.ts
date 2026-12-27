import { ipcMain } from 'electron';
import { z } from 'zod';
import { IPC } from '../../../shared/types/ipc-channels';
import { LONGITUD_PIN } from '../../../shared/reglas/credenciales';
import { comoResultado, validar } from '../comun/resultado';
import type { crearRespaldosAdmin } from './application/respaldos-admin';

export interface RespaldosHandlerDependencias {
  readonly admin: ReturnType<typeof crearRespaldosAdmin>;
  /** Reinicia la app; la restauración se aplica en el arranque. */
  readonly reiniciar: () => void;
}

const carpetaSchema = z.object({ carpeta: z.string().trim().max(500) });
const restaurarSchema = z.object({
  archivo: z.string().max(60),
  pinAdministrador: z
    .string()
    .regex(new RegExp(`^\\d{${LONGITUD_PIN}}$`), `El PIN debe tener ${LONGITUD_PIN} dígitos.`),
  confirmacion: z.string().max(20),
});

/** Canales de respaldos y restauración (CFG-03 a CFG-05). */
export function registrarRespaldosHandlers(dependencias: RespaldosHandlerDependencias): void {
  const { admin, reiniciar } = dependencias;

  ipcMain.handle(IPC.respaldosEstado, () => comoResultado(() => admin.estado()));
  ipcMain.handle(IPC.respaldosConfigurarCarpeta, (_evento, entrada: unknown) =>
    comoResultado(() => admin.configurarCarpeta(validar(carpetaSchema, entrada).carpeta)),
  );
  ipcMain.handle(IPC.respaldosCrear, () => comoResultado(() => admin.crear()));
  ipcMain.handle(IPC.respaldosRestaurar, (_evento, entrada: unknown) =>
    comoResultado(async () => {
      const datos = validar(restaurarSchema, entrada);
      await admin.restaurar({
        archivo: datos.archivo,
        pinAdministrador: datos.pinAdministrador,
        confirmacion: datos.confirmacion,
      });
      // Se reinicia después de responder para que la interfaz reciba el resultado.
      setTimeout(reiniciar, 500);
      return { reiniciando: true as const };
    }),
  );
}
