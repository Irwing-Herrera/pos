import { Service, inject } from '@angular/core';
import type { ReporteVentas, Resultado } from '../../../../shared/types/pos-api';
import { PosApiService } from '../pos-api/pos-api.service';

/** Reportes de ventas por periodo (REP-01, REP-02). Solo el administrador los consulta. */
@Service()
export class ReportesService {
  private readonly pos = inject(PosApiService);

  ventas(desde: string, hasta: string): Promise<Resultado<ReporteVentas>> {
    return this.pos.api.reportes.ventas(desde, hasta);
  }
}
