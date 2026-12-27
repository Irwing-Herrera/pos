import type { EstadoVenta, UnidadMedida } from '../../../../shared/types/pos-api';

export interface LineaVentaRegistro {
  readonly productoId: number | null;
  readonly nombre: string;
  readonly unidad: UnidadMedida;
  readonly cantidad: number;
  readonly precioBaseCentavos: number;
  readonly importeCentavos: number;
  readonly costoMicros: number;
}

export interface NuevaVentaRegistro {
  readonly folio: number;
  readonly turnoId: number;
  readonly usuarioId: number;
  readonly totalCentavos: number;
  readonly recibidoCentavos: number;
  readonly cambioCentavos: number;
  readonly lineas: readonly LineaVentaRegistro[];
}

export interface VentaCabecera {
  readonly id: number;
  readonly folio: number;
  readonly turnoId: number;
  readonly usuarioId: number;
  readonly usuarioNombre: string;
  readonly creadoEn: string;
  readonly totalCentavos: number;
  readonly recibidoCentavos: number;
  readonly cambioCentavos: number;
  readonly estado: EstadoVenta;
  readonly motivoCancelacion: string | null;
}

export interface FiltroVentasRegistro {
  readonly folio?: number;
  readonly fecha?: string;
  /** Si se indica, solo ventas de ese usuario (la vista del cajero). */
  readonly usuarioId?: number;
}

/** Ventas y sus líneas. Las ventas no se borran: se cancelan. */
export interface VentasRepository {
  siguienteFolio(): number;
  guardar(nueva: NuevaVentaRegistro): number;
  listar(filtro: FiltroVentasRegistro): readonly VentaCabecera[];
  buscarPorId(id: number): VentaCabecera | undefined;
  lineas(ventaId: number): readonly LineaVentaRegistro[];
  marcarCancelada(
    id: number,
    cancelacion: {
      readonly canceladaPorId: number;
      readonly motivo: string;
      readonly autorizadoPorId: number;
    },
  ): void;
}
