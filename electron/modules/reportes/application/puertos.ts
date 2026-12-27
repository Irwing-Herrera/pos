import type { ReporteVentas } from '../../../../shared/types/pos-api';

/** Consultas de agregado sobre ventas abiertas y canceladas de un periodo. */
export interface ReportesRepository {
  ventas(
    desde: string,
    hasta: string,
  ): Omit<ReporteVentas, 'desde' | 'hasta' | 'resumen'> & {
    readonly resumen: Omit<ReporteVentas['resumen'], 'ticketPromedioCentavos'>;
  };
}
