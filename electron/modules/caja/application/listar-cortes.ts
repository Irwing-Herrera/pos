import type { CorteResumen } from '../../../../shared/types/pos-api';
import { AplicacionError } from '../../comun/errores';
import { exigirSesion } from '../../comun/permisos';
import type { SesionStore } from '../../sesion/application/puertos';
import type { TurnosRepository } from './puertos';

export interface ListarCortesDependencias {
  readonly turnos: TurnosRepository;
  readonly sesion: SesionStore;
}

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Caso de uso: cortes cerrados de un día (CAJ-05). El administrador ve todos;
 * el cajero solo los turnos que abrió.
 */
export function crearListarCortes(dependencias: ListarCortesDependencias) {
  const { turnos, sesion } = dependencias;

  return {
    ejecutar(fecha: string): readonly CorteResumen[] {
      const usuario = exigirSesion(sesion);
      if (!FECHA.test(fecha)) {
        throw new AplicacionError('VALIDACION', 'La fecha no es válida.');
      }
      return turnos.listarCortes(fecha, usuario.rol === 'administrador' ? null : usuario.id);
    },
  };
}
