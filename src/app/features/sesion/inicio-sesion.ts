import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { LONGITUD_PIN } from '../../../../shared/reglas/credenciales';
import type { UsuarioResumen } from '../../../../shared/types/pos-api';
import { SessionService } from '../../core/session/session.service';

const TECLAS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '←'] as const;
type Tecla = (typeof TECLAS)[number];

const ETIQUETA_TECLA: Readonly<Record<Tecla, string>> = {
  C: 'Borrar todo',
  '←': 'Borrar un dígito',
  '0': '0',
  '1': '1',
  '2': '2',
  '3': '3',
  '4': '4',
  '5': '5',
  '6': '6',
  '7': '7',
  '8': '8',
  '9': '9',
};

@Component({
  selector: 'app-inicio-sesion',
  template: `
    <div class="flex min-h-dvh flex-wrap bg-fondo">
      <aside class="flex flex-[1_1_380px] flex-col justify-between gap-8 bg-marca p-11 text-base text-white">
        <div>
          <span
            aria-hidden="true"
            class="flex size-13 items-center justify-center rounded-2xl bg-white text-[23px] font-extrabold text-marca"
          >LE</span>
          <p class="mt-7 mb-2 text-[38px] leading-tight font-bold">Abarrotes La Esquina</p>
          <p class="m-0">{{ fecha }}</p>
        </div>
        <p class="m-0">Funciona sin internet.</p>
      </aside>

      <main class="flex flex-[2_1_520px] min-w-0 items-center justify-center p-8">
        <section
          aria-labelledby="titulo-sesion"
          class="w-full max-w-[520px] rounded-tarjeta bg-superficie p-6 shadow-[0_1px_3px_rgba(31,32,36,0.07)]"
        >
          <h1 id="titulo-sesion" class="mb-3.5 text-[22px] font-bold">¿Quién va a usar la caja?</h1>

          <div class="grid grid-cols-2 gap-2.5">
            @for (usuario of usuarios(); track usuario.id) {
              <button
                type="button"
                [attr.aria-pressed]="seleccionado()?.id === usuario.id"
                (click)="elegir(usuario)"
                [class]="
                  seleccionado()?.id === usuario.id
                    ? 'flex min-h-[66px] items-center gap-3 rounded-tarjeta border-2 border-marca bg-marca-suave px-3.5 py-2 text-left'
                    : 'flex min-h-[66px] items-center gap-3 rounded-tarjeta border-2 border-borde-fuerte bg-superficie px-3.5 py-2 text-left'
                "
              >
                <span class="flex size-10 flex-none items-center justify-center rounded-full bg-fondo font-bold">
                  {{ iniciales(usuario) }}
                </span>
                <span>
                  <strong class="block">{{ usuario.nombre }}</strong>
                  <span class="text-[13px] text-texto-suave">{{ etiquetaRol(usuario) }}</span>
                </span>
              </button>
            }
          </div>

          @if (seleccionado(); as usuario) {
            <div class="mt-5.5 mb-3.5 flex flex-col items-center gap-3">
              <span class="font-semibold">PIN de {{ primerNombre(usuario) }}</span>
              <div class="flex gap-3" aria-hidden="true">
                @for (punto of puntos(); track $index) {
                  <span
                    class="size-4 rounded-full border-2 border-marca"
                    [class]="punto ? 'bg-marca' : 'bg-superficie'"
                  ></span>
                }
              </div>
              <p class="sr-only" role="status">{{ pin().length }} de {{ longitudPin }} dígitos capturados</p>
            </div>

            <div class="grid grid-cols-3 gap-2.5">
              @for (tecla of teclas; track tecla) {
                <button
                  type="button"
                  [attr.aria-label]="etiqueta(tecla)"
                  (click)="pulsar(tecla)"
                  class="h-[58px] rounded-control border border-borde-fuerte bg-superficie text-[23px] font-semibold"
                >{{ tecla }}</button>
              }
            </div>

            @if (error(); as mensaje) {
              <p role="alert" class="mt-3.5 mb-0 rounded-control bg-marca-suave p-3 text-marca-oscura">{{ mensaje }}</p>
            }

            <button
              type="button"
              (click)="entrar()"
              [disabled]="!puedeEntrar()"
              class="mt-3.5 h-[58px] w-full rounded-control bg-marca text-[19px] font-bold text-white"
            >Entrar</button>
          } @else {
            <p class="mt-5 text-texto-suave">Elige tu usuario para capturar el PIN.</p>
          }

          @if (!seleccionado() && error(); as mensaje) {
            <p role="alert" class="mt-3.5 mb-0 rounded-control bg-marca-suave p-3 text-marca-oscura">{{ mensaje }}</p>
          }
        </section>
      </main>
    </div>
  `,
})
export class InicioSesion {
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);

  protected readonly longitudPin = LONGITUD_PIN;
  protected readonly teclas = TECLAS;
  protected readonly fecha = new Intl.DateTimeFormat('es-MX', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date());

  protected readonly usuarios = signal<readonly UsuarioResumen[]>([]);
  protected readonly seleccionado = signal<UsuarioResumen | null>(null);
  protected readonly pin = signal('');
  protected readonly error = signal<string | null>(null);
  protected readonly puntos = computed(() =>
    Array.from({ length: LONGITUD_PIN }, (_, indice) => indice < this.pin().length),
  );
  protected readonly puedeEntrar = computed(
    () => this.seleccionado() !== null && this.pin().length === LONGITUD_PIN,
  );

  constructor() {
    void this.cargarUsuarios();
  }

  protected elegir(usuario: UsuarioResumen): void {
    this.seleccionado.set(usuario);
    this.pin.set('');
    this.error.set(null);
  }

  protected pulsar(tecla: Tecla): void {
    if (tecla === 'C') {
      this.pin.set('');
    } else if (tecla === '←') {
      this.pin.update((actual) => actual.slice(0, -1));
    } else if (this.pin().length < LONGITUD_PIN) {
      this.pin.update((actual) => actual + tecla);
    }
  }

  protected async entrar(): Promise<void> {
    const usuario = this.seleccionado();
    if (!usuario || !this.puedeEntrar()) return;

    const resultado = await this.session.iniciar({ usuarioId: usuario.id, credencial: this.pin() });
    this.pin.set('');
    if (!resultado.ok) {
      this.error.set(resultado.error.mensaje);
      return;
    }
    await this.router.navigateByUrl(resultado.data.rol === 'administrador' ? '/reportes' : '/caja/apertura');
  }

  protected etiqueta(tecla: Tecla): string {
    return ETIQUETA_TECLA[tecla];
  }

  protected iniciales(usuario: UsuarioResumen): string {
    return usuario.nombre
      .split(' ')
      .slice(0, 2)
      .map((parte) => parte.charAt(0).toUpperCase())
      .join('');
  }

  protected primerNombre(usuario: UsuarioResumen): string {
    return usuario.nombre.split(' ')[0] ?? usuario.nombre;
  }

  protected etiquetaRol(usuario: UsuarioResumen): string {
    return usuario.rol === 'administrador' ? 'Administrador' : 'Cajero';
  }

  private async cargarUsuarios(): Promise<void> {
    const resultado = await this.session.usuariosActivos();
    if (resultado.ok) {
      this.usuarios.set(resultado.data);
    } else {
      this.error.set(resultado.error.mensaje);
    }
  }
}
