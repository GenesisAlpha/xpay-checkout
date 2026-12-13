# Checkout XPAY

O checkout consulta a sessão, aplica a configuração visual da Store e permite escolher entre os métodos habilitados com fluxo implementado. O montante vem da sessão. A sessão distingue pendente, processamento, expirada e estados finais. A confirmação depende do estado devolvido pela API.

```mermaid
sequenceDiagram
  participant M as Servidor do merchant
  participant A as XPAY API
  participant C as Checkout hospedado ou incorporado
  participant P as Gateway da Store
  M->>A: Criar sessão com API key e valor em unidades mínimas
  A-->>M: sessionId e checkoutUrl
  C->>A: Consultar sessão e métodos
  C->>A: Iniciar método escolhido
  A->>P: Criar ou consultar tentativa da sessão
  P-->>A: Resultado via webhook verificado
  C->>A: Consultar estado autoritativo
  C-->>M: Evento UX para a origem configurada
```

Use os exemplos da documentação do frontend para a chamada de criação, o SDK e a configuração da origem. O merchant deve confirmar encomendas no servidor. Os links públicos resolvem o seu código e resgatam uma sessão antes de abrir o checkout. A criação de QR só apresenta o endereço público do link. Os testes do navegador usaram uma API simulada para os estados financeiros e dados PostgreSQL locais para o resgate de links.
