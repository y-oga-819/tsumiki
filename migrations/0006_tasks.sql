CREATE TABLE tasks (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  memo TEXT,
  -- 長いので、一覧では読まない
  body TEXT,
  -- 暦にない日を入れない。期限がなければ、どちらも NULL になって通る
  due_on TEXT CHECK (due_on IS date(due_on)),
  -- 1なら、Macを開かないとできない
  needs_mac INTEGER NOT NULL CHECK (needs_mac IN (0, 1)),
  added_at TEXT NOT NULL,
  -- まだ終わらせていなければ NULL
  finished_at TEXT
) STRICT;

-- 残っているタスクに、同じ題名は2つ入れない。終わったものとは重なってよいので、同じ用事を何度でも足せる
CREATE UNIQUE INDEX open_task_titles ON tasks (title) WHERE finished_at IS NULL;
