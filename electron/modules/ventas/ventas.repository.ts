import type { BaseDeDatos } from '../../database/connection';

export interface VentaAGuardar {
  readonly turnoId: number;
  readonly totalCentavos: number;
  readonly recibidoCentavos: number;
  readonly cambioCentavos: number;
  readonly lineas: readonly {
    readonly nombre: string;
    readonly precioCentavos: number;
    readonly cantidad: number;
  }[];
}

/** Acceso a datos de ventas. Único lugar con SQL de este módulo. */
export function crearVentasRepository(db: BaseDeDatos) {
  const insertarVenta = db.prepare(`
    INSERT INTO ventas (turno_id, total_centavos, recibido_centavos, cambio_centavos)
    VALUES (@turnoId, @totalCentavos, @recibidoCentavos, @cambioCentavos)
  `);
  const insertarLinea = db.prepare(`
    INSERT INTO venta_lineas (venta_id, nombre, precio_centavos, cantidad)
    VALUES (@ventaId, @nombre, @precioCentavos, @cantidad)
  `);

  return {
    guardar(venta: VentaAGuardar): number {
      return db.transaction((): number => {
        const { lastInsertRowid } = insertarVenta.run({
          turnoId: venta.turnoId,
          totalCentavos: venta.totalCentavos,
          recibidoCentavos: venta.recibidoCentavos,
          cambioCentavos: venta.cambioCentavos,
        });
        const ventaId = Number(lastInsertRowid);

        for (const linea of venta.lineas) {
          insertarLinea.run({ ventaId, ...linea });
        }
        return ventaId;
      })();
    },
  };
}

export type VentasRepository = ReturnType<typeof crearVentasRepository>;
