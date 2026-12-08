import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, timeout } from 'rxjs';

interface PostalAddress {
  readonly logradouro?: string;
  readonly bairro?: string;
  readonly cidade: string;
  readonly uf: string;
}

@Injectable({ providedIn: 'root' })
export class PostalCodeApi {
  private readonly http = inject(HttpClient);

  lookup(cep: string) {
    return this.http.get<unknown>(`https://viacep.com.br/ws/${cep}/json/`).pipe(
      timeout(10_000),
      map((payload): PostalAddress | null => {
        if (typeof payload !== 'object' || payload === null)
          throw new Error('Resposta de CEP inválida.');
        if ('erro' in payload && (payload.erro === true || payload.erro === 'true')) return null;
        if (
          !('localidade' in payload) ||
          typeof payload.localidade !== 'string' ||
          !('uf' in payload) ||
          typeof payload.uf !== 'string'
        )
          throw new Error('Resposta de CEP inválida.');
        return {
          cidade: payload.localidade,
          uf: payload.uf,
          logradouro:
            'logradouro' in payload && typeof payload.logradouro === 'string'
              ? payload.logradouro
              : undefined,
          bairro:
            'bairro' in payload && typeof payload.bairro === 'string' ? payload.bairro : undefined,
        };
      }),
    );
  }
}
