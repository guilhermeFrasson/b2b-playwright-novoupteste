# Playwright HTML + Allure - como usar

Integração instalada em 30/10/2026 na suíte do novoupteste. Não foram executados testes do B2B para instalar ou conferir a integração. O primeiro relatório foi gerado importando o único resultado real que estava salvo em resultados.json: B2B-008 com falha.

## Abrir o Allure já disponível

Na pasta da suíte, execute:

```powershell
npm.cmd run allure:abrir
```

O Allure será servido localmente na porta 9173. Mantenha o terminal aberto; Ctrl+C encerra o servidor. Esse comando somente abre o relatório e não executa testes.

## Executar e gerar os dois relatórios

```powershell
npm.cmd run test:relatorio -- --grep "B2B-008"
```

Esse comando executará o teste quando você acioná-lo, em modo headless, e tentará gerar o Allure ao terminar, inclusive quando houver falha. O HTML nativo do Playwright continua sendo produzido. O código de saída do comando continua indicando a falha; gerar relatório não transforma teste reprovado em aprovado.

Outros comandos já foram integrados à geração:

```powershell
npm.cmd run test:smoke
npm.cmd run test:headed -- --grep "B2B-031"
npm.cmd test
```

Não use npm test apenas para abrir um relatório: ele executa a suíte inteira. Para abrir o HTML nativo:

```powershell
npm.cmd run report
```

Para gerar Allure manualmente a partir dos resultados já gravados:

```powershell
npm.cmd run allure:gerar
```

A interface npm run test:ui continua disponível. Para uma rodada reproduzível com geração automática e histórico, prefira os comandos de execução acima; depois abra os relatórios. A geração manual só usa o que estiver efetivamente gravado em allure-results, não o que aparece apenas na interface.

## Onde encontrar o motivo da falha

No Allure, abra Suites ou Categories, selecione o cenário e examine:

1. ID e módulo do cenário, massa e resultado esperado.
2. Mensagem e pilha do erro; valores esperado/obtido quando a asserção os fornece.
3. Passos nomeados: login, seleção de cliente, produto, local, tipo, unidade, carrinho, entrega e pagamento.
4. Anexos: especificação, diagnóstico, orientação de investigação, capturas e vídeo de falha quando produzidos pela execução.
5. Histórico e tendência para o mesmo ID nas execuções preservadas.

A captura `antes-da-limpeza`, quando disponível, mostra o estado antes de o teste tentar restaurar o carrinho. A captura `tela-no-erro` pode ocorrer depois dessa limpeza. O diagnóstico inclui erros de JavaScript, console de erro, respostasHTTP400+ e falhas de requisição, com volume limitado; não registra corpo de requisição/resposta nem parâmetros de URL.

## Categorias e limites da interpretação

- **Pré-condição ou dados pendentes:** arquivo de fixture, credenciais, modo público ou liberação de pedidos ausente. No Allure pode aparecer com estado técnicoBroken; a categoria explica o bloqueio. O JSON em português mantém BLOQUEADO.
- **Elemento, seleção ou fluxo não encontrado:** seletor não encontrou o conteúdo esperado. Pode ser seletor incorreto, contexto/massa, retorno vazio ou falha da aplicação.
- **Comunicação ou ambiente:** rede, serviço, certificado ou conexão.
- **Consulta ou estrutura do banco:** incompatibilidade da consulta/schema.
- **Tempo limite:** etapa não terminou no limite configurado.
- Outras divergências mantêm o erro original para investigação.

Essas categorias são triagem, não diagnóstico definitivo de defeito no B2B. A integração não corrige os cenários nem completa suas fixtures. Consulte LIMITACOES.md e fixtures/requisitos.json.

## Evidências e trace

Capturas são produzidas em falhas; vídeo é retido em falhas. Os passos não incluem valores de credenciais. Logs de texto são filtrados para as senhas do ambiente e campos sensíveis conhecidos.

Trace completo fica desligado por padrão. Se precisar de snapshots e rede detalhada, adicione B2B_TRACE=1 no.env e execute novamente o cenário. O trace pode incluir dados autenticados e parâmetros de ações; mantenha relatórios/evidências no ambiente interno. A integração não publica dados em serviço externo.

Não há como recuperar vídeo/trace de uma execução antiga que não os capturou. Na importação inicial foi anexado apenas o registro confirmado, sem associar imagens soltas de outras rodadas. A duração veio do registro anterior; os horários foram aproximados pela data do arquivo, com essa limitação indicada no anexo.

## Histórico

- Cada cenário tem historyId estável por banco/schema/ID, independente dos rótulos do título.
- A rodada anterior é arquivada em report-history/runs; relatórios Allure anteriores ficam em report-history/generated.
- O diretório history do Allure é preservado e levado para a próxima geração. O histórico começa com os registros realmente importados/produzidos; não reconstruímos execuções que não foram salvas.
- Gerar novamente os mesmos resultados não acrescenta uma rodada duplicada.
- Não misturamos resultados antigos soltos como se fossem testes da execução atual.
- Evite executar dois processos ao mesmo tempo na mesma pasta. Mantenha report-history para conservar a tendência e os relatórios arquivados.

O resultado em português continua em resultados.json. O resumo legível de cada nova execução fica em falhas-atuais.md. No relatório inicialmente importado, consulte a mensagem do B2B-008: a lista de clientes retornou zero elementos para o seletor que esperava um. Isso não identifica sozinho a causa do retorno vazio.

## Verificações realizadas nesta entrega

Dependências instaladas: allure-playwright 3.14.0, allure-js-commons 3.14.0 e allure-commandline 2.46.1. A ferramenta de geração respondeu à consulta de versão com o Java instalado. Foram feitas verificações de sintaxe e configuração, geração do relatório a partir do resultado real salvo e conferência de que a segunda geração não duplicou o histórico. Não foi feita execução ponta a ponta da nova captura de evidências.

## Referências oficiais

- Integração: https://allurereport.org/docs/playwright/
- Configuração e categorias: https://allurereport.org/docs/playwright-configuration/
- Histórico: https://allurereport.org/docs/history-and-retries/
- HTML do Playwright: https://playwright.dev/docs/test-reporters
