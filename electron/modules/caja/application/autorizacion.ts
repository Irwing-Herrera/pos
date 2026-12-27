import { AplicacionError } from '../../comun/errores';
import type {
  CredencialHasher,
  UsuarioRegistro,
  UsuariosRepository,
} from '../../usuarios/application/puertos';

/**
 * Verifica el PIN de un administrador activo (USU-03). Regresa quién autorizó.
 * Nunca revela si el PIN pertenece a otro usuario o si es incorrecto.
 */
export async function verificarAdministrador(
  pin: string | null,
  usuarios: UsuariosRepository,
  hasher: CredencialHasher,
): Promise<UsuarioRegistro> {
  if (pin === null) {
    throw new AplicacionError(
      'SIN_PERMISO',
      'Se necesita el PIN de un administrador para continuar.',
    );
  }

  for (const candidato of usuarios.listarActivos()) {
    if (candidato.rol !== 'administrador') continue;
    if (await hasher.verificar(pin, candidato.credencialHash)) return candidato;
  }
  throw new AplicacionError('SIN_PERMISO', 'El PIN de administrador no es correcto.');
}
