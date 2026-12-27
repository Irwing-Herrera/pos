import type { CortePrevio, Turno } from '../../../../shared/types/pos-api';
import { efectivoEsperado } from '../../../../shared/reglas/caja';
import { AplicacionError } from '../../comun/errores';
import { exigirSesion } from '../../comun/permisos';
import type { SesionStore } from '../../sesion/application/puertos';
import type { TurnosRepository } from './puertos';

export interface CorteDependencias {
  readonly turnos: TurnosRepository;
  readonly sesion: SesionStore;
}

/** Calcula el efectivo esperado del turno abierto. Lo usan la pantalla de corte y el cierre. */
export function calcularCorte(turnos: TurnosRepository, turno: Turno) {
  const ventasCentavos = turnos.sumarVentas(turno.id);
  const entradasCentavos = turnos.sumarMovimientos(turno.id, 'entrada');
  const retirosCentavos = turnos.sumarMovimientos(turno.id, 'retiro');
  const devolucionesCentavos = turnos.sumarDevoluciones(turno.id);
  const esperadoCentavos = efectivoEsperado({
    fondoCentavos: turno.fondoCentavos,
    ventasCentavos,
    entradasCentavos,
    retirosCentavos,
    devolucionesCentavos,
  });
  return {
    ventasCentavos,
    entradasCentavos,
    retirosCentavos,
    devolucionesCentavos,
    esperadoCentavos,
  };
}

/** Caso de uso: vista previa del corte de turno (CAJ-03). No cierra nada. */
export function crearCortePrevio(dependencias: CorteDependencias) {
  const { turnos, sesion } = dependencias;

  return {
    ejecutar(): CortePrevio {
      exigirSesion(sesion);
      const turno = turnos.abierto();
      if (!turno) throw new AplicacionError('REGLA_NEGOCIO', 'No hay un turno abierto.');
      return { turno, ...calcularCorte(turnos, turno) };
    },
  };
}
