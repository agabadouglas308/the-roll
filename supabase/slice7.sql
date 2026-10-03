-- practice area + convenient FTS index on posts
alter table profiles add column if not exists practice_area text;

create index if not exists posts_body_fts
  on posts using gin (to_tsvector('simple', body));
