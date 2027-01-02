-- Xで紹介した記事の、投稿した日(日本の日付)。紹介していなければ NULL
ALTER TABLE articles ADD COLUMN x_posted_on TEXT
  CHECK (x_posted_on IS date(x_posted_on))
  -- 概要とガイドは、両方あるか、両方ないか。ないのは、Xで紹介した記事だけ
  CHECK ((summary = '') = (guide = '') AND (guide <> '' OR x_posted_on IS NOT NULL));
-- 投稿に添えた、本人のひとこと。リンクだけの投稿なら NULL
ALTER TABLE articles ADD COLUMN x_comment TEXT CHECK (x_comment IS NULL OR x_posted_on IS NOT NULL);
