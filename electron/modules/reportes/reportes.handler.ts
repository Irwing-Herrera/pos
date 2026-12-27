import { ipcMain } from 'electron';
import { z } from 'zod';
import { IPC } from '../../../shared/types/ipc-channels';
import { comoResultado, validar } from '../comun/resultado';
import type { SesionStore } from '../sesion/application/puertos';
import { crearReporteVentas } from './application/reporte-ventas';
import type { ReportesRepository } from './application/puertos';

export interface ReportesHandlerDependencias {
  readonly reportes: ReportesRepository;
  readonly sesion: SesionStore;
}

const periodoSchema = z.object({
  desde: z.string().max(10),
  hasta: z.string().max(10),
});

/** Canal del reporte de ventas (REP-01, REP-02). */
export function registrarReportesHandlers(dependencias: ReportesHandlerDependencias): void {
  const reporte = crearReporteVentas(dependencias);

  ipcMain.handle(IPC.reportesVentas, (_evento, entrada: unknown) =>
    comoResultado(() => {
      const periodo = validar(periodoSchema, entrada);
      return reporte.ejecutar(periodo.desde, periodo.hasta);
    }),
  );
}
