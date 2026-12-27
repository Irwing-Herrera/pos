import { existsSync, readFileSync, rmSync, copyFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { MarcadorRestauracion } from '../application/puertos';

export interface RestauracionAplicada {
  readonly archivo: string;
  readonly solicitadoPor: string;
  readonly solicitadoEn: string;
}

const NOMBRE_MARCADOR = 'restauracion-pendiente.json';

/** Marcador en la carpeta de datos: la restauración se aplica al arrancar, antes de abrir la base. */
export function marcadorRestauracionLocal(dirDatos: string): MarcadorRestauracion {
  return {
    escribir(datos) {
      writeFileSync(join(dirDatos, NOMBRE_MARCADOR), JSON.stringify(datos), 'utf8');
    },
  };
}

/**
 * Si hay una restauración pendiente, copia el respaldo sobre la base y borra el marcador.
 * Debe correr antes de abrir la base. Devuelve lo aplicado para registrarlo, o null.
 */
export function aplicarRestauracionPendiente(
  dirDatos: string,
  rutaBase: string,
): RestauracionAplicada | null {
  const marcador = join(dirDatos, NOMBRE_MARCADOR);
  if (!existsSync(marcador)) return null;

  const datos = JSON.parse(readFileSync(marcador, 'utf8')) as RestauracionAplicada;
  if (!existsSync(datos.archivo)) {
    rmSync(marcador, { force: true });
    throw new Error(`El respaldo a restaurar ya no existe: ${datos.archivo}`);
  }
  // Los archivos WAL corresponden a la base anterior; no deben mezclarse con el respaldo.
  rmSync(`${rutaBase}-wal`, { force: true });
  rmSync(`${rutaBase}-shm`, { force: true });
  copyFileSync(datos.archivo, rutaBase);
  rmSync(marcador, { force: true });
  return {
    archivo: datos.archivo,
    solicitadoPor: datos.solicitadoPor,
    solicitadoEn: datos.solicitadoEn,
  };
}
