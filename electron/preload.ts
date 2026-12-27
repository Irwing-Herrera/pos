import { contextBridge, ipcRenderer } from 'electron';
import { IPC } from '../shared/types/ipc-channels';
import type { PosApi, Resultado, VentaCreada, VentaInput } from '../shared/types/pos-api';

/** Superficie mínima expuesta a Angular como `window.pos`. Sin acceso a Node. */
const api: PosApi = {
  ventas: {
    crear: (input: VentaInput) =>
      ipcRenderer.invoke(IPC.ventasCrear, input) as Promise<Resultado<VentaCreada>>,
  },
};

contextBridge.exposeInMainWorld('pos', api);
