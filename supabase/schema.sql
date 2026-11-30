-- MediaVerse: PostgreSQL schema for a NEW Supabase project.
-- Run once using the SQL Editor, or npm run db:setup in backend/.
-- Deliberately does not DROP or truncate existing data.
BEGIN;
CREATE TABLE IF NOT EXISTS users (
  user_id SERIAL PRIMARY KEY, user_name TEXT NOT NULL, name TEXT NOT NULL,
  dob DATE, email TEXT, phone TEXT, city TEXT DEFAULT '', street TEXT DEFAULT '', house TEXT DEFAULT '',
  full_address TEXT GENERATED ALWAYS AS (city || ', ' || street || ', ' || house) STORED
);
CREATE UNIQUE INDEX IF NOT EXISTS users_username_unique ON users(LOWER(user_name));
CREATE TABLE IF NOT EXISTS company (
  com_id SERIAL PRIMARY KEY, user_name TEXT NOT NULL, name TEXT NOT NULL,
  img TEXT DEFAULT '', description TEXT DEFAULT '', email TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS company_username_unique ON company(LOWER(user_name));
CREATE TABLE IF NOT EXISTS admin (
  admin_id SERIAL PRIMARY KEY, user_name TEXT NOT NULL, name TEXT NOT NULL,
  dob DATE, email TEXT, city TEXT DEFAULT '', street TEXT DEFAULT '', house TEXT DEFAULT '', phone TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS admin_username_unique ON admin(LOWER(user_name));
CREATE TABLE IF NOT EXISTS login (
  login_id SERIAL PRIMARY KEY, user_name TEXT NOT NULL, password TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('ADMIN','USER','COMPANY')), id INTEGER NOT NULL,
  UNIQUE(role, id)
);
CREATE UNIQUE INDEX IF NOT EXISTS login_username_role_unique ON login(LOWER(user_name), role);
CREATE TABLE IF NOT EXISTS app_sessions (
  token_hash TEXT PRIMARY KEY, login_id INTEGER NOT NULL REFERENCES login ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS app_sessions_expiry ON app_sessions(expires_at);
CREATE TABLE IF NOT EXISTS media (
  media_id SERIAL PRIMARY KEY, title TEXT NOT NULL, description TEXT DEFAULT '',
  rating DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK(rating BETWEEN 0 AND 10),
  rating_count INTEGER NOT NULL DEFAULT 0 CHECK(rating_count >= 0),
  type TEXT NOT NULL CHECK(type IN ('MOVIE','TV_SHOW','DOCUMENTARY','ANIME')),
  genre TEXT DEFAULT '', trailer TEXT DEFAULT '', poster TEXT DEFAULT '', duration TEXT DEFAULT '',
  release_date DATE, episode INTEGER
);
CREATE TABLE IF NOT EXISTS role (
  role_id SERIAL PRIMARY KEY, name TEXT NOT NULL, img TEXT DEFAULT '',
  role_type TEXT NOT NULL CHECK(role_type IN ('DIRECTOR','PRODUCER','WRITER','ACTOR','ACTRESS','MUSIC_ARTIST'))
);
CREATE TABLE IF NOT EXISTS preferredgenre (
  user_id INTEGER PRIMARY KEY REFERENCES users ON DELETE CASCADE, genres TEXT DEFAULT ''
);
CREATE TABLE IF NOT EXISTS preferenceformedia (
  user_id INTEGER REFERENCES users ON DELETE CASCADE, media_id INTEGER REFERENCES media ON DELETE CASCADE,
  PRIMARY KEY(user_id,media_id)
);
CREATE TABLE IF NOT EXISTS preferenceforrole (
  user_id INTEGER REFERENCES users ON DELETE CASCADE, role_id INTEGER REFERENCES role ON DELETE CASCADE,
  PRIMARY KEY(user_id,role_id)
);
CREATE TABLE IF NOT EXISTS userwatchandfavorite (
  user_id INTEGER REFERENCES users ON DELETE CASCADE, media_id INTEGER REFERENCES media ON DELETE CASCADE,
  favorite CHAR(1) DEFAULT 'N' CHECK(favorite IN ('Y','N')),
  status TEXT CHECK(status IN ('WATCHED','PLAN_TO_WATCH')), PRIMARY KEY(user_id,media_id)
);
CREATE TABLE IF NOT EXISTS mediahasrole (
  role_id INTEGER REFERENCES role ON DELETE CASCADE, media_id INTEGER REFERENCES media ON DELETE CASCADE,
  PRIMARY KEY(role_id,media_id)
);
CREATE TABLE IF NOT EXISTS companyhasmedia (
  media_id INTEGER REFERENCES media ON DELETE CASCADE, com_id INTEGER REFERENCES company ON DELETE CASCADE,
  PRIMARY KEY(media_id,com_id)
);
CREATE TABLE IF NOT EXISTS discussion (
  dis_id SERIAL PRIMARY KEY, description TEXT NOT NULL, topic TEXT DEFAULT '',
  reply_count INTEGER NOT NULL DEFAULT 0, parent_topic INTEGER REFERENCES discussion ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS userstartdiscussion (
  dis_id INTEGER PRIMARY KEY REFERENCES discussion ON DELETE CASCADE, user_id INTEGER REFERENCES users ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS discussionaboutmedia (
  dis_id INTEGER REFERENCES discussion ON DELETE CASCADE, media_id INTEGER REFERENCES media ON DELETE CASCADE,
  dis_date DATE DEFAULT CURRENT_DATE, PRIMARY KEY(dis_id,media_id)
);
-- Spotify IDs remain text, not media foreign keys.
CREATE TABLE IF NOT EXISTS discussionaboutmusic (
  dis_id INTEGER PRIMARY KEY REFERENCES discussion ON DELETE CASCADE, music_id TEXT NOT NULL,
  dis_date DATE DEFAULT CURRENT_DATE, likes INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS music_catalog (
  id TEXT PRIMARY KEY, title TEXT NOT NULL, artists JSONB NOT NULL DEFAULT '[]', album TEXT DEFAULT '',
  release_date DATE, duration INTEGER DEFAULT 0, popularity INTEGER DEFAULT 0,
  image TEXT DEFAULT '', artist_id TEXT, added_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS newsandupdates (
  news_id SERIAL PRIMARY KEY, description TEXT NOT NULL, headline TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS companygivenews (
  news_id INTEGER REFERENCES newsandupdates ON DELETE CASCADE, com_id INTEGER REFERENCES company ON DELETE CASCADE,
  news_date DATE DEFAULT CURRENT_DATE, PRIMARY KEY(news_id,com_id)
);
CREATE TABLE IF NOT EXISTS newstomedia (
  media_id INTEGER REFERENCES media ON DELETE CASCADE, news_id INTEGER REFERENCES newsandupdates ON DELETE CASCADE,
  news_date DATE DEFAULT CURRENT_DATE, PRIMARY KEY(media_id,news_id)
);
CREATE TABLE IF NOT EXISTS reviewrating (
  r_id SERIAL PRIMARY KEY, description TEXT NOT NULL,
  rating DOUBLE PRECISION NOT NULL CHECK(rating BETWEEN 0 AND 10),
  review_for TEXT NOT NULL CHECK(review_for IN ('PRODUCT','MEDIA','MUSIC')), review_date DATE DEFAULT CURRENT_DATE
);
CREATE TABLE IF NOT EXISTS usergivereview (
  user_id INTEGER REFERENCES users ON DELETE CASCADE, r_id INTEGER PRIMARY KEY REFERENCES reviewrating ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS reviewaboutmedia (
  r_id INTEGER PRIMARY KEY REFERENCES reviewrating ON DELETE CASCADE, media_id INTEGER REFERENCES media ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS reviewaboutmusic (
  r_id INTEGER PRIMARY KEY REFERENCES reviewrating ON DELETE CASCADE, music_id TEXT NOT NULL,
  user_id INTEGER REFERENCES users ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS merchandiser (
  mer_id SERIAL PRIMARY KEY, user_name TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
  description TEXT DEFAULT '', email TEXT, city TEXT, street TEXT, house TEXT, phone TEXT
);
CREATE TABLE IF NOT EXISTS products (
  pro_id SERIAL PRIMARY KEY, name TEXT NOT NULL, description TEXT DEFAULT '', image TEXT DEFAULT '',
  rating_count INTEGER NOT NULL DEFAULT 0, rating DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK(rating BETWEEN 0 AND 10),
  price NUMERIC(12,2) NOT NULL CHECK(price >= 0), quantity INTEGER NOT NULL DEFAULT 0 CHECK(quantity >= 0)
);
CREATE TABLE IF NOT EXISTS merchproduceprod (
  mer_id INTEGER REFERENCES merchandiser ON DELETE CASCADE, pro_id INTEGER REFERENCES products ON DELETE CASCADE,
  PRIMARY KEY(mer_id,pro_id)
);
CREATE TABLE IF NOT EXISTS productbasedonmedia (
  pro_id INTEGER REFERENCES products ON DELETE CASCADE, media_id INTEGER REFERENCES media ON DELETE CASCADE,
  PRIMARY KEY(pro_id,media_id)
);
CREATE TABLE IF NOT EXISTS collaborate (
  pro_id INTEGER REFERENCES products ON DELETE CASCADE, com_id INTEGER REFERENCES company ON DELETE CASCADE,
  mer_id INTEGER REFERENCES merchandiser ON DELETE CASCADE, description TEXT DEFAULT '',
  c_status TEXT NOT NULL DEFAULT 'WAITING' CHECK(c_status IN ('WAITING','ACCEPTED','REJECTED')),
  PRIMARY KEY(pro_id,com_id,mer_id)
);
CREATE TABLE IF NOT EXISTS reviewaboutproduct (
  r_id INTEGER PRIMARY KEY REFERENCES reviewrating ON DELETE CASCADE, pro_id INTEGER REFERENCES products ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS userordersproduct (
  order_id SERIAL PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users ON DELETE CASCADE,
  pro_id INTEGER NOT NULL REFERENCES products, order_quantity INTEGER NOT NULL CHECK(order_quantity > 0),
  unit_price NUMERIC(12,2) NOT NULL CHECK(unit_price >= 0),
  order_date DATE NOT NULL DEFAULT CURRENT_DATE, order_time TIME NOT NULL DEFAULT LOCALTIME(0),
  delivery_status TEXT NOT NULL DEFAULT 'PENDING' CHECK(delivery_status IN ('PENDING','DELIVERED','CANCELLED'))
);
CREATE TABLE IF NOT EXISTS activity_log (
  activity_id SERIAL PRIMARY KEY, user_id INTEGER REFERENCES users ON DELETE SET NULL,
  com_id INTEGER REFERENCES company ON DELETE SET NULL, action_type TEXT NOT NULL,
  media_id INTEGER REFERENCES media ON DELETE SET NULL, metadata JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS media_rating_index ON media(rating DESC);
CREATE INDEX IF NOT EXISTS media_release_index ON media(release_date DESC);
CREATE INDEX IF NOT EXISTS company_media_index ON companyhasmedia(com_id);
CREATE INDEX IF NOT EXISTS reviews_media_index ON reviewaboutmedia(media_id);
CREATE INDEX IF NOT EXISTS discussion_parent_index ON discussion(parent_topic);
CREATE INDEX IF NOT EXISTS orders_user_index ON userordersproduct(user_id,order_date,order_time);
CREATE INDEX IF NOT EXISTS activity_company_index ON activity_log(com_id,created_at DESC);

CREATE OR REPLACE VIEW media_company_details WITH (security_invoker = true) AS
  SELECT m.*, c.name AS company_name FROM media m
  LEFT JOIN companyhasmedia ch ON ch.media_id=m.media_id LEFT JOIN company c ON c.com_id=ch.com_id;
CREATE OR REPLACE VIEW media_role_details WITH (security_invoker = true) AS
  SELECT mr.media_id,r.* FROM mediahasrole mr JOIN role r USING(role_id);
CREATE OR REPLACE VIEW media_review_details WITH (security_invoker = true) AS
  SELECT ram.media_id,r.*,u.name AS reviewer_name FROM reviewaboutmedia ram
  JOIN reviewrating r USING(r_id) JOIN usergivereview ur USING(r_id) JOIN users u USING(user_id);
CREATE OR REPLACE VIEW media_news_details WITH (security_invoker = true) AS
  SELECT ntm.media_id,n.*,ntm.news_date,c.name AS company_name FROM newstomedia ntm
  JOIN newsandupdates n USING(news_id) LEFT JOIN companygivenews cn USING(news_id)
  LEFT JOIN company c USING(com_id);
CREATE OR REPLACE VIEW media_product_details WITH (security_invoker = true) AS
  SELECT pm.media_id,m.title,p.* FROM productbasedonmedia pm JOIN media m USING(media_id) JOIN products p USING(pro_id);
CREATE OR REPLACE VIEW media_featured WITH (security_invoker = true) AS
  SELECT media_id,title,poster AS img_src,description,rating FROM media ORDER BY rating DESC LIMIT 5;
CREATE OR REPLACE VIEW media_search WITH (security_invoker = true) AS SELECT * FROM media;
CREATE OR REPLACE VIEW media_view WITH (security_invoker = true) AS SELECT * FROM media ORDER BY rating DESC;
CREATE OR REPLACE VIEW company_news_details WITH (security_invoker = true) AS
  SELECT c.com_id,c.name AS company_name,m.media_id,m.title AS media_title,n.*,cn.news_date
  FROM company c JOIN companygivenews cn USING(com_id) JOIN newsandupdates n USING(news_id)
  JOIN newstomedia ntm USING(news_id) JOIN media m USING(media_id);
CREATE OR REPLACE VIEW discussion_details WITH (security_invoker = true) AS
  SELECT d.*,dam.dis_date,m.media_id,m.title,m.title AS media_title FROM discussion d
  JOIN discussionaboutmedia dam USING(dis_id) JOIN media m USING(media_id);
CREATE OR REPLACE VIEW user_order_list WITH (security_invoker = true) AS
  SELECT order_date,order_time,user_id,
  STRING_AGG(pro_id || ' (x' || order_quantity || ')', ', ' ORDER BY pro_id) AS order_details,
  delivery_status,SUM(unit_price*order_quantity)::DOUBLE PRECISION AS total_price
  FROM userordersproduct GROUP BY order_date,order_time,user_id,delivery_status;

-- The browser never accesses tables directly: the authenticated Express API owns access.
-- RLS with no public policies also protects tables if the Supabase Data API is enabled.
DO $$ DECLARE t RECORD; BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname='public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t.tablename);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated',t.tablename);
  END LOOP;
END $$;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon,authenticated;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon,authenticated;
COMMIT;
