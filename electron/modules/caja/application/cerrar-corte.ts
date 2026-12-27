import type { CierreCorteInput, CorteCerrado } from '../../../../shared/types/pos-api';
import { requiereAutorizacionCorte } from '../../../../shared/reglas/caja';
import { AplicacionError } from '../../comun/errores';
import { exigirSesion } from '../../comun/permisos';
import type { UnidadDeTrabajo } from '../../comun/puertos';
import type { CredencialHasher, UsuariosRepository } from '../../usuarios/application/puertos';
import type { SesionStore } from '../../sesion/application/puertos';
import { verificarAdministrador } from './autorizacion';
import { calcularCorte } from './corte';
import type { AutorizacionesRepository, TurnosRepository } from './puertos';

export interface CerrarCorteDependencias {
  readonly turnos: TurnosRepository;
  readonly autorizaciones: AutorizacionesRepository;
  readonly usuarios: UsuariosRepository;
  readonly hasher: CredencialHasher;
  readonly sesion: SesionStore;
  readonly unidad: UnidadDeTrabajo;
}

/**
 * Caso de uso: cerrar el turno con el efectivo contado (CAJ-03, CAJ-04).
 * Una diferencia mayor a $50 requiere PIN de administrador. Un administrador que cierra
 * se autoriza a sí mismo; un cajero necesita el PIN de otro administrador.
 */
export function crearCerrarCorte(dependencias: CerrarCorteDependencias) {
  const { turnos, autorizaciones, usuarios, hasher, sesion, unidad } = dependencias;

  return {
    async ejecutar(entrada: CierreCorteInput): Promise<CorteCerrado> {
      const usuario = exigirSesion(sesion);

      const turno = turnos.abierto();
      if (!turno) throw new AplicacionError('REGLA_NEGOCIO', 'No hay un turno abierto.');

      const calculo = calcularCorte(turnos, turno);
      const diferenciaCentavos = entrada.contadoCentavos - calculo.esperadoCentavos;

      let autorizador: { readonly id: number; readonly nombre: string } | null = null;
      if (requiereAutorizacionCorte(diferenciaCentavos)) {
        autorizador =
          usuario.rol === 'administrador'
            ? { id: usuario.id, nombre: usuario.nombre }
            : await verificarAdministrador(entrada.pinAdministrador, usuarios, hasher);
      }

      unidad.ejecutar(() => {
        turnos.cerrar({
          id: turno.id,
          cerradoPorId: usuario.id,
          autorizadoPorId: autorizador?.id ?? null,
          ...calculo,
          contadoCentavos: entrada.contadoCentavos,
          diferenciaCentavos,
        });
        if (autorizador) {
          autorizaciones.registrar({
            accion: 'corte_diferencia',
            administradorId: autorizador.id,
            solicitanteId: usuario.id,
            turnoId: turno.id,
            movimientoCajaId: null,
          });
        }
      });

      return {
        turnoId: turno.id,
        esperadoCentavos: calculo.esperadoCentavos,
        contadoCentavos: entrada.contadoCentavos,
        diferenciaCentavos,
        autorizadoPorNombre: autorizador?.nombre ?? null,
      };
    },
  };
}
