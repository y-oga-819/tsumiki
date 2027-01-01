CREATE TABLE journal (
  kind TEXT NOT NULL CHECK (kind IN ('日記', '週報')),
  -- ふり返った日。週報は、その週の終わりの日曜日
  -- 暦にない日は date() が別の日か NULL にする。= で比べると NULL のときに通ってしまうので、IS で比べる
  day TEXT NOT NULL CHECK (day IS date(day)),
  title TEXT NOT NULL,
  headline TEXT NOT NULL,
  body TEXT NOT NULL,
  written_at TEXT NOT NULL,

  -- 1日に日記は1本、1週間に週報は1本
  PRIMARY KEY (kind, day),
  CHECK (kind <> '週報' OR strftime('%w', day) = '0')
) STRICT;
