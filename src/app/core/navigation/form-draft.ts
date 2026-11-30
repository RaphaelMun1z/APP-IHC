import { DestroyRef, inject } from '@angular/core';
import { AuthService } from '../auth/auth.service';

export function restoreOnReload<T>(snapshot: () => T | null): T | null {
  const user = inject(AuthService).user();
  const key = () => `ipb-form-draft:${user?.id ?? ''}:${location.pathname}${location.search}`;
  let saved: T | null = null;
  try {
    const value = sessionStorage.getItem(key());
    if (value) saved = JSON.parse(value) as T;
    sessionStorage.removeItem(key());
  } catch {
    // The form remains usable when browser storage is unavailable.
  }
  const save = () => {
    try {
      const value = snapshot();
      if (value === null) sessionStorage.removeItem(key());
      else sessionStorage.setItem(key(), JSON.stringify(value));
    } catch {
      // Storage can be unavailable or full.
    }
  };
  window.addEventListener('pagehide', save);
  inject(DestroyRef).onDestroy(() => window.removeEventListener('pagehide', save));
  return saved;
}
