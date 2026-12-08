# IPB

Aplicação pedagógica em Angular para gestão de turmas, registro de aulas, frequência, avaliação observacional e auditoria.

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
npm run typecheck
npm run format:check
npm audit
```

```sh
npx playwright install chromium
npm test
```

O Playwright executa testes unitários, integração de persistência e fluxos de navegador contra o build de produção. Use `npm run test:unit` para executar os testes sem navegador e `npm run test:e2e` para executar somente o portal.

O build de produção fica em `dist/ipb-app/browser`. Para examiná-lo localmente:

```sh
npm run preview
```

Abra `http://127.0.0.1:4175`. Em hospedagens estáticas, configure o fallback das rotas de navegação para `index.html`; arquivos e assets inexistentes devem continuar retornando 404.

## Organização

```text
src/
  app/
    academic/         snapshot pedagógico, carregamento e catálogo compartilhado
    core/
      api/            transporte HTTP, contratos e estado das requisições
        mock/         repositórios, dados e migrações demonstrativas
      auth/           autenticação HTTP, sessão e guards de acesso
      navigation/     retorno, rascunhos e proteção de alterações não salvas
    domain/           tipos, horários, matrículas e regras pedagógicas puras
    features/
      auth/           login
      classes/        turmas, alunos e consulta de CEP
      lessons/        edição de aula e navegação do registro
      attendance/     calendário, rascunho e chamada
      assessments/    avaliação por aluno e critério
      history/        projeção e detalhes dos registros
      coordination/   gestão de turmas, catálogo, cadastros e vínculos
      profile/        conta e horas-aula
    layouts/          estrutura do portal, cabeçalho e navegação
    shared/           componentes visuais e utilitários
  environments/       modo mock ou API, URL base, timeout e latência
  styles/             SCSS global, tokens e breakpoints
public/assets/        imagens e ícones
tests/                testes unitários, integração e navegador
scripts/              preview, build e simulação de transporte
docs/                 especificação OpenAPI 3.1
postman/simulations/  simulação HTTP local
```

## Decisões arquiteturais

- Componentes standalone com `OnPush`, Signals e renderização zoneless. As telas chamam stores por funcionalidade e os stores atualizam em conjunto os dados relacionados em `AcademicState`. A auditoria combina os registros de aula, frequência e avaliação a partir desse estado.
- As regras compartilhadas de horários, matrículas e aulas ficam em `domain`. A persistência demonstrativa fica no adaptador mock, carregado sob demanda pelo interceptor. O modo API usa os mesmos contratos e envia as requisições ao backend configurado.
- O Angular Router carrega as telas sob demanda. Os guards verificam sessão e acesso a turmas. As telas de edição confirmam a saída quando há dados pendentes, inclusive ao navegar para outro registro pelo histórico do navegador. As URLs legadas com `.html` preservam seus parâmetros.
- Os filtros mensais de frequência ficam na URL. A chamada de uma aula abre a data do registro e oferece acesso à visão mensal da turma.
- O SCSS encapsulado usa tokens de cor, tipografia, espaçamento e breakpoints. As animações usam recursos nativos do navegador e respeitam a preferência por redução de movimento.

## Dados e compatibilidade

Em modo mock, os dados pedagógicos ficam no `localStorage` e a sessão demonstrativa no `sessionStorage`. Na primeira execução com o cenário 2026/1, o app troca as turmas antigas de demonstração e os registros vinculados a elas. As demais turmas e seus registros são preservados. No modo API, a sessão é validada por HTTP e os dados vêm do servidor.

Para continuar usando dados de uma instalação anterior, sirva a aplicação na mesma origem (protocolo, host e porta) e no mesmo perfil do navegador. A migração dos arquivos não copia armazenamento entre origens.

As gravações validam a existência e situação da turma, datas e entradas relevantes. Aulas duplicadas por turma/data são rejeitadas. Arquivar preserva o histórico; excluir remove turma e registros associados. Marcas históricas de alunos removidos da turma permanecem consultáveis. Uma falha em gravação composta tenta restaurar os valores anteriores; uma falha nessa restauração é exibida. Dados inválidos são mantidos no armazenamento e sua sobrescrita é bloqueada, com mensagem visível. Para recuperação, preserve/exporte os valores originais antes de corrigi-los e recarregue a aplicação após a correção.

O modo mock padrão é uma demonstração local, sem autenticação em servidor. A credencial pública de teste não representa um segredo. Nenhuma senha é persistida. As fontes Inter e Material Symbols continuam vindo do Google Fonts, como na interface original; requerem rede para sua aparência exata.

O override de `minimatch` para `^11.0.1`, limitado a `@typescript-eslint/typescript-estree`, corrige a dependência transitiva apontada pela auditoria. A compatibilidade foi exercitada pelo lint e pelos testes; remova o override quando o upstream adotar a versão corrigida.
