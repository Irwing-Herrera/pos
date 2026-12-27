import type { CancelarVentaInput, VentaResumen } from '../../../../shared/types/pos-api';
import { LONGITUD_MIN_MOTIVO_CANCELACION } from '../../../../shared/reglas/venta';
import { AplicacionError } from '../../comun/errores';
import { exigirSesion } from '../../comun/permisos';
import type { UnidadDeTrabajo } from '../../comun/puertos';
import type { AutorizacionesRepository, TurnosRepository } from '../../caja/application/puertos';
import type { InventarioRepository } from '../../inventario/application/puertos';
import type { ProductosRepository } from '../../productos/application/puertos';
import type { CredencialHasher, UsuariosRepository } from '../../usuarios/application/puertos';
import { verificarAdministrador } from '../../caja/application/autorizacion';
import type { SesionStore } from '../../sesion/application/puertos';
import type { VentasRepository } from './puertos';

export interface CancelarVentaDependencias {
  readonly ventas: VentasRepository;
  readonly turnos: TurnosRepository;
  readonly productos: ProductosRepository;
  readonly inventario: InventarioRepository;
  readonly autorizaciones: AutorizacionesRepository;
  readonly usuarios: UsuariosRepository;
  readonly hasher: CredencialHasher;
  readonly sesion: SesionStore;
  readonly unidad: UnidadDeTrabajo;
}

/**
 * Caso de uso: cancelar una venta del turno abierto (VEN-06). La venta queda marcada, no se borra,
 * las existencias regresan al inventario y el importe cuenta como devolución en el corte.
 * El cajero necesita PIN de administrador; el administrador se autoriza a sí mismo.
 */
export function crearCancelarVenta(dependencias: CancelarVentaDependencias) {
  const {
    ventas,
    turnos,
    productos,
    inventario,
    autorizaciones,
    usuarios,
    hasher,
    sesion,
    unidad,
  } = dependencias;

  return {
    async ejecutar(entrada: CancelarVentaInput): Promise<VentaResumen> {
      const usuario = exigirSesion(sesion);

      const venta = ventas.buscarPorId(entrada.id);
      if (!venta || (usuario.rol === 'cajero' && venta.usuarioId !== usuario.id)) {
        throw new AplicacionError('REGLA_NEGOCIO', 'La venta no existe.');
      }
      if (venta.estado !== 'abierta')
        throw new AplicacionError('REGLA_NEGOCIO', 'La venta ya está cancelada.');

      const turno = turnos.abierto();
      if (!turno || venta.turnoId !== turno.id) {
        throw new AplicacionError('REGLA_NEGOCIO', 'Solo se cancelan ventas del turno abierto.');
      }

      const motivo = entrada.motivo.trim();
      if (motivo.length < LONGITUD_MIN_MOTIVO_CANCELACION) {
        throw new AplicacionError(
          'VALIDACION',
          `Escribe el motivo de la cancelación (mínimo ${LONGITUD_MIN_MOTIVO_CANCELACION} letras).`,
        );
      }

      // Verificar el PIN (scrypt) antes de la transacción.
      const autorizador =
        usuario.rol === 'administrador'
          ? { id: usuario.id }
          : await verificarAdministrador(entrada.pinAdministrador, usuarios, hasher);

      const lineas = ventas.lineas(venta.id);

      unidad.ejecutar(() => {
        ventas.marcarCancelada(venta.id, {
          canceladaPorId: usuario.id,
          motivo,
          autorizadoPorId: autorizador.id,
        });

        for (const linea of lineas) {
          if (linea.productoId === null) continue;
          const producto = productos.buscarPorId(linea.productoId);
          if (!producto)
            throw new Error(`El producto ${linea.productoId} desapareció durante la cancelación.`);

          const existenciaResultante = producto.existencia + linea.cantidad;
          inventario.insertarMovimiento({
            productoId: producto.id,
            tipo: 'cancelacion',
            cantidad: linea.cantidad,
            existenciaResultante,
            motivo: `Cancelación de venta folio ${venta.folio}`,
            caducaEn: null,
            usuarioId: usuario.id,
          });
          productos.fijarExistencia(producto.id, existenciaResultante, producto.caducaEn);
        }

        autorizaciones.registrar({
          accion: 'cancelacion',
          administradorId: autorizador.id,
          solicitanteId: usuario.id,
          turnoId: turno.id,
          movimientoCajaId: null,
        });
      });

      const cancelada = ventas.buscarPorId(venta.id);
      if (!cancelada)
        throw new Error(`La venta ${venta.id} no se pudo leer después de cancelarla.`);
      return {
        id: cancelada.id,
        folio: cancelada.folio,
        creadoEn: cancelada.creadoEn,
        usuarioNombre: cancelada.usuarioNombre,
        totalCentavos: cancelada.totalCentavos,
        estado: cancelada.estado,
        cancelable: false,
        motivoCancelacion: cancelada.motivoCancelacion,
      };
    },
  };
}
