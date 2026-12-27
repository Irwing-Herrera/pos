import { Service, inject } from '@angular/core';
import type {
  CierreCorteInput,
  CorteCerrado,
  CortePrevio,
  CorteResumen,
  MovimientoCaja,
  NuevoMovimientoCajaInput,
  Resultado,
  Turno,
} from '../../../../shared/types/pos-api';
import { PosApiService } from '../pos-api/pos-api.service';

/** Caja: turno, movimientos de efectivo, corte y cortes del día. Único punto de la interfaz que llama a la API de caja. */
@Service()
export class CajaService {
  private readonly pos = inject(PosApiService);

  turnoActual(): Promise<Resultado<Turno | null>> {
    return this.pos.api.caja.turnoActual();
  }

  abrir(fondoCentavos: number): Promise<Resultado<Turno>> {
    return this.pos.api.caja.abrir(fondoCentavos);
  }

  movimientos(): Promise<Resultado<readonly MovimientoCaja[]>> {
    return this.pos.api.caja.movimientos();
  }

  registrarMovimiento(input: NuevoMovimientoCajaInput): Promise<Resultado<MovimientoCaja>> {
    return this.pos.api.caja.registrarMovimiento(input);
  }

  corte(): Promise<Resultado<CortePrevio>> {
    return this.pos.api.caja.corte();
  }

  cerrarCorte(input: CierreCorteInput): Promise<Resultado<CorteCerrado>> {
    return this.pos.api.caja.cerrarCorte(input);
  }

  cortes(fecha: string): Promise<Resultado<readonly CorteResumen[]>> {
    return this.pos.api.caja.cortes(fecha);
  }
}
