-- Xで紹介した記事の、投稿した日(日本の日付)。紹介していなければ NULL
ALTER TABLE articles ADD COLUMN x_posted_on TEXT CHECK (x_posted_on IS date(x_posted_on));
-- 投稿に添えた、本人のひとこと。リンクだけの投稿なら NULL
ALTER TABLE articles ADD COLUMN x_comment TEXT CHECK (x_comment IS NULL OR x_posted_on IS NOT NULL);
