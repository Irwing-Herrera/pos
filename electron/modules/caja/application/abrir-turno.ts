import type { Turno } from '../../../../shared/types/pos-api';
import { AplicacionError } from '../../comun/errores';
import { exigirSesion } from '../../comun/permisos';
import type { SesionStore } from '../../sesion/application/puertos';
import type { TurnosRepository } from './puertos';

export interface AbrirTurnoDependencias {
  readonly turnos: TurnosRepository;
  readonly sesion: SesionStore;
}

/**
 * Caso de uso: abrir el turno con fondo inicial (CAJ-01). Solo hay un turno abierto a la vez.
 * Si el turno abierto es de otro cajero, hay que hacer su corte antes (cambio de cajero).
 */
export function crearAbrirTurno(dependencias: AbrirTurnoDependencias) {
  const { turnos, sesion } = dependencias;

  return {
    ejecutar(fondoCentavos: number): Turno {
      const usuario = exigirSesion(sesion);

      const abierto = turnos.abierto();
      if (abierto) {
        const mensaje =
          abierto.usuarioId === usuario.id
            ? 'Ya tienes un turno abierto.'
            : `Hay un turno abierto de ${abierto.usuarioNombre}. Haz su corte antes de abrir uno nuevo.`;
        throw new AplicacionError('REGLA_NEGOCIO', mensaje);
      }

      const id = turnos.insertar(usuario.id, fondoCentavos);
      const turno = turnos.abierto();
      if (!turno || turno.id !== id)
        throw new Error(`El turno ${id} no se pudo leer después de abrirlo.`);
      return turno;
    },
  };
}
