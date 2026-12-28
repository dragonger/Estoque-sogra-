-- Banco do backup online (Cloudflare D1), separado do da loja: aqui ha nome, telefone e conta das clientes.
-- O celular e a fonte da verdade. O servidor so guarda o que ele mandou, e o que havia antes por 30 dias.
CREATE TABLE IF NOT EXISTS copias (
  id TEXT PRIMARY KEY,
  chave_hash TEXT NOT NULL,            -- SHA-256 da chave; a chave em si nunca e guardada
  nome TEXT NOT NULL,
  aparelho TEXT,                       -- o unico celular que pode enviar; null ate o primeiro ligar
  aparelho_nome TEXT NOT NULL DEFAULT '',
  numero INTEGER NOT NULL DEFAULT 0,   -- ultimo envio recebido deste celular
  resumo TEXT,                         -- SHA-256 desse envio: reconhece o repetido
  seq INTEGER NOT NULL DEFAULT 0,      -- sobe a cada envio, de qualquer celular
  envio TEXT                           -- sorteado a cada envio: liga os comandos da mesma transacao
);
-- Cada envio aceito. So os completos servem para recuperar.
CREATE TABLE IF NOT EXISTS envios (
  copia TEXT NOT NULL REFERENCES copias(id),
  seq INTEGER NOT NULL,
  quando TEXT NOT NULL,
  completo INTEGER NOT NULL,
  guardar INTEGER NOT NULL DEFAULT 0,  -- 1: como estava antes de uma troca grande; aparece mesmo nao sendo o ultimo do dia
  PRIMARY KEY (copia, seq)
) WITHOUT ROWID;
-- Como esta agora. dados: o registro do app em JSON, ou null se foi apagado la.
CREATE TABLE IF NOT EXISTS registros (
  copia TEXT NOT NULL REFERENCES copias(id),
  tipo TEXT NOT NULL,                  -- produtos, clientes, operacoes, kits, pedidos, config, fotos
  id TEXT NOT NULL,
  dados TEXT,
  hash TEXT NOT NULL,                  -- SHA-256 de dados; '' se apagado
  seq INTEGER NOT NULL,                -- envio que deixou assim
  PRIMARY KEY (copia, tipo, id)
);
-- Como era: valeu do envio seq ate antes do envio ate.
CREATE TABLE IF NOT EXISTS anteriores (
  copia TEXT NOT NULL REFERENCES copias(id),
  tipo TEXT NOT NULL,
  id TEXT NOT NULL,
  dados TEXT,
  seq INTEGER NOT NULL,
  ate INTEGER NOT NULL,
  PRIMARY KEY (copia, tipo, id, ate)
);
-- As imagens das fotos. Qual produto usa qual imagem esta em registros (tipo fotos).
CREATE TABLE IF NOT EXISTS imagens (
  copia TEXT NOT NULL REFERENCES copias(id),
  hash TEXT NOT NULL,
  tipo TEXT NOT NULL,
  dados BLOB NOT NULL,
  criada TEXT NOT NULL,
  PRIMARY KEY (copia, hash)
);
