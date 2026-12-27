import type { OrigenRespaldo, RegistroRespaldo } from '../../../../shared/types/pos-api';

export interface NuevoRegistroRespaldo {
  readonly creadoEn: string;
  readonly origen: OrigenRespaldo;
  readonly resultado: 'ok' | 'fallido';
  readonly archivo: string;
  readonly mensaje: string;
}

export interface RespaldosRepository {
  leerCarpeta(): string;
  guardarCarpeta(carpeta: string): void;
  registrar(nuevo: NuevoRegistroRespaldo): void;
  ultimoIntento(): RegistroRespaldo | null;
  ultimoExitoIso(): string | null;
  listar(limite: number): readonly RegistroRespaldo[];
}

/** Copia consistente de la base con la API de backup de SQLite. */
export interface CopiaSqlite {
  copiar(destino: string): Promise<void>;
}

/** Operaciones de disco que necesitan los respaldos. Las implementa infrastructure/archivos-respaldo.ts. */
export interface ArchivosRespaldo {
  /** Texto con el problema si la carpeta no sirve (no absoluta, no existe o no se puede escribir); null si sirve. */
  problemaCarpeta(carpeta: string): string | null;
  /** La carpeta y el archivo de la base están en el mismo disco. */
  mismoDisco(carpeta: string, rutaBase: string): boolean;
  /** Nombres de archivo de la carpeta (sin rutas). */
  listar(carpeta: string): readonly string[];
  unir(carpeta: string, nombre: string): string;
  renombrar(origen: string, destino: string): void;
  eliminar(ruta: string): void;
  tamano(ruta: string): number;
  existe(ruta: string): boolean;
}

export interface InspeccionBase {
  /** Revisa que el archivo sea una base del POS íntegra y de una versión que esta app entiende. */
  verificar(ruta: string): { readonly valida: boolean; readonly motivo: string | null };
}

export interface MarcadorRestauracion {
  escribir(datos: {
    readonly archivo: string;
    readonly solicitadoPor: string;
    readonly solicitadoEn: string;
  }): void;
}
