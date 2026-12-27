import { Service, inject } from '@angular/core';
import type {
  MovimientoInventario,
  Producto,
  RegistrarMovimientoInput,
  Resultado,
} from '../../../../shared/types/pos-api';
import { PosApiService } from '../pos-api/pos-api.service';

/** Inventario: entradas, ajustes e historial. Único punto de la interfaz que llama a la API de inventario. */
@Service()
export class InventarioService {
  private readonly pos = inject(PosApiService);

  movimientos(productoId: number): Promise<Resultado<readonly MovimientoInventario[]>> {
    return this.pos.api.inventario.movimientos(productoId);
  }

  registrar(input: RegistrarMovimientoInput): Promise<Resultado<Producto>> {
    return this.pos.api.inventario.registrar(input);
  }
}
