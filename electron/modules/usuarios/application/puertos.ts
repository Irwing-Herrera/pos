import type { Rol } from '../../../../shared/types/pos-api';

export interface UsuarioRegistro {
  readonly id: number;
  readonly nombre: string;
  readonly usuario: string;
  readonly rol: Rol;
  readonly activo: boolean;
  readonly credencialHash: string;
}

export interface NuevoUsuario {
  readonly nombre: string;
  readonly usuario: string;
  readonly rol: Rol;
  readonly credencialHash: string;
}

/** Acceso a usuarios. Segregado: el caso de uso solo ve lo que necesita. */
export interface UsuariosRepository {
  contarAdministradores(): number;
  buscarPorId(id: number): UsuarioRegistro | undefined;
  listarActivos(): readonly UsuarioRegistro[];
  insertar(nuevo: NuevoUsuario): number;
}

/** Transforma una credencial en un hash verificable. Hoy scrypt; el caso de uso no conoce el algoritmo. */
export interface CredencialHasher {
  hash(credencial: string): Promise<string>;
  verificar(credencial: string, hash: string): Promise<boolean>;
}
