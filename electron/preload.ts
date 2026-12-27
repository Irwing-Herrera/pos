import { contextBridge, ipcRenderer } from 'electron';
import { IPC } from '../shared/types/ipc-channels';
import type {
  CrearInstalacionInput,
  DatosTienda,
  EstadoInstalacion,
  IniciarSesionInput,
  PosApi,
  Resultado,
  UsuarioResumen,
  UsuarioSesion,
  VentaCreada,
  VentaInput,
} from '../shared/types/pos-api';

/** Superficie mínima expuesta a Angular como `window.pos`. Sin acceso a Node. */
const api: PosApi = {
  ventas: {
    crear: (input: VentaInput) =>
      ipcRenderer.invoke(IPC.ventasCrear, input) as Promise<Resultado<VentaCreada>>,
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
};

contextBridge.exposeInMainWorld('pos', api);
