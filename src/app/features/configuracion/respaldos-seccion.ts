import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { CONFIRMACION_RESTAURAR, RE_NOMBRE_RESPALDO } from '../../../../shared/reglas/respaldos';
import { LONGITUD_PIN } from '../../../../shared/reglas/credenciales';
import type {
  EstadoRespaldos,
  OrigenRespaldo,
  RegistroRespaldo,
} from '../../../../shared/types/pos-api';
import { RespaldosService } from '../../core/respaldos/respaldos.service';
import { TEXTO_ALERTA_RESPALDO } from '../../shared/ui/aviso-respaldo';
import { formatoFecha } from '../../shared/formato';

const ORIGEN: Readonly<Record<OrigenRespaldo, string>> = {
  automatico: 'Automático',
  manual: 'Manual',
  previo_restauracion: 'Seguridad antes de restaurar',
  restauracion: 'Restauración',
};

/** Respaldos y restauración de la base (CFG-03, CFG-04, CFG-05). Solo administrador. */
@Component({
  selector: 'app-respaldos-seccion',
  imports: [ReactiveFormsModule],
  template: `
    <section
      aria-labelledby="titulo-respaldos"
      class="flex flex-col gap-4 rounded-tarjeta bg-superficie p-6 shadow-[0_1px_3px_rgba(31,32,36,0.07)]"
    >
      <h2 id="titulo-respaldos" class="m-0 text-xl font-bold">Respaldos de la base de datos</h2>

      @if (error(); as mensaje) {
        <p role="alert" class="m-0 rounded-control bg-marca-suave p-3 text-marca-oscura">
          {{ mensaje }}
        </p>
      }
      @if (aviso(); as texto) {
        <p role="status" class="m-0 rounded-control bg-exito-suave p-3 text-exito">{{ texto }}</p>
      }

      @if (estado(); as e) {
        @if (e.alerta; as alerta) {
          <p
            role="status"
            class="m-0 rounded-control bg-marca-suave p-3 font-semibold text-marca-oscura"
          >
            {{ textoAlerta[alerta] }}
          </p>
        }
        @if (e.mismoDisco) {
          <p role="status" class="m-0 rounded-control bg-aviso-suave p-3 text-aviso">
            La carpeta está en el mismo disco que la base de datos. Usa un disco distinto, como una
            USB o una carpeta de red, para proteger los respaldos de una falla del disco.
          </p>
        }
        <p class="m-0 text-texto-suave">
          Último respaldo exitoso:
          {{ e.ultimoExitoEn ? formatoFecha(e.ultimoExitoEn) : 'ninguno' }}.
        </p>
      }

      <form
        [formGroup]="formCarpeta"
        (ngSubmit)="guardarCarpeta()"
        class="flex flex-col gap-3"
        novalidate
      >
        <div class="flex flex-col gap-1.5">
          <label for="respaldos-carpeta" class="font-semibold"
            >Carpeta de respaldos (ruta completa)</label
          >
          <input
            id="respaldos-carpeta"
            formControlName="carpeta"
            class="h-11 rounded-control border border-borde-fuerte px-3 font-mono"
            autocomplete="off"
          />
        </div>
        <div class="flex flex-wrap justify-between gap-3">
          <button
            type="button"
            (click)="respaldarAhora()"
            [disabled]="ocupado() || !tieneCarpeta()"
            class="h-12 rounded-control border border-borde-fuerte px-5 font-semibold"
          >
            Respaldar ahora
          </button>
          <button
            type="submit"
            [disabled]="ocupado()"
            class="h-12 rounded-control bg-marca px-6 font-bold text-white"
          >
            Guardar carpeta
          </button>
        </div>
      </form>

      <div class="overflow-x-auto">
        <table class="w-full border-collapse text-left">
          <caption class="p-2 text-left font-bold">
            Bitácora de respaldos
          </caption>
          <thead class="bg-fondo text-sm text-texto-suave">
            <tr>
              <th scope="col" class="p-2 font-semibold">Fecha</th>
              <th scope="col" class="p-2 font-semibold">Tipo</th>
              <th scope="col" class="p-2 font-semibold">Resultado</th>
              <th scope="col" class="p-2 font-semibold">Detalle</th>
            </tr>
          </thead>
          <tbody>
            @for (registro of estado()?.registros ?? []; track registro.id) {
              <tr class="border-t border-borde">
                <td class="p-2 text-sm">{{ formatoFecha(registro.creadoEn) }}</td>
                <td class="p-2 text-sm">{{ etiquetaOrigen(registro) }}</td>
                <td class="p-2 text-sm">
                  {{ registro.resultado === 'ok' ? 'Correcto' : 'Falló' }}
                </td>
                <td class="p-2 text-sm">{{ registro.archivo || registro.mensaje }}</td>
              </tr>
            } @empty {
              <tr>
                <td colspan="4" class="p-4 text-center text-texto-suave">
                  Todavía no hay registros.
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      <form
        [formGroup]="formRestaurar"
        (ngSubmit)="restaurar()"
        class="flex flex-col gap-4 rounded-control border border-marca p-4"
        novalidate
      >
        <h3 class="m-0 text-lg font-bold">Restaurar desde un respaldo</h3>
        <p class="m-0 text-texto-suave">
          Se reemplazan todos los datos actuales por los del respaldo elegido. Antes se guarda un
          respaldo de seguridad. La aplicación se reiniciará.
        </p>

        <div class="flex flex-col gap-1.5">
          <label for="restaurar-archivo" class="font-semibold">Respaldo</label>
          <select
            id="restaurar-archivo"
            formControlName="archivo"
            class="h-11 rounded-control border border-borde-fuerte bg-superficie px-3"
          >
            <option value="">Elige un respaldo</option>
            @for (archivo of estado()?.archivos ?? []; track archivo) {
              <option [value]="archivo">{{ archivo }}</option>
            }
          </select>
        </div>

        <div class="flex flex-col gap-1.5">
          <label for="restaurar-pin" class="font-semibold"
            >PIN de administrador ({{ longitudPin }} dígitos)</label
          >
          <input
            id="restaurar-pin"
            formControlName="pin"
            type="password"
            inputmode="numeric"
            maxlength="{{ longitudPin }}"
            autocomplete="off"
            class="h-11 w-48 rounded-control border border-borde-fuerte px-3"
          />
        </div>

        <div class="flex flex-col gap-1.5">
          <label for="restaurar-confirmacion" class="font-semibold"
            >Escribe {{ confirmacion }} para confirmar</label
          >
          <input
            id="restaurar-confirmacion"
            formControlName="confirmacion"
            autocomplete="off"
            class="h-11 w-64 rounded-control border border-borde-fuerte px-3 font-mono"
          />
        </div>

        <div class="flex justify-end">
          <button
            type="submit"
            [disabled]="ocupado() || !puedeRestaurar()"
            class="h-12 rounded-control bg-marca px-6 font-bold text-white"
          >
            Restaurar y reiniciar
          </button>
        </div>
      </form>
    </section>
  `,
})
export class RespaldosSeccion {
  private readonly servicio = inject(RespaldosService);

  protected readonly confirmacion = CONFIRMACION_RESTAURAR;
  protected readonly longitudPin = LONGITUD_PIN;
  protected readonly textoAlerta = TEXTO_ALERTA_RESPALDO;
  protected readonly formatoFecha = formatoFecha;

  protected readonly estado = signal<EstadoRespaldos | null>(null);
  protected readonly ocupado = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly aviso = signal<string | null>(null);

  protected readonly formCarpeta = new FormGroup({
    carpeta: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(500)] }),
  });

  protected readonly formRestaurar = new FormGroup({
    archivo: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    pin: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(`^\\d{${LONGITUD_PIN}}$`)],
    }),
    confirmacion: new FormControl('', { nonNullable: true }),
  });

  protected readonly tieneCarpeta = computed(() => (this.estado()?.carpeta ?? '') !== '');
  protected readonly puedeRestaurar = computed(
    () =>
      this.formRestaurar.valid &&
      this.formRestaurar.controls.confirmacion.value === CONFIRMACION_RESTAURAR &&
      RE_NOMBRE_RESPALDO.test(this.formRestaurar.controls.archivo.value),
  );

  constructor() {
    void this.cargar();
  }

  protected etiquetaOrigen(registro: RegistroRespaldo): string {
    return ORIGEN[registro.origen];
  }

  protected async guardarCarpeta(): Promise<void> {
    this.ejecutar(async () => {
      const resultado = await this.servicio.configurarCarpeta(
        this.formCarpeta.getRawValue().carpeta.trim(),
      );
      if (resultado.ok) {
        this.estado.set(resultado.data);
        this.aviso.set('Carpeta guardada.');
      }
      return resultado;
    });
  }

  protected async respaldarAhora(): Promise<void> {
    this.ejecutar(async () => {
      const resultado = await this.servicio.crear();
      if (resultado.ok) this.aviso.set('Respaldo creado.');
      await this.cargar();
      return resultado;
    });
  }

  protected async restaurar(): Promise<void> {
    if (!this.puedeRestaurar()) return;
    const valor = this.formRestaurar.getRawValue();
    this.ejecutar(async () => {
      const resultado = await this.servicio.restaurar({
        archivo: valor.archivo,
        pinAdministrador: valor.pin,
        confirmacion: valor.confirmacion,
      });
      if (resultado.ok) this.aviso.set('Restauración iniciada. La aplicación se reiniciará.');
      return resultado;
    });
  }

  private async cargar(): Promise<void> {
    const resultado = await this.servicio.estado();
    if (resultado.ok) {
      this.estado.set(resultado.data);
      this.formCarpeta.setValue({ carpeta: resultado.data.carpeta });
    } else {
      this.error.set(resultado.error.mensaje);
    }
  }

  private async ejecutar(
    operacion: () => Promise<{ ok: boolean; error?: { mensaje: string } }>,
  ): Promise<void> {
    this.ocupado.set(true);
    this.error.set(null);
    this.aviso.set(null);
    const resultado = await operacion();
    this.ocupado.set(false);
    if (!resultado.ok)
      this.error.set(resultado.error?.mensaje ?? 'No se pudo completar la operación.');
  }
}
