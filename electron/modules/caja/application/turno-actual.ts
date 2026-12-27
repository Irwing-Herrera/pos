import type { MovimientoCaja, Turno } from '../../../../shared/types/pos-api';
import { exigirSesion } from '../../comun/permisos';
import type { SesionStore } from '../../sesion/application/puertos';
import type { MovimientosCajaRepository, TurnosRepository } from './puertos';

export interface TurnoActualDependencias {
  readonly turnos: TurnosRepository;
  readonly movimientos: MovimientosCajaRepository;
  readonly sesion: SesionStore;
}

/** Turno abierto, o null si no hay ninguno. */
export function crearTurnoActual(dependencias: TurnoActualDependencias) {
  const { turnos, sesion } = dependencias;

  return {
    ejecutar(): Turno | null {
      exigirSesion(sesion);
      return turnos.abierto() ?? null;
    },
  };
}

/** Movimientos de efectivo del turno abierto, del más reciente al más antiguo. */
export function crearListarMovimientosTurno(dependencias: TurnoActualDependencias) {
  const { turnos, movimientos, sesion } = dependencias;

  return {
    ejecutar(): readonly MovimientoCaja[] {
      exigirSesion(sesion);
      const turno = turnos.abierto();
      return turno ? [...movimientos.listarPorTurno(turno.id)].reverse() : [];
    },
  };
}
