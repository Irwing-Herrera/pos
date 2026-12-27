import { ipcMain } from 'electron';
import { z } from 'zod';
import { IPC } from '../../../shared/types/ipc-channels';
import type { UsuarioSesion } from '../../../shared/types/pos-api';
import { comoResultado, validar } from '../comun/resultado';
import { crearCerrarSesion } from './application/cerrar-sesion';
import type { SesionStore } from './application/puertos';
import { crearIniciarSesion } from './application/iniciar-sesion';
import { crearListarUsuariosActivos } from '../usuarios/application/listar-usuarios-activos';
import type { UsuariosRepository, CredencialHasher } from '../usuarios/application/puertos';

export interface SesionHandlerDependencias {
  readonly usuarios: UsuariosRepository;
  readonly hasher: CredencialHasher;
  readonly sesion: SesionStore;
}

const iniciarSchema = z.object({
  usuarioId: z.number().int().positive(),
  credencial: z.string().min(1, 'Escribe el PIN.').max(200),
});

/** Canales de sesión: lista de usuarios, iniciar, consultar y cerrar. */
export function registrarSesionHandlers(dependencias: SesionHandlerDependencias): void {
  const { usuarios, hasher, sesion } = dependencias;
  const listar = crearListarUsuariosActivos(usuarios);
  const iniciar = crearIniciarSesion({ usuarios, hasher, sesion });
  const cerrar = crearCerrarSesion(sesion);

  ipcMain.handle(IPC.sesionUsuariosActivos, () => comoResultado(() => listar.ejecutar()));

  ipcMain.handle(IPC.sesionIniciar, (_evento, entrada: unknown) =>
    comoResultado(async (): Promise<UsuarioSesion> => {
      const datos = validar(iniciarSchema, entrada);
      return iniciar.ejecutar(datos.usuarioId, datos.credencial);
    }),
  );

  ipcMain.handle(IPC.sesionActual, () => comoResultado(() => sesion.actual()));

  ipcMain.handle(IPC.sesionCerrar, () =>
    comoResultado(() => {
      cerrar.ejecutar();
      return null;
    }),
  );
}
