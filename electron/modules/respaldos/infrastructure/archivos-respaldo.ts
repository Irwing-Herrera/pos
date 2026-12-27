import {
  accessSync,
  constants,
  existsSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { dirname, isAbsolute, join } from 'node:path';
import type { ArchivosRespaldo } from '../application/puertos';

/** Implementación con el sistema de archivos local. */
export const archivosRespaldoLocal: ArchivosRespaldo = {
  problemaCarpeta(carpeta) {
    if (!isAbsolute(carpeta))
      return 'La carpeta debe ser una ruta completa, por ejemplo /Volumes/Respaldos/POS.';
    if (!existsSync(carpeta) || !statSync(carpeta).isDirectory())
      return 'La carpeta no existe. Créala antes de continuar.';
    try {
      accessSync(carpeta, constants.W_OK);
      const prueba = join(carpeta, `.escritura-${process.pid}`);
      writeFileSync(prueba, '');
      unlinkSync(prueba);
      return null;
    } catch {
      return 'No se puede escribir en esa carpeta.';
    }
  },
  mismoDisco(carpeta, rutaBase) {
    return statSync(carpeta).dev === statSync(dirname(rutaBase)).dev;
  },
  listar(carpeta) {
    return readdirSync(carpeta);
  },
  unir: (carpeta, nombre) => join(carpeta, nombre),
  renombrar: (origen, destino) => renameSync(origen, destino),
  eliminar: (ruta) => rmSync(ruta, { force: true }),
  tamano: (ruta) => statSync(ruta).size,
  existe: (ruta) => existsSync(ruta),
};
