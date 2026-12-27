import type { CorteResumen, MovimientoCaja, Turno } from '../../../../shared/types/pos-api';

export interface TurnoCierre {
  readonly id: number;
  readonly cerradoPorId: number;
  readonly autorizadoPorId: number | null;
  readonly ventasCentavos: number;
  readonly entradasCentavos: number;
  readonly retirosCentavos: number;
  readonly devolucionesCentavos: number;
  readonly esperadoCentavos: number;
  readonly contadoCentavos: number;
  readonly diferenciaCentavos: number;
}

/** Turnos de caja. Las ventas se leen para calcular el efectivo esperado del corte. */
export interface TurnosRepository {
  abierto(): Turno | undefined;
  insertar(usuarioId: number, fondoCentavos: number): number;
  sumarVentas(turnoId: number): number;
  /** Importe de las ventas canceladas del turno: devoluciones en efectivo. */
  sumarDevoluciones(turnoId: number): number;
  sumarMovimientos(turnoId: number, tipo: MovimientoCaja['tipo']): number;
  cerrar(cierre: TurnoCierre): void;
  listarCortes(fecha: string, usuarioId: number | null): readonly CorteResumen[];
}

export interface NuevoMovimientoCaja {
  readonly turnoId: number;
  readonly tipo: MovimientoCaja['tipo'];
  readonly importeCentavos: number;
  readonly motivo: string;
  readonly usuarioId: number;
  readonly autorizadoPorId: number | null;
}

export interface MovimientosCajaRepository {
  insertar(nuevo: NuevoMovimientoCaja): number;
  buscarPorId(id: number): MovimientoCaja | undefined;
  listarPorTurno(turnoId: number): readonly MovimientoCaja[];
}

export interface AutorizacionesRepository {
  registrar(autorizacion: {
    readonly accion: 'retiro' | 'corte_diferencia' | 'cancelacion';
    readonly administradorId: number;
    readonly solicitanteId: number;
    readonly turnoId: number;
    readonly movimientoCajaId: number | null;
  }): void;
}
