import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class DataDiagnostics {
  private readonly problems = signal<Readonly<Record<string, string>>>({});
  readonly errors = this.problems.asReadonly();

  report(key: string, message: string): void {
    this.problems.update((errors) => ({ ...errors, [key]: message }));
  }
}
