import type { BaseDeDatos } from '../../../database/connection';
import type { ReportesRepository } from '../application/puertos';

/** Implementación SQLite. Las fechas se comparan en hora local, igual que el historial de ventas. */
export function crearReportesSqlite(db: BaseDeDatos): ReportesRepository {
  const dia = `date(v.creado_en, 'localtime')`;
  const enPeriodo = `${dia} BETWEEN ? AND ?`;

  const resumen = db.prepare(`
    SELECT
      COALESCE(SUM(CASE WHEN v.estado = 'abierta' THEN 1 ELSE 0 END), 0) AS ventas,
      COALESCE(SUM(CASE WHEN v.estado = 'abierta' THEN v.total_centavos ELSE 0 END), 0) AS importe,
      COALESCE(SUM(CASE WHEN v.estado = 'cancelada' THEN 1 ELSE 0 END), 0) AS canceladas,
      COALESCE(SUM(CASE WHEN v.estado = 'cancelada' THEN v.total_centavos ELSE 0 END), 0) AS canceladasCentavos
    FROM ventas v WHERE ${enPeriodo}
  `);
  const porDia = db.prepare(`
    SELECT ${dia} AS fecha, COUNT(*) AS ventas, SUM(v.total_centavos) AS importe
    FROM ventas v WHERE v.estado = 'abierta' AND ${enPeriodo}
    GROUP BY fecha ORDER BY fecha
  `);
  const porCajero = db.prepare(`
    SELECT u.nombre AS usuarioNombre, COUNT(*) AS ventas, SUM(v.total_centavos) AS importe
    FROM ventas v JOIN usuarios u ON u.id = v.usuario_id
    WHERE v.estado = 'abierta' AND ${enPeriodo}
    GROUP BY v.usuario_id ORDER BY importe DESC
  `);
  const porProducto = db.prepare(`
    SELECT vl.nombre, vl.unidad, SUM(vl.cantidad) AS cantidad, SUM(vl.importe_centavos) AS importe
    FROM venta_lineas vl JOIN ventas v ON v.id = vl.venta_id
    WHERE v.estado = 'abierta' AND ${enPeriodo}
    GROUP BY vl.producto_id, vl.nombre, vl.unidad ORDER BY importe DESC
  `);
  const porMetodo = db.prepare(`
    SELECT v.metodo_pago AS metodo, COUNT(*) AS ventas, SUM(v.total_centavos) AS importe
    FROM ventas v WHERE v.estado = 'abierta' AND ${enPeriodo}
    GROUP BY v.metodo_pago
  `);

  return {
    ventas(desde, hasta) {
      const p = [desde, hasta];
      const r = resumen.get(...p) as {
        ventas: number;
        importe: number;
        canceladas: number;
        canceladasCentavos: number;
      };
      return {
        resumen: {
          ventas: r.ventas,
          importeCentavos: r.importe,
          canceladas: r.canceladas,
          canceladasCentavos: r.canceladasCentavos,
        },
        porDia: (porDia.all(...p) as { fecha: string; ventas: number; importe: number }[]).map(
          (f) => ({
            fecha: f.fecha,
            ventas: f.ventas,
            importeCentavos: f.importe,
          }),
        ),
        porCajero: (
          porCajero.all(...p) as { usuarioNombre: string; ventas: number; importe: number }[]
        ).map((f) => ({
          usuarioNombre: f.usuarioNombre,
          ventas: f.ventas,
          importeCentavos: f.importe,
        })),
        porProducto: (
          porProducto.all(...p) as {
            nombre: string;
            unidad: 'g' | 'ml';
            cantidad: number;
            importe: number;
          }[]
        ).map((f) => ({
          nombre: f.nombre,
          unidad: f.unidad,
          cantidad: f.cantidad,
          importeCentavos: f.importe,
        })),
        porMetodoPago: (
          porMetodo.all(...p) as { metodo: 'efectivo'; ventas: number; importe: number }[]
        ).map((f) => ({
          metodo: f.metodo,
          ventas: f.ventas,
          importeCentavos: f.importe,
        })),
      };
    },
  };
}
