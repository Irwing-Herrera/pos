import type { ReporteVentas } from '../../../../shared/types/pos-api';
import { errorPeriodo } from '../../../../shared/reglas/reportes';
import { AplicacionError } from '../../comun/errores';
import { exigirAdministrador } from '../../comun/permisos';
import type { SesionStore } from '../../sesion/application/puertos';
import type { ReportesRepository } from './puertos';

export interface ReporteVentasDependencias {
  readonly reportes: ReportesRepository;
  readonly sesion: SesionStore;
}

/** Reporte de ventas por periodo (REP-01, REP-02). Solo administrador. */
export function crearReporteVentas(dependencias: ReporteVentasDependencias) {
  const { reportes, sesion } = dependencias;

  return {
    ejecutar(desde: string, hasta: string): ReporteVentas {
      exigirAdministrador(sesion);
      const error = errorPeriodo(desde, hasta);
      if (error) throw new AplicacionError('VALIDACION', error);

      const datos = reportes.ventas(desde, hasta);
      const { ventas, importeCentavos } = datos.resumen;
      return {
        desde,
        hasta,
        ...datos,
        resumen: {
          ...datos.resumen,
          ticketPromedioCentavos: ventas === 0 ? 0 : Math.round(importeCentavos / ventas),
        },
      };
    },
  };
}
