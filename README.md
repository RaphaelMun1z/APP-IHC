# IPB

Aplicação pedagógica em Angular para gestão de turmas, registro de aulas, frequência, avaliação observacional e auditoria. A identidade visual original, os assets e os dados locais foram mantidos.

## Executar

Requer Node.js `^22.22.3`, `^24.15.0` ou `^26.0.0` e npm. O projeto usa Angular **22.2.6**, Angular CLI/build **22.2.7** e TypeScript **6.0**; as versões exatas das dependências estão no `package-lock.json`.

```sh
npm ci
npm run dev
```

Abra `http://127.0.0.1:4173`. `npm start` também inicia o desenvolvimento. Para outra porta: `npx ng serve --host 127.0.0.1 --port 4200`.

**Contas públicas de demonstração**

| Perfil                   | Usuário           | Senha           |
| ------------------------ | ----------------- | --------------- |
| João Batista (professor) | `joao.batista`    | `IhcGpti2026!`  |
| Coordenação              | `coordenacao.ipb` | `CoordIPB2026!` |

O cenário 2026/1 mostra João Batista como professor de **Interação Humano-Computador** às segundas e terças e de **Gerência de Projetos de Tecnologia da Informação** às segundas e quartas. As turmas têm os mesmos dez alunos fictícios e dez aulas cada, com frequência e avaliações de exemplo. [Ementa de IHC](https://facom.ufu.br/system/files/conteudo/gbc211-interacao-humano-computador.pdf) · [Ementa de GPTI](https://facom.ufu.br/system/files/conteudo/sei_5134028_ficha_de_componente_curricular_gbc208.pdf)

Em **Coordenação**, cadastre cursos, módulos, lições, professores e coordenadores. Cada turma pode ter vários professores vinculados. No perfil de professor, novas turmas usam automaticamente a conta conectada. Cadastros de pessoas no catálogo representam dados pedagógicos. As contas de demonstração são independentes.

Os dados do aluno podem ser editados na aba **Alunos** da turma. Novos vínculos recebem a data de matrícula. Matrículas antigas aparecem com a data como não informada.

O professor pode preparar aulas futuras nos dias da semana previstos na grade da turma. A frequência mensal mostra os dias da grade e de aulas cadastradas. É possível editar a chamada de uma aula cadastrada hoje diretamente. Para aulas anteriores ou futuras, é necessário desbloquear a data antes de marcar.

Em **Lançamento de horas-aula**, a aula entra no total do mês após salvar a chamada com pelo menos uma presença ou falta na mesma turma e data. A duração usa o horário do dia da aula. Registros antigos sem duração salva usam a grade atual, com o horário padrão da turma para datas fora da grade. O professor consulta suas aulas e a coordenação pode consultar o total geral ou por professor.

## Integração REST e troca da fonte

A aplicação funciona sem backend por padrão. Em `src/environments/environment.ts`, `api.mode` seleciona `mock` ou `api`, e `api.baseUrl` define a URL do futuro backend. Com a URL configurada, basta alterar `mode`; componentes e contratos permanecem iguais. O mesmo ambiente é usado no desenvolvimento e no build de produção. A latência e as falhas simuladas também ficam nessa configuração.

Consulte [docs/openapi.yaml](docs/openapi.yaml) para os contratos HTTP, exemplos e regras. Cookie de sessão, CORS/CSRF, expiração e concorrência precisam ser validados com o futuro backend. Os dados da demonstração ficam no navegador e os IDs existentes são preservados.

Para exercer o FetchBackend real contra uma simulação HTTP local, use o Postman CLI 1.75 ou posterior. Em um terminal:

```sh
npm run mock:transport
```

## Publicar no GitHub Pages

O repositório publica automaticamente no GitHub Pages a cada push para `main` pelo workflow `.github/workflows/deploy-github-pages.yml`. Ative **Settings → Pages → Build and deployment → GitHub Actions** na configuração do repositório. O build usa a base `/APP-IHC/`, conforme o nome deste repositório. Para outro nome, ajuste a opção `--base-href` em `build:github-pages` no `package.json`.

O build cria `404.html` junto ao `index.html` e restaura a rota original antes de iniciar o Angular. Assim, abrir, atualizar e compartilhar uma URL interna funciona no GitHub Pages sem mudar as URLs para fragmentos. Para gerar o pacote localmente, use `npm run build:github-pages`; os arquivos ficam em `dist/ipb-app/browser`.

## Build e verificações

```sh
npm run build
npm run lint
npm run format:check
npm audit
```

O build de produção fica em `dist/ipb-app/browser`. Para examiná-lo localmente:

```sh
npm run preview
```

Abra `http://127.0.0.1:4175`. Em hospedagens estáticas, configure o fallback das rotas de navegação para `index.html`; arquivos e assets inexistentes devem continuar retornando 404.

## Organização

```text
src/
  app/
    core/
      api/            contratos, interceptors, estado e fonte mock
      auth/           autenticação HTTP, sessão e guards de acesso
      data/           persistência, validação e catálogo demonstrativo
      models/         contratos do domínio pedagógico compartilhado
      navigation/     proteção de alterações não salvas
    features/
      auth/           login
      classes/        turmas, alunos e regras de acesso às turmas
      lessons/        formulário de aula em três etapas
      attendance/     calendário de frequência e marcações
      assessments/    avaliação por aluno e critério
      history/        projeção e detalhes dos registros
      coordination/   gestão, criação, edição e arquivamento
    layouts/          navegação lateral e opções da conta
    shared/           feedback, diálogo, página 404 e utilitários
  environments/       alternância mock/api, URL base, timeout e latência
  styles/             SCSS global, tokens e regra responsiva compartilhada
public/assets/        imagens originais
scripts/              preview, build e simulação de transporte
docs/                 especificação OpenAPI 3.1
postman/simulations/   simulação opcional de transporte HTTP local
```

## Decisões arquiteturais

- Componentes standalone com `OnPush`, Signals e renderização zoneless padrão do Angular. Os templates usam `@if`, `@for`, `@switch`, bindings e eventos Angular.
- Cada funcionalidade tem seus componentes, estilos e, quando há regras/dados próprios, um store injetável. A agregação da auditoria consulta os stores de aula, frequência e avaliação. O serviço de turmas centraliza o acesso às turmas e a exclusão dos registros associados, sem dependências circulares.
- Contratos usados por várias funcionalidades ficam em `core/models`; o catálogo preserva cursos, módulos, professores, critérios e alunos existentes. Formulários de edição usam Reactive Forms tipados. `computed` calcula estados derivados sem acesso ao armazenamento; `effect` só sincroniza a API nativa do diálogo. `toSignal` acompanha mudanças do formulário sem subscriptions manuais.
- Angular Router carrega páginas sob demanda. Guards protegem sessão, existência da turma e saída de formulários alterados. URLs antigas como `/registro-aula.html?turma=6a` continuam funcionando e preservam os parâmetros. Rotas desconhecidas exibem uma página 404.
- SCSS encapsulado mantém os estilos das telas. Tokens centralizam a paleta e os valores globais. Tailwind, Flowbite, scripts de montagem de HTML e arquivos estáticos substituídos foram removidos. Nos celulares, as colunas fixas das tabelas foram ajustadas para permitir acessar as marcações.
- Os componentes usam stores de aplicação, que chamam serviços por domínio com HttpClient. Interceptors funcionais centralizam credenciais, timeout, erros e seleção da fonte. Em modo mock, repositórios preservam as regras e transações da persistência anterior. Em modo api, as mesmas requisições seguem para o servidor. A auditoria continua uma projeção dos snapshots HTTP; não há backend implementado nem repetição automática de mutações.

## Dados e compatibilidade

Em modo mock, os dados pedagógicos ficam no `localStorage` e a sessão demonstrativa no `sessionStorage`. Na primeira execução com o cenário 2026/1, o app troca as turmas antigas de demonstração e os registros vinculados a elas. As demais turmas e seus registros são preservados. No modo API, a sessão é validada por HTTP e os dados vêm do servidor.

Para continuar usando dados de uma instalação anterior, sirva a aplicação na mesma origem (protocolo, host e porta) e no mesmo perfil do navegador. A migração dos arquivos não copia armazenamento entre origens.

As gravações validam a existência e situação da turma, datas e entradas relevantes. Aulas duplicadas por turma/data são rejeitadas. Arquivar preserva o histórico; excluir remove turma e registros associados. Marcas históricas de alunos removidos da turma permanecem consultáveis. Uma falha em gravação composta tenta restaurar os valores anteriores; uma falha nessa restauração é exibida. Dados inválidos são mantidos no armazenamento e sua sobrescrita é bloqueada, com mensagem visível. Para recuperação, preserve/exporte os valores originais antes de corrigi-los e recarregue a aplicação após a correção.

O modo mock padrão é uma demonstração local, sem autenticação em servidor. A credencial pública de teste não representa um segredo. Nenhuma senha é persistida. As fontes Inter e Material Symbols continuam vindo do Google Fonts, como na interface original; requerem rede para sua aparência exata.

O override de `minimatch` para `^11.0.1`, limitado a `@typescript-eslint/typescript-estree`, corrige a dependência transitiva apontada pela auditoria. A compatibilidade foi exercitada pelo lint e pelos testes; remova o override quando o upstream adotar a versão corrigida.
