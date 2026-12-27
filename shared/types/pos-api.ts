/** Contrato compartido entre Electron (main/preload) y Angular. Sin dependencias de Angular ni de Electron. */

export type Rol = 'administrador' | 'cajero';

export interface UsuarioSesion {
  readonly id: number;
  readonly nombre: string;
  readonly rol: Rol;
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
}

declare global {
  interface Window {
    /** Expuesto por electron/preload.ts mediante contextBridge. */
    pos: PosApi;
  }
}
