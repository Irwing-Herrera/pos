/** Contrato compartido entre Electron (main/preload) y Angular. Sin dependencias de Angular ni de Electron. */

export type Rol = 'administrador' | 'cajero';

export interface UsuarioSesion {
  readonly id: number;
  readonly nombre: string;
  readonly rol: Rol;
}

/** Datos de un usuario que se pueden mostrar en la pantalla de inicio de sesión. Nunca incluye la credencial. */
export interface UsuarioResumen {
  readonly id: number;
  readonly nombre: string;
  readonly usuario: string;
  readonly rol: Rol;
}

export interface DatosTienda {
  readonly nombre: string;
  readonly direccion: string;
  readonly telefono: string;
  readonly mensajeTicket: string;
}

export interface EstadoInstalacion {
  /** true cuando ya existe al menos un administrador (configuración inicial completa). */
  readonly configurada: boolean;
}

export interface CrearInstalacionInput {
  readonly tienda: DatosTienda;
  readonly administrador: {
    readonly nombre: string;
    readonly usuario: string;
    readonly credencial: string;
  };
}

export interface IniciarSesionInput {
  readonly usuarioId: number;
  readonly credencial: string;
}

export interface ErrorApi {
  readonly codigo: string;
  readonly mensaje: string;
}

/** Resultado de toda llamada IPC: nunca lanza, siempre regresa ok o error. */
export type Resultado<T> = { readonly ok: true; readonly data: T } | { readonly ok: false; readonly error: ErrorApi };

/** Importes en centavos (enteros) para evitar errores de punto flotante. */
export interface LineaVentaInput {
  readonly nombre: string;
  readonly precioCentavos: number;
  readonly cantidad: number;
}

export interface VentaInput {
  readonly lineas: readonly LineaVentaInput[];
  readonly recibidoCentavos: number;
}

export interface VentaCreada {
  readonly id: number;
  readonly totalCentavos: number;
  readonly cambioCentavos: number;
}

export interface PosApi {
  readonly ventas: {
    crear(input: VentaInput): Promise<Resultado<VentaCreada>>;
  };
  readonly instalacion: {
    estado(): Promise<Resultado<EstadoInstalacion>>;
    crear(input: CrearInstalacionInput): Promise<Resultado<UsuarioSesion>>;
  };
  readonly sesion: {
    usuariosActivos(): Promise<Resultado<readonly UsuarioResumen[]>>;
    iniciar(input: IniciarSesionInput): Promise<Resultado<UsuarioSesion>>;
    actual(): Promise<Resultado<UsuarioSesion | null>>;
    cerrar(): Promise<Resultado<null>>;
  };
  readonly tienda: {
    obtener(): Promise<Resultado<DatosTienda>>;
    guardar(datos: DatosTienda): Promise<Resultado<DatosTienda>>;
  };
}

declare global {
  interface Window {
    /** Expuesto por electron/preload.ts mediante contextBridge. */
    pos: PosApi;
  }
}
