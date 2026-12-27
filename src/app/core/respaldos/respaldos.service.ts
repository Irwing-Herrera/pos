import { Service, inject } from '@angular/core';
import type {
  EstadoRespaldos,
  RegistroRespaldo,
  Resultado,
  RestaurarRespaldoInput,
} from '../../../../shared/types/pos-api';
import { PosApiService } from '../pos-api/pos-api.service';

/** Respaldos y restauración (CFG-03 a CFG-05). Solo el administrador los usa. */
@Service()
export class RespaldosService {
  private readonly pos = inject(PosApiService);

  estado(): Promise<Resultado<EstadoRespaldos>> {
    return this.pos.api.respaldos.estado();
  }

  configurarCarpeta(carpeta: string): Promise<Resultado<EstadoRespaldos>> {
    return this.pos.api.respaldos.configurarCarpeta(carpeta);
  }

  crear(): Promise<Resultado<RegistroRespaldo>> {
    return this.pos.api.respaldos.crear();
  }

  restaurar(entrada: RestaurarRespaldoInput): Promise<Resultado<{ readonly reiniciando: true }>> {
    return this.pos.api.respaldos.restaurar(entrada);
  }
}
