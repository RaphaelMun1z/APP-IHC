import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { Modal } from './modal';

@Component({
  selector: 'app-person-avatar',
  imports: [Modal],
  template: `
    @if (photo() && !photoFailed()) {
      <button
        class="photo-button"
        type="button"
        [attr.aria-label]="'Ampliar foto de ' + name()"
        [title]="'Ampliar foto de ' + name()"
        (click)="photoOpen.set(true)"
      >
        <img src="assets/foto.png" alt="" (error)="photoFailed.set(true)" />
      </button>
      @if (photoOpen()) {
        <app-modal
          [title]="'Foto de ' + name()"
          [open]="true"
          [compact]="true"
          (closed)="photoOpen.set(false)"
        >
          <img class="photo-expanded" src="assets/foto.png" [alt]="'Foto de ' + name()" />
        </app-modal>
      }
    } @else {
      <span class="person-avatar" aria-hidden="true" [attr.data-tone]="tone()">{{
        initials()
      }}</span>
    }
  `,
  styles: `
    :host {
      display: inline-flex;
      flex: none;
      vertical-align: middle;
    }
    button.photo-button {
      display: block;
      width: 2rem;
      height: 2rem;
      min-height: 0;
      padding: 0;
      overflow: hidden;
      border: 1px solid var(--color-border);
      border-radius: 50%;
      background: var(--color-surface);
      cursor: pointer;
    }
    .photo-button img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .photo-button:focus-visible {
      outline: 2px solid var(--color-primary);
      outline-offset: 2px;
    }
    .photo-expanded {
      display: block;
      width: 100%;
      max-height: min(70dvh, 30rem);
      object-fit: contain;
    }
    .person-avatar {
      display: inline-grid;
      width: 2rem;
      height: 2rem;
      flex: none;
      place-items: center;
      border: 1px solid #dbe4f0;
      border-radius: 50%;
      background: #eff6ff;
      color: #1d4ed8;
      font-size: 0.6875rem;
      font-weight: 700;
      letter-spacing: 0.025em;
      line-height: 1;
      user-select: none;
    }
    .person-avatar[data-tone='1'] {
      background: #f0fdf4;
      border-color: #d1fae5;
      color: #166534;
    }
    .person-avatar[data-tone='2'] {
      background: #faf5ff;
      border-color: #e9d5ff;
      color: #7e22ce;
    }
    .person-avatar[data-tone='3'] {
      background: #fff7ed;
      border-color: #fed7aa;
      color: #c2410c;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PersonAvatar {
  readonly name = input.required<string>();
  readonly photo = input(false);
  readonly photoFailed = signal(false);
  readonly photoOpen = signal(false);
  readonly initials = computed(() =>
    this.name()
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => Array.from(part)[0]?.toLocaleUpperCase('pt-BR') ?? '')
      .join(''),
  );
  readonly tone = computed(() => {
    let hash = 0;
    for (const character of this.name().toLocaleLowerCase('pt-BR'))
      hash = (hash * 31 + character.codePointAt(0)!) >>> 0;
    return String(hash % 4);
  });
}
