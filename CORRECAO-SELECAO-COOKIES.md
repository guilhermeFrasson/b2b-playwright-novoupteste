# Ajuste de seleção e aviso de cookies

O helper aguardava exclusivamente uma linha de cliente, mesmo quando o B2B já havia selecionado o cliente e aberto/home. Como o tratamento de privacidade vinha depois, ele não era alcançado.

A revisão aceita a transição automática somente quando URL/home e sessão confirmam EXPERT, empresa1 e o cliente solicitado. No fluxo manual, mantém a conferência da linha e a confirmação. Depois trata exclusivamente o aviso wmw-lightbox.lightbox-cookie, usando EU ACEITO (#modalBtn), aguarda seu fechamento e, quando houver controle de política, confere a persistência do aceite.

Casos de aceite/recusa mantêm accept=false para testar o aviso diretamente. Não foram alterados parâmetros ou removidos controles do B2B. O HTTP400 observado no carregamento do menu permanece uma investigação separada.

Conferência desta revisão: sintaxe JavaScript. A execução funcional ainda precisa ser repetida na máquina do usuário, pois o executor do Codex foi bloqueado com spawn EPERM.
