# Playwright — B2B novoupteste

Os 262 IDs do catálogo estão registrados no Playwright e ligados a handlers com ações e asserções em lib/flows.cjs. Os 65 casos PAX foram reescritos para a massaHOM*. A entrega inicial foi revisada quanto à estrutura dos arquivos e à sintaxe JavaScript; posteriormente, cenários individuais receberam ajustes e execuções pontuais. **Isso não comprova a execução ou aprovação dos 262 casos.**

Há **176 casos sem arquivo adicional de fixture** e **86 que exigem fixture/oráculo específico** além das credenciais e da massa base. Isso é diferente dos 66 cenários condicionais do catálogo: a automação também precisa de algumas seleções de UI e referências numéricas que o catálogo não fixava. Um teste pode falhar ou exigir ajuste de seletor na primeira execução; código escrito não equivale a homologação. Alguns cenários amplos têm cobertura parcial no handler, detalhada em LIMITACOES.md.

## Versionamento

O repositório contém código, catálogo de cenários e exemplos de configuração. O `.gitignore` exclui credenciais em `.env`, fixtures `*.local.json`, dependências, relatórios, evidências e diagnósticos temporários. Após clonar, configure os arquivos locais seguindo as instruções abaixo. Não inclua senhas, tokens ou evidências autenticadas nos commits.

## Preparar

1. Abra esta pasta em um terminal e execute `npm ci --ignore-scripts`.
2. Copie `.env.example` para `.env` e informe B2B_PASSWORD e PGPASSWORD. Não envie esse arquivo para repositório. O projeto exige novoupteste/wmw; recusa banco/schema/host de referência.
3. Use o Chrome instalado. Se necessário, ajuste B2B_BROWSER. Confie no certificado interno; a opção B2B_IGNORE_TLS=1 é restrita aos contextos de teste.
4. Consulte fixtures/requisitos.json. Para os casos listados, copie apenas as entradas que for preparar de cases.example.json para cases.local.json e preencha valores reais. Valoresnull são deliberadamente inválidos; não são oráculos aprovados.
5. Confira se os carrinhos dos clientes usados estão vazios. A suíte recusa apagar carrinho preexistente e tenta remover somente itens inseridos pela própria execução.

## Executar quando desejar

```powershell
npm run test:smoke
npm run test:headed -- --grep B2B-031
npm test -- --grep B2B-198
npm run report
```

Esses comandos não foram executados na entrega. O smoke contém 13 casos e inclui autenticação; o aceite de política pode persistir flag/data caso B2B_ACCEPT_PRIVACY=1. A suíte é sequencial, umworker e semretries para reduzir interferências/duplicações. Não execute vários processos contra o mesmo EXPERT em paralelo.

B2B_ORDER_TESTS=0 bloqueia casos que emitem ou alteram pedidos descartáveis. Para executá-los depois, configure 1 e mantenha integrações externas inativas. A suíte registra IDs criados; **não apaga pedidos automaticamente**. O cancelamento exige fluxo suportado, seletores próprios e pedido descartável; nunca usa pedidos 1/2/3 para edição/cancelamento. Casos de concorrência criam dois contextos e exigem massa isolada.

## Resultados

- APROVADO: asserções executadas e satisfeitas.
- BLOQUEADO: erro com prefixoPRECONDICAO, como fixture ausente, credencial vazia ou pedido não autorizado pela configuração de execução.
- FALHOU: erro/assertion de aplicação ou automação; analisar evidência.
- NÃO EXECUTADO: caso que não rodou.

O reporter grava resultados.json e o relatórioHTML. Não há test.skip/test.fixme nem fallback que aprove teste sem asserção. Nenhum resultado anteriorPAX foi copiado como aprovação. Screenshots de falha podem conter dados do ambiente autenticado; trace/vídeo ficam desligados.

## Estrutura

- tests/catalogo.spec.cjs: registra cada ID, anexa especificação e chama handler correspondente.
- lib/flows.cjs: ações e asserções dos 262 casos, com famílias parametrizadas de fronteiras.
- lib/portal.cjs: autenticação/contexto, produto/local/tipo/unidade, carrinho, entrega, pagamento, limpeza e fechamento.
- lib/db.cjs: SELECTs para evidências; conexões PostgreSQL somente leitura e com timeout.
- lib/account-unlock.cjs: prepara a conta ativa da fixture exclusivamente em novoupteste/wmw: B2B-005 inicia com `flbloqueado='N'` e B2B-006 com `flbloqueado='S'`. Ambos desbloqueiam a conta ao finalizar, inclusive em caso de falha. Rejeita EXPERT e contas ausentes/ambiguas.
- lib/recipe.cjs: carregamento de fixture e utilitário de operações permitidas, semexecução de código arbitrário.
- fixtures/cenarios.json: especificação dos 262 casos; parametros-base.json: valores da carga.
- cobertura.csv e IMPLEMENTACAO.json: inventário de implementação e dependências.

Os seletores iniciais foram obtidos por leitura dos templates e scripts da versão instalada, sem navegar/testar o ambiente. O fluxo de inclusão considera PRM119; não usa a inclusão tradicional como se fosse equivalente. Consulte LIMITACOES.md antes de considerar cobertura integral.


## Revisão: acesso anônimo desligado

O ambiente atual usa PRM118 `usa=N`. `openLogin()` abre a raiz `/up-client/`, espera a configuração no navegador e confere `.up-header-public wmw-login`, e-mail, senha e Entrar. Não usa `/login` nem tenta abrir o menu público. A ausência da sessão HOMPUB e de produtos antes da autenticação faz parte das asserções.

B2B-066 verifica essa tela; B2B-067 verifica proteção do catálogo por URL direta. Os casos068–073 e094 exigem modo público e retornam BLOQUEADO por pré-condição nesta configuração; a suíte não liga o parâmetro. Os outros casos de login e compra usam a nova abertura. Nenhum teste foi executado para validar esta revisão.

Para executar somente os casos de login:

```powershell
npm.cmd run test:headed -- --grep "B2B-(001|002|003|004|007|066|067)"
```


## Configuração antes da abertura do Chrome

O arquivo.env é carregado pelo caminho da suíte. O global-setup verifica as variáveis antes de abrir o navegador. PGPASSWORD vazio bloqueia a execução com mensagem no PowerShell, sem abrir Chrome em branco. Senhas que contêm# devem ser colocadas entre aspas no.env. O arquivo.env local não faz parte do pacote.


## Relatórios Allure e HTML

A integração está instalada. Consulte INTEGRACAO-ALLURE.md para evidências, categorias e histórico. Use `npm.cmd run allure:abrir` para abrir o relatório já gerado, sem executar testes; `npm.cmd run test:relatorio -- --grep "B2B-008"` executa esse cenário e gera os relatórios ao terminar. O HTML nativo continua em `npm.cmd run report`.
