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
    { path: '/coordenacao/cursos', label: 'Cursos', icon: 'school' },
    { path: '/coordenacao/modulos', label: 'Módulos', icon: 'folder' },
    { path: '/coordenacao/licoes', label: 'Lições', icon: 'menu_book' },
    { path: '/coordenacao/professores', label: 'Professores', icon: 'person' },
    { path: '/coordenacao/equipe', label: 'Coordenação pedagógica', icon: 'groups' },
  ];
}
