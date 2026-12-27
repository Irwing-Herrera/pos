import type { NuevoProductoInput, Producto } from '../../../../shared/types/pos-api';
import { pesosAMicros } from '../../../../shared/reglas/producto';
import { AplicacionError } from '../../comun/errores';
import type { UnidadDeTrabajo } from '../../comun/puertos';
import { exigirAdministrador } from '../../comun/permisos';
import type { SesionStore } from '../../sesion/application/puertos';
import type { InventarioRepository } from '../../inventario/application/puertos';
import type { DepartamentosRepository, ProductosRepository } from './puertos';

export interface CrearProductoDependencias {
  readonly productos: ProductosRepository;
  readonly departamentos: DepartamentosRepository;
  readonly inventario: InventarioRepository;
  readonly sesion: SesionStore;
  readonly unidad: UnidadDeTrabajo;
}

/**
 * Caso de uso: dar de alta un producto (PRO-01, PRO-02, PRO-04). Si trae existencia inicial,
 * se registra como movimiento de alta en la misma transacción (regla: todo cambio de existencias genera un movimiento).
 */
export function crearCrearProducto(dependencias: CrearProductoDependencias) {
  const { productos, departamentos, inventario, sesion, unidad } = dependencias;

  return {
    ejecutar(entrada: NuevoProductoInput): Producto {
      const administrador = exigirAdministrador(sesion);

      if (entrada.departamentoId !== null && !departamentos.existe(entrada.departamentoId)) {
        throw new AplicacionError('REGLA_NEGOCIO', 'El departamento no existe.');
      }
      if (entrada.codigo !== null && productos.buscarPorCodigo(entrada.codigo)) {
        throw new AplicacionError('REGLA_NEGOCIO', 'Ya existe un producto con ese código.');
      }

      const existencia = entrada.existenciaInicial;
      const caducaEn = existencia > 0 ? entrada.caducaEn : null;

      return unidad.ejecutar(() => {
        const id = productos.insertar({
          codigo: entrada.codigo,
          nombre: entrada.nombre,
          departamentoId: entrada.departamentoId,
          costoMicros: pesosAMicros(entrada.costo),
          precioCentavos: entrada.precioCentavos,
          unidad: entrada.unidad,
          existencia,
          caducaEn,
        });

        if (existencia > 0) {
          inventario.insertarMovimiento({
            productoId: id,
            tipo: 'alta',
            cantidad: existencia,
            existenciaResultante: existencia,
            motivo: 'Existencia inicial',
            caducaEn,
            usuarioId: administrador.id,
          });
        }

        const creado = productos.buscarPorId(id);
        if (!creado) throw new Error(`El producto ${id} no se pudo leer después de guardarlo.`);
        return creado;
      });
    },
  };
}
