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

/** Unidad de venta y de existencias (PRO-02). Solo gramos o mililitros en la v1. */
export type UnidadMedida = 'g' | 'ml';

/** Tipos de movimiento de inventario. 'venta' y 'cancelacion' los usará la etapa de venta (INV-01). */
export type TipoMovimiento = 'alta' | 'entrada' | 'ajuste' | 'venta' | 'cancelacion';

export interface Departamento {
  readonly id: number;
  readonly nombre: string;
}

export interface Producto {
  readonly id: number;
  readonly codigo: string;
  /** true cuando el código lo asignó el sistema (PRO-03). */
  readonly codigoInterno: boolean;
  readonly nombre: string;
  readonly departamentoId: number | null;
  readonly departamentoNombre: string | null;
  /** Costo unitario en millonésimas de peso. Ver `microsAPesos` en shared/reglas/producto.ts. */
  readonly costoMicros: number;
  readonly precioCentavos: number;
  readonly unidad: UnidadMedida;
  /** Existencia en gramos o mililitros enteros. */
  readonly existencia: number;
  /** Fecha de caducidad más próxima (AAAA-MM-DD) entre las existencias con fecha. */
  readonly caducaEn: string | null;
  readonly activo: boolean;
}

/** Datos editables de un producto. Con `codigo: null` se conserva el código actual (o se asigna uno interno al crear). */
export interface ProductoDatos {
  readonly codigo: string | null;
  readonly nombre: string;
  readonly departamentoId: number | null;
  /** Costo unitario en pesos, hasta 6 decimales. */
  readonly costo: number;
  readonly precioCentavos: number;
  readonly unidad: UnidadMedida;
  readonly caducaEn: string | null;
}

export interface NuevoProductoInput extends ProductoDatos {
  /** Existencia inicial en gramos o mililitros. Queda registrada como movimiento de alta. */
  readonly existenciaInicial: number;
}

export interface FiltroProductos {
  readonly texto?: string;
  readonly incluirInactivos?: boolean;
}

export interface MovimientoInventario {
  readonly id: number;
  readonly productoId: number;
  readonly tipo: TipoMovimiento;
  /** Cantidad con signo: positiva suma existencia, negativa la resta. */
  readonly cantidad: number;
  readonly existenciaResultante: number;
  readonly motivo: string;
  readonly caducaEn: string | null;
  readonly usuarioNombre: string;
  readonly creadoEn: string;
}

export interface RegistrarMovimientoInput {
  readonly productoId: number;
  /** 'entrada' suma (cantidad > 0). 'ajuste' suma o resta (cantidad distinta de 0). */
  readonly tipo: 'entrada' | 'ajuste';
  readonly cantidad: number;
  readonly motivo: string;
  readonly caducaEn: string | null;
}

export interface PosApi {
  readonly ventas: {
    crear(input: VentaInput): Promise<Resultado<VentaCreada>>;
  };
  readonly departamentos: {
    listar(): Promise<Resultado<readonly Departamento[]>>;
    crear(datos: { readonly nombre: string }): Promise<Resultado<Departamento>>;
  };
  readonly productos: {
    listar(filtro: FiltroProductos): Promise<Resultado<readonly Producto[]>>;
    obtener(id: number): Promise<Resultado<Producto>>;
    crear(input: NuevoProductoInput): Promise<Resultado<Producto>>;
    actualizar(id: number, datos: ProductoDatos): Promise<Resultado<Producto>>;
    cambiarActivo(id: number, activo: boolean): Promise<Resultado<Producto>>;
  };
  readonly inventario: {
    movimientos(productoId: number): Promise<Resultado<readonly MovimientoInventario[]>>;
    registrar(input: RegistrarMovimientoInput): Promise<Resultado<Producto>>;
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
