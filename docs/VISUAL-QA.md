# QA do checkout Gold & Electric Green

O fluxo hospedado e o iframe usam a mesma experiência visual com idioma, tema e marca da Store. As capturas são do build Next em Chromium, servidas localmente com respostas sintéticas de API. As verificações de sessão, moeda, métodos, confirmação e mensagens do iframe não consultam provedores reais.

| Superfície | Evidência |
| --- | --- |
| Hosted desktop escuro | [Checkout escuro](screenshots/hosted-dark.png) |
| Hosted mobile claro | [Checkout claro](screenshots/hosted-light.png) |
| Iframe mobile | [Checkout incorporado](screenshots/embedded-dark.png) |
| Confirmação simulada | [Estado confirmado pela fixture](screenshots/embedded-confirmed.png) |
| Indisponível | [Sessão sem métodos](screenshots/hosted-unavailable.png) |

Execute `tests/browser/checkout.cjs` conforme o [README de testes](../tests/browser/README.md). O teste verifica ausência de confirmação antes de a fixture confirmar, moeda e montante da sessão, origens do iframe e ausência de recolha de dados quando nenhum método está disponível.
