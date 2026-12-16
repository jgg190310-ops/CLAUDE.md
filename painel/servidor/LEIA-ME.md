# Servidor do painel do imóvel

O painel funciona sozinho no aparelho. Este servidor (um Cloudflare Worker) acrescenta três coisas:

- **Conta:** o mesmo painel no celular e no computador, entrando com e-mail e senha. Os dados vão
  **cifrados** com a senha, no próprio aparelho. O servidor não recebe o e-mail nem a senha: guarda um
  número calculado a partir do e-mail e um embrulho que ele não consegue abrir. Por isso a senha não
  tem como ser recuperada por e-mail; quem esquece troca em um aparelho que ainda esteja na conta.
  Com a senha errada 10 vezes em 15 minutos, a conta descansa até a janela acabar, e só os aparelhos
  que já tinham entrado seguem sincronizando. (As contas antigas, do código de 20 letras, continuam valendo.)
- **Calendários automáticos:** busca o calendário do Airbnb e do Booking a cada 30 minutos e
  publica um link com os dias ocupados (sem nomes nem valores) para colar nas plataformas.
- **Resumo com IA:** o resumo do dia e até três sugestões no Início, escritos pelo Claude
  (modelo `claude-opus-5-5`) com os números do painel.

São 3 passos. Leva uns 10 minutos.

## 1. Pegue as duas chaves

**Cloudflare** (grátis, a mesma conta do `whoop-worker`):

1. Entre em **https://dash.cloudflare.com** → ícone da pessoa → **My Profile** → **API Tokens** → **Create Token**.
2. Escolha o modelo **Edit Cloudflare Workers** → **Continue to summary** → **Create Token**.
3. Copie o token. Ele aparece uma vez só.

**Anthropic** (para o resumo com IA; sem ela, a nuvem e os calendários funcionam igual):

1. Entre em **https://console.anthropic.com** → **API Keys** → **Create Key** e copie a chave.
2. Em **Billing**, coloque um pouco de crédito e, se quiser, um limite de gasto por mês.

Não cole essas chaves no código nem mande para ninguém.

## 2. Guarde as chaves no GitHub

No repositório, vá em **Settings → Secrets and variables → Actions → New repository secret** e crie:

| Nome | Valor |
|---|---|
| `CLOUDFLARE_API_TOKEN` | o token da Cloudflare |
| `ANTHROPIC_API_KEY` | a chave da Anthropic |

## 3. Coloque no ar

Em **Actions → Servidor do painel (Cloudflare) → Run workflow**. Em um ou dois minutos ele publica
o worker `painel-servidor` e testa. O resumo da execução mostra o endereço, que deve ser
`https://painel-servidor.jgg190310.workers.dev`. Depois disso, toda mudança nesta pasta que chegar
na branch principal é publicada sozinha.

Pelo terminal, se preferir (precisa do Node 22): dentro de `painel/servidor/`, rode `npm install`,
`npx wrangler login`, `npx wrangler deploy` e `npx wrangler secret put ANTHROPIC_API_KEY`.

Pronto. No painel: **Ajustes → Sua conta → Criar conta**. No outro aparelho, toque em
**Já tenho conta** e entre com o mesmo e-mail e a mesma senha.

## Pagamento automático (Mercado Pago)

Com o secret `MP_ACCESS_TOKEN` guardado (o Access Token de **produção** da conta que recebe), o servidor abre a página de
pagamento do Mercado Pago, confere o pagamento por conta própria e assina o código de liberação. Dois interruptores no
`wrangler.toml` decidem quem enxerga isso:

- `PID_TESTE`: o número de um painel de teste. Com o pagamento fechado, só ele paga: R$ 1,00, liberado por 1 dia. É o
  teste com dinheiro de verdade antes de abrir.
- `PAGAMENTO_ABERTO = "sim"`: abre para todos os painéis.

O `/ping` mostra `mp: true` quando o token está guardado e `pagamento: true` quando está aberto (ou para o painel de teste,
com `/ping?p=NÚMERO`).

### Renovar sozinho no cartão

Quem pagou um período pode ligar, em Ajustes, a renovação automática: o servidor cria uma assinatura do Mercado Pago só daquele
painel, com carência até o fim do período já pago. A cada cobrança aprovada, o servidor soma o período e assina um código novo, e
o painel aplica sozinho ao abrir. Não depende de aviso (webhook) do Mercado Pago: quem pergunta faz o servidor conferir lá, e só
conta pagamento aprovado, em reais e com o valor do plano. Tem interruptor próprio, `ASSINATURA_ABERTA = "sim"`, para abrir
depois do pagamento comum; o painel de teste (`PID_TESTE`) a enxerga antes e paga R$ 1,00 por mês. Quem cancela, cancela pelo app do
Mercado Pago: o painel segue liberado até o fim do período pago.

## Bom saber

- **Quanto custa:** a Cloudflare é grátis neste tamanho. Cada resumo da IA custa até uns
  US$ 0,04. O painel pede um por dia (e de novo quando os números mudam, no máximo a cada 3 horas, ou
  quando você toca em Atualizar). O servidor aceita até 12 resumos por conta e 60 no total por dia;
  dá para mudar em `wrangler.toml` (`IA_LIMITE_CONTA` e `IA_LIMITE_DIA`).
- **Se o modelo estiver indisponível,** a Anthropic pode responder com um modelo reserva
  (opção `fallbacks: 'default'`), para o resumo não falhar. O painel continua com o resumo por
  regras quando a IA não responde.
- **O que vai para a IA:** os números do mês, as entradas e saídas dos próximos dias com o primeiro
  nome dos hóspedes, os alertas e as tarefas. Telefone, observações, Pix e o código da conta não vão.
  Dá para desligar em Ajustes → Resumo do dia com IA.
- **Perdeu o código?** Ele não fica no servidor. Enquanto um aparelho estiver ligado, veja em
  Ajustes → Ver o código. Sem código e sem aparelho, os dados da nuvem não têm como ser abertos.
- **Outro endereço:** se o worker ficar com outro nome ou conta, troque `SERVIDOR_PADRAO` em
  `painel/painel.js` e `ORIGENS` em `wrangler.toml` (o endereço do site do painel).

## Testar no computador

```
npm install
npx wrangler dev --var "ORIGENS:http://localhost:8000" --var "ANTHROPIC_API_KEY:sua-chave"
```

Abra o painel em `http://localhost:8000/painel/` (por exemplo com `python3 -m http.server 8000` na raiz
do repositório) e, no console do navegador, rode
`localStorage.setItem('painel:servidor', 'http://localhost:8787')` para ele usar o servidor local.
Para voltar ao servidor de verdade: `localStorage.removeItem('painel:servidor')`.
