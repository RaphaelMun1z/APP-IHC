import { Injectable, signal } from '@angular/core';
import type { Session, Teacher } from '../../models/domain';
import { isSession } from '../../data/validators';
import { storageKeys } from '../../data/storage-keys';
import { demoAccounts } from '../../auth/demo-access';
import { demoCoordinator } from '../../data/catalog';

@Injectable({ providedIn: 'root' })
export class MockSession {
  private readonly current = signal<Session | null>(this.readSession());
  readonly user = this.current.asReadonly();
  private readonly sessionError = signal('');
  readonly error = this.sessionError.asReadonly();

  login(username: string, password: string, teacher: Teacher): void {
    const name = username.trim().toLowerCase();
    const account = demoAccounts.find((candidate) => candidate.username === name);
    if (!account || password !== account.password)
      throw new Error('Usuário ou senha incorretos.');
    const { perfil } = account;
    const { id, nome } = perfil === 'coordenacao' ? demoCoordinator : teacher;
    const user: Session = { id, nome, perfil };
    try {
      sessionStorage.setItem(storageKeys.session, JSON.stringify(user));
    } catch {
      throw new Error('Permita o armazenamento do navegador para acessar sua conta.');
    }
    this.current.set(user);
    this.sessionError.set('');
  }
  logout(): void {
    try {
      sessionStorage.removeItem(storageKeys.session);
    } catch {
      const message = 'Não foi possível encerrar a sessão. Verifique o armazenamento do navegador.';
      this.sessionError.set(message);
      throw new Error(message);
    }
    this.current.set(null);
    this.sessionError.set('');
  }
  private readSession(): Session | null {
    try {
      const value: unknown = JSON.parse(sessionStorage.getItem(storageKeys.session) ?? 'null');
      return isSession(value) ? value : null;
    } catch {
      return null;
    }
  }
}
