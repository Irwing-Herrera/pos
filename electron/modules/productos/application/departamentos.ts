import type { Departamento } from '../../../../shared/types/pos-api';
import { AplicacionError } from '../../comun/errores';
import { exigirAdministrador, exigirSesion } from '../../comun/permisos';
import type { SesionStore } from '../../sesion/application/puertos';
import type { DepartamentosRepository } from './puertos';

export interface DepartamentosDependencias {
  readonly departamentos: DepartamentosRepository;
  readonly sesion: SesionStore;
}

/** Caso de uso: listar departamentos. Cualquier sesión puede consultar. */
export function crearListarDepartamentos(dependencias: DepartamentosDependencias) {
  const { departamentos, sesion } = dependencias;

  return {
    ejecutar(): readonly Departamento[] {
      exigirSesion(sesion);
      return departamentos.listar();
    },
  };
}

/** Caso de uso: crear un departamento. Solo administrador. El nombre no se repite (sin distinguir mayúsculas). */
export function crearCrearDepartamento(dependencias: DepartamentosDependencias) {
  const { departamentos, sesion } = dependencias;

  return {
    ejecutar(nombre: string): Departamento {
      exigirAdministrador(sesion);
      if (departamentos.buscarPorNombre(nombre)) {
        throw new AplicacionError('REGLA_NEGOCIO', 'Ya existe un departamento con ese nombre.');
      }

      const id = departamentos.insertar(nombre);
      return { id, nombre };
    },
  };
}
