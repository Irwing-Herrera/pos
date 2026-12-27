import type { MovimientoInventario, TipoMovimiento } from '../../../../shared/types/pos-api';
import type { BaseDeDatos } from '../../../database/connection';
import type { InventarioRepository, NuevoMovimientoRegistro } from '../application/puertos';

/** Límite del historial mostrado por producto. */
const LIMITE_HISTORIAL = 500;

interface FilaMovimiento {
  id: number;
  producto_id: number;
  tipo: TipoMovimiento;
  cantidad: number;
  existencia_resultante: number;
  motivo: string;
  caduca_en: string | null;
  usuario_nombre: string;
  creado_en: string;
}

/** Implementación SQLite de InventarioRepository. Único lugar con SQL de movimientos. */
export function crearInventarioSqlite(db: BaseDeDatos): InventarioRepository {
  const insertar = db.prepare(`
    INSERT INTO movimientos_inventario (producto_id, tipo, cantidad, existencia_resultante, motivo, caduca_en, usuario_id)
    VALUES (@productoId, @tipo, @cantidad, @existenciaResultante, @motivo, @caducaEn, @usuarioId)
  `);
  const historial = db.prepare(`
    SELECT m.id, m.producto_id, m.tipo, m.cantidad, m.existencia_resultante, m.motivo,
           m.caduca_en, u.nombre AS usuario_nombre, m.creado_en
    FROM movimientos_inventario m
    JOIN usuarios u ON u.id = m.usuario_id
    WHERE m.producto_id = ?
    ORDER BY m.id DESC
    LIMIT ${LIMITE_HISTORIAL}
  `);

  return {
    insertarMovimiento: (nuevo: NuevoMovimientoRegistro) =>
      Number(insertar.run({ ...nuevo }).lastInsertRowid),
    listarPorProducto(productoId: number): readonly MovimientoInventario[] {
      return (historial.all(productoId) as FilaMovimiento[]).map((fila) => ({
        id: fila.id,
        productoId: fila.producto_id,
        tipo: fila.tipo,
        cantidad: fila.cantidad,
        existenciaResultante: fila.existencia_resultante,
        motivo: fila.motivo,
        caducaEn: fila.caduca_en,
        usuarioNombre: fila.usuario_nombre,
        creadoEn: fila.creado_en,
      }));
    },
  };
}
