import type { DatosTienda } from '../../../../shared/types/pos-api';
import { exigirAdministrador } from '../../comun/permisos';
import type { SesionStore } from '../../sesion/application/puertos';
import type { ConfiguracionRepository } from './puertos';

export interface TiendaDependencias {
  readonly configuracion: ConfiguracionRepository;
  readonly sesion: SesionStore;
}

/** Datos de la tienda: cualquiera que tenga sesión puede leerlos (salen en el ticket); solo el administrador los cambia. */
export function crearTienda(dependencias: TiendaDependencias) {
  const { configuracion, sesion } = dependencias;

  return {
    obtener(): DatosTienda | undefined {
      return configuracion.leerTienda();
    },
    guardar(datos: DatosTienda): DatosTienda {
      exigirAdministrador(sesion);
      configuracion.guardarTienda(datos);
      return datos;
    },
  };
}
