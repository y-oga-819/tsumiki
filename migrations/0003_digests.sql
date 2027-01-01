CREATE TABLE digests (
  id TEXT PRIMARY KEY NOT NULL,
  -- 同じまとめは2つ入れない。題名かClaudeのページが同じなら、同じまとめとみなす
  title TEXT NOT NULL UNIQUE,
  genre TEXT,
  summary TEXT NOT NULL,
  body TEXT NOT NULL,
  -- 文章だけのまとめは NULL。UNIQUE でも、NULL はいくつでも入る
  claude_page TEXT UNIQUE,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
) STRICT;
