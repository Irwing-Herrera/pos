import { Component, computed, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { SessionService } from '../../core/session/session.service';
import { AvisoRespaldo } from '../../shared/ui/aviso-respaldo';
import { Icono, type NombreIcono } from '../../shared/ui/icono';

interface ItemMenu {
  readonly etiqueta: string;
  readonly ruta: string;
  readonly icono: NombreIcono;
  readonly soloAdmin: boolean;
}

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icono, AvisoRespaldo],
  template: `
    <a
      href="#contenido"
      class="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-10 focus:rounded-control focus:bg-superficie focus:p-2"
    >Saltar al contenido</a>

    <div class="flex h-dvh overflow-hidden">
      <nav aria-label="Menú principal" class="flex w-24 flex-none flex-col items-center gap-1 border-r border-borde bg-superficie px-1 py-3">
        <div class="flex h-13 w-22 items-center justify-center">
          <span
            aria-hidden="true"
            class="flex size-11 items-center justify-center rounded-xl bg-marca text-xl font-extrabold tracking-tight text-white"
          >LE</span>
        </div>

        @for (item of menu(); track item.ruta) {
          <a
            [routerLink]="item.ruta"
            routerLinkActive="bg-marca-suave font-bold text-marca-oscura"
            ariaCurrentWhenActive="page"
            class="flex h-14 w-22 flex-col items-center justify-center gap-1 rounded-control text-[13px] font-medium text-texto-suave no-underline hover:bg-fondo"
          >
            <app-icono [nombre]="item.icono" />
            {{ item.etiqueta }}
          </a>
        }
      </nav>

      <div class="flex min-w-0 flex-1 flex-col">
        <header class="flex flex-wrap items-center justify-end gap-x-5 gap-y-3 border-b border-borde bg-superficie px-5 py-2.5">
          <span class="rounded-md bg-fondo px-2.5 py-1 text-sm text-texto-suave">
            {{ estadoTurno() }}
          </span>
          <div class="text-right">
            <div class="font-bold">{{ session.usuario()?.nombre }}</div>
            <div class="text-[13px] text-texto-suave">{{ rolEtiqueta() }}</div>
          </div>
          <button
            type="button"
            aria-label="Cerrar sesión"
            (click)="cerrarSesion()"
            class="flex size-11 items-center justify-center rounded-full bg-fondo text-texto"
          >
            <app-icono nombre="salir" />
          </button>
        </header>

        <app-aviso-respaldo />

        <main id="contenido" tabindex="-1" class="min-h-0 flex-1 overflow-auto p-4">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
})
export class Shell {
  protected readonly session = inject(SessionService);
  private readonly router = inject(Router);

  private readonly esAdmin = computed(() => this.session.usuario()?.rol === 'administrador');

  protected readonly rolEtiqueta = computed(() =>
    this.esAdmin() ? 'Administrador' : 'Cajero',
  );

  protected readonly estadoTurno = computed(() =>
    this.session.turnoAbierto() ? 'Turno abierto' : 'Sin turno abierto',
  );

  /** Los cajeros ven solo sus pantallas; el administrador ve todo el menú. */
  protected readonly menu = computed(() =>
    MENU.filter((item) => !item.soloAdmin || this.esAdmin()),
  );

  protected async cerrarSesion(): Promise<void> {
    await this.session.cerrarSesion();
    await this.router.navigateByUrl('/sesion');
  }
}

const MENU: readonly ItemMenu[] = [
  { etiqueta: 'Venta', ruta: '/ventas/venta', icono: 'venta', soloAdmin: false },
  { etiqueta: 'Historial', ruta: '/ventas/historial', icono: 'historial', soloAdmin: false },
  { etiqueta: 'Caja', ruta: '/caja/movimientos', icono: 'caja', soloAdmin: false },
  { etiqueta: 'Corte', ruta: '/caja/corte', icono: 'corte', soloAdmin: false },
  { etiqueta: 'Productos', ruta: '/productos', icono: 'productos', soloAdmin: true },
  { etiqueta: 'Inventario', ruta: '/inventario', icono: 'inventario', soloAdmin: true },
  { etiqueta: 'Reportes', ruta: '/reportes', icono: 'reportes', soloAdmin: true },
  { etiqueta: 'Usuarios', ruta: '/usuarios', icono: 'usuarios', soloAdmin: true },
  { etiqueta: 'Configuración', ruta: '/configuracion', icono: 'configuracion', soloAdmin: true },
];
