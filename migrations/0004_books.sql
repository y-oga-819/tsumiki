CREATE TABLE books (
  id TEXT PRIMARY KEY NOT NULL,
  -- 同じ本は2つ入れない。URLがない本が多いので、題名で見分ける
  title TEXT NOT NULL UNIQUE,
  genre TEXT,
  summary TEXT,
  url TEXT,
  guide TEXT,
  bought_at TEXT,
  -- 暦にない日を入れない。日付がなければ、どちらも NULL になって通る
  bought_on TEXT CHECK (bought_on IS date(bought_on)),
  format TEXT CHECK (format IN ('紙のみ', '電子のみ', '紙と電子')),
  contents_from TEXT,
  added_at TEXT NOT NULL,

  state TEXT NOT NULL CHECK (state IN ('あとで読む', '読んでいる', '読んだ', '見送り')),
  thoughts TEXT,
  rating TEXT,
  read_on TEXT CHECK (read_on IS date(read_on)),

  -- 本全体の感想や評価を持てるのは、読んだ本だけ
  CHECK (state = '読んだ' OR COALESCE(thoughts, rating, read_on) IS NULL)
) STRICT;

-- 章は、読んでいる途中から感想が届くので、本とは別の表に、1章を1行で持つ
CREATE TABLE chapters (
  book_id TEXT NOT NULL REFERENCES books (id) ON DELETE CASCADE,
  -- 目次の何番目か。「はじめに」や付録も数えるので、「第3章」が4番目のこともある
  position INTEGER NOT NULL CHECK (position >= 1),
  title TEXT NOT NULL,
  summary TEXT,
  thoughts TEXT,
  read_on TEXT CHECK (read_on IS date(read_on)),
  pages TEXT,
  PRIMARY KEY (book_id, position)
) STRICT;
