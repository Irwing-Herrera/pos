import { Component, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { CajaService } from '../../core/caja/caja.service';
import { SessionService } from '../../core/session/session.service';
import { formatoPesos, pesosACentavos } from '../../shared/formato';

/** Apertura de turno con fondo inicial (CAJ-01). Si ya hay un turno abierto, muestra su estado. */
@Component({
  selector: 'app-apertura-caja',
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <section class="flex max-w-[640px] flex-col gap-6">
      <header>
        <h1 class="text-[28px] font-bold">Apertura de caja</h1>
        <p class="mt-1 text-texto-suave">Solo puede haber un turno abierto a la vez.</p>
      </header>

      @if (session.turno(); as turno) {
        <div
          class="flex flex-col gap-4 rounded-tarjeta bg-superficie p-6 shadow-[0_1px_3px_rgba(31,32,36,0.07)]"
        >
          <h2 class="m-0 text-xl font-bold">Turno abierto</h2>
          <dl class="m-0 grid grid-cols-[max-content_1fr] gap-x-6 gap-y-2">
            <dt class="text-texto-suave">Cajero</dt>
            <dd class="m-0 font-semibold">{{ turno.usuarioNombre }}</dd>
            <dt class="text-texto-suave">Abierto</dt>
            <dd class="m-0">{{ turno.abiertoEn }}</dd>
            <dt class="text-texto-suave">Fondo inicial</dt>
            <dd class="m-0">{{ formatoPesos(turno.fondoCentavos) }}</dd>
          </dl>
          <div class="flex flex-wrap gap-3">
            <a
              routerLink="/ventas/venta"
              class="inline-flex h-12 items-center rounded-control bg-marca px-5 font-bold text-white no-underline"
              >Ir a vender</a
            >
            <a
              routerLink="/caja/corte"
              class="inline-flex h-12 items-center rounded-control border border-borde-fuerte px-5 font-semibold text-texto no-underline"
              >Hacer corte</a
            >
          </div>
        </div>
      } @else {
        <form
          (submit)="$event.preventDefault(); abrir()"
          class="flex flex-col gap-5 rounded-tarjeta bg-superficie p-6 shadow-[0_1px_3px_rgba(31,32,36,0.07)]"
          novalidate
        >
          <div class="flex max-w-sm flex-col gap-1.5">
            <label for="fondo-inicial" class="font-semibold"
              >Fondo inicial en efectivo (pesos)</label
            >
            <input
              id="fondo-inicial"
              [formControl]="fondo"
              type="number"
              min="0"
              step="0.01"
              inputmode="decimal"
              class="h-12 rounded-control border border-borde-fuerte px-3 text-lg"
              aria-describedby="fondo-inicial-error"
            />
            @if (fondo.touched && fondo.invalid) {
              <span id="fondo-inicial-error" class="text-sm text-marca-oscura"
                >Escribe un fondo válido, de cero o más.</span
              >
            }
          </div>

          @if (error(); as mensaje) {
            <p role="alert" class="m-0 rounded-control bg-marca-suave p-3 text-marca-oscura">
              {{ mensaje }}
              @if (session.turnoAbierto()) {
                <a routerLink="/caja/corte" class="font-semibold">Ir al corte</a>
              }
            </p>
          }

          <div class="flex justify-end">
            <button
              type="submit"
              [disabled]="enviando()"
              class="h-14 rounded-control bg-marca px-6 text-lg font-bold text-white"
            >
              Abrir turno
            </button>
          </div>
        </form>
      }
    </section>
  `,
})
export class AperturaCaja {
  protected readonly session = inject(SessionService);
  private readonly caja = inject(CajaService);
  private readonly router = inject(Router);

  protected readonly formatoPesos = formatoPesos;
  protected readonly fondo = new FormControl<number | null>(0, {
    validators: [Validators.required, Validators.min(0)],
  });
  protected readonly enviando = signal(false);
  protected readonly error = signal<string | null>(null);

  async abrir(): Promise<void> {
    this.fondo.markAsTouched();
    if (this.fondo.invalid) return;

    this.enviando.set(true);
    this.error.set(null);
    const resultado = await this.caja.abrir(pesosACentavos(this.fondo.value ?? 0));
    this.enviando.set(false);

    if (!resultado.ok) {
      this.error.set(resultado.error.mensaje);
      await this.session.refrescarTurno();
      return;
    }
    await this.session.refrescarTurno();
    await this.router.navigateByUrl('/ventas/venta');
  }
}
