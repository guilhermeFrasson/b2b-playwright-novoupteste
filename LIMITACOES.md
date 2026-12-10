# Limites da implementação ainda sem execução

Não houve navegador, chamadaHTTP ou conexão ao banco nesta entrega. Não é possível declarar seletores funcionais nem testes aprovados sem execução.

Alguns casos amplos ainda têm asserções parciais, apesar de possuírem handler e ações em código:

- B2B-008/017: verificam sessão/tabela/local, base da tabela e preservação dos carrinhos; comparação independente dos preços finais depende dos casos específicos de preço.
- B2B-016: ordenação e modos têm código, mas paginação precisa de massa com mais de uma página e de asserção específica.
- B2B-026/027: verifica limitação no controle; falta tentativa persistida de quantidade101 para comprovar bloqueio também no servidor.
- B2B-028/124–129: comparam valores fornecidos por oráculo; referências devem ser calculadas fora da aplicação e preenchidas antes de rodar.
- B2B-039/044/048: endereço, transportadora e calendário usam modelos/seletores da instalação, mas mudança do relógio nas fronteiras18h e feriados ainda não foi implementada.
- B2B-062: confere reserva histórica e lista de estoques; não prova sozinho subtração exata no disponível.
- B2B-066–073: verificam público/privado no navegador; não constituem auditoria de autorização de todas as APIs.
- B2B-074–076: exigem cliente isolado com aceiteN; o aceite persiste e não é revogado automaticamente.
- B2B-088–103: cobrem blocos selecionados; não verificam exaustivamente todas as telas e audiências de cada sugestão.
- B2B-104/105: verificam título/pagamento e exibição monetária; a classificação visual completa de todos os estados ainda precisa ser ampliada.
- B2B-118–123: parte das asserções fiscais é apresentação/campo de origem; fórmula integral e precedência fiscal dependem de oráculo específico.
- B2B-133–135: dependem de quantidade e seletor do passo debrinde; o cenário de redução exige reconciliação do passo após editar o carrinho.
- B2B-151: lê tarefa inativa; não acessa nem inicia o agendador.
- B2B-156–159: exigem endpoint oficial. Conferência de IDs dofeed precisa do padrão de identificação correto.
- B2B-179–182: edição/inativação/cancelamento/concorrência exigem fluxo suportado e massa descartável; não foram preparados pedidos novos nesta entrega.
- B2B-185–189 e258–262: são contratos de configuração consultados no banco; não são prova funcional de todos os efeitos na interfaceAdmin.
- B2B-194: verifica navegação básica porTab e ausência de emissão involuntária; não é auditoria completa de acessibilidade.
- B2B-206–214: algumas fronteiras centesimais são impossíveis com pesos múltiplos de0,05 e quantidades inteiras; exigem massa adicional apropriada.
- B2B-215–229: bases monetárias exatas e isolamento dos mínimos/frete exigem combinações possíveis; não inventar preço esperado para fazer teste passar.

Assim, há262testes registrados com código, mas **não declarar262cenários integralmente automatizados ou prontos para execução sem preparação**. cobertura.csv identifica dependências de fixture; esta lista identifica asserções que ainda precisam ser ampliadas. Todos permanecem NÃO EXECUTADOS.
