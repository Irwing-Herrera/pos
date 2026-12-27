import { contextBridge, ipcRenderer } from 'electron';
import { IPC } from '../shared/types/ipc-channels';
import type {
  EstadoRespaldos,
  RegistroRespaldo,
  RestaurarRespaldoInput,
  ReporteVentas,
  CancelarVentaInput,
  ConfiguracionImpresora,
  EstadoImpresion,
  FiltroVentas,
  VentaDetalle,
  VentaResumen,
  CierreCorteInput,
  CorteCerrado,
  CortePrevio,
  CorteResumen,
  NuevoMovimientoCajaInput,
  MovimientoCaja,
  Turno,
  CrearInstalacionInput,
  Departamento,
  DatosTienda,
  EstadoInstalacion,
  FiltroProductos,
  IniciarSesionInput,
  MovimientoInventario,
  NuevoProductoInput,
  PosApi,
  Producto,
  ProductoDatos,
  RegistrarMovimientoInput,
  Resultado,
  UsuarioResumen,
  UsuarioSesion,
  VentaCreada,
  VentaInput,
} from '../shared/types/pos-api';

/** Superficie mínima expuesta a Angular como `window.pos`. Sin acceso a Node. */
const api: PosApi = {
  caja: {
    turnoActual: () => ipcRenderer.invoke(IPC.cajaTurnoActual) as Promise<Resultado<Turno | null>>,
    abrir: (fondoCentavos: number) =>
      ipcRenderer.invoke(IPC.cajaAbrir, fondoCentavos) as Promise<Resultado<Turno>>,
    movimientos: () =>
      ipcRenderer.invoke(IPC.cajaMovimientos) as Promise<Resultado<readonly MovimientoCaja[]>>,
    registrarMovimiento: (input: NuevoMovimientoCajaInput) =>
      ipcRenderer.invoke(IPC.cajaRegistrarMovimiento, input) as Promise<Resultado<MovimientoCaja>>,
    corte: () => ipcRenderer.invoke(IPC.cajaCorte) as Promise<Resultado<CortePrevio>>,
    cerrarCorte: (input: CierreCorteInput) =>
      ipcRenderer.invoke(IPC.cajaCerrarCorte, input) as Promise<Resultado<CorteCerrado>>,
    cortes: (fecha: string) =>
      ipcRenderer.invoke(IPC.cajaCortes, fecha) as Promise<Resultado<readonly CorteResumen[]>>,
  },
  ventas: {
    crear: (input: VentaInput) =>
      ipcRenderer.invoke(IPC.ventasCrear, input) as Promise<Resultado<VentaCreada>>,
    listar: (filtro: FiltroVentas) =>
      ipcRenderer.invoke(IPC.ventasListar, filtro) as Promise<Resultado<readonly VentaResumen[]>>,
    obtener: (id: number) =>
      ipcRenderer.invoke(IPC.ventasObtener, id) as Promise<Resultado<VentaDetalle>>,
    cancelar: (input: CancelarVentaInput) =>
      ipcRenderer.invoke(IPC.ventasCancelar, input) as Promise<Resultado<VentaResumen>>,
    imprimir: (id: number) =>
      ipcRenderer.invoke(IPC.ventasImprimir, id) as Promise<Resultado<EstadoImpresion>>,
  },
  respaldos: {
    estado: () => ipcRenderer.invoke(IPC.respaldosEstado) as Promise<Resultado<EstadoRespaldos>>,
    configurarCarpeta: (carpeta: string) =>
      ipcRenderer.invoke(IPC.respaldosConfigurarCarpeta, { carpeta }) as Promise<Resultado<EstadoRespaldos>>,
    crear: () => ipcRenderer.invoke(IPC.respaldosCrear) as Promise<Resultado<RegistroRespaldo>>,
    restaurar: (input: RestaurarRespaldoInput) =>
      ipcRenderer.invoke(IPC.respaldosRestaurar, input) as Promise<Resultado<{ readonly reiniciando: true }>>,
  },
  reportes: {
    ventas: (desde: string, hasta: string) =>
      ipcRenderer.invoke(IPC.reportesVentas, { desde, hasta }) as Promise<Resultado<ReporteVentas>>,
  },
  impresora: {
    obtener: () =>
      ipcRenderer.invoke(IPC.impresoraObtener) as Promise<Resultado<ConfiguracionImpresora>>,
    guardar: (datos: ConfiguracionImpresora) =>
      ipcRenderer.invoke(IPC.impresoraGuardar, datos) as Promise<Resultado<ConfiguracionImpresora>>,
    probar: () =>
      ipcRenderer.invoke(IPC.impresoraProbar) as Promise<Resultado<EstadoImpresion>>,
  },
  instalacion: {
    estado: () => ipcRenderer.invoke(IPC.instalacionEstado) as Promise<Resultado<EstadoInstalacion>>,
    crear: (input: CrearInstalacionInput) =>
      ipcRenderer.invoke(IPC.instalacionCrear, input) as Promise<Resultado<UsuarioSesion>>,
  },
  sesion: {
    usuariosActivos: () =>
      ipcRenderer.invoke(IPC.sesionUsuariosActivos) as Promise<Resultado<readonly UsuarioResumen[]>>,
    iniciar: (input: IniciarSesionInput) =>
      ipcRenderer.invoke(IPC.sesionIniciar, input) as Promise<Resultado<UsuarioSesion>>,
    actual: () => ipcRenderer.invoke(IPC.sesionActual) as Promise<Resultado<UsuarioSesion | null>>,
    cerrar: () => ipcRenderer.invoke(IPC.sesionCerrar) as Promise<Resultado<null>>,
  },
  tienda: {
    obtener: () => ipcRenderer.invoke(IPC.tiendaObtener) as Promise<Resultado<DatosTienda>>,
    guardar: (datos: DatosTienda) =>
      ipcRenderer.invoke(IPC.tiendaGuardar, datos) as Promise<Resultado<DatosTienda>>,
  },
  departamentos: {
    listar: () =>
      ipcRenderer.invoke(IPC.departamentosListar) as Promise<Resultado<readonly Departamento[]>>,
    crear: (datos: { readonly nombre: string }) =>
      ipcRenderer.invoke(IPC.departamentosCrear, datos) as Promise<Resultado<Departamento>>,
  },
  productos: {
    listar: (filtro: FiltroProductos) =>
      ipcRenderer.invoke(IPC.productosListar, filtro) as Promise<Resultado<readonly Producto[]>>,
    obtener: (id: number) =>
      ipcRenderer.invoke(IPC.productosObtener, id) as Promise<Resultado<Producto>>,
    crear: (input: NuevoProductoInput) =>
      ipcRenderer.invoke(IPC.productosCrear, input) as Promise<Resultado<Producto>>,
    actualizar: (id: number, datos: ProductoDatos) =>
      ipcRenderer.invoke(IPC.productosActualizar, { id, datos }) as Promise<Resultado<Producto>>,
    cambiarActivo: (id: number, activo: boolean) =>
      ipcRenderer.invoke(IPC.productosCambiarActivo, { id, activo }) as Promise<Resultado<Producto>>,
  },
  inventario: {
    movimientos: (productoId: number) =>
      ipcRenderer.invoke(IPC.inventarioMovimientos, productoId) as Promise<
        Resultado<readonly MovimientoInventario[]>
      >,
    registrar: (input: RegistrarMovimientoInput) =>
      ipcRenderer.invoke(IPC.inventarioRegistrar, input) as Promise<Resultado<Producto>>,
  },
};

contextBridge.exposeInMainWorld('pos', api);
