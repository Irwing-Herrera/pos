import { Component, input } from '@angular/core';

export type NombreIcono =
  | 'venta'
  | 'historial'
  | 'caja'
  | 'corte'
  | 'productos'
  | 'inventario'
  | 'reportes'
  | 'usuarios'
  | 'configuracion'
  | 'salir';

/**
 * Iconos de trazo del diseño (viewBox 24, trazo 1.8). Son decorativos: el texto vecino
 * da el nombre, por eso van con aria-hidden.
 */
@Component({
  selector: 'app-icono',
  host: { 'aria-hidden': 'true', class: 'inline-flex flex-none' },
  template: `
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      @switch (nombre()) {
        @case ('venta') {
          <path d="M3 4h2l2.4 11h10.2L20 7H6" />
          <circle cx="9" cy="19.5" r="1.3" />
          <circle cx="16.5" cy="19.5" r="1.3" />
        }
        @case ('historial') {
          <path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" />
          <path d="M9 8h6M9 12h6" />
        }
        @case ('caja') {
          <rect x="3" y="6" width="18" height="12" rx="2" />
          <circle cx="12" cy="12" r="2.6" />
          <path d="M6.5 12h.01M17.5 12h.01" />
        }
        @case ('corte') {
          <rect x="5" y="4" width="14" height="17" rx="2" />
          <path d="M9 4V3h6v1M9 13l2 2 4-4.5" />
        }
        @case ('productos') {
          <path d="M4 4h8l8 8-8 8-8-8z" />
          <circle cx="8.5" cy="8.5" r="1.2" />
        }
        @case ('inventario') {
          <path d="M4 8l8-4 8 4v9l-8 4-8-4zM4 8l8 4 8-4M12 12v9" />
        }
        @case ('reportes') {
          <path d="M4 20h16M7 16v-5M12 16V6M17 16v-8" />
        }
        @case ('usuarios') {
          <circle cx="9" cy="8" r="3.4" />
          <path d="M3 20c0-3.6 2.6-6 6-6s6 2.4 6 6M16 5.2a3.2 3.2 0 0 1 0 5.8M17.5 14.4c2 .8 3.5 2.8 3.5 5.6" />
        }
        @case ('configuracion') {
          <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
          <circle cx="15" cy="7" r="2" />
          <circle cx="9" cy="17" r="2" />
        }
        @case ('salir') {
          <path d="M10 4H5v16h5M14 8l4 4-4 4M18 12H9" />
        }
      }
    </svg>
  `,
})
export class Icono {
  readonly nombre = input.required<NombreIcono>();
}
