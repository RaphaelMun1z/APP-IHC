const contextualClass =
  /^turmas\/[^/]+(?:\/(?:visao-geral|alunos(?:\/novo|\/[^/]+\/editar)?|aulas(?:\/nova|\/[^/]+\/editar)?|frequencia|avaliacoes(?:\/[^/]+)?|registros\/[^/]+(?:\/(?:frequencia|avaliacoes))?|gerenciar))?$/;
const legacyRecord = /^(?:historico|avaliacao)\/[^/]+$/;
const destinations = new Set([
  'inicio',
  'turmas',
  'registro-aula',
  'presencas',
  'avaliacao',
  'historico',
  'turma-form',
  'coordenacao',
  'coordenacao/cadastros',
  'coordenacao/vinculos',
  'pontos-mensais',
  'perfil',
]);

export function internalReturn(raw: string | null): string | undefined {
  if (!raw || raw.startsWith('//') || raw.includes('://') || raw.includes('\\')) return undefined;
  const target = raw.replace(/^\.\//, '').replace(/^\//, '');
  const path = target.split(/[?#]/, 1)[0].replace(/\.html$/, '');
  if (!destinations.has(path) && !contextualClass.test(path) && !legacyRecord.test(path)) {
    return undefined;
  }
  return `/${target.replace(/\.html(?=[?#]|$)/, '')}`;
}

export function safeReturn(raw: string | null): string {
  return internalReturn(raw) ?? '/turmas';
}
