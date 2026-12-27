import type { CorteResumen, MovimientoCaja, Turno } from '../../../../shared/types/pos-api';
import type { BaseDeDatos } from '../../../database/connection';
import type {
  AutorizacionesRepository,
  MovimientosCajaRepository,
  NuevoMovimientoCaja,
  TurnoCierre,
  TurnosRepository,
} from '../application/puertos';

interface FilaTurno {
  id: number;
  usuario_id: number;
  usuario_nombre: string;
  abierto_en: string;
  fondo_centavos: number;
}

interface FilaMovimiento {
  id: number;
  turno_id: number;
  tipo: MovimientoCaja['tipo'];
  importe_centavos: number;
  motivo: string;
  usuario_nombre: string;
  autorizado_por_nombre: string | null;
  creado_en: string;
}

interface FilaCorte {
  id: number;
  usuario_nombre: string;
  abierto_en: string;
  cerrado_en: string;
  cerrado_por_nombre: string;
  fondo_centavos: number;
  ventas_centavos: number;
  entradas_centavos: number;
  retiros_centavos: number;
  devoluciones_centavos: number;
  esperado_centavos: number;
  contado_centavos: number;
  diferencia_centavos: number;
  autorizado_por_nombre: string | null;
}

const SELECT_MOVIMIENTO = `
  SELECT m.id, m.turno_id, m.tipo, m.importe_centavos, m.motivo, u.nombre AS usuario_nombre,
         a.nombre AS autorizado_por_nombre, m.creado_en
  FROM movimientos_caja m
  JOIN usuarios u ON u.id = m.usuario_id
  LEFT JOIN usuarios a ON a.id = m.autorizado_por_id
`;

function aMovimiento(fila: FilaMovimiento): MovimientoCaja {
  return {
    id: fila.id,
    turnoId: fila.turno_id,
    tipo: fila.tipo,
    importeCentavos: fila.importe_centavos,
    motivo: fila.motivo,
    usuarioNombre: fila.usuario_nombre,
    autorizadoPorNombre: fila.autorizado_por_nombre,
    creadoEn: fila.creado_en,
  };
}

/**
 * Implementación SQLite de los repositorios de caja. Las sumas de ventas se leen de la tabla
 * ventas, porque el efectivo esperado depende de ellas.
 */
export function crearTurnosSqlite(db: BaseDeDatos): TurnosRepository {
  const abierto = db.prepare(`
    SELECT t.id, t.usuario_id, u.nombre AS usuario_nombre, t.abierto_en, t.fondo_centavos
    FROM turnos t
    JOIN usuarios u ON u.id = t.usuario_id
    WHERE t.cerrado_en IS NULL
  `);
  const insertar = db.prepare(`
    INSERT INTO turnos (usuario_id, fondo_centavos, abierto_unico) VALUES (?, ?, 1)
  `);
  const sumarVentas = db.prepare(
    `SELECT COALESCE(SUM(total_centavos), 0) AS total FROM ventas WHERE turno_id = ?`,
  );
  const sumarDevoluciones = db.prepare(
    `SELECT COALESCE(SUM(total_centavos), 0) AS total FROM ventas WHERE turno_id = ? AND estado = 'cancelada'`,
  );
  const sumarMovimientos = db.prepare(
    `SELECT COALESCE(SUM(importe_centavos), 0) AS total FROM movimientos_caja WHERE turno_id = ? AND tipo = ?`,
  );
  const cerrar = db.prepare(`
    UPDATE turnos
    SET cerrado_en = datetime('now', 'localtime'),
        cerrado_por_id = @cerradoPorId,
        abierto_unico = NULL,
        autorizado_por_id = @autorizadoPorId,
        ventas_centavos = @ventasCentavos,
        entradas_centavos = @entradasCentavos,
        retiros_centavos = @retirosCentavos,
        devoluciones_centavos = @devolucionesCentavos,
        esperado_centavos = @esperadoCentavos,
        contado_centavos = @contadoCentavos,
        diferencia_centavos = @diferenciaCentavos
    WHERE id = @id AND cerrado_en IS NULL
  `);
  const cortes = db.prepare(`
    SELECT t.id, uo.nombre AS usuario_nombre, t.abierto_en, t.cerrado_en,
           uc.nombre AS cerrado_por_nombre, t.fondo_centavos, t.ventas_centavos,
           t.entradas_centavos, t.retiros_centavos, t.devoluciones_centavos, t.esperado_centavos, t.contado_centavos,
           t.diferencia_centavos, ua.nombre AS autorizado_por_nombre
    FROM turnos t
    JOIN usuarios uo ON uo.id = t.usuario_id
    JOIN usuarios uc ON uc.id = t.cerrado_por_id
    LEFT JOIN usuarios ua ON ua.id = t.autorizado_por_id
    WHERE t.cerrado_en IS NOT NULL
      AND date(t.cerrado_en) = @fecha
      AND (@usuarioId IS NULL OR t.usuario_id = @usuarioId)
    ORDER BY t.id DESC
  `);

  return {
    abierto(): Turno | undefined {
      const fila = abierto.get() as FilaTurno | undefined;
      return (
        fila && {
          id: fila.id,
          usuarioId: fila.usuario_id,
          usuarioNombre: fila.usuario_nombre,
          abiertoEn: fila.abierto_en,
          fondoCentavos: fila.fondo_centavos,
        }
      );
    },
    insertar: (usuarioId, fondoCentavos) =>
      Number(insertar.run(usuarioId, fondoCentavos).lastInsertRowid),
    sumarVentas: (turnoId) => (sumarVentas.get(turnoId) as { total: number }).total,
    sumarDevoluciones: (turnoId) => (sumarDevoluciones.get(turnoId) as { total: number }).total,
    sumarMovimientos: (turnoId, tipo) =>
      (sumarMovimientos.get(turnoId, tipo) as { total: number }).total,
    cerrar(cierre: TurnoCierre): void {
      const resultado = cerrar.run({
        id: cierre.id,
        cerradoPorId: cierre.cerradoPorId,
        autorizadoPorId: cierre.autorizadoPorId,
        ventasCentavos: cierre.ventasCentavos,
        entradasCentavos: cierre.entradasCentavos,
        retirosCentavos: cierre.retirosCentavos,
        devolucionesCentavos: cierre.devolucionesCentavos,
        esperadoCentavos: cierre.esperadoCentavos,
        contadoCentavos: cierre.contadoCentavos,
        diferenciaCentavos: cierre.diferenciaCentavos,
      });
      if (resultado.changes !== 1) throw new Error(`El turno ${cierre.id} ya estaba cerrado.`);
    },
    listarCortes: (fecha, usuarioId) =>
      (cortes.all({ fecha, usuarioId }) as FilaCorte[]).map((fila): CorteResumen => ({
        turnoId: fila.id,
        usuarioNombre: fila.usuario_nombre,
        abiertoEn: fila.abierto_en,
        cerradoEn: fila.cerrado_en,
        cerradoPorNombre: fila.cerrado_por_nombre,
        fondoCentavos: fila.fondo_centavos,
        ventasCentavos: fila.ventas_centavos,
        entradasCentavos: fila.entradas_centavos,
        retirosCentavos: fila.retiros_centavos,
        devolucionesCentavos: fila.devoluciones_centavos,
        esperadoCentavos: fila.esperado_centavos,
        contadoCentavos: fila.contado_centavos,
        diferenciaCentavos: fila.diferencia_centavos,
        autorizadoPorNombre: fila.autorizado_por_nombre,
      })),
  };
}

export function crearMovimientosCajaSqlite(db: BaseDeDatos): MovimientosCajaRepository {
  const insertar = db.prepare(`
    INSERT INTO movimientos_caja (turno_id, tipo, importe_centavos, motivo, usuario_id, autorizado_por_id)
    VALUES (@turnoId, @tipo, @importeCentavos, @motivo, @usuarioId, @autorizadoPorId)
  `);
  const porId = db.prepare(`${SELECT_MOVIMIENTO} WHERE m.id = ?`);
  const porTurno = db.prepare(`${SELECT_MOVIMIENTO} WHERE m.turno_id = ? ORDER BY m.id`);

  return {
    insertar: (nuevo: NuevoMovimientoCaja) => Number(insertar.run({ ...nuevo }).lastInsertRowid),
    buscarPorId: (id) => {
      const fila = porId.get(id) as FilaMovimiento | undefined;
      return fila && aMovimiento(fila);
    },
    listarPorTurno: (turnoId) => (porTurno.all(turnoId) as FilaMovimiento[]).map(aMovimiento),
  };
}

export function crearAutorizacionesSqlite(db: BaseDeDatos): AutorizacionesRepository {
  const registrar = db.prepare(`
    INSERT INTO autorizaciones (accion, administrador_id, solicitante_id, turno_id, movimiento_caja_id)
    VALUES (@accion, @administradorId, @solicitanteId, @turnoId, @movimientoCajaId)
  `);
  return {
    registrar: (autorizacion) => {
      registrar.run({ ...autorizacion });
    },
  };
}
