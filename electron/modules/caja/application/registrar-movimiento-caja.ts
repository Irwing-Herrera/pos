import type { MovimientoCaja, NuevoMovimientoCajaInput } from '../../../../shared/types/pos-api';
import { AplicacionError } from '../../comun/errores';
import { exigirSesion } from '../../comun/permisos';
import type { UnidadDeTrabajo } from '../../comun/puertos';
import type { CredencialHasher, UsuariosRepository } from '../../usuarios/application/puertos';
import type { SesionStore } from '../../sesion/application/puertos';
import { verificarAdministrador } from './autorizacion';
import type {
  AutorizacionesRepository,
  MovimientosCajaRepository,
  TurnosRepository,
} from './puertos';

export interface RegistrarMovimientoCajaDependencias {
  readonly turnos: TurnosRepository;
  readonly movimientos: MovimientosCajaRepository;
  readonly autorizaciones: AutorizacionesRepository;
  readonly usuarios: UsuariosRepository;
  readonly hasher: CredencialHasher;
  readonly sesion: SesionStore;
  readonly unidad: UnidadDeTrabajo;
}

/**
 * Caso de uso: registrar una entrada o un retiro de efectivo con su motivo (CAJ-02).
 * El retiro de un cajero necesita el PIN de un administrador (USU-03), que queda registrado.
 */
export function crearRegistrarMovimientoCaja(dependencias: RegistrarMovimientoCajaDependencias) {
  const { turnos, movimientos, autorizaciones, usuarios, hasher, sesion, unidad } = dependencias;

  return {
    async ejecutar(entrada: NuevoMovimientoCajaInput): Promise<MovimientoCaja> {
      const usuario = exigirSesion(sesion);

      const turno = turnos.abierto();
      if (!turno) throw new AplicacionError('REGLA_NEGOCIO', 'No hay un turno abierto.');
      if (entrada.importeCentavos <= 0) {
        throw new AplicacionError('VALIDACION', 'El importe debe ser mayor que cero.');
      }

      // La verificación del PIN usa scrypt (lento): se hace antes de la transacción.
      let autorizador: { readonly id: number } | null = null;
      if (entrada.tipo === 'retiro' && usuario.rol === 'cajero') {
        autorizador = await verificarAdministrador(entrada.pinAdministrador, usuarios, hasher);
      }

      const id = unidad.ejecutar(() => {
        const movimientoId = movimientos.insertar({
          turnoId: turno.id,
          tipo: entrada.tipo,
          importeCentavos: entrada.importeCentavos,
          motivo: entrada.motivo,
          usuarioId: usuario.id,
          autorizadoPorId: autorizador?.id ?? null,
        });
        if (autorizador) {
          autorizaciones.registrar({
            accion: 'retiro',
            administradorId: autorizador.id,
            solicitanteId: usuario.id,
            turnoId: turno.id,
            movimientoCajaId: movimientoId,
          });
        }
        return movimientoId;
      });

      const creado = movimientos.buscarPorId(id);
      if (!creado) throw new Error(`El movimiento ${id} no se pudo leer después de guardarlo.`);
      return creado;
    },
  };
}
