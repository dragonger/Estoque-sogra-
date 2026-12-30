-- Banco da loja online (Cloudflare D1). O app e a fonte da verdade; aqui fica so a copia que as clientes veem.
CREATE TABLE IF NOT EXISTS lojas (
  slug TEXT PRIMARY KEY,
  chave_hash TEXT NOT NULL,            -- SHA-256 da chave; a chave em si nunca e guardada
  nome TEXT NOT NULL,
  vendedora TEXT NOT NULL,
  whatsapp TEXT NOT NULL DEFAULT '',
  aberta INTEGER NOT NULL DEFAULT 0,
  pagar_online INTEGER NOT NULL DEFAULT 0,
  sobre_retirada TEXT NOT NULL DEFAULT '',
  sobre_entrega TEXT NOT NULL DEFAULT '',
  itens TEXT NOT NULL DEFAULT '[]',
  livre TEXT NOT NULL DEFAULT '{}',    -- quantidades exatas: nunca saem para a cliente
  pix TEXT,                            -- {chave,nome,cidade} do Pix direto: so sai para a dona e dentro do copia e cola
  atualizado TEXT,
  proximo INTEGER NOT NULL DEFAULT 1001,
  pag_seq INTEGER NOT NULL DEFAULT 0   -- sobe a cada mudanca em pagamentos
);
CREATE TABLE IF NOT EXISTS pedidos (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  id TEXT NOT NULL UNIQUE,             -- codigo dificil de adivinhar: e o link de acompanhar
  loja TEXT NOT NULL REFERENCES lojas(slug),
  chave TEXT NOT NULL,                 -- a mesma tentativa de envio nao cria dois pedidos
  numero INTEGER NOT NULL,
  criado TEXT NOT NULL,
  nome TEXT NOT NULL,
  telefone TEXT NOT NULL,
  entrega TEXT NOT NULL,
  obs TEXT NOT NULL,
  itens TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'novo',
  motivo TEXT,
  reserva_ate TEXT,
  pago_direto INTEGER NOT NULL DEFAULT 0, -- centavos que a vendedora diz ter recebido fora do Mercado Pago
  mudou TEXT NOT NULL,
  conta TEXT,                          -- conta da cliente; null = pedido sem conta. Banco de antes: ver LEIA-ME
  UNIQUE (loja, chave)
);
CREATE INDEX IF NOT EXISTS pedidos_loja ON pedidos (loja, seq);
CREATE INDEX IF NOT EXISTS pedidos_conta ON pedidos (conta, seq);
CREATE INDEX IF NOT EXISTS pedidos_fone ON pedidos (loja, telefone, seq);
-- Conta da cliente (opcional). confirmada = 1: entrou pelo link que a vendedora mandou para o numero dela.
CREATE TABLE IF NOT EXISTS contas (
  id TEXT PRIMARY KEY,
  loja TEXT NOT NULL REFERENCES lojas(slug),
  nome TEXT NOT NULL,
  telefone TEXT NOT NULL,
  confirmada INTEGER NOT NULL DEFAULT 0,
  entrega TEXT NOT NULL DEFAULT '',
  gostos TEXT NOT NULL DEFAULT '[]',
  favoritos TEXT NOT NULL DEFAULT '[]',
  criada TEXT NOT NULL,
  usada TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS contas_fone ON contas (loja, telefone) WHERE confirmada = 1;
CREATE INDEX IF NOT EXISTS contas_telefone ON contas (loja, telefone);
-- Um aparelho ligado numa conta. O segredo fica so no cookie dele.
CREATE TABLE IF NOT EXISTS sessoes (
  hash TEXT PRIMARY KEY,               -- SHA-256 do segredo
  conta TEXT NOT NULL,
  criada TEXT NOT NULL,
  usada TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS sessoes_conta ON sessoes (conta);
-- Link de entrada que a vendedora manda: vale para uma entrada so.
CREATE TABLE IF NOT EXISTS acessos (
  hash TEXT PRIMARY KEY,               -- SHA-256 do codigo do link
  loja TEXT NOT NULL REFERENCES lojas(slug),
  telefone TEXT NOT NULL,
  nome TEXT NOT NULL,
  expira TEXT NOT NULL,
  usado TEXT,                          -- quando foi gasto
  tentativa TEXT                       -- quem gastou pode repetir por 10 minutos (resposta perdida)
);
CREATE UNIQUE INDEX IF NOT EXISTS acessos_fone ON acessos (loja, telefone);
CREATE TABLE IF NOT EXISTS fotos (
  loja TEXT NOT NULL REFERENCES lojas(slug),
  hash TEXT NOT NULL,
  tipo TEXT NOT NULL,
  dados BLOB NOT NULL,
  PRIMARY KEY (loja, hash)
);
CREATE TABLE IF NOT EXISTS limites (chave TEXT PRIMARY KEY, n INTEGER NOT NULL, dia TEXT NOT NULL);
-- Cada tentativa de cobrar: um Pix ou um link de cartao. O id e a referencia enviada ao Mercado Pago. Sem dados da cliente.
CREATE TABLE IF NOT EXISTS cobrancas (
  id TEXT PRIMARY KEY,
  pedido TEXT NOT NULL,                -- sem REFERENCES: a cobranca dura mais que o pedido
  loja TEXT NOT NULL REFERENCES lojas(slug),
  forma TEXT NOT NULL,                 -- pix ou cartao
  valor INTEGER NOT NULL,
  estado TEXT NOT NULL,                -- criando, aberta, encerrada
  analise INTEGER NOT NULL DEFAULT 0,  -- cartao em analise no Mercado Pago
  recurso TEXT,                        -- id da order (Pix) ou da preferencia (cartao)
  copia TEXT,
  qr TEXT,
  url TEXT,
  expira TEXT NOT NULL,
  criada TEXT NOT NULL,
  conferida TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS cobrancas_viva ON cobrancas (pedido, forma) WHERE estado <> 'encerrada';
CREATE INDEX IF NOT EXISTS cobrancas_pedido ON cobrancas (pedido, criada);
CREATE INDEX IF NOT EXISTS cobrancas_vigia ON cobrancas (criada);
-- Dinheiro que entrou, confirmado na API. Nunca e apagado.
CREATE TABLE IF NOT EXISTS pagamentos (
  recurso TEXT PRIMARY KEY,            -- pix:id da order ou cartao:id do pagamento
  seq INTEGER NOT NULL,
  cobranca TEXT NOT NULL,
  pedido TEXT NOT NULL,
  loja TEXT NOT NULL REFERENCES lojas(slug),
  forma TEXT NOT NULL,
  estado TEXT NOT NULL,                -- pago, devolvido, contestado
  valor INTEGER NOT NULL,
  devolvido INTEGER NOT NULL DEFAULT 0,
  cobre INTEGER NOT NULL,              -- 0 se entrou menos que o cobrado
  versao INTEGER NOT NULL,             -- hora da ultima mudanca la: leitura velha nao desfaz a nova
  quando TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS pagamentos_loja ON pagamentos (loja, seq);
CREATE INDEX IF NOT EXISTS pagamentos_pedido ON pagamentos (pedido);
