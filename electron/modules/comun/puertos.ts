/**
 * Puertos compartidos: contratos que la capa de aplicación necesita.
 * Las implementaciones concretas (SQLite, memoria, scrypt) viven en infrastructure/.
 */

/** Ejecuta una operación de forma atómica: todo se guarda o no se guarda nada. */
export interface UnidadDeTrabajo {
  ejecutar<T>(operacion: () => T): T;
}
