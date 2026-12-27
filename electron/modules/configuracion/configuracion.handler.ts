import { ipcMain } from 'electron';
import { z } from 'zod';
import { IPC } from '../../../shared/types/ipc-channels';
import { LONGITUD_PIN, pinValido, usuarioValido } from '../../../shared/reglas/credenciales';
import type { DatosTienda } from '../../../shared/types/pos-api';
import { AplicacionError } from '../comun/errores';
import { comoResultado, validar } from '../comun/resultado';
import type { UnidadDeTrabajo } from '../comun/puertos';
import type { SesionStore } from '../sesion/application/puertos';
import type { CredencialHasher, UsuariosRepository } from '../usuarios/application/puertos';
import { crearCrearInstalacion } from './application/crear-instalacion';
import { crearEstadoInstalacion } from './application/estado-instalacion';
import { crearTienda } from './application/tienda';
import type { ConfiguracionRepository } from './application/puertos';

export interface ConfiguracionHandlerDependencias {
  readonly usuarios: UsuariosRepository;
  readonly configuracion: ConfiguracionRepository;
  readonly hasher: CredencialHasher;
  readonly sesion: SesionStore;
  readonly unidad: UnidadDeTrabajo;
}

const textoTienda = (max: number, etiqueta: string) =>
  z.string().trim().min(1, `Escribe ${etiqueta}.`).max(max);

const tiendaSchema = z.object({
  nombre: textoTienda(120, 'el nombre de la tienda'),
  direccion: textoTienda(200, 'la dirección'),
  telefono: textoTienda(40, 'el teléfono'),
  mensajeTicket: textoTienda(120, 'el mensaje del ticket'),
});

const instalacionSchema = z.object({
  tienda: tiendaSchema,
  administrador: z.object({
    nombre: textoTienda(120, 'el nombre completo'),
    usuario: z.string().refine(usuarioValido, 'El usuario usa de 3 a 30 letras minúsculas, números, punto, guion o guion bajo.'),
    credencial: z.string().refine(pinValido, `El PIN debe tener ${LONGITUD_PIN} dígitos.`),
  }),
});

/** Canales de configuración inicial y datos de la tienda. */
export function registrarConfiguracionHandlers(dependencias: ConfiguracionHandlerDependencias): void {
  const { usuarios, configuracion, hasher, sesion, unidad } = dependencias;
  const estado = crearEstadoInstalacion(usuarios);
  const crear = crearCrearInstalacion({ usuarios, configuracion, hasher, sesion, unidad });
  const tienda = crearTienda({ configuracion, sesion });

  ipcMain.handle(IPC.instalacionEstado, () => comoResultado(() => estado.ejecutar()));

  ipcMain.handle(IPC.instalacionCrear, (_evento, entrada: unknown) =>
    comoResultado(() => crear.ejecutar(validar(instalacionSchema, entrada))),
  );

  ipcMain.handle(IPC.tiendaObtener, () =>
    comoResultado((): DatosTienda => {
      const datos = tienda.obtener();
      if (!datos) throw new AplicacionError('REGLA_NEGOCIO', 'La tienda no está configurada.');
      return datos;
    }),
  );

  ipcMain.handle(IPC.tiendaGuardar, (_evento, entrada: unknown) =>
    comoResultado(() => tienda.guardar(validar(tiendaSchema, entrada))),
  );
}
