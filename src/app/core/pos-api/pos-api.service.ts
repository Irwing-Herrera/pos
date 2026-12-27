import { Service } from '@angular/core';
import type { PosApi } from '../../../../shared/types/pos-api';

/**
 * Único punto de acceso a `window.pos` (expuesto por electron/preload.ts).
 * La UI nunca debe usar `window.pos` directamente.
 */
@Service()
export class PosApiService {
  get api(): PosApi {
    const api: PosApi | undefined = window.pos;
    if (!api) {
      throw new Error('window.pos no está disponible: ejecute la aplicación dentro de Electron.');
    }
    return api;
  }
}
