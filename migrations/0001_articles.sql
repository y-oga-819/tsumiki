CREATE TABLE articles (
  -- 記事のリンクに使う。AUTOINCREMENTを付けると、消した番号は使い回されない
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  -- src/domain/normalize-url.ts で作る。同じ記事は2つ入らない
  normalized_url TEXT NOT NULL UNIQUE,
  url TEXT NOT NULL,
  title TEXT NOT NULL,
  genre TEXT,
  found_by TEXT NOT NULL,
  summary TEXT NOT NULL,
  guide TEXT NOT NULL,
  added_at TEXT NOT NULL,

  state TEXT NOT NULL CHECK (state IN ('あとで読む', '読んだ', '見送り')),
  thoughts TEXT,
  uses TEXT,
  rating TEXT,
  read_on TEXT,
  wants_reread INTEGER CHECK (wants_reread IN (0, 1)),

  -- 感想や評価を持てるのは、読んだ記事だけ
  CHECK (
    CASE state
      WHEN '読んだ' THEN thoughts IS NOT NULL AND uses IS NOT NULL AND wants_reread IS NOT NULL
      ELSE COALESCE(thoughts, uses, rating, read_on, wants_reread) IS NULL
    END
  )
) STRICT;
