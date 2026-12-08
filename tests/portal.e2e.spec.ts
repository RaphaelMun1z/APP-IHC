import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const ihc = '/turmas/ihc-2026-1';
const gpti = '/turmas/gpti-2026-1';
const firstLesson = 'aula-ihc-2026-1-1';
const credentials = {
  professor: ['joao.batista', 'IhcGpti2026!'],
  coordinator: ['coordenacao.ipb', 'CoordIPB2026!'],
} as const;

async function enter(page: Page, account: keyof typeof credentials = 'professor') {
  const [username, password] = credentials[account];
  await page.getByRole('textbox', { name: 'Usuário', exact: true }).fill(username);
  await page.getByLabel(/^Senha/).fill(password);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
}

async function login(page: Page, account?: keyof typeof credentials) {
  await page.goto('/login');
  await enter(page, account);
  await expect(page).toHaveURL(/\/turmas$/);
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-07T15:00:00-03:00'));
});

test('exibe o carregamento da sessão e da autenticação', async ({ page }) => {
  const loadingStates = new Set<string>();
  await page.exposeFunction('recordLoadingState', (state: string) => {
    loadingStates.add(state);
  });
  await page.addInitScript(() => {
    const record = (window as Window & { recordLoadingState: (state: string) => void })
      .recordLoadingState;
    new MutationObserver(() => {
      const status = document.querySelector('.startup[role="status"]')?.textContent?.trim();
      if (status) record(status);
      if (document.querySelector('.login-spinner')) record('spinner');
      if (
        document.querySelector('.loading-screen') ||
        (document.querySelector('.app-login') && document.querySelector('.api-progress'))
      ) {
        record('indicador externo');
      }
    }).observe(document, { childList: true, characterData: true, subtree: true });
  });

  await page.goto('/');
  await expect(page).toHaveURL(/\/login\?retorno=/);
  expect(loadingStates.has('Verificando sessão…')).toBe(true);
  await enter(page);
  await expect(page).toHaveURL(/\/turmas$/);
  expect(loadingStates.has('spinner')).toBe(true);
  expect(loadingStates.has('indicador externo')).toBe(false);
});

test('recarregar página autenticada não mostra a tela de login', async ({ page }) => {
  let loginShown = false;
  await page.exposeFunction('recordLoginFlash', () => {
    loginShown = true;
  });
  await login(page);
  await page.addInitScript(() => {
    new MutationObserver(() => {
      if (document.querySelector('app-login'))
        (window as Window & { recordLoginFlash: () => void }).recordLoginFlash();
    }).observe(document, { childList: true, subtree: true });
  });
  await page.reload();
  await expect(page).toHaveURL(/\/turmas$/);
  await expect(page.getByRole('heading', { name: 'Turmas disponíveis' })).toBeVisible();
  expect(loginShown).toBe(false);
});

test('autenticação protege links diretos, informa erros e restaura a sessão', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('ipb-login-demo-v2', 'usuario-legado');
    localStorage.setItem('ipb-login-username', 'usuario-legado');
  });
  await page.goto(`${ihc}/alunos`);
  await expect(page).toHaveURL(/\/login\?retorno=/);
  const username = page.getByRole('textbox', { name: 'Usuário', exact: true });
  await expect(username).toBeEmpty();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Preencha os campos obrigatórios');
  await page.getByRole('button', { name: 'Esqueceu a senha?' }).click();
  await expect(page.getByRole('dialog')).toContainText('recuperação de senha');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: 'Acessar com conta UFU' }).click();
  const ufuDialog = page.getByRole('dialog', { name: 'Acessar com conta UFU' });
  await expect(ufuDialog.getByLabel('E-mail institucional')).toHaveValue('usuario@ufu.br');
  await expect(ufuDialog.getByLabel('E-mail institucional')).not.toBeEditable();
  await expect(ufuDialog.getByLabel('Senha')).toHaveValue('exemplo');
  await expect(ufuDialog.getByLabel('Senha')).not.toBeEditable();
  await ufuDialog.getByRole('button', { name: 'Voltar ao login' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await username.fill(credentials.professor[0]);
  await page.getByLabel(/^Senha/).fill('senha-incorreta');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Usuário ou senha incorretos');
  await enter(page);
  await expect(page.getByRole('heading', { name: 'Alunos matriculados' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Alunos matriculados' })).toBeVisible();
  await page.goto('/coordenacao/cadastros');
  await expect(page).toHaveURL(/\/turmas$/);
  await page.getByRole('button', { name: 'Sair do sistema' }).click();
  await expect(username).toBeEmpty();
  await expect(page.getByLabel(/^Senha/)).toHaveValue('');
  await page.reload();
  await expect(username).toBeEmpty();
});

test('professor edita o perfil, mantém o rascunho após falha e recupera os dados salvos', async ({
  page,
}) => {
  await login(page);
  await page.getByRole('link', { name: 'Meu perfil' }).click();
  const profile = page.getByRole('main');
  const edit = profile.getByRole('button', { name: 'Editar perfil' });
  const name = profile.getByRole('textbox', { name: 'Nome', exact: true });
  const email = profile.getByRole('textbox', { name: 'E-mail' });
  const phone = profile.getByRole('textbox', { name: 'Telefone' });
  const save = profile.getByRole('button', { name: 'Salvar alterações' });
  const heading = profile.getByRole('heading', { level: 2 });

  await edit.click();
  await expect(name).toHaveValue('João Batista');
  await expect(name).toBeFocused();
  await name.fill('Nome descartado');
  await profile.getByRole('button', { name: 'Cancelar' }).click();
  const dialog = page.getByRole('alertdialog', { name: 'Alterações não salvas' });
  await dialog.getByRole('button', { name: 'Continuar editando' }).click();
  await expect(name).toHaveValue('Nome descartado');
  await profile.getByRole('button', { name: 'Cancelar' }).click();
  await dialog.getByRole('button', { name: 'Sair sem salvar' }).click();
  await expect(heading).toHaveText('João Batista');

  await edit.click();
  await name.fill('João Batista Silva');
  await email.fill('email-invalido');
  await save.click();
  await expect(profile.getByText('Informe um e-mail válido.')).toBeVisible();
  await email.fill('Joao.Silva@example.invalid');
  await phone.fill('34999990101');
  await expect(phone).toHaveValue('(34) 99999-0101');
  await page.evaluate(() => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key: string, value: string) {
      if (this === localStorage && key === 'ipb-catalogo-v1') {
        Storage.prototype.setItem = setItem;
        throw new DOMException('Falha simulada ao gravar o catálogo', 'QuotaExceededError');
      }
      setItem.call(this, key, value);
    };
  });
  await save.click();
  await expect(page.getByRole('alert')).toContainText('Não foi possível salvar');
  await expect(name).toHaveValue('João Batista Silva');
  await expect(heading).toHaveText('João Batista');
  await save.click();
  await expect(page.getByRole('status')).toContainText('Perfil atualizado.');
  await expect(heading).toHaveText('João Batista Silva');
  await expect(page.getByRole('link', { name: 'Meu perfil' })).toContainText('João Batista Silva');

  await page.reload();
  await expect(heading).toHaveText('João Batista Silva');
  await expect(profile.getByText('joao.silva@example.invalid')).toBeVisible();
  await expect(profile.getByText('(34) 99999-0101')).toBeVisible();
});

test('foto do aluno abre e fecha em uma janela ampliada', async ({ page }) => {
  await login(page);
  await page.goto(`${ihc}/alunos`);
  await page.getByRole('button', { name: 'Ampliar foto de Alice Moreira Campos' }).click();
  const dialog = page.getByRole('dialog', { name: 'Foto de Alice Moreira Campos' });
  await expect(dialog.getByRole('img', { name: 'Foto de Alice Moreira Campos' })).toBeVisible();
  await expect
    .poll(() => dialog.getByRole('img').evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBeGreaterThan(0);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});

test('coordenação consulta o próprio perfil', async ({ page }) => {
  await login(page, 'coordinator');
  await page.getByRole('link', { name: 'Meu perfil' }).click();
  await expect(page.getByRole('main').getByText('Coordenação pedagógica').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Editar perfil' })).toHaveCount(0);
});

test('feedback aparece como notificação flutuante e pode ser fechado', async ({ page }) => {
  await login(page);
  await page.getByRole('link', { name: 'Meu perfil' }).click();
  await page.getByRole('button', { name: 'Editar perfil' }).click();
  await page.getByRole('textbox', { name: 'Nome', exact: true }).fill('');
  await page.getByRole('button', { name: 'Salvar alterações' }).click();
  const alert = page.getByRole('alert');
  await expect(alert).toContainText('Confira os campos');
  expect(await alert.evaluate((element) => getComputedStyle(element.parentElement!).position)).toBe(
    'fixed',
  );
  await alert.getByRole('button', { name: 'Fechar notificação' }).click();
  await expect(alert).toHaveCount(0);
  await page.getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(alert).toContainText('Confira os campos');
});

test('coordenação navega por entidades e abre cadastros com vínculo contextual', async ({
  page,
}) => {
  await login(page, 'coordinator');
  await page.goto('/coordenacao/cursos');
  const navigation = page.getByRole('navigation', { name: 'Coordenação pedagógica' });
  await expect(navigation.getByRole('link', { name: 'Cursos' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(navigation.getByRole('link')).toHaveCount(2);
  await navigation.getByRole('link', { name: 'Equipe' }).click();
  await expect(navigation.getByRole('link', { name: 'Equipe' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(page.locator('a[href="/coordenacao/professores/novo"]')).toBeVisible();
  await expect(page.locator('a[href="/coordenacao/equipe/novo"]')).toHaveCount(0);
  await expect(page.locator('a[href="/coordenacao/vinculos"]')).toHaveCount(0);
  const teacher = page.locator('details.catalog-person').filter({ hasText: 'Professor' }).first();
  await teacher.locator('summary').click();
  await expect(teacher.getByRole('heading', { name: 'Turmas vinculadas' })).toBeVisible();
  await expect(teacher.getByRole('link', { name: /Interação Humano-Computador/ })).toBeVisible();
  const coordinator = page
    .locator('details.catalog-person')
    .filter({ hasText: 'Coordenação' })
    .first();
  await coordinator.locator('summary').click();
  await expect(coordinator.getByText('CPF', { exact: true })).toHaveCount(0);
  await expect(coordinator.getByRole('heading', { name: 'Cursos sob coordenação' })).toBeVisible();
  await expect(page.locator('details.catalog-course')).toHaveCount(0);
  await navigation.getByRole('link', { name: 'Cursos' }).click();
  const course = page.locator('details.catalog-course').first();
  await course.locator('summary').first().click();
  const module = course.locator('details.catalog-module').first();
  await module.locator('summary').first().click();
  await expect(module.locator('a[href^="/coordenacao/licoes/novo"]')).toBeVisible();
  await course.locator('a[href^="/coordenacao/modulos/novo"]').click();
  await expect(page.locator('select[name="cursoId"]')).toHaveValue(/.+/);
  await expect(page.getByLabel('Tipo de cadastro')).toHaveCount(0);
});

test('cadastros da coordenação confirmam o cancelamento e preservam os dados', async ({ page }) => {
  await login(page, 'coordinator');
  for (const path of ['cursos', 'modulos', 'licoes', 'professores', 'equipe']) {
    await page.goto(`/coordenacao/${path}/novo`);
    const name =
      path === 'cursos'
        ? page.getByPlaceholder('Nome do curso')
        : page.locator('input[name="nome"]');
    await name.fill('Rascunho');
    const cancel = page.getByRole('link', { name: 'Cancelar', exact: true });
    const submit = page.getByRole('button', {
      name: path === 'cursos' ? 'Salvar e continuar' : 'Cadastrar',
      exact: true,
    });
    const cancelBox = await cancel.boundingBox();
    const submitBox = await submit.boundingBox();
    expect(cancelBox!.x).toBeLessThan(submitBox!.x);
    await cancel.click();
    const dialog = page.getByRole('alertdialog', { name: 'Alterações não salvas' });
    await dialog.getByRole('button', { name: 'Continuar editando' }).click();
    await expect(name).toHaveValue('Rascunho');
    await cancel.click();
    await dialog.getByRole('button', { name: 'Sair sem salvar' }).click();
    await expect(page).toHaveURL(
      new RegExp(`/coordenacao/${['professores', 'equipe'].includes(path) ? 'equipe' : 'cursos'}$`),
    );
  }
});

test('cadastro de curso percorre etapas e salva módulos e lições', async ({ page }) => {
  await login(page, 'coordinator');
  await page.goto('/coordenacao/cursos/novo');
  await page.getByRole('button', { name: 'Salvar e continuar' }).click();
  await expect(page.getByRole('alert')).toContainText('Confira os dados obrigatórios');
  await page.getByPlaceholder('Nome do curso').fill('Curso por etapas');
  await page.getByLabel('Área').selectOption('Tecnologia');
  await page.getByLabel('Carga horária total').fill('40');
  await page.getByRole('button', { name: 'Salvar e continuar' }).click();
  await expect(page.getByRole('heading', { name: 'Módulos', exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Módulos', exact: true })).toBeVisible();
  await page.getByLabel('Nome do módulo').fill('Módulo inicial');
  await expect(page.getByLabel('Número', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Adicionar módulo' }).click();
  await expect(page.getByText('Módulo cadastrado.')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Módulos cadastrados' })).toContainText(
    'Módulo inicial',
  );
  await page.getByLabel('Nome do módulo').fill('Módulo removível');
  await page.getByRole('button', { name: 'Adicionar módulo' }).click();
  const moduleRow = page.getByRole('listitem').filter({ hasText: 'Módulo removível' });
  await moduleRow.getByRole('button', { name: 'Excluir módulo Módulo removível' }).click();
  let dialog = page.getByRole('alertdialog', { name: 'Excluir módulo' });
  await dialog.getByRole('button', { name: 'Cancelar' }).click();
  await expect(moduleRow).toBeVisible();
  await moduleRow.getByRole('button', { name: 'Excluir módulo Módulo removível' }).click();
  dialog = page.getByRole('alertdialog', { name: 'Excluir módulo' });
  await dialog.getByRole('button', { name: 'Excluir módulo' }).click();
  await expect(moduleRow).toHaveCount(0);
  await page.reload();
  await expect(moduleRow).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Módulos cadastrados' })).toContainText(
    'Módulo inicial',
  );
  await page.getByRole('button', { name: 'Próxima etapa' }).click();
  await page.getByLabel('Título da lição').fill('Conteúdo inicial');
  await expect(page.getByLabel('Número', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Adicionar lição' }).click();
  await expect(page.getByText('Lição cadastrada.')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Lições cadastradas' })).toContainText(
    'Conteúdo inicial',
  );
  await page.getByLabel('Título da lição').fill('Lição removível');
  await page.getByRole('button', { name: 'Adicionar lição' }).click();
  const lessonRow = page.getByRole('listitem').filter({ hasText: 'Lição removível' });
  await lessonRow.getByRole('button', { name: 'Excluir lição Lição removível' }).click();
  dialog = page.getByRole('alertdialog', { name: 'Excluir lição' });
  await dialog.getByRole('button', { name: 'Cancelar' }).click();
  await expect(lessonRow).toBeVisible();
  await lessonRow.getByRole('button', { name: 'Excluir lição Lição removível' }).click();
  await dialog.getByRole('button', { name: 'Excluir lição' }).click();
  await expect(lessonRow).toHaveCount(0);
  await page.reload();
  await expect(lessonRow).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Lições cadastradas' })).toContainText(
    'Conteúdo inicial',
  );
  await page.getByRole('button', { name: 'Concluir' }).click();
  await expect(page).toHaveURL(/\/coordenacao\/cursos$/);
  await page.getByLabel('Buscar cursos').fill('Curso por etapas');
  await expect(page.getByText('Curso por etapas', { exact: true })).toBeVisible();
});

test('turmas fixadas e vínculos de alunos persistem e atualizam as listas', async ({ page }) => {
  await login(page);
  await page
    .getByRole('link', { name: 'Interação Humano-Computador (2026-1)', exact: true })
    .click();
  await page.getByRole('button', { name: /^Fixar Interação/ }).click();
  await expect(page.getByRole('heading', { name: 'Turmas fixadas' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Turmas fixadas' })).toBeVisible();
  await page
    .getByRole('button', { name: /^Desafixar Interação/ })
    .last()
    .click();
  await expect(page.getByRole('heading', { name: 'Turmas fixadas' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Alunos', exact: true }).click();
  await page.getByRole('link', { name: 'Cadastrar aluno' }).click();
  await page.getByRole('button', { name: 'Salvar aluno' }).click();
  await expect(page.getByRole('alert')).toContainText('Confira o nome');
  await page.locator('[formcontrolname="name"]').fill('Estudante Auditoria');
  await page.reload();
  await expect(page.locator('[formcontrolname="name"]')).toHaveValue('Estudante Auditoria');
  await page.getByRole('button', { name: 'Salvar aluno' }).click();
  await expect(page).toHaveURL(/\/alunos$/);
  await page.getByRole('combobox', { name: 'Registros por página' }).selectOption('25');
  await page.getByRole('link', { name: 'Editar aluno Estudante Auditoria' }).click();
  await page.locator('[formcontrolname="name"]').fill('Aluno Auditoria Editado');
  await page.getByRole('link', { name: 'Cancelar', exact: true }).click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toBeVisible();
  const desktop = page.viewportSize()!;
  for (const width of [320, desktop.width]) {
    await page.setViewportSize({ ...desktop, width });
    const positions = await dialog.locator('form button').evaluateAll((buttons) =>
      buttons.map((button) => {
        const { left, right, top } = button.getBoundingClientRect();
        return { left, right, top };
      }),
    );
    expect(positions).toHaveLength(3);
    expect(new Set(positions.map(({ top }) => top)).size).toBe(1);
    expect(positions[0].right).toBeLessThan(positions[1].left);
    expect(positions[1].right).toBeLessThan(positions[2].left);
  }
  const sizes = await dialog.locator('form button').evaluateAll((buttons) =>
    buttons.map((button) => {
      const label = document.createRange();
      label.selectNodeContents(button);
      const styles = getComputedStyle(button);
      const padding = parseFloat(styles.paddingLeft) + parseFloat(styles.paddingRight);
      const border = parseFloat(styles.borderLeftWidth) + parseFloat(styles.borderRightWidth);
      return {
        padding,
        extra:
          button.getBoundingClientRect().width -
          label.getBoundingClientRect().width -
          padding -
          border,
      };
    }),
  );
  expect(new Set(sizes.map(({ padding }) => padding)).size).toBe(1);
  expect(sizes[0].padding).toBeGreaterThan(0);
  for (const { extra } of sizes) expect(Math.abs(extra)).toBeLessThan(1);
  await dialog.getByRole('button', { name: 'Continuar editando' }).click();
  await expect(page.locator('[formcontrolname="name"]')).toHaveValue('Aluno Auditoria Editado');
  await page.getByRole('link', { name: 'Cancelar', exact: true }).click();
  await dialog.getByRole('button', { name: 'Salvar e sair' }).click();
  await page.getByRole('combobox', { name: 'Registros por página' }).selectOption('25');
  await page.getByRole('button', { name: 'Excluir matrícula de Aluno Auditoria Editado' }).click();
  await dialog.getByRole('button', { name: 'Remover matrícula' }).click();
  await expect(page.getByText('Aluno Auditoria Editado', { exact: true })).toHaveCount(0);
});

test('registra aula, frequência e avaliação e consulta horas e auditoria', async ({ page }) => {
  await login(page);
  await page.goto(`${ihc}/aulas/nova`);
  const requiredNote = page.getByText('* Campos obrigatórios', { exact: true });
  await expect(requiredNote).toBeVisible();
  await page.getByLabel('Data da aula').fill('2026-12-06');
  await page.getByRole('button', { name: 'Próxima etapa' }).click();
  await expect(page.getByText('Escolha uma data em um dos dias de aula da turma.')).toBeVisible();
  await page.getByLabel('Data da aula').fill('2026-11-30');
  await page.getByRole('button', { name: 'Próxima etapa' }).click();
  await expect(requiredNote).toBeVisible();
  await page.getByRole('button', { name: 'Próxima etapa' }).click();
  await expect(page.getByRole('alert')).toContainText('Selecione pelo menos uma lição');
  await page.getByRole('group', { name: 'Lições' }).getByRole('checkbox').first().press('Space');
  await page.getByRole('button', { name: 'Próxima etapa' }).click();
  await expect(requiredNote).toBeHidden();
  await page.getByLabel('Observações').fill('Registro para auditoria automatizada.');
  await page.getByRole('button', { name: 'Salvar registro' }).click();
  await expect(page.getByText('Registro para auditoria automatizada.')).toBeVisible();
  const record = new URL(page.url()).pathname;
  expect(record).toMatch(/\/registros\//);
  await page.getByRole('link', { name: 'Frequência', exact: true }).click();
  const unlock = page.getByRole('button', { name: 'Desbloquear chamada de 30/11/2026' });
  const mark = page.locator('button.attendance-mark[aria-label*="2026-11-30"]').first();
  await expect(mark).toBeDisabled();
  await unlock.click();
  await mark.click();
  await page.getByRole('button', { name: 'Salvar chamada' }).click();
  await expect(page.getByText('Chamada salva.')).toBeVisible();
  await page.reload();
  await expect(mark).toHaveAccessibleName(/Presente/);
  await page.getByRole('button', { name: 'Desbloquear chamada de 30/11/2026' }).click();
  await mark.click();
  await page
    .getByRole('button', { name: /Justificar falta de/ })
    .first()
    .click();
  const justification = page.getByRole('dialog', { name: 'Justificar falta' });
  await justification.getByLabel('Justificativa').fill('Consulta médica');
  await justification.getByRole('button', { name: 'Aplicar' }).click();
  await expect(mark).toHaveAccessibleName(/Falta justificada/);
  await page.getByRole('button', { name: 'Salvar chamada' }).click();
  await expect(page.getByText('Chamada salva.')).toBeVisible();
  await page.reload();
  await expect(mark).toHaveAccessibleName(/Falta justificada/);
  await page
    .getByRole('button', { name: /Editar justificativa de/ })
    .first()
    .click();
  await expect(justification.getByLabel('Justificativa')).toHaveValue('Consulta médica');
  await justification.getByRole('button', { name: 'Cancelar' }).click();
  await page.getByRole('link', { name: 'Avaliações', exact: true }).click();
  const criterion = page.locator('button.eval-mark').first();
  await criterion.click();
  await page.getByRole('button', { name: 'Salvar avaliação' }).click();
  await expect(page.getByText('Avaliação salva e vinculada à aula.')).toBeVisible();
  await page.reload();
  await expect(criterion).toHaveAccessibleName(/Atendeu ao critério/);
  await page.goto('/pontos-mensais');
  await page.getByRole('button', { name: /novembro de 2026/i }).click();
  await expect(page.getByRole('row').filter({ hasText: '30/11/2026' })).toContainText(
    'Interação Humano-Computador',
  );
  await page.goto(record);
  await expect(page.getByText('Registro para auditoria automatizada.')).toBeVisible();
  const lessonId = record.split('/').at(-1);
  await page.goto(`/historico/${lessonId}`);
  await expect(page.getByText('Registro para auditoria automatizada.')).toBeVisible();
});

test('filtros de frequência sobrevivem à URL e ao histórico do navegador', async ({ page }) => {
  await login(page);
  await page.goto('/presencas.html?turma=ihc-2026-1&data=2026-04-01');
  await expect(page.getByRole('region', { name: 'Frequência dos alunos' })).toContainText(
    'abril de 2026',
  );
  await page.getByRole('button', { name: /^Filtros/ }).click();
  await page.getByRole('combobox', { name: 'Turma', exact: true }).selectOption('gpti-2026-1');
  await expect(page).toHaveURL(/turma=gpti-2026-1/);
  await expect(page.getByRole('table')).toHaveAccessibleName(/Gerência de Projetos/);
  await page.goBack();
  await expect(page.getByRole('table')).toHaveAccessibleName(/Interação Humano-Computador/);
  await page.goForward();
  await expect(page.getByRole('table')).toHaveAccessibleName(/Gerência de Projetos/);
  await page.reload();
  await expect(page.getByRole('table')).toHaveAccessibleName(/Gerência de Projetos/);
  await page.getByRole('button', { name: /Limpar filtros/ }).click();
  await expect(page.getByRole('table')).toHaveAccessibleName(/Interação Humano-Computador/);
});

test('coordenação cadastra curso e professor e persiste vínculos', async ({ page }) => {
  await login(page, 'coordinator');
  await page.goto('/coordenacao/cadastros');
  await page.getByRole('button', { name: 'Cadastrar' }).click();
  await expect(page.getByRole('alert')).toContainText('Confira os campos obrigatórios');
  await page.locator('input[name="nome"]').fill('Curso de Auditoria');
  await page.getByRole('combobox', { name: 'Área' }).selectOption('Tecnologia');
  await page.getByPlaceholder('Ex.: 40').fill('40');
  await page.getByRole('button', { name: 'Cadastrar' }).click();
  await expect(page.getByText('Cadastro salvo.')).toBeVisible();
  await page.getByRole('button', { name: 'Cadastrar módulos' }).click();
  await expect(page.locator('select[name="cursoId"]')).toHaveValue(/.+/);
  await page.locator('input[name="nome"]').fill('Módulo Auditoria');
  await page.getByRole('button', { name: 'Cadastrar', exact: true }).click();
  await page.getByRole('button', { name: 'Cadastrar conteúdos' }).click();
  await expect(page.locator('select[name="moduloId"]')).toHaveValue(/.+/);
  await page.locator('input[name="nome"]').fill('Conteúdo Auditoria');
  await page.getByRole('button', { name: 'Cadastrar', exact: true }).click();
  await expect(page.getByText('Cadastro salvo.')).toBeVisible();
  await page.goto('/coordenacao/licoes');
  await page.getByLabel('Buscar lições').fill('Conteúdo Auditoria');
  await expect(page.getByText('Conteúdo Auditoria')).toBeVisible();
  await page.goto('/coordenacao/cadastros');
  await page.getByLabel('Tipo de cadastro').selectOption('professor');
  await page.locator('input[name="nome"]').fill('Professor Auditoria');
  await page.getByLabel('CPF').fill('11111111111');
  await page.getByLabel('E-mail').fill('professor@example.com');
  await page.getByLabel('Telefone').fill('34999999999');
  await page.getByRole('button', { name: 'Cadastrar' }).click();
  await expect(page.getByText('Informe um CPF válido.')).toBeVisible();
  await page.getByLabel('CPF').fill('12345678909');
  await page.getByRole('button', { name: 'Cadastrar' }).click();
  await expect(page.getByText('Cadastro salvo.')).toBeVisible();
  await page.goto('/coordenacao/vinculos');
  await page.getByLabel('Buscar turma').fill('Interação');
  await page.getByRole('combobox', { name: 'Turma', exact: true }).selectOption('ihc-2026-1');
  await page.getByLabel('Buscar professor').fill('Professor Auditoria');
  await page.getByText('Professor Auditoria', { exact: true }).click();
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
  const changes = page.getByRole('alertdialog', { name: 'Alterações não salvas' });
  await changes.getByRole('button', { name: 'Continuar editando' }).click();
  await expect(page.getByRole('checkbox', { name: 'Professor Auditoria' })).toBeChecked();
  await page.getByRole('button', { name: 'Salvar vínculos' }).click();
  await expect(page.getByText('Vínculos salvos.')).toBeVisible();
  await page.reload();
  await page.getByRole('combobox', { name: 'Turma', exact: true }).selectOption('ihc-2026-1');
  await expect(page.getByRole('checkbox', { name: 'Professor Auditoria' })).toBeChecked();
});

test('falha de armazenamento protege os dados e não simula sucesso', async ({ page }) => {
  await login(page);
  await page.evaluate(() => localStorage.setItem('ipb-alunos-v2', '{"formato":"inválido"}'));
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('Os dados originais foram preservados');
  await page.goto(`${ihc}/alunos/novo`);
  await page.locator('[formcontrolname="name"]').fill('Aluno não gravado');
  await page.getByRole('button', { name: 'Salvar aluno' }).click();
  await expect(page.getByText(/Não foi possível salvar/)).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('ipb-alunos-v2'))).toBe(
    '{"formato":"inválido"}',
  );
});

test('uma turma passa por criação, arquivamento, cancelamento de exclusão e exclusão', async ({
  page,
}) => {
  await login(page);
  await page.getByRole('link', { name: 'Nova turma' }).click();
  const next = page.getByRole('button', { name: 'Próxima etapa' });
  const cancel = page.getByRole('link', { name: 'Cancelar' });
  const desktop = page.viewportSize()!;
  await expect(next).toBeVisible();
  for (const width of [320, desktop.width]) {
    await page.setViewportSize({ ...desktop, width });
    const left = (await cancel.boundingBox())!;
    const right = (await next.boundingBox())!;
    expect(left.x + left.width).toBeLessThan(right.x);
    expect(Math.abs(left.y + left.height / 2 - right.y - right.height / 2)).toBeLessThan(1);
    for (const [action, trailing] of [
      [cancel, false],
      [next, true],
    ] as const) {
      const iconOnRight = await action.evaluate((element) => {
        const icon = element.querySelector('.material-symbols-outlined')!;
        const label = Array.from(element.childNodes).find(
          (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
        )!;
        const range = document.createRange();
        range.selectNodeContents(label);
        return icon.getBoundingClientRect().left >= range.getBoundingClientRect().right;
      });
      expect(iconOnRight).toBe(trailing);
    }
  }
  await page.locator('[formcontrolname="nome"]').fill('Turma de Auditoria');
  await page.getByRole('combobox', { name: 'Faixa etária' }).selectOption('Adultos');
  await page.getByRole('combobox', { name: 'Modalidade' }).selectOption('Presencial');
  await page
    .locator('select[formcontrolname="cursoId"]')
    .selectOption({ label: 'Sistemas de Informação' });
  await page.locator('select[formcontrolname="moduloId"]').selectOption('ihc');
  await next.click();
  const steps = page.getByRole('navigation', { name: 'Etapas do formulário' });
  await steps.getByRole('button', { name: /Dados da turma/ }).click();
  await page.locator('[formcontrolname="nome"]').clear();
  await steps.getByRole('button', { name: /Horários/ }).click();
  await expect(page.getByRole('alert')).toContainText('Preencha os dados obrigatórios');
  await page.locator('[formcontrolname="nome"]').fill('Turma de Auditoria');
  await steps.getByRole('button', { name: /Horários/ }).click();
  await next.click();
  await expect(page.getByRole('alert')).toContainText('Selecione um dia');
  await page.getByRole('checkbox', { name: 'Segunda-feira' }).press('Space');
  await page.getByRole('checkbox', { name: 'Quarta-feira' }).press('Space');
  const scheduleDays = page.locator('.schedule-day');
  await expect(scheduleDays).toHaveCount(2);
  const [firstDay, secondDay] = await scheduleDays.evaluateAll((days) =>
    days.map((day) => {
      const { top, bottom } = day.getBoundingClientRect();
      return { top, bottom, background: getComputedStyle(day).backgroundColor };
    }),
  );
  expect(secondDay.top - firstDay.bottom).toBeGreaterThanOrEqual(24);
  expect(firstDay.background).not.toBe(secondDay.background);
  await next.click();
  await page
    .getByRole('group', { name: 'Alunos da turma' })
    .getByRole('checkbox')
    .first()
    .press('Space');
  await page.getByRole('button', { name: 'Salvar turma' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Turma de Auditoria');
  const newClass = new URL(page.url()).pathname.replace('/visao-geral', '');
  await page.goto(`${newClass}/gerenciar`);
  await next.click();
  await next.click();
  await page.locator('input[formcontrolname="ativa"]').uncheck();
  await page.getByRole('button', { name: 'Salvar turma' }).click();
  const dialog = page.getByRole('alertdialog');
  await dialog.getByRole('button', { name: 'Arquivar turma', exact: true }).click();
  await expect(page.getByText('Arquivada', { exact: true })).toBeVisible();
  await page.goto('/turmas');
  const remove = page.getByRole('button', { name: 'Excluir Turma de Auditoria' });
  await remove.click();
  await dialog.getByRole('button', { name: 'Manter turma' }).click();
  await expect(remove).toBeVisible();
  await remove.click();
  await dialog.getByRole('button', { name: 'Excluir turma', exact: true }).click();
  await expect(page.getByText('Turma excluída.')).toBeVisible();
  await page.goto(newClass);
  await expect(page.getByText('Turma não encontrada ou sem permissão de acesso.')).toBeVisible();
});

test('seletor de alunos mantém a seleção entre buscas e aplica ações em massa aos resultados', async ({
  page,
}) => {
  await login(page);
  await page.evaluate(() => {
    const students = JSON.parse(localStorage.getItem('ipb-alunos-v2') ?? '[]') as unknown[];
    localStorage.setItem('ipb-alunos-v2', JSON.stringify(students.reverse()));
  });
  await page.goto(`${ihc}/gerenciar`);
  const next = page.getByRole('button', { name: 'Próxima etapa' });
  await next.click();
  await next.click();

  const picker = page.getByRole('group', { name: 'Alunos da turma' });
  const list = picker.getByRole('region', { name: 'Lista de alunos' });
  const search = picker.getByRole('searchbox', { name: 'Pesquisar por nome' });
  const all = picker.getByRole('button', { name: /^Todos/ });
  const selected = picker.getByRole('button', { name: /^Selecionados/ });
  const selectAll = picker.getByRole('button', { name: 'Selecionar todos' });
  const clear = picker.getByRole('button', { name: 'Limpar seleção' });
  const count = picker.getByRole('status');
  const alice = list.getByRole('checkbox', { name: 'Alice Moreira Campos' });
  const andre = list.getByRole('checkbox', { name: 'André Luiz Nogueira' });
  const save = page.getByRole('button', { name: 'Salvar turma' });

  await expect(count).toContainText('5 de 5');
  await expect(all).toHaveText('Todos (5)');
  await expect(selected).toHaveText('Selecionados (5)');
  await expect(selectAll).toBeDisabled();
  const names = await list
    .getByRole('checkbox')
    .evaluateAll((inputs: HTMLInputElement[]) =>
      inputs.map((input) => input.labels?.[0]?.textContent?.trim() ?? ''),
    );
  expect(names).toEqual([...names].sort(new Intl.Collator('pt-BR').compare));

  const columns = () =>
    list
      .getByRole('list')
      .evaluate((element) => getComputedStyle(element).gridTemplateColumns.split(' ').length);
  expect(await columns()).toBe(2);
  const desktop = page.viewportSize()!;
  await page.setViewportSize({ width: 320, height: 640 });
  expect(await columns()).toBe(1);
  await expect(list).toBeVisible();
  expect(
    await picker.evaluate(() => document.documentElement.scrollWidth === window.innerWidth),
  ).toBe(true);
  await page.setViewportSize(desktop);

  await clear.click();
  await expect(count).toContainText('0 de 5');
  await save.click();
  await expect(page.getByRole('alert')).toContainText('Selecione pelo menos um aluno.');
  await list.getByText('Alice Moreira Campos').click();
  await expect(alice).toBeChecked();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await search.fill('  ANDRE  ');
  await search.press('Enter');
  await expect(page).toHaveURL(/\/gerenciar$/);
  await expect(list.getByRole('checkbox')).toHaveCount(1);
  await expect(andre).not.toBeChecked();
  await expect(
    picker.getByText(/ações em massa se aplicam apenas aos resultados exibidos/),
  ).toBeVisible();
  await selectAll.click();
  await expect(andre).toBeChecked();
  await expect(count).toContainText('2 de 5');
  await clear.click();
  await expect(andre).not.toBeChecked();
  await expect(count).toContainText('1 de 5');
  await selected.click();
  await expect(selected).toHaveAttribute('aria-pressed', 'true');
  await expect(picker.getByText('Nenhum aluno encontrado.')).toBeVisible();
  await expect(selectAll).toBeDisabled();
  await expect(clear).toBeDisabled();
  await search.clear();
  await expect(alice).toBeChecked();
  await alice.press('Space');
  await expect(picker.getByText('Nenhum aluno selecionado.')).toBeVisible();
  await expect(selected).toBeFocused();
  await all.press('Enter');
  await expect(all).toHaveAttribute('aria-pressed', 'true');
  await search.fill('nenhum-resultado');
  await expect(picker.getByText('Nenhum aluno encontrado.')).toBeVisible();
  await expect(count).toContainText('0 na lista');
  await search.clear();
  await selectAll.click();
  await expect(count).toContainText('5 de 5');
  await expect(alice).toBeChecked();
  await expect(andre).toBeChecked();
});

test('confirmação foca a desistência, mantém registros ao fechar e permite tentar novamente após falha', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await login(page);
  const remove = page.getByRole('button', { name: /^Excluir Interação/ });
  const dialog = page.getByRole('alertdialog', { name: 'Excluir esta turma?' });
  const keep = dialog.getByRole('button', { name: 'Manter turma' });
  await remove.click();
  await expect(keep).toBeFocused();
  await expect(dialog).toHaveAccessibleDescription(/registros de aulas, frequência e avaliações/);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(remove).toBeFocused();
  await remove.click();
  await dialog.getByRole('button', { name: 'Fechar janela' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(remove).toBeVisible();
  await remove.click();
  await expect(keep).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(dialog).toHaveCount(0);
  await expect(remove).toBeVisible();
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'ipb-turmas-v2') throw new Error('Detalhe interno de armazenamento');
      original.call(this, key, value);
    };
  });
  await remove.click();
  await dialog.getByRole('button', { name: 'Excluir turma' }).click();
  await expect(page.getByRole('alert')).toContainText('Verifique o armazenamento do navegador');
  await expect(page.getByText('Detalhe interno de armazenamento')).toHaveCount(0);
  await expect(remove).toBeVisible();
  await page.reload();
  await remove.click();
  await dialog.getByRole('button', { name: 'Excluir turma' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Turma excluída.' })).toBeVisible();
  await expect(remove).toHaveCount(0);
});

test('sair de um formulário mantém os dados após Escape, fechamento e falha ao salvar', async ({
  page,
}) => {
  await login(page);
  await page.goto(`${ihc}/alunos/novo`);
  const input = page.getByRole('textbox', { name: 'Nome do aluno' });
  await input.fill('Rascunho para preservar');
  const cancel = page.getByRole('link', { name: 'Cancelar', exact: true });
  const modal = page.getByRole('alertdialog', { name: 'Alterações não salvas' });
  const discard = modal.getByRole('button', { name: 'Sair sem salvar' });
  const keep = modal.getByRole('button', { name: 'Continuar editando' });
  const save = modal.getByRole('button', { name: 'Salvar e sair' });
  await cancel.click();
  await expect(keep).toBeFocused();
  await expect(save).toHaveClass(/\bprimary\b/);
  await expect(keep).not.toHaveClass(/\bdanger\b/);
  await expect(discard).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await page.keyboard.press('Escape');
  await expect(cancel).toBeFocused();
  await expect(input).toHaveValue('Rascunho para preservar');
  await cancel.click();
  await modal.getByRole('button', { name: 'Fechar janela' }).click();
  await expect(modal).toHaveCount(0);
  await expect(input).toHaveValue('Rascunho para preservar');
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'ipb-alunos-v2') throw new Error('Falha de gravação simulada');
      original.call(this, key, value);
    };
  });
  await cancel.click();
  await save.click();
  await expect(page.getByRole('alert')).toContainText('Não foi possível salvar');
  await expect(page).toHaveURL(/\/alunos\/novo$/);
  await expect(input).toHaveValue('Rascunho para preservar');
  await cancel.click();
  await discard.click();
  await expect(page).toHaveURL(/\/alunos$/);
  await expect(page.getByText('Rascunho para preservar', { exact: true })).toHaveCount(0);
});

test('o cadastro distingue erros de campo, aceita mensagens longas e limpa o aviso ao editar', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await login(page, 'coordinator');
  await page.goto('/coordenacao/cadastros');
  await page.getByRole('button', { name: 'Cadastrar' }).click();
  const name = page.locator('input[name="nome"]');
  await expect(name).toHaveAttribute('aria-invalid', 'true');
  await expect(name).toHaveAccessibleDescription('Preencha este campo.');
  await expect(page.getByRole('alert')).toContainText('Confira os campos obrigatórios');
  const identifier = 'Curso' + 'X'.repeat(130);
  await name.fill(identifier);
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.getByRole('combobox', { name: 'Área' }).selectOption('Educação');
  await page.getByPlaceholder('Ex.: 40').fill('40');
  await page.getByRole('button', { name: 'Cadastrar' }).click();
  await expect(page.getByText('Cadastro salvo.')).toBeVisible();
  await name.fill(identifier);
  await page.getByRole('combobox', { name: 'Área' }).selectOption('Educação');
  await page.getByPlaceholder('Ex.: 40').fill('-1');
  await page.getByRole('button', { name: 'Cadastrar' }).click();
  const alert = page.getByRole('alert');
  await expect(alert).toContainText('Confira os campos obrigatórios');
  expect(
    await alert.evaluate((element) => {
      const copy = element.querySelector('p')!;
      copy.textContent = 'Confira os valores informados. ' + 'Identificador'.repeat(50);
      return element.scrollWidth <= element.clientWidth + 1;
    }),
  ).toBe(true);
});

test('consulta de CEP valida entrada, preenche endereço e permite preenchimento manual após falha', async ({
  page,
}) => {
  await login(page);
  await page.goto(`${ihc}/alunos/novo`);
  const search = page.getByRole('button', { name: 'Buscar endereço pelo CEP' });
  await search.click();
  await expect(page.getByText('Informe um CEP com 8 dígitos.')).toBeVisible();
  await page.route('https://viacep.com.br/ws/38400000/json/', (route) =>
    route.fulfill({
      json: {
        localidade: 'Uberlândia',
        uf: 'MG',
        logradouro: 'Rua da Auditoria',
        bairro: 'Centro',
      },
    }),
  );
  await page.getByRole('textbox', { name: 'CEP', exact: true }).fill('38400000');
  await search.click();
  await expect(page.getByRole('textbox', { name: 'Cidade' })).toHaveValue('Uberlândia');
  await expect(page.getByRole('textbox', { name: 'UF' })).toHaveValue('MG');
  await page.route('https://viacep.com.br/ws/38400001/json/', (route) => route.abort());
  await page.getByRole('textbox', { name: 'CEP', exact: true }).fill('38400001');
  await search.click();
  await expect(page.getByText(/preencha o endereço manualmente/)).toBeVisible();
  await page.getByRole('textbox', { name: 'Cidade' }).fill('Araguari');
  await expect(page.getByRole('textbox', { name: 'Cidade' })).toHaveValue('Araguari');
});

for (const width of [320, 768, 1024, 1440]) {
  test(`as páginas mantêm o conteúdo usável a ${width}px`, async ({ page }) => {
    test.setTimeout(75_000);
    const messages: string[] = [];
    page.on('pageerror', (error) => messages.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error' || message.type() === 'warning') messages.push(message.text());
    });
    await login(page, 'coordinator');
    const paths = [
      '/turmas',
      `${ihc}/visao-geral`,
      `${ihc}/alunos`,
      `${ihc}/alunos/novo`,
      `${ihc}/aulas`,
      `${ihc}/aulas/nova`,
      `${ihc}/frequencia?data=2026-04-01`,
      `${ihc}/avaliacoes`,
      `${ihc}/registros/${firstLesson}`,
      `${ihc}/registros/${firstLesson}/frequencia`,
      `${ihc}/registros/${firstLesson}/avaliacoes`,
      `${ihc}/gerenciar`,
      '/turma-form',
      '/perfil',
      '/pontos-mensais',
      '/coordenacao',
      '/coordenacao/cadastros',
      '/coordenacao/vinculos',
      '/uma-rota-inexistente',
    ];
    await page.setViewportSize({ width, height: 800 });
    for (const path of paths) {
      await page.goto(path, { waitUntil: 'domcontentloaded' });
      await expect(
        page.getByRole('heading', { level: 1 }).filter({ hasNotText: 'Bem-vindo ao IPB' }),
      ).toBeVisible();
      await expect(page.getByRole('main')).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        path,
      ).toBeLessThanOrEqual(width);
    }
    expect(messages).toEqual([]);
  });
}

test('menu móvel e atalho funcionam pelo teclado em URL interna', async ({ page }) => {
  await login(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(gpti);
  await page.getByRole('button', { name: 'Abrir menu de navegação' }).press('Enter');
  await expect(
    page.getByRole('navigation', { name: 'Menu principal' }).getByRole('link', { name: 'Turmas' }),
  ).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Abrir menu de navegação' })).toBeFocused();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Visão geral');
  const path = page.url();
  await page.getByRole('link', { name: 'Pular para o conteúdo' }).press('Enter');
  await expect(page.locator('#page-content')).toBeFocused();
  expect(page.url()).toBe(path);
});
