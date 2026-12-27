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
export type Resultado<T> =
  { readonly ok: true; readonly data: T } | { readonly ok: false; readonly error: ErrorApi };

/** Una línea de venta a granel: cantidad en gramos o mililitros, o importe en centavos. Exactamente uno de los dos. */
export interface LineaVentaInput {
  readonly productoId: number;
  readonly cantidad: number | null;
  readonly importeCentavos: number | null;
}

export interface VentaInput {
  readonly lineas: readonly LineaVentaInput[];
  readonly recibidoCentavos: number;
}

export interface VentaCreada {
  readonly id: number;
  readonly folio: number;
  readonly totalCentavos: number;
  readonly recibidoCentavos: number;
  readonly cambioCentavos: number;
  /** La venta ya está guardada; este estado solo dice cómo salió la impresión (RNF-08). */
  readonly impresion: EstadoImpresion;
}

/** impresa: ticket enviado. sin_impresora: no hay impresora configurada. fallida: se puede reimprimir. */
export interface EstadoImpresion {
  readonly estado: 'impresa' | 'sin_impresora' | 'fallida';
  readonly mensaje: string | null;
}

export type TipoImpresora = 'ninguna' | 'red' | 'archivo';

export interface ConfiguracionImpresora {
  readonly tipo: TipoImpresora;
  /** Red: host o host:puerto (puerto 9100 por defecto). Archivo: ruta del dispositivo o de la impresora compartida. */
  readonly destino: string;
  readonly anchoMm: 58 | 80;
  readonly cajonHabilitado: boolean;
}

export type EstadoVenta = 'abierta' | 'cancelada';

export interface VentaResumen {
  readonly id: number;
  readonly folio: number;
  readonly creadoEn: string;
  readonly usuarioNombre: string;
  readonly totalCentavos: number;
  readonly estado: EstadoVenta;
  /** true si la venta es del turno abierto y está abierta: solo así se puede cancelar (VEN-06). */
  readonly cancelable: boolean;
  readonly motivoCancelacion: string | null;
}

export interface VentaLinea {
  readonly nombre: string;
  readonly unidad: UnidadMedida;
  readonly cantidad: number;
  /** Precio por kilo o litro al momento de la venta. */
  readonly precioBaseCentavos: number;
  readonly importeCentavos: number;
}

export interface VentaDetalle extends VentaResumen {
  readonly recibidoCentavos: number;
  readonly cambioCentavos: number;
  readonly lineas: readonly VentaLinea[];
}

/** Reporte de ventas de un periodo (REP-01, REP-02). Las cancelaciones no suman al importe. */
export interface ReporteVentas {
  readonly desde: string;
  readonly hasta: string;
  readonly resumen: {
    readonly ventas: number;
    readonly importeCentavos: number;
    readonly ticketPromedioCentavos: number;
    readonly canceladas: number;
    readonly canceladasCentavos: number;
  };
  readonly porDia: readonly {
    readonly fecha: string;
    readonly ventas: number;
    readonly importeCentavos: number;
  }[];
  readonly porCajero: readonly {
    readonly usuarioNombre: string;
    readonly ventas: number;
    readonly importeCentavos: number;
  }[];
  readonly porProducto: readonly {
    readonly nombre: string;
    readonly unidad: UnidadMedida;
    readonly cantidad: number;
    readonly importeCentavos: number;
  }[];
  readonly porMetodoPago: readonly {
    readonly metodo: 'efectivo';
    readonly ventas: number;
    readonly importeCentavos: number;
  }[];
}

export type OrigenRespaldo = 'automatico' | 'manual' | 'previo_restauracion' | 'restauracion';

export interface RegistroRespaldo {
  readonly id: number;
  readonly creadoEn: string;
  readonly origen: OrigenRespaldo;
  readonly resultado: 'ok' | 'fallido';
  readonly archivo: string;
  readonly mensaje: string;
}

export type AlertaRespaldo = 'sin_respaldos' | 'ultimo_fallido' | 'antiguo';

export interface EstadoRespaldos {
  /** Carpeta configurada; vacía si aún no se configura. */
  readonly carpeta: string;
  /** La carpeta de respaldos está en el mismo disco que la base de datos (CFG-03 pide otro disco). */
  readonly mismoDisco: boolean;
  readonly ultimoExitoEn: string | null;
  readonly alerta: AlertaRespaldo | null;
  /** Archivos de respaldo disponibles en la carpeta, del más reciente al más antiguo. */
  readonly archivos: readonly string[];
  readonly registros: readonly RegistroRespaldo[];
}

export interface RestaurarRespaldoInput {
  readonly archivo: string;
  readonly pinAdministrador: string;
  /** Debe escribirse exactamente como RESTAURAR. */
  readonly confirmacion: string;
}

export interface FiltroVentas {
  readonly folio?: number;
  /** Fecha AAAA-MM-DD (hora local). */
  readonly fecha?: string;
}

export interface CancelarVentaInput {
  readonly id: number;
  readonly motivo: string;
  /** PIN de administrador. Obligatorio para un cajero (VEN-06, USU-03). */
  readonly pinAdministrador: string | null;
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
  /** Precio por kilo o litro (1000 g o ml), en centavos. */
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

/** Turno de caja abierto (CAJ-01). Solo hay uno abierto a la vez. */
export interface Turno {
  readonly id: number;
  readonly usuarioId: number;
  readonly usuarioNombre: string;
  readonly abiertoEn: string;
  readonly fondoCentavos: number;
}

export interface MovimientoCaja {
  readonly id: number;
  readonly turnoId: number;
  readonly tipo: 'entrada' | 'retiro';
  readonly importeCentavos: number;
  readonly motivo: string;
  readonly usuarioNombre: string;
  readonly autorizadoPorNombre: string | null;
  readonly creadoEn: string;
}

export interface NuevoMovimientoCajaInput {
  readonly tipo: 'entrada' | 'retiro';
  readonly importeCentavos: number;
  readonly motivo: string;
  /** PIN de un administrador. Obligatorio para retiros de un cajero (USU-03). */
  readonly pinAdministrador: string | null;
}

/** Corte antes de cerrar: cuánto debe haber en caja. */
export interface CortePrevio {
  readonly turno: Turno;
  readonly ventasCentavos: number;
  readonly entradasCentavos: number;
  readonly retirosCentavos: number;
  readonly devolucionesCentavos: number;
  readonly esperadoCentavos: number;
}

export interface CierreCorteInput {
  readonly contadoCentavos: number;
  /** PIN de administrador. Obligatorio para un cajero cuando la diferencia supera la tolerancia. */
  readonly pinAdministrador: string | null;
}

export interface CorteCerrado {
  readonly turnoId: number;
  readonly esperadoCentavos: number;
  readonly contadoCentavos: number;
  readonly diferenciaCentavos: number;
  readonly autorizadoPorNombre: string | null;
}

/** Corte ya cerrado, para el historial del día. */
export interface CorteResumen {
  readonly turnoId: number;
  readonly usuarioNombre: string;
  readonly abiertoEn: string;
  readonly cerradoEn: string;
  readonly cerradoPorNombre: string;
  readonly fondoCentavos: number;
  readonly ventasCentavos: number;
  readonly entradasCentavos: number;
  readonly retirosCentavos: number;
  readonly devolucionesCentavos: number;
  readonly esperadoCentavos: number;
  readonly contadoCentavos: number;
  readonly diferenciaCentavos: number;
  readonly autorizadoPorNombre: string | null;
}

export interface PosApi {
  readonly ventas: {
    crear(input: VentaInput): Promise<Resultado<VentaCreada>>;
    listar(filtro: FiltroVentas): Promise<Resultado<readonly VentaResumen[]>>;
    obtener(id: number): Promise<Resultado<VentaDetalle>>;
    cancelar(input: CancelarVentaInput): Promise<Resultado<VentaResumen>>;
    /** Reimprime el ticket de una venta (EQU-04). Cajero: solo las suyas. */
    imprimir(id: number): Promise<Resultado<EstadoImpresion>>;
  };
  readonly impresora: {
    obtener(): Promise<Resultado<ConfiguracionImpresora>>;
    guardar(datos: ConfiguracionImpresora): Promise<Resultado<ConfiguracionImpresora>>;
    /** Envía un ticket de prueba y, si está habilitado, pulsa el cajón. */
    probar(): Promise<Resultado<EstadoImpresion>>;
  };
  readonly respaldos: {
    estado(): Promise<Resultado<EstadoRespaldos>>;
    configurarCarpeta(carpeta: string): Promise<Resultado<EstadoRespaldos>>;
    crear(): Promise<Resultado<RegistroRespaldo>>;
    /** Restaura la base desde un respaldo y reinicia la aplicación. Solo administrador. */
    restaurar(input: RestaurarRespaldoInput): Promise<Resultado<{ readonly reiniciando: true }>>;
  };
  readonly reportes: {
    /** Ventas de un periodo AAAA-MM-DD (incluido). Solo administrador. */
    ventas(desde: string, hasta: string): Promise<Resultado<ReporteVentas>>;
  };
  readonly caja: {
    turnoActual(): Promise<Resultado<Turno | null>>;
    abrir(fondoCentavos: number): Promise<Resultado<Turno>>;
    movimientos(): Promise<Resultado<readonly MovimientoCaja[]>>;
    registrarMovimiento(input: NuevoMovimientoCajaInput): Promise<Resultado<MovimientoCaja>>;
    corte(): Promise<Resultado<CortePrevio>>;
    cerrarCorte(input: CierreCorteInput): Promise<Resultado<CorteCerrado>>;
    /** Cortes cerrados de una fecha AAAA-MM-DD. El administrador ve todos; el cajero, solo los suyos. */
    cortes(fecha: string): Promise<Resultado<readonly CorteResumen[]>>;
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
