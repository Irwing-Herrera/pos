import { Service, inject } from '@angular/core';
import type {
  ConfiguracionImpresora,
  DatosTienda,
  EstadoImpresion,
  Resultado,
} from '../../../../shared/types/pos-api';
import { PosApiService } from '../pos-api/pos-api.service';

/** Datos de la tienda (CFG-01) y configuración de impresora y cajón (CFG-02). */
@Service()
export class ConfiguracionService {
  private readonly pos = inject(PosApiService);

  tienda(): Promise<Resultado<DatosTienda>> {
    return this.pos.api.tienda.obtener();
  }

  guardarTienda(datos: DatosTienda): Promise<Resultado<DatosTienda>> {
    return this.pos.api.tienda.guardar(datos);
  }

  impresora(): Promise<Resultado<ConfiguracionImpresora>> {
    return this.pos.api.impresora.obtener();
  }

  guardarImpresora(datos: ConfiguracionImpresora): Promise<Resultado<ConfiguracionImpresora>> {
    return this.pos.api.impresora.guardar(datos);
  }

  probarImpresora(): Promise<Resultado<EstadoImpresion>> {
    return this.pos.api.impresora.probar();
  }
}
