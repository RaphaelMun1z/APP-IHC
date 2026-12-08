import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { RouteMotion } from '../../core/navigation/route-motion';

@Component({
  selector: 'app-coordination-layout',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, RouteMotion],
  templateUrl: './coordination-layout.html',
  styleUrl: './coordination-layout.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CoordinationLayout {
  readonly tabs = [
    { path: '/coordenacao', label: 'Catálogo', icon: 'menu_book' },
    { path: '/coordenacao/cadastros', label: 'Cadastros', icon: 'person_add' },
    { path: '/coordenacao/vinculos', label: 'Vínculos', icon: 'link' },
  ];
}
