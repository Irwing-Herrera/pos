import { Service, inject } from '@angular/core';
import type {
  CrearInstalacionInput,
  EstadoInstalacion,
  Resultado,
  UsuarioSesion,
} from '../../../../shared/types/pos-api';
import { PosApiService } from '../pos-api/pos-api.service';

/** Configuración inicial: consultar si ya existe y crear el primer administrador con los datos de la tienda. */
@Service()
export class InstalacionService {
  private readonly pos = inject(PosApiService);

  estado(): Promise<Resultado<EstadoInstalacion>> {
    return this.pos.api.instalacion.estado();
  }

  crear(entrada: CrearInstalacionInput): Promise<Resultado<UsuarioSesion>> {
    return this.pos.api.instalacion.crear(entrada);
  }
}
