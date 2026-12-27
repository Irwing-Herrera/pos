import type { DatosTienda } from '../../../../shared/types/pos-api';

export interface ConfiguracionRepository {
  leerTienda(): DatosTienda | undefined;
  guardarTienda(datos: DatosTienda): void;
}
