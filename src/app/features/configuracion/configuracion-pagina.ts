import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import type {
  DatosTienda,
  EstadoImpresion,
  Resultado,
  TipoImpresora,
} from '../../../../shared/types/pos-api';
import { ConfiguracionService } from '../../core/configuracion/configuracion.service';
import { RespaldosSeccion } from './respaldos-seccion';

/**
 * Configuración de la tienda (CFG-01) e impresora y cajón (CFG-02). Solo el administrador
 * puede guardar; el servidor lo vuelve a verificar.
 */
@Component({
  selector: 'app-configuracion-pagina',
  imports: [ReactiveFormsModule, RespaldosSeccion],
  template: `
    <section class="mx-auto flex max-w-[760px] flex-col gap-8">
      <header>
        <h1 class="text-[28px] font-bold">Configuración</h1>
      </header>

      @if (error(); as mensaje) {
        <p role="alert" class="m-0 rounded-control bg-marca-suave p-3 text-marca-oscura">
          {{ mensaje }}
        </p>
      }
      @if (aviso(); as texto) {
        <p role="status" class="m-0 rounded-control bg-exito-suave p-3 text-exito">{{ texto }}</p>
      }

      <form
        [formGroup]="formTienda"
        (ngSubmit)="guardarTienda()"
        class="flex flex-col gap-4 rounded-tarjeta bg-superficie p-6 shadow-[0_1px_3px_rgba(31,32,36,0.07)]"
        novalidate
      >
        <h2 class="m-0 text-xl font-bold">Datos de la tienda</h2>
        <p class="m-0 text-texto-suave">Estos datos salen en el ticket.</p>

        <div class="flex flex-col gap-1.5">
          <label for="tienda-nombre" class="font-semibold">Nombre</label>
          <input
            id="tienda-nombre"
            formControlName="nombre"
            class="h-11 rounded-control border border-borde-fuerte px-3"
            autocomplete="off"
          />
        </div>
        <div class="flex flex-col gap-1.5">
          <label for="tienda-direccion" class="font-semibold">Dirección</label>
          <input
            id="tienda-direccion"
            formControlName="direccion"
            class="h-11 rounded-control border border-borde-fuerte px-3"
            autocomplete="off"
          />
        </div>
        <div class="flex flex-col gap-1.5">
          <label for="tienda-telefono" class="font-semibold">Teléfono</label>
          <input
            id="tienda-telefono"
            formControlName="telefono"
            class="h-11 rounded-control border border-borde-fuerte px-3"
            autocomplete="off"
          />
        </div>
        <div class="flex flex-col gap-1.5">
          <label for="tienda-mensaje" class="font-semibold">Mensaje al pie del ticket</label>
          <input
            id="tienda-mensaje"
            formControlName="mensajeTicket"
            class="h-11 rounded-control border border-borde-fuerte px-3"
            autocomplete="off"
          />
        </div>

        <div class="flex justify-end">
          <button
            type="submit"
            [disabled]="guardando()"
            class="h-12 rounded-control bg-marca px-6 font-bold text-white"
          >
            Guardar datos de la tienda
          </button>
        </div>
      </form>

      <form
        [formGroup]="formImpresora"
        (ngSubmit)="guardarImpresora()"
        class="flex flex-col gap-4 rounded-tarjeta bg-superficie p-6 shadow-[0_1px_3px_rgba(31,32,36,0.07)]"
        novalidate
      >
        <h2 class="m-0 text-xl font-bold">Impresora y cajón</h2>

        <div class="flex flex-col gap-1.5">
          <label for="impresora-tipo" class="font-semibold">Conexión</label>
          <select
            id="impresora-tipo"
            formControlName="tipo"
            class="h-11 rounded-control border border-borde-fuerte bg-superficie px-3"
          >
            <option value="ninguna">Sin impresora</option>
            <option value="red">Red (IP de la impresora)</option>
            <option value="archivo">Dispositivo o impresora compartida (ruta)</option>
          </select>
        </div>

        @if (tipo() !== 'ninguna') {
          <div class="flex flex-col gap-1.5">
            <label for="impresora-destino" class="font-semibold">
              @if (tipo() === 'red') {
                Dirección IP (puerto 9100 si no escribes otro)
              } @else {
                Ruta del dispositivo o impresora compartida
              }
            </label>
            <input
              id="impresora-destino"
              formControlName="destino"
              class="h-11 rounded-control border border-borde-fuerte px-3 font-mono"
              autocomplete="off"
            />
          </div>
        }

        <fieldset class="flex flex-wrap gap-5 border-0 p-0">
          <legend class="mb-2 font-semibold">Ancho del papel</legend>
          <label class="flex h-11 items-center gap-2">
            <input type="radio" formControlName="anchoMm" [value]="58" class="size-5" />
            <span>58 mm</span>
          </label>
          <label class="flex h-11 items-center gap-2">
            <input type="radio" formControlName="anchoMm" [value]="80" class="size-5" />
            <span>80 mm</span>
          </label>
        </fieldset>

        <label class="flex h-11 items-center gap-2">
          <input type="checkbox" formControlName="cajonHabilitado" class="size-5" />
          <span>Hay cajón de dinero conectado a la impresora (se abre al cobrar en efectivo)</span>
        </label>

        <div class="flex flex-wrap justify-between gap-3">
          <button
            type="button"
            (click)="probar()"
            [disabled]="tipo() === 'ninguna' || probando()"
            class="h-12 rounded-control border border-borde-fuerte px-5 font-semibold"
          >
            Imprimir prueba
          </button>
          <button
            type="submit"
            [disabled]="guardando()"
            class="h-12 rounded-control bg-marca px-6 font-bold text-white"
          >
            Guardar impresora
          </button>
        </div>

        @if (estadoPrueba(); as prueba) {
          <p
            role="status"
            class="m-0 rounded-control p-3"
            [class.bg-exito-suave]="prueba.estado === 'impresa'"
            [class.bg-marca-suave]="prueba.estado !== 'impresa'"
          >
            {{
              prueba.estado === 'impresa' ? 'La prueba se envió a la impresora.' : prueba.mensaje
            }}
          </p>
        }
      </form>

      <app-respaldos-seccion />
    </section>
  `,
})
export class ConfiguracionPagina {
  private readonly servicio = inject(ConfiguracionService);

  protected readonly guardando = signal(false);
  protected readonly probando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly aviso = signal<string | null>(null);
  protected readonly estadoPrueba = signal<EstadoImpresion | null>(null);

  protected readonly formTienda = new FormGroup({
    nombre: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(120)],
    }),
    direccion: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(200)],
    }),
    telefono: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(40)],
    }),
    mensajeTicket: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(120)],
    }),
  });

  protected readonly formImpresora = new FormGroup({
    tipo: new FormControl<TipoImpresora>('ninguna', { nonNullable: true }),
    destino: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(200)] }),
    anchoMm: new FormControl<58 | 80>(80, { nonNullable: true }),
    cajonHabilitado: new FormControl(false, { nonNullable: true }),
  });

  /** Tipo de conexión elegido: decide si se muestra el campo de destino. */
  protected readonly tipo = signal<TipoImpresora>('ninguna');

  constructor() {
    this.formImpresora.controls.tipo.valueChanges.subscribe((valor) => this.tipo.set(valor));
    void this.cargar();
  }

  protected async guardarTienda(): Promise<void> {
    this.formTienda.markAllAsTouched();
    if (this.formTienda.invalid) return;
    await this.enviar(async () => {
      const resultado = await this.servicio.guardarTienda(
        this.formTienda.getRawValue() as DatosTienda,
      );
      if (resultado.ok) this.aviso.set('Datos de la tienda guardados.');
      return resultado;
    });
  }

  protected async guardarImpresora(): Promise<void> {
    const valor = this.formImpresora.getRawValue();
    await this.enviar(async () => {
      const resultado = await this.servicio.guardarImpresora({
        tipo: valor.tipo,
        destino: valor.tipo === 'ninguna' ? '' : valor.destino.trim(),
        anchoMm: valor.anchoMm,
        cajonHabilitado: valor.cajonHabilitado,
      });
      if (resultado.ok) this.aviso.set('Impresora guardada.');
      return resultado;
    });
  }

  protected async probar(): Promise<void> {
    this.probando.set(true);
    this.estadoPrueba.set(null);
    const resultado = await this.servicio.probarImpresora();
    this.probando.set(false);
    if (resultado.ok) this.estadoPrueba.set(resultado.data);
    else this.error.set(resultado.error.mensaje);
  }

  private async cargar(): Promise<void> {
    const tienda = await this.servicio.tienda();
    if (tienda.ok) this.formTienda.setValue(tienda.data);
    const impresora = await this.servicio.impresora();
    if (impresora.ok) {
      this.formImpresora.setValue({
        tipo: impresora.data.tipo,
        destino: impresora.data.destino,
        anchoMm: impresora.data.anchoMm,
        cajonHabilitado: impresora.data.cajonHabilitado,
      });
      this.tipo.set(impresora.data.tipo);
    }
  }

  private async enviar(operacion: () => Promise<Resultado<unknown>>): Promise<void> {
    this.guardando.set(true);
    this.error.set(null);
    this.aviso.set(null);
    const resultado = await operacion();
    this.guardando.set(false);
    if (!resultado.ok) this.error.set(resultado.error.mensaje);
  }
}
