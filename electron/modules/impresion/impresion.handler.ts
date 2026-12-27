import { ipcMain } from 'electron';
import { z } from 'zod';
import { IPC } from '../../../shared/types/ipc-channels';
import { TIPOS_IMPRESORA } from '../../../shared/reglas/impresora';
import { comoResultado, validar } from '../comun/resultado';
import type { ConfiguracionRepository } from '../configuracion/application/puertos';
import type { SesionStore } from '../sesion/application/puertos';
import type { EnviarImpresora } from '../../hardware/impresora';
import { crearConfigurarImpresora } from './application/configurar-impresora';

export interface ImpresionHandlerDependencias {
  readonly configuracion: ConfiguracionRepository;
  readonly enviar: EnviarImpresora;
  readonly sesion: SesionStore;
}

const configuracionSchema = z.object({
  tipo: z.enum(TIPOS_IMPRESORA),
  destino: z.string().trim().max(200),
  anchoMm: z.union([z.literal(58), z.literal(80)]),
  cajonHabilitado: z.boolean(),
});

/** Canales de impresora y cajón (CFG-02). La reimpresión de tickets va en el canal de ventas. */
export function registrarImpresionHandlers(dependencias: ImpresionHandlerDependencias): void {
  const impresora = crearConfigurarImpresora(dependencias);

  ipcMain.handle(IPC.impresoraObtener, () => comoResultado(() => impresora.obtener()));
  ipcMain.handle(IPC.impresoraGuardar, (_evento, entrada: unknown) =>
    comoResultado(() => impresora.guardar(validar(configuracionSchema, entrada))),
  );
  ipcMain.handle(IPC.impresoraProbar, () => comoResultado(() => impresora.probar()));
}
