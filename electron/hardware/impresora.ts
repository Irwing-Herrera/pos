import type { ConfiguracionImpresora } from '../../shared/types/pos-api';

/** Puerto de salida a la impresora. La implementación real está en transporte.ts. */
export type EnviarImpresora = (
  configuracion: ConfiguracionImpresora,
  bytes: Buffer,
) => Promise<void>;
