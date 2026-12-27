import type { BaseDeDatos } from '../../../database/connection';
import type { EstadoVenta, UnidadMedida } from '../../../../shared/types/pos-api';
import type {
  FiltroVentasRegistro,
  LineaVentaRegistro,
  NuevaVentaRegistro,
  VentaCabecera,
  VentasRepository,
} from '../application/puertos';

interface FilaVenta {
  id: number;
  folio: number;
  turno_id: number;
  usuario_id: number;
  usuario_nombre: string;
  creado_en: string;
  total_centavos: number;
  recibido_centavos: number;
  cambio_centavos: number;
  estado: EstadoVenta;
  motivo_cancelacion: string | null;
}

interface FilaLinea {
  producto_id: number | null;
  nombre: string;
  unidad: UnidadMedida | null;
  cantidad: number;
  precio_centavos: number;
  importe_centavos: number;
  costo_micros: number;
}

const SELECT_VENTA = `
  SELECT v.id, v.folio, v.turno_id, v.usuario_id, u.nombre AS usuario_nombre,
         v.creado_en, v.total_centavos, v.recibido_centavos, v.cambio_centavos,
         v.estado, v.motivo_cancelacion
  FROM ventas v
  JOIN usuarios u ON u.id = v.usuario_id
`;

function aCabecera(fila: FilaVenta): VentaCabecera {
  return {
    id: fila.id,
    folio: fila.folio,
    turnoId: fila.turno_id,
    usuarioId: fila.usuario_id,
    usuarioNombre: fila.usuario_nombre,
    creadoEn: fila.creado_en,
    totalCentavos: fila.total_centavos,
    recibidoCentavos: fila.recibido_centavos,
    cambioCentavos: fila.cambio_centavos,
    estado: fila.estado,
    motivoCancelacion: fila.motivo_cancelacion,
  };
}

/** Implementación SQLite de VentasRepository. Único lugar con SQL de ventas. */
export function crearVentasSqlite(db: BaseDeDatos): VentasRepository {
  const siguienteFolio = db.prepare(`SELECT COALESCE(MAX(folio), 0) + 1 AS siguiente FROM ventas`);
  const insertarVenta = db.prepare(`
    INSERT INTO ventas (folio, turno_id, usuario_id, total_centavos, recibido_centavos, cambio_centavos)
    VALUES (@folio, @turnoId, @usuarioId, @totalCentavos, @recibidoCentavos, @cambioCentavos)
  `);
  const insertarLinea = db.prepare(`
    INSERT INTO venta_lineas (venta_id, producto_id, nombre, unidad, cantidad, precio_centavos, importe_centavos, costo_micros)
    VALUES (@ventaId, @productoId, @nombre, @unidad, @cantidad, @precioBaseCentavos, @importeCentavos, @costoMicros)
  `);
  const porId = db.prepare(`${SELECT_VENTA} WHERE v.id = ?`);
  const lineas = db.prepare(`
    SELECT producto_id, nombre, unidad, cantidad, precio_centavos, importe_centavos, costo_micros
    FROM venta_lineas WHERE venta_id = ? ORDER BY id
  `);
  const marcarCancelada = db.prepare(`
    UPDATE ventas
    SET estado = 'cancelada', cancelada_en = datetime('now', 'localtime'),
        cancelada_por_id = @canceladaPorId, motivo_cancelacion = @motivo,
        autorizado_cancelacion_id = @autorizadoPorId
    WHERE id = @id AND estado = 'abierta'
  `);

  return {
    siguienteFolio: () => (siguienteFolio.get() as { siguiente: number }).siguiente,
    guardar(nueva: NuevaVentaRegistro): number {
      return db.transaction((): number => {
        const { lastInsertRowid } = insertarVenta.run({
          folio: nueva.folio,
          turnoId: nueva.turnoId,
          usuarioId: nueva.usuarioId,
          totalCentavos: nueva.totalCentavos,
          recibidoCentavos: nueva.recibidoCentavos,
          cambioCentavos: nueva.cambioCentavos,
        });
        const ventaId = Number(lastInsertRowid);
        for (const linea of nueva.lineas) {
          insertarLinea.run({ ventaId, ...linea });
        }
        return ventaId;
      })();
    },
    listar(filtro: FiltroVentasRegistro): readonly VentaCabecera[] {
      const condiciones: string[] = [];
      const params: unknown[] = [];
      if (filtro.folio !== undefined) {
        condiciones.push('v.folio = ?');
        params.push(filtro.folio);
      }
      if (filtro.fecha !== undefined) {
        condiciones.push(`date(v.creado_en, 'localtime') = ?`);
        params.push(filtro.fecha);
      }
      if (filtro.usuarioId !== undefined) {
        condiciones.push('v.usuario_id = ?');
        params.push(filtro.usuarioId);
      }
      const where = condiciones.length > 0 ? `WHERE ${condiciones.join(' AND ')}` : '';
      const filas = db
        .prepare(`${SELECT_VENTA} ${where} ORDER BY v.folio DESC`)
        .all(...params) as FilaVenta[];
      return filas.map(aCabecera);
    },
    buscarPorId: (id) => {
      const fila = porId.get(id) as FilaVenta | undefined;
      return fila && aCabecera(fila);
    },
    lineas: (ventaId) =>
      (lineas.all(ventaId) as FilaLinea[]).map((fila): LineaVentaRegistro => ({
        productoId: fila.producto_id,
        nombre: fila.nombre,
        unidad: fila.unidad ?? 'g',
        cantidad: fila.cantidad,
        precioBaseCentavos: fila.precio_centavos,
        importeCentavos: fila.importe_centavos,
        costoMicros: fila.costo_micros,
      })),
    marcarCancelada(id, cancelacion): void {
      const resultado = marcarCancelada.run({
        id,
        canceladaPorId: cancelacion.canceladaPorId,
        motivo: cancelacion.motivo,
        autorizadoPorId: cancelacion.autorizadoPorId,
      });
      if (resultado.changes !== 1) throw new Error(`La venta ${id} ya estaba cancelada.`);
    },
  };
}
