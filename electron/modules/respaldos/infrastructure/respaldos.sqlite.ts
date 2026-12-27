import type { OrigenRespaldo, RegistroRespaldo } from '../../../../shared/types/pos-api';
import type { BaseDeDatos } from '../../../database/connection';
import type { NuevoRegistroRespaldo, RespaldosRepository } from '../application/puertos';

interface FilaRegistro {
  id: number;
  creado_en: string;
  origen: OrigenRespaldo;
  resultado: 'ok' | 'fallido';
  archivo: string;
  mensaje: string;
}

const aRegistro = (f: FilaRegistro): RegistroRespaldo => ({
  id: f.id,
  creadoEn: f.creado_en,
  origen: f.origen,
  resultado: f.resultado,
  archivo: f.archivo,
  mensaje: f.mensaje,
});

/** Carpeta de respaldos (fila única) y bitácora de respaldos y restauraciones. */
export function crearRespaldosSqlite(db: BaseDeDatos): RespaldosRepository {
  const leerCarpeta = db.prepare(`SELECT carpeta FROM configuracion_respaldos WHERE id = 1`);
  const guardarCarpeta = db.prepare(`UPDATE configuracion_respaldos SET carpeta = ? WHERE id = 1`);
  const registrar = db.prepare(`
    INSERT INTO respaldos (creado_en, origen, resultado, archivo, mensaje)
    VALUES (@creadoEn, @origen, @resultado, @archivo, @mensaje)
  `);
  const ultimo = db.prepare(`SELECT * FROM respaldos ORDER BY id DESC LIMIT 1`);
  const ultimoExito = db.prepare(
    `SELECT creado_en FROM respaldos WHERE resultado = 'ok' ORDER BY id DESC LIMIT 1`,
  );
  const listar = db.prepare(`SELECT * FROM respaldos ORDER BY id DESC LIMIT ?`);

  return {
    leerCarpeta: () => (leerCarpeta.get() as { carpeta: string }).carpeta,
    guardarCarpeta: (carpeta) => {
      guardarCarpeta.run(carpeta);
    },
    registrar: (nuevo: NuevoRegistroRespaldo) => {
      registrar.run(nuevo);
    },
    ultimoIntento: () => {
      const fila = ultimo.get() as FilaRegistro | undefined;
      return fila ? aRegistro(fila) : null;
    },
    ultimoExitoIso: () =>
      (ultimoExito.get() as { creado_en: string } | undefined)?.creado_en ?? null,
    listar: (limite) => (listar.all(limite) as FilaRegistro[]).map(aRegistro),
  };
}
