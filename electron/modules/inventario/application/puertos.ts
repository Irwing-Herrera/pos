import type { MovimientoInventario, TipoMovimiento } from '../../../../shared/types/pos-api';

export interface NuevoMovimientoRegistro {
  readonly productoId: number;
  readonly tipo: TipoMovimiento;
  readonly cantidad: number;
  readonly existenciaResultante: number;
  readonly motivo: string;
  readonly caducaEn: string | null;
  readonly usuarioId: number;
}

/** Movimientos de inventario (INV-02, INV-03). Son append-only: no se editan ni se borran. */
export interface InventarioRepository {
  insertarMovimiento(nuevo: NuevoMovimientoRegistro): number;
  listarPorProducto(productoId: number): readonly MovimientoInventario[];
}
