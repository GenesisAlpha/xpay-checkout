# XPay.Expert — Smart Drop-in Checkout

> Checkout white-label multi-tenant em ecrã único (Single-Screen Smart Drop-in).
> Consome o **Master Backend** via API REST V3 — não contém base de dados nem lógica de roteamento.
> Construído com **Next.js 16**, **TypeScript 5**, **Tailwind CSS 4** e **shadcn/ui**.

---

## Visão Geral

O `checkout.xpay.expert` é um **frontend Next.js** que implementa o padrão **Smart Drop-in / Dynamic Checkout**: toda a experiência de pagamento acontece num único ecrã, sem navegação entre steps. O Master Backend é responsável por todas as decisões de roteamento, criação de transações e gestão de gateways.

### Fluxo num Ecrã Único

```
┌─────────────────────────────────────┐
│  Header: XPay.Expert         Lang  │
├─────────────────────────────────────┤
│                                     │
│  ┌─ Block A: Order Summary ──────┐  │
│  │  Store Name         ⏱ 14:30  │  │
│  │  ──────────────────────────   │  │
│  │        € 150.00               │  │
│  │          EUR                  │  │
│  │  Ref: #ORD-2025-001          │  │
│  │  🔒 Pagamento seguro         │  │
│  └───────────────────────────────┘  │
│                                     │
│  ┌─ Block B: Customer ──────────┐  │
│  │  👤 Nome *    ✉ Email *      │  │
│  └───────────────────────────────┘  │
│                                     │
│  ┌─ Block C: Payment Wall ─────┐   │
│  │  🔒 Método de Pagamento     │   │
│  │  ──────────────────────────   │   │
│  │  [💳 Cartão               ]  │   │
│  │  [📱 MB WAY] [💳 Multib. ]  │   │
│  │  [💳 Bizum ] [📱 PIX     ]  │   │
│  └───────────────────────────────┘  │
│                                     │
│  ┌─ Method Expander ───────────┐   │
│  │  (Stripe / Phone / QR)      │   │
│  └───────────────────────────────┘  │
│                                     │
│  Powered by XPay.Expert               │
└─────────────────────────────────────┘
```

### Responsabilidades do Checkout

1. Recebe um `sessionId` na URL (`/pay/:sessionId` ou `/embed/:sessionId`)
2. Faz `GET /api/v1/checkout/session/:sessionId` ao Master Backend
3. Aplica **branding dinâmico** (logo, cor primária, nome da loja)
4. Aplica o tema da loja devolvido pela API, aceitando também `?theme=light` ou `?theme=dark`
5. Coleta nome e e-mail quando há métodos disponíveis; pede CPF apenas quando o cliente escolhe PIX
6. Mostra os métodos habilitados pela API que têm um fluxo implementado no checkout
7. Só inicia o pagamento por ação explícita do cliente, enviando a sessão, o método e os dados necessários
8. Renderiza o gateway retornado (Stripe, PIX, Multibanco, MB WAY, Bizum)
9. Atualiza o estado a partir da API e, quando incorporado, comunica à origem exata via `postMessage`

### Links de pagamento

O dashboard gera URLs `/l/{code}` de utilização única ou reutilizáveis. Ao
abrir o link, o checkout apresenta a loja, a descrição e o montante fixado ou
o intervalo permitido. O comprador confirma para criar uma sessão e continuar
em `/pay/{sessionId}`. O backend valida o montante, a disponibilidade da loja
e o limite de sessões. O resgate reserva uma utilização antes do pagamento.

A rota `/l/{code}/qr` gera no browser um QR com a URL do link. A leitura abre
a ficha do link para confirmação. Os endpoints Next fazem a consulta e o
resgate no backend configurado por `API_URL` ou `NEXT_PUBLIC_API_URL`.

---

## Arquitetura

```
src/
├── app/
│   ├── layout.tsx                            # Root layout, ThemeProvider, SEO metadata
│   ├── globals.css                           # Tailwind CSS 4 + shadcn/ui theme vars
│   ├── page.tsx                              # Landing page (brand showcase)
│   ├── pay/[sessionId]/page.tsx              # Hosted checkout
│   └── embed/[sessionId]/page.tsx            # Embedded checkout
├── components/
│   ├── checkout/
│   │   ├── CheckoutExperience.tsx           # Estado e interface partilhados por hosted e embedded
│   │   ├── OrderBlock.tsx                    # Block A: amount, currency, reference, countdown
│   │   ├── CustomerBlock.tsx                 # Block B: nome e e-mail, CPF para PIX
│   │   ├── PaymentWall.tsx                   # Block C: dynamic method grid from API
│   │   ├── LanguageSelector.tsx              # PT / EN / ES / FR dropdown
│   │   ├── StatusScreen.tsx                  # Success, Error, Expired, Processing, Awaiting
│   │   ├── CountdownTimer.tsx                # Session expiration countdown
│   │   ├── StripeErrorBoundary.tsx           # Error boundary for Stripe Elements crashes
│   │   └── methods/
│   │       ├── CardPayment.tsx               # Stripe Payment Element (dynamic publicKey)
│   │       ├── PhonePayment.tsx              # MB WAY / Bizum: phone input + waiting state
│   │       └── AsyncPayment.tsx              # PIX (QR + copy) / Multibanco (entity + ref)
│   └── ui/                                   # shadcn/ui components (New York style)
├── hooks/
│   ├── use-polling.ts                        # Payment status polling for async methods
│   └── use-country.ts                        # Browser locale → country detection
├── lib/
│   ├── api-client.ts                         # V3 API: getSession() + initiatePayment()
│   ├── api/
│   │   └── xpApi.ts                          # Re-exports api-client + loginRequest
│   ├── i18n.tsx                              # I18n context (PT/EN/ES/FR), country detection
│   ├── utils.ts                              # Utility functions (cn)
│   └── db.ts                                 # Legacy — not used in V3
├── types/
│   └── checkout.ts                           # V3 TypeScript types, type guards, visual map
└── public/
    ├── icons/                                # Payment method icons (SVG + PNG)
    │   ├── visa.svg                          # Full-color Visa brand mark
    │   ├── mastercard.svg                    # Full-color Mastercard brand mark
    │   ├── mbway.png                         # Official MB WAY logo (PNG)
    │   ├── multibanco.png                    # Official Multibanco logo (PNG)
    │   ├── bizum.svg                         # Bizum brand mark
    │   ├── pix.svg                           # PIX brand mark (teal)
    │   ├── apple-pay.svg                     # Apple Pay mark
    │   └── card.svg                          # Generic card fallback icon
    └── favicon.svg
```

---

## Fluxo de Dados

```
Browser (Checkout)                          Master Backend (API)
     │                                            │
     ├─ GET /api/v1/checkout/session/:id ───────→│  Devolve: {
     │                                            │    sessionId, storeName, amount,
     │                                            │    currency, reference, logoUrl?,
     │                                            │    primaryColor?, metadata?,
     │                                            │    paymentMethods[] }
     │←───────────────────────────────────────────│
     │                                            │
     │  [User fills name + email]                 │
     │  [User clicks payment method]              │
     │                                            │
     ├─ POST /api/v1/checkout/initiate ─────────→│  Recebe: {
     │                                            │    sessionId, paymentMethod,
     │                                            │    customer: { name, email, phone? }
     │                                            │  }
     │                                            │  Devolve: {
     │                                            │    gateway,
     │                                            │    checkoutData: { ... }
     │                                            │  }
     │←───────────────────────────────────────────│
     │                                            │
     ├─ Stripe: stripe.confirmPayment() ────────→│  Webhook confirma nos bastidores
     │  PIX: QR Code exibido                     │
     │  MB WAY/Bizum: waiting state               │
     │  Multibanco: entity + reference            │
     └─ PostMessage → parent: XPAYMENTS_STATUS   │
```

---

## Contrato V3 da API

### GET — Obter Sessão de Checkout

```
GET ${NEXT_PUBLIC_MASTER_API}/api/v1/checkout/session/:sessionId
```

**Response esperado:**

```json
{
  "success": true,
  "data": {
    "sessionId": "cs_abc123",
    "storeName": "Nike Store",
    "amount": 150.00,
    "currency": "EUR",
    "reference": "ORD-2025-001",
    "logoUrl": "https://cdn.example.com/logo.png",
    "primaryColor": "#C8A84E",
    "expiresAt": "2025-01-15T13:00:00Z",
    "paymentMethods": [
      { "code": "card", "label": "Card" },
      { "code": "mbway", "label": "MB WAY" },
      { "code": "multibanco", "label": "Multibanco" }
    ],
    "metadata": {
      "theme": "light"
    }
  }
}
```

| Campo | Tipo | Obrigatório | Descrição |
|-------|------|-------------|-----------|
| `sessionId` | `string` | Sim | Identificador único da sessão |
| `storeName` | `string` | Sim | Nome da loja para branding |
| `amount` | `number` | Sim | Valor do pagamento (decimal, ex: `150.00`) |
| `currency` | `string` | Sim | Código ISO 4217 (`EUR`, `BRL`, `USD`) |
| `reference` | `string` | Não | Referência do pedido para exibição |
| `logoUrl` | `string` | Não | URL do logo da loja (exibido no header) |
| `primaryColor` | `string` | Não | Cor primária hex para branding (`#C8A84E`) |
| `storeId` | `string` | Não | ID da loja (herança V2) |
| `expiresAt` | `string` | Não | Data/hora de expiração da sessão (ISO 8601) |
| `paymentMethods` | `ApiPaymentMethod[]` | Não | Métodos de pagamento disponíveis (dinâmico) |
| `metadata` | `object` | Não | Metadados opcionais (controle de tema, etc.) |
| `metadata.theme` | `string` | Não | Se `"dark"`, ativa modo escuro; qualquer outro valor = light |

### `ApiPaymentMethod` (dinâmico)

```typescript
interface ApiPaymentMethod {
  code: string;     // "card", "mbway", "bizum", "multibanco", "pix", ...
  label: string;    // Rótulo exibido no botão
  provider?: string; // Nome do provider (opcional)
}
```

> **Nota:** O Payment Wall parte de `paymentMethods[]`, omite opções indisponíveis ou sem fluxo implementado e usa o locale apenas para ordenar os métodos. A lista depende da configuração da loja e da sessão.

---

### POST — Iniciar Pagamento

```
POST ${NEXT_PUBLIC_MASTER_API}/api/v1/checkout/initiate
```

**Sem headers de autenticação** — a validação é feita via `sessionId`.

**Request body:**

```json
{
  "sessionId": "cs_abc123",
  "paymentMethod": "card",
  "customer": {
    "name": "João Silva",
    "email": "joao@email.com",
    "phone": "+351 912 345 678"
  }
}
```

| Campo | Tipo | Obrigatório | Descrição |
|-------|------|-------------|-----------|
| `sessionId` | `string` | Sim | ID da sessão de checkout |
| `paymentMethod` | `string` | Sim | Método de pagamento selecionado |
| `customer.name` | `string` | Sim | Nome completo do pagador |
| `customer.email` | `string` | Sim | Email do pagador |
| `customer.phone` | `string` | Não | Telefone (obrigatório para MB WAY/Bizum) |

**Valores aceites para `paymentMethod`:**

| Valor | Comportamento |
|-------|---------------|
| `card` | Continuação explícita → Stripe Payment Element |
| `mbway` | Pede telefone → confirmação via app |
| `bizum` | Pede telefone → confirmação via app |
| `multibanco` | Continuação explícita → Entidade + Referência |
| `pix` | Continuação explícita → QR Code + PIX Copia e Cola |

---

### Response do Initiate — por Gateway

**Stripe (card):**

```json
{
  "success": true,
  "data": {
    "gateway": "STRIPE",
    "data": {
      "gateway": "STRIPE",
      "checkoutData": {
        "clientSecret": "pi_3MtwBwLkdIwHu7ix...",
        "providerTxId": "txn_stripe_001",
        "publicKey": "pk_live_..."
      }
    }
  }
}
```

**PIX (MISTICPAY):**

```json
{
  "success": true,
  "data": {
    "gateway": "MISTICPAY",
    "data": {
      "gateway": "MISTICPAY",
      "checkoutData": {
        "pixString": "00020126...",
        "qrCode": "https://api.misticpay.com/qr/...",
        "expiresAt": "2025-01-15T12:30:00Z",
        "providerTxId": "txn_pix_001"
      }
    }
  }
}
```

**Multibanco:**

```json
{
  "success": true,
  "data": {
    "gateway": "MULTIBANCO",
    "data": {
      "gateway": "MULTIBANCO",
      "checkoutData": {
        "entity": "12345",
        "reference": "678901234",
        "amount": 150.00,
        "providerTxId": "txn_mb_001"
      }
    }
  }
}
```

**MB WAY / Bizum (phone):**

```json
{
  "success": true,
  "data": {
    "gateway": "MBWAY",
    "data": {
      "gateway": "MBWAY",
      "checkoutData": {
        "providerTxId": "txn_mbway_001",
        "status": "pending"
      }
    }
  }
}
```

---

## Dynamic Payment Methods

O Payment Wall apresenta os métodos de `paymentMethods[]` que o checkout consegue executar.

### Visual Config Map

Cada `code` é mapeado para uma configuração visual (`METHOD_VISUAL_MAP` em `src/types/checkout.ts`):

```typescript
const METHOD_VISUAL_MAP = {
  card:        { icon: "/icons/visa.svg",   iconSecondary: "/icons/mastercard.svg", isCard: true },
  mbway:       { icon: "/icons/mbway.png"  },
  mb_way:      { icon: "/icons/mbway.png"  },
  bizum:       { icon: "/icons/bizum.svg"  },
  multibanco:  { icon: "/icons/multibanco.png" },
  pix:         { icon: "/icons/pix.svg"    },
};
```

### Method Classification

Métodos são classificados por tipo de fluxo via funções string-based:

```typescript
isCardMethodCode(code)      // → "card" → inicia + Stripe Payment Element
isPhoneMethodCode(code)     // → "mbway", "bizum" → pede telefone antes
isInstantMethodCode(code)   // → "card", "pix", "multibanco" → inicia no click
```

---

## Design System

### Princípios

- **Minimal & Clean**: Fundo branco, bordas subtis, hierarquia visual clara
- **Premium feel**: `backdrop-blur-sm`, `border/30`, sombras mínimas
- **Consistent blocks**: Cada secção (Order, Customer, Payment) usa o mesmo padrão de card com header, divider e conteúdo
- **Brand-driven**: A `primaryColor` do merchant é aplicada em ícones, badges, seleções e CTAs

### Layout Pattern

```
Section Card:
┌──────────────────────────────────┐
│  [Icon] Title        [Badge]     │  ← Header (px-5 sm:px-6 pt-5 sm:pt-6 pb-4)
│         Subtitle                │
├──────────────────────────────────┤  ← Divider (h-px bg-border/30)
│                                  │
│  Content area                    │  ← Body (px-5 sm:px-6 py-4 sm:py-5)
│                                  │
├──────────────────────────────────┤
│  Footer hint                     │  ← Optional footer
└──────────────────────────────────┘
```

### Responsive Breakpoints

| Breakpoint | Largura | Layout |
|-----------|---------|--------|
| Mobile | `< 640px` | 1 coluna, max-w-xl, padding compacto |
| Tablet | `640px+` | 2 colunas em grids, padding expandido |
| Desktop | `1024px+` | Max-width centrado (max-w-xl), breathing room |

### Dark Mode

- Background: `oklch(0.13 0 0)` (quase preto)
- Card: `oklch(0.17 0 0)` (cinza escuro)
- Border: `oklch(1 0 0 / 8%)` (bordas muito subtis)
- Muted text: `oklch(0.65 0 0)` (mais legível)

---

## Comportamento por Método de Pagamento

### Cartão (Stripe)
1. Utilizador clica em "Cartão" na Payment Wall
2. Após validar os dados e clicar em Continuar, o checkout envia `POST /initiate` com `paymentMethod: "card"`
3. Backend devolve `clientSecret` + `publicKey`
4. Renderiza **Stripe Payment Element** (dinâmico, `layout: "accordion"`)
5. Stripe appearance adapta-se ao tema (light/dark) e à `primaryColor` do merchant
6. Quando o método exige redirecionamento, Stripe volta à sessão com `?return=1`
7. O checkout consulta a sessão até a API confirmar o resultado

### MB WAY / Bizum (Phone-based)
1. Utilizador clica no método na Payment Wall
2. É exibido campo de **número de telemóvel** com validação
3. Após submit, faz `POST /initiate` com `customer.phone`
4. Entra em estado **"A aguardar aprovação"** com animação
5. O frontend consulta o estado da sessão enquanto aguarda a confirmação do backend

### PIX (QR Code)
1. Utilizador clica em "PIX" na Payment Wall
2. O checkout pede CPF para o PIX e envia `POST /initiate` quando o cliente clica em Continuar
3. Backend devolve `pixString` + `qrCode` (URL ou base64) + `expiresAt`
4. Renderiza **QR Code** (via `qrcode.react` ou `<img>` se URL) + código "Copia e Cola"
5. Contagem decrescente até expiração
6. Quando o QR expira, o cliente pode atualizar o estado da sessão

### Multibanco (Voucher)
1. Utilizador clica em "Multibanco" na Payment Wall
2. Após validar os dados, o cliente clica em Continuar para iniciar
3. Backend devolve `entity`, `reference`, `amount`
4. Renderiza dados com botões de **copiar** para cada campo
5. O pagamento é feito offline (ATM ou homebanking)

---

## Tema e marca

A identidade Gold & Electric Green usa tokens de `src/app/globals.css`. A loja continua identificada pelo nome e pelo logótipo. A cor primária válida da loja personaliza os botões e o resumo. O checkout seleciona texto claro ou escuro nos botões conforme o contraste da cor fornecida.

O tema segue, nesta ordem, o parâmetro `theme` com valor `light` ou `dark`, o campo `theme` devolvido pela API, `metadata.theme` em sessões antigas e, por padrão, o tema claro.

---

## Comunicação PostMessage (Iframe)

O checkout envia os eventos `XPAY_STATUS` e `XPAYMENTS_STATUS` à origem exata do parent. Ao criar a sessão via API autenticada, configure `metadata.allowedOrigin`, por exemplo `https://merchant.example`. Se o iframe informar `parent_origin`, os dois valores devem coincidir. Para sessões antigas sem `metadata.allowedOrigin`, o checkout usa a origem do parent informada pelo navegador quando disponível.

```typescript
window.addEventListener("message", (event) => {
  if (event.origin !== "https://checkout.xpay.expert" || event.source !== checkoutIframe.contentWindow) return;
  if (event.data?.type !== "XPAY_STATUS") return;
  // Atualize a interface. Confirme o pedido no servidor via API ou webhook.
});
```

| Status | Quando é enviado |
|--------|-----------------|
| `SUCCESS` | A API confirma que a sessão foi paga |
| `CLOSED` | Utilizador clica no botão de fechar (X) |
| `CANCELLED` | A API informa que a sessão foi cancelada |

---

## Internacionalização (i18n)

Suporta 3 idiomas com deteção automática via `navigator.language`:

| Código | Idioma | Deteção |
|--------|--------|---------|
| `pt` | Português | `pt-PT`, `pt-BR` |
| `en` | English | `en-US`, `en-GB` |
| `es` | Español | `es-ES`, `es-MX` |

- O idioma é persistido em `localStorage` (`xpayments-locale`)
- O utilizador pode alterar via dropdown no header (`LanguageSelector`)
- Traduções definidas em `src/lib/i18n.tsx` (60+ keys por idioma)
- Locale selecionado via **hook** `useI18n()` — sem router, sem middleware

---

## Tipos TypeScript (V3)

Definidos em `src/types/checkout.ts`:

```typescript
// Session (com payment methods dinâmico)
interface CheckoutSession {
  sessionId: string;
  storeName: string;
  amount: number;
  currency: string;
  reference?: string;
  logoUrl?: string;
  primaryColor?: string;
  expiresAt?: string;
  paymentMethods?: ApiPaymentMethod[];
  metadata?: { theme?: string; returnUrl?: string };
}

// Dynamic Payment Method (da API)
interface ApiPaymentMethod {
  code: string;
  label: string;
  provider?: string;
}

// Initiate Payload
interface InitiatePaymentRequest {
  sessionId: string;
  paymentMethod: string;
  customer: { name: string; email: string; phone?: string };
}

// Gateway Responses
interface StripeCheckoutData { clientSecret: string; providerTxId: string; publicKey: string; }
interface PixCheckoutData { pixString?: string; qrCode?: string; expiresAt?: string; providerTxId: string; }
interface MultibancoCheckoutData { entity: string; reference: string; amount: number; providerTxId: string; }
interface PhoneCheckoutData { providerTxId: string; status?: string; }
```

---

## Variáveis de Ambiente

| Variável | Obrigatória | Descrição |
|----------|-------------|-----------|
| `NEXT_PUBLIC_MASTER_API` | **Sim** | URL do Master Backend. Default: `https://api.xpayments.digital` |

### `.env.local`

```env
NEXT_PUBLIC_MASTER_API="https://api.xpayments.digital"
```

> **Nota:** A chave pública do Stripe é devolvida dinamicamente pelo backend no response do `/initiate` (campo `publicKey`). Não é necessário configurar nenhuma chave Stripe no frontend.

---

## Instalação

```bash
git clone https://github.com/nexflowx-hub/checkout.xpayments.digital.git
cd checkout.xpayments.digital
bun install
bun run dev
```

### Scripts

| Comando | Descrição |
|---------|-----------|
| `bun run dev` | Dev server (Turbopack) na porta 3000 |
| `bun run build` | Build de produção (standalone) |
| `bun run start` | Servir build de produção |
| `bun run lint` | ESLint |

---

## Stripe Integration

O `CardPayment` funciona em duas camadas:

1. **Dynamic Key Loading** — Carrega `loadStripe(response.publicKey)` com a chave pública recebida do backend (V3). Não há chave hard-coded no frontend.
2. **Inner Form** — Usa `useStripe()` + `<PaymentElement layout="accordion" />` e chama `stripe.confirmPayment()` com `return_url` que aponta para a sessão com `?return=1`.

### Appearance

O Stripe appearance adapta-se ao tema:
- **Light**: `theme: "stripe"`, fundo branco, texto escuro
- **Dark**: `theme: "night"`, fundo `#09090b`, texto claro, custom rules para Label/Input/Tab

A `colorPrimary` é injetada com a `primaryColor` do merchant.

### Error Boundary

O `StripeErrorBoundary` (class component) envolve o `<Elements>` para evitar white-screen caso o Stripe SDK falhe.

---

## SEO & Metadata

Configuração profissional de metadata em `layout.tsx`:

- **Open Graph**: title, description, locale (pt_PT), alternateLocale (pt_BR, en_US, es_ES, fr_FR)
- **Twitter Card**: summary_large_image
- **Robots**: index/follow com max-image-preview, max-snippet
- **Theme Color**: Resposta para light/dark
- **Font Preconnect**: Google Fonts preloaded
- **metadataBase**: `https://checkout.xpayments.digital`

---

## Stack Tecnológica

| Tecnologia | Versão | Uso |
|-----------|--------|-----|
| [Next.js](https://nextjs.org/) | 16 | App Router (client components) |
| [React](https://react.dev/) | 19 | UI |
| [TypeScript](https://www.typescriptlang.org/) | 5 | Type safety rigoroso |
| [Tailwind CSS](https://tailwindcss.com/) | 4 | Styling (CSS-first, oklch colors) |
| [shadcn/ui](https://ui.shadcn.com/) | New York | Component library |
| [@stripe/stripe-js](https://stripe.com/docs/stripe-js) | 9.x | Stripe.js loader (dynamic key) |
| [@stripe/react-stripe-js](https://stripe.com/docs/stripe-js/react) | 6.x | Elements, PaymentElement |
| [qrcode.react](https://github.com/zpao/qrcode.react) | 4.x | QR Code SVG (PIX) |
| [next-themes](https://github.com/pacocoursey/next-themes) | 0.4 | Theme management (merchant-controlled) |
| [Lucide React](https://lucide.dev/) | 0.525+ | Icon library |
| [Framer Motion](https://www.framer.com/motion/) | 12 | Micro-animations |

---

## Deploy (Vercel)

1. Fazer push para `main`
2. No Vercel, importar o repositório `checkout.xpayments.digital`
3. Adicionar variável de ambiente:
   - `NEXT_PUBLIC_MASTER_API` = `https://api.xpayments.digital`
4. Deploy

---

## Segurança

- O `clientSecret` do Stripe é usado apenas via Stripe.js — nunca exposto em logs
- O `pixCode` é gerado server-side pelo Master Backend
- A `POST /initiate` **não envia headers de autenticação** — validação via `sessionId`
- HTTPS obrigatório (Stripe requirement)
- O frontend não tem acesso a chaves secretas
- Stripe Error Boundary impede white-screen em caso de crash
- Stripe branding is hidden via CSS overrides

---

## Notas Técnicas

- `amount` é um valor decimal exato (ex: `150.00`). A função `formatCurrency()` formata com `Intl.NumberFormat("pt-BR", ...)` sem divisão por centavos.
- O branding é aplicado via **inline styles** para suportar qualquer cor hex sem compilação CSS.
- A tela de sucesso depende do estado da sessão devolvido pela API.
- O cliente pode selecionar o método antes de preencher os dados. O checkout só libera a ação de pagamento após validar os campos exigidos.
- A validação do cliente usa `useMemo` para computação pura de erros e `useEffect` para notificar o parent via callback.
- O i18n usa `FALLBACK_CONTEXT` para evitar crashes quando `useI18n()` é chamado fora do `I18nProvider`.
- Icons são uma mistura de SVGs (Visa, Mastercard, PIX, Bizum) e PNGs oficiais (MB WAY, Multibanco).
- O design system usa `oklch` para cores (Tailwind CSS 4), com transições suaves entre light/dark.

---

## Licença

Propriedade da **NexFlowX Hub**. Todos os direitos reservados.


## Testes locais

`bun test tests/checkout-session.test.ts` valida a lista de métodos, a normalização do tema, a autoridade do estado da sessão, ações de pagamento e a origem dos eventos do iframe. Para validar as rotas no navegador, use uma sessão de teste ou uma API local sintética em `NEXT_PUBLIC_API_URL`. Confira o fluxo hospedado e incorporado com opções oferecidas pela API, uma sessão sem métodos e a transição para sucesso após confirmação da sessão.

Consulte a [arquitetura do checkout](docs/CHECKOUT-ARCHITECTURE.md) para sessão, métodos, webhook e integração.

O [QA visual do checkout Gold](docs/VISUAL-QA.md) reúne capturas do fluxo hospedado e incorporado, com dados sintéticos.
