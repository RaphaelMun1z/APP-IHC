import { lessonDurationMinutes } from '../../../../domain/academic-records';
import { demoCoordinator } from './catalog';
import type {
  AssessmentData,
  AttendanceData,
  Course,
  Lesson,
  SchoolClass,
  Student,
  Teacher,
} from '../../../../domain/models';

type PlannedLesson = readonly [
  date: string,
  title: string,
  notes: string,
  assessedCriteria?: readonly string[],
];

interface ClassPlan {
  readonly id: string;
  readonly subject: string;
  readonly days: readonly number[];
  readonly start: string;
  readonly end: string;
  readonly lessons: readonly PlannedLesson[];
}

const plans: readonly ClassPlan[] = [
  {
    id: 'ihc',
    subject: 'Interação Humano-Computador',
    days: [1, 2],
    start: '08:00',
    end: '09:40',
    lessons: [
      [
        '2026-04-27',
        'Fundamentos de IHC e usabilidade',
        'Comparação de duas interfaces usadas para a mesma tarefa.',
      ],
      [
        '2026-04-28',
        'Percepção, atenção e modelos mentais',
        'Discussão sobre como as pessoas interpretam ícones, menus e mensagens.',
      ],
      [
        '2026-05-04',
        'Cenários de uso e design centrado no usuário',
        'Mapeamento da jornada de um estudante que consulta a frequência.',
      ],
      [
        '2026-05-05',
        'Navegação, padrões e feedback da interface',
        'Análise dos estados de carregamento, erro e confirmação em formulários.',
      ],
      [
        '2026-05-11',
        'Avaliação heurística de interfaces',
        'Inspeção em duplas, com registro da gravidade dos problemas.',
        ['dominio-conteudo', 'pensamento-critico', 'colaboracao'],
      ],
      [
        '2026-05-12',
        'Prototipação de baixa fidelidade',
        'Criação e discussão de protótipos de papel para uma tela de login.',
      ],
      [
        '2026-05-18',
        'Acessibilidade e design universal',
        'Verificação de contraste, rótulos e navegação por teclado.',
        ['aplicacao-pratica', 'organizacao'],
      ],
      [
        '2026-05-26',
        'Planejamento de testes de usabilidade',
        'Definição de tarefas, roteiro de observação e critérios de sucesso.',
      ],
      [
        '2026-06-01',
        'Testes com usuários e análise de resultados',
        'Execução de um teste em duplas e priorização dos ajustes.',
        ['raciocinio-analitico', 'comunicacao', 'colaboracao'],
      ],
      [
        '2026-06-08',
        'Iteração do protótipo para web e dispositivos móveis',
        'Revisão das soluções para telas pequenas a partir dos resultados dos testes.',
      ],
    ],
  },
  {
    id: 'gpti',
    subject: 'Gerência de Projetos de Tecnologia da Informação',
    days: [1, 3],
    start: '10:00',
    end: '11:40',
    lessons: [
      [
        '2026-04-22',
        'Projetos de TI e critérios de sucesso',
        'Estudo de caso sobre a implantação de um portal acadêmico.',
      ],
      [
        '2026-04-27',
        'Ciclo de vida e iniciação do projeto',
        'Elaboração do termo de abertura com objetivos e restrições.',
      ],
      [
        '2026-04-29',
        'Partes interessadas e comunicação',
        'Mapeamento de interessados e planejamento da comunicação do projeto.',
      ],
      [
        '2026-05-04',
        'Escopo e estrutura analítica do projeto',
        'Decomposição das entregas e definição dos limites do projeto.',
        ['dominio-conteudo', 'aplicacao-pratica'],
      ],
      [
        '2026-05-06',
        'Cronograma, dependências e caminho crítico',
        'Montagem de um cronograma com estimativas e marcos.',
      ],
      [
        '2026-05-11',
        'Custos, recursos e orçamento do projeto',
        'Estimativa de esforço e consolidação do orçamento por entrega.',
      ],
      [
        '2026-05-13',
        'Riscos, qualidade e aquisições',
        'Construção de uma matriz de riscos e de critérios de aceitação.',
        ['raciocinio-analitico', 'organizacao'],
      ],
      [
        '2026-05-18',
        'Desenvolvimento iterativo e métodos ágeis',
        'Priorização do backlog e planejamento de uma iteração em grupo.',
      ],
      [
        '2026-05-25',
        'Acompanhamento do projeto e gestão de mudanças',
        'Simulação de uma mudança no escopo e análise dos impactos.',
      ],
      [
        '2026-06-01',
        'Encerramento e lições aprendidas',
        'Apresentação do estudo de caso e registro das lições aprendidas.',
        ['argumentacao', 'comunicacao', 'entrega-prazo'],
      ],
    ],
  },
];

export const demoTeacher: Teacher = {
  id: 'professor-01',
  nome: 'João Batista',
  email: 'joao.batista@example.invalid',
};

const students: readonly Student[] = [
  'Alice Moreira Campos',
  'André Luiz Nogueira',
  'Beatriz Faria Lopes',
  'Cauã dos Santos Mota',
  'Helena Ribeiro Duarte',
  'Júlia Fernandes Rocha',
  'Leandro Melo Teixeira',
  'Luana Pereira Reis',
  'Mateus Vieira Pinto',
  'Sofia Martins Neves',
].map((nome, index) => ({
  id: `aluno-demo-${String(index + 1).padStart(2, '0')}`,
  nome,
  coordenadorId: demoCoordinator.id,
}));

const demoCourseId = 'ciencia-computacao';

export const demoCourse: Course = {
  id: demoCourseId,
  nome: 'Sistemas de Informação',
  area: 'Tecnologia',
  coordenadorId: demoCoordinator.id,
  modulos: plans.map((plan, index) => ({
    id: plan.id,
    nome: plan.subject,
    cursoId: demoCourseId,
    numero: index + 1,
    licoes: plan.lessons.map(([, title]) => title),
    curriculo: plan.lessons.map(([, titulo], lessonIndex) => ({
      id: `${plan.id}-${lessonIndex + 1}`,
      moduloId: plan.id,
      coordenadorId: demoCoordinator.id,
      numero: lessonIndex + 1,
      titulo,
    })),
  })),
};

export function buildDemoData() {
  const classes: SchoolClass[] = [];
  const lessons: Lesson[] = [];
  const attendance: Record<string, AttendanceData[string]> = {};
  const assessments: Record<string, AssessmentData[string]> = {};

  for (const [classIndex, plan] of plans.entries()) {
    const id = `${plan.id}-2026-1`;
    const group: SchoolClass = {
      id,
      nome: `${plan.subject} (2026-1)`,
      cursoId: demoCourse.id,
      moduloId: plan.id,
      coordenadorId: demoCoordinator.id,
      professorId: demoTeacher.id,
      dias: plan.days,
      inicio: plan.start,
      fim: plan.end,
      ativa: true,
      faixaEtaria: 'Adultos',
      modalidade: 'Presencial',
      alunoIds: students.map((student) => student.id),
      matriculas: students.map((student) => ({
        alunoId: student.id,
        turmaId: id,
        dataMatricula: '2026-04-22',
      })),
      leciona: [{ professorId: demoTeacher.id, turmaId: id }],
    };
    classes.push(group);

    const calls: Record<string, AttendanceData[string][string]> = {};
    attendance[id] = calls;

    for (const [index, [data, title, notas, assessedCriteria]] of plan.lessons.entries()) {
      const lessonId = `aula-${id}-${index + 1}`;
      const atualizadoEm = `${data}T15:00:00-03:00`;
      lessons.push({
        id: lessonId,
        turmaId: id,
        data,
        cursoId: demoCourse.id,
        moduloId: plan.id,
        tipo: 'regular',
        licoes: [title],
        licaoIds: [`${plan.id}-${index + 1}`],
        notas,
        professorId: demoTeacher.id,
        atualizadoEm,
        duracaoMinutos: lessonDurationMinutes(group, data) ?? undefined,
      });

      const marks = Object.fromEntries(
        students.map(
          ({ id }, studentIndex) =>
            [
              id,
              (index + studentIndex * 3 + classIndex) % 11 === 0 ? 'falta' : 'presente',
            ] as const,
        ),
      );
      calls[data] = marks;

      if (assessedCriteria) {
        assessments[lessonId] = {
          lessonId,
          alunos: students.map(({ id, nome }, studentIndex) => ({
            id,
            nome,
            avaliacoes: Object.fromEntries(
              assessedCriteria.map((criterion, criterionIndex) => [
                criterion,
                marks[id] === 'falta'
                  ? null
                  : (studentIndex + criterionIndex + index) % 5 === 0
                    ? 'nao-ok'
                    : 'ok',
              ]),
            ),
          })),
          atualizadoEm,
          professorId: demoTeacher.id,
        };
      }
    }
  }

  return { classes, students, lessons, attendance, assessments };
}
