# Ensaio Chromium do checkout

Faça build com a URL local da API, inicie o servidor do checkout e execute:

```sh
npm install --prefix tests/browser --no-save --package-lock=false playwright-core@1.66.0
XPAY_CHECKOUT_URL=http://127.0.0.1:3001 node tests/browser/checkout.cjs
```

O teste intercepta a API do navegador com fixtures, recusa pedidos externos e usa a porta de loopback 8485 para o documento que incorpora o iframe. Use `XPAY_CAPTURE_DIR` para destinar capturas e `CHROMIUM_PATH` para escolher o binário Chromium. O diretório de saída por omissão é test-results/checkout.
