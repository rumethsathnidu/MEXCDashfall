CREATE TABLE IF NOT EXISTS players (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  country TEXT NOT NULL CHECK(country IN ('LK','PK','BD')),
  ticket TEXT,
  started INTEGER
);
CREATE TABLE IF NOT EXISTS scores (
  period TEXT NOT NULL,
  player TEXT NOT NULL REFERENCES players(id),
  country TEXT NOT NULL,
  metres INTEGER NOT NULL,
  coins INTEGER NOT NULL,
  achieved INTEGER NOT NULL,
  PRIMARY KEY(period,player)
);
CREATE INDEX IF NOT EXISTS global_rank ON scores(period,metres DESC,coins DESC,achieved,player);
CREATE INDEX IF NOT EXISTS country_rank ON scores(period,country,metres DESC,coins DESC,achieved,player);
