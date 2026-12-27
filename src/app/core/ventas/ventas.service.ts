import { Service, inject } from '@angular/core';
import type {
  CancelarVentaInput,
  EstadoImpresion,
  FiltroVentas,
  Resultado,
  VentaCreada,
  VentaDetalle,
  VentaInput,
  VentaResumen,
} from '../../../../shared/types/pos-api';
import { PosApiService } from '../pos-api/pos-api.service';

/** Ventas: cobro, historial, detalle y cancelación. Único punto de la interfaz que llama a la API de ventas. */
@Service()
export class VentasService {
  private readonly pos = inject(PosApiService);

  crear(entrada: VentaInput): Promise<Resultado<VentaCreada>> {
    return this.pos.api.ventas.crear(entrada);
  }

  listar(filtro: FiltroVentas): Promise<Resultado<readonly VentaResumen[]>> {
    return this.pos.api.ventas.listar(filtro);
  }

  obtener(id: number): Promise<Resultado<VentaDetalle>> {
    return this.pos.api.ventas.obtener(id);
  }

  cancelar(entrada: CancelarVentaInput): Promise<Resultado<VentaResumen>> {
    return this.pos.api.ventas.cancelar(entrada);
  }

  /** Reimprime el ticket de una venta (EQU-04). */
  imprimir(id: number): Promise<Resultado<EstadoImpresion>> {
    return this.pos.api.ventas.imprimir(id);
  }
}
