import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { SessionService } from '../../core/session/session.service';

interface ItemMenu {
  readonly etiqueta: string;
  readonly ruta: string;
}

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  styleUrl: './shell.css',
  template: `
    <a class="saltar" href="#contenido">Saltar al contenido</a>

    <header class="barra-turno">
      <span>Usuario: {{ session.usuario()?.nombre }}</span>
      <span>Turno: {{ session.turnoAbierto() ? 'abierto' : 'cerrado' }}</span>
    </header>

    <div class="cuerpo">
      <nav aria-label="Menú principal">
        <ul>
          @for (item of menu; track item.ruta) {
            <li>
              <a
                [routerLink]="item.ruta"
                routerLinkActive="activo"
                ariaCurrentWhenActive="page"
              >{{ item.etiqueta }}</a>
            </li>
          }
        </ul>
      </nav>

      <main id="contenido" tabindex="-1">
        <router-outlet />
      </main>
    </div>
  `,
})
export class Shell {
  protected readonly session = inject(SessionService);

  protected readonly menu: readonly ItemMenu[] = [
    { etiqueta: 'Ventas', ruta: '/ventas' },
    { etiqueta: 'Caja', ruta: '/caja' },
    { etiqueta: 'Productos', ruta: '/productos' },
    { etiqueta: 'Inventario', ruta: '/inventario' },
    { etiqueta: 'Reportes', ruta: '/reportes' },
    { etiqueta: 'Usuarios', ruta: '/usuarios' },
    { etiqueta: 'Configuración', ruta: '/configuracion' },
  ];
}
