import type { Coordinator, Student, Criterion, Teacher, Course } from '../../../../domain/models';

export interface CatalogRecords {
  readonly coordenadores: readonly Coordinator[];
  readonly professores: readonly Teacher[];
  readonly cursos: readonly Course[];
}

export function isCatalog(value: unknown): value is CatalogRecords {
  const catalog = value as CatalogRecords | null;
  const person = (item: unknown): boolean => {
    const row = item as { id?: unknown; nome?: unknown } | null;
    return typeof row?.id === 'string' && typeof row.nome === 'string';
  };
  return (
    !!catalog &&
    Array.isArray(catalog.coordenadores) &&
    catalog.coordenadores.every(person) &&
    Array.isArray(catalog.professores) &&
    catalog.professores.every(person) &&
    Array.isArray(catalog.cursos) &&
    catalog.cursos.every(
      (course: Course) =>
        person(course) &&
        Array.isArray(course.modulos) &&
        course.modulos.every(
          (module) =>
            person(module) &&
            Array.isArray(module.licoes) &&
            (module.curriculo === undefined || Array.isArray(module.curriculo)),
        ),
    )
  );
}

export const demoCoordinator: Coordinator = {
  id: 'coordenador-01',
  nome: 'Coordenação Pedagógica',
  cpf: '00000000000',
  email: 'coordenacao@example.invalid',
};

// Fallback for data saved before the demo catalog and roster were persisted.
export const legacyStudents: readonly Student[] = [
  'Ana Clara Santos',
  'Bruno Oliveira',
  'Camila Rodrigues',
  'Daniel Ferreira',
  'Eduarda Costa',
  'Felipe Almeida',
  'Gabriela Lima',
  'Henrique Martins',
  'Isabela Souza',
  'João Pedro Ribeiro',
  'Larissa Carvalho',
  'Lucas Barbosa',
  'Mariana Gomes',
  'Pedro Henrique Alves',
  'Vitória Nascimento',
].map((nome, i) => ({
  id: `aluno-${String(i + 1).padStart(2, '0')}`,
  nome,
  coordenadorId: demoCoordinator.id,
}));
export const criteria: readonly Criterion[] = [
  ['dominio-conteudo', 'Domínio do conteúdo'],
  ['raciocinio-analitico', 'Raciocínio analítico'],
  ['aplicacao-pratica', 'Aplicação prática'],
  ['pensamento-critico', 'Pensamento crítico'],
  ['argumentacao', 'Argumentação'],
  ['comunicacao', 'Comunicação'],
  ['colaboracao', 'Colaboração'],
  ['autonomia', 'Autonomia'],
  ['organizacao', 'Organização'],
  ['entrega-prazo', 'Entrega no prazo'],
].map(([id, nome]) => ({ id, nome }));

export const legacyTeachers: readonly Teacher[] = [
  { id: 'professor-01', nome: 'Mariana Oliveira', email: 'mariana@example.invalid' },
  { id: 'professor-02', nome: 'Rafael Santos', email: 'rafael@example.invalid' },
];

export const legacyCourses: readonly Course[] = [
  {
    id: 'formacao',
    nome: 'Ciência da Computação',
    modulos: [
      {
        id: 'identidade',
        nome: '3º período · Engenharia de Software',
        licoes: [
          'Requisitos funcionais e não funcionais',
          'Modelagem UML e casos de uso',
          'Arquitetura de aplicações',
          'Testes e qualidade de software',
        ],
      },
      {
        id: 'convivencia',
        nome: '5º período · Banco de Dados',
        licoes: [
          'Modelagem relacional',
          'Normalização de dados',
          'Consultas SQL e junções',
          'Transações e concorrência',
        ],
      },
    ],
  },
  {
    id: 'projeto',
    nome: 'Administração',
    modulos: [
      {
        id: 'caminhos',
        nome: '2º período · Fundamentos de Gestão',
        licoes: [
          'Funções e níveis organizacionais',
          'Planejamento e definição de metas',
          'Estruturas organizacionais',
          'Liderança e tomada de decisão',
        ],
      },
      {
        id: 'comunidade',
        nome: '4º período · Gestão Financeira',
        licoes: [
          'Leitura de demonstrativos financeiros',
          'Custos fixos e variáveis',
          'Fluxo de caixa e orçamento',
          'Indicadores de desempenho',
        ],
      },
    ],
  },
].map((course, index) => ({
  ...course,
  coordenadorId: demoCoordinator.id,
  area: index === 0 ? 'Tecnologia' : 'Gestão',
  cargaHorariaTotal: index === 0 ? 3200 : 3000,
  modulos: course.modulos.map((module, index) => ({
    ...module,
    cursoId: course.id,
    numero: index + 1,
    curriculo: module.licoes.map((titulo, index) => ({
      id: `${module.id}-${index + 1}`,
      moduloId: module.id,
      coordenadorId: demoCoordinator.id,
      numero: index + 1,
      titulo,
    })),
  })),
}));

export const legacyCatalog: CatalogRecords = {
  coordenadores: [demoCoordinator],
  professores: legacyTeachers,
  cursos: legacyCourses,
};
