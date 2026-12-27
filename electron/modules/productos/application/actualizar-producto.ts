import type { Producto, ProductoDatos } from '../../../../shared/types/pos-api';
import { pesosAMicros } from '../../../../shared/reglas/producto';
import { AplicacionError } from '../../comun/errores';
import { exigirAdministrador } from '../../comun/permisos';
import type { SesionStore } from '../../sesion/application/puertos';
import type { DepartamentosRepository, ProductosRepository } from './puertos';

export interface ActualizarProductoDependencias {
  readonly productos: ProductosRepository;
  readonly departamentos: DepartamentosRepository;
  readonly sesion: SesionStore;
}

/**
 * Caso de uso: editar un producto (PRO-01, PRO-04). La existencia no se edita aquí:
 * cambia solo con movimientos de inventario. La unidad no cambia si hay existencias.
 */
export function crearActualizarProducto(dependencias: ActualizarProductoDependencias) {
  const { productos, departamentos, sesion } = dependencias;

  return {
    ejecutar(id: number, datos: ProductoDatos): Producto {
      exigirAdministrador(sesion);

      const actual = productos.buscarPorId(id);
      if (!actual) throw new AplicacionError('REGLA_NEGOCIO', 'El producto no existe.');

      if (datos.unidad !== actual.unidad && actual.existencia > 0) {
        throw new AplicacionError(
          'REGLA_NEGOCIO',
          'No se puede cambiar la unidad de un producto con existencias.',
        );
      }
      if (datos.departamentoId !== null && !departamentos.existe(datos.departamentoId)) {
        throw new AplicacionError('REGLA_NEGOCIO', 'El departamento no existe.');
      }

      // Sin código nuevo se conserva el actual. Con código nuevo, deja de ser interno.
      const codigo = datos.codigo ?? actual.codigo;
      if (codigo !== actual.codigo) {
        const otro = productos.buscarPorCodigo(codigo);
        if (otro && otro.id !== id) {
          throw new AplicacionError('REGLA_NEGOCIO', 'Ya existe un producto con ese código.');
        }
      }

      productos.actualizar(id, {
        codigo,
        codigoInterno: datos.codigo === null ? actual.codigoInterno : false,
        nombre: datos.nombre,
        departamentoId: datos.departamentoId,
        costoMicros: pesosAMicros(datos.costo),
        precioCentavos: datos.precioCentavos,
        unidad: datos.unidad,
        caducaEn: datos.caducaEn,
      });

      const actualizado = productos.buscarPorId(id);
      if (!actualizado)
        throw new Error(`El producto ${id} no se pudo leer después de actualizarlo.`);
      return actualizado;
    },
  };
}
