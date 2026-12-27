/** Códigos de error que la interfaz puede mostrar. La capa de presentación los traduce a Resultado. */
export type CodigoAplicacion = 'CREDENCIALES_INVALIDAS' | 'SIN_PERMISO' | 'REGLA_NEGOCIO' | 'VALIDACION';

/** Error de regla de negocio o de permisos. El mensaje es apto para el usuario. */
export class AplicacionError extends Error {
  constructor(
    readonly codigo: CodigoAplicacion,
    mensaje: string,
  ) {
    super(mensaje);
  }
}
