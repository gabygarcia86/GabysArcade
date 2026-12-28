-- Byte Size Ver. 2.0 online leaderboard: one table, the game shows its top 10.
-- Run this in the Supabase dashboard: SQL Editor > New query > paste > Run.
-- It's safe to run again: scores that are already there stay.
--
-- The website uses a public key, so these rules decide what visitors can do:
-- they can read the board and add a score, but never edit or delete one.
-- Scores are counted in the player's browser. The limits below reject impossible
-- entries, but they can't prove that a believable score was honestly earned.
--
-- Column meanings:
--   worlds_completed         Bosses beaten (0-5).
--   levels_completed         Finished levels, the five boss levels included (0-25).
--   floppy_disks_collected   Hidden floppy disks found (0-75).
--   enemies_defeated         Over the whole game.
--   completion_time_seconds  Time spent in levels.

CREATE TABLE IF NOT EXISTS public.byte_size_leaderboard (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    player_name VARCHAR(16) NOT NULL,
    score BIGINT NOT NULL DEFAULT 0,
    worlds_completed INTEGER NOT NULL DEFAULT 0,
    levels_completed INTEGER NOT NULL DEFAULT 0,
    floppy_disks_collected INTEGER NOT NULL DEFAULT 0,
    enemies_defeated INTEGER NOT NULL DEFAULT 0,
    completion_time_seconds INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT valid_player_name CHECK (
        char_length(player_name) BETWEEN 2 AND 16
        AND player_name ~ '^[A-Za-z0-9 _-]+$'
    ),
    CONSTRAINT valid_score CHECK (score BETWEEN 0 AND 100000000),
    CONSTRAINT valid_worlds CHECK (worlds_completed BETWEEN 0 AND 5),
    CONSTRAINT valid_levels CHECK (levels_completed BETWEEN 0 AND 25),
    CONSTRAINT valid_floppies CHECK (floppy_disks_collected BETWEEN 0 AND 75),
    CONSTRAINT valid_enemies CHECK (enemies_defeated BETWEEN 0 AND 100000),
    CONSTRAINT valid_completion_time CHECK (completion_time_seconds BETWEEN 0 AND 10000000)
);

-- Keeps the top 10 query and the speed limit below fast as the table grows.
CREATE INDEX IF NOT EXISTS byte_size_leaderboard_score_idx
    ON public.byte_size_leaderboard (score DESC, created_at ASC);
CREATE INDEX IF NOT EXISTS byte_size_leaderboard_recent_idx
    ON public.byte_size_leaderboard (created_at DESC);

-- The same name rules as the game: look-alike digits count as letters, separators are ignored.
CREATE OR REPLACE FUNCTION public.byte_size_leaderboard_name_ok(name TEXT)
RETURNS BOOLEAN
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT name ~ '^[A-Za-z0-9 _-]{2,16}$'
    AND name ~ '[A-Za-z0-9]'
    AND pg_catalog.regexp_replace(
          pg_catalog.translate(pg_catalog.regexp_replace(pg_catalog.lower(name), '[ _-]', '', 'g'), '013457', 'oieast'),
          'cockpit|peacock|cocktail|hancock|dickens|grape|drape|scrape|therapist|parapet', '', 'g')
        !~ 'fuck|shit|cunt|bitch|nigg|fagg|retard|whore|slut|rape|nazi|hitler|penis|vagina|pussy|dick|cock|porn|asshole|bastard|wank|twat|kkk'
$$;

-- Limits that follow the game's rules. Dropped and added again, so running this file updates them.
-- The highest possible score is about 965,000 (node tools/max-score.mjs works it out from the levels).
ALTER TABLE public.byte_size_leaderboard
    DROP CONSTRAINT IF EXISTS byte_size_name_allowed,
    DROP CONSTRAINT IF EXISTS byte_size_progress_possible,
    DROP CONSTRAINT IF EXISTS byte_size_score_possible,
    DROP CONSTRAINT IF EXISTS byte_size_time_possible;
ALTER TABLE public.byte_size_leaderboard
    ADD CONSTRAINT byte_size_name_allowed CHECK (public.byte_size_leaderboard_name_ok(player_name)),
    -- A boss needs all five levels of its world. Disks can also come from levels that aren't finished yet.
    ADD CONSTRAINT byte_size_progress_possible CHECK (
        levels_completed >= worlds_completed * 5
        AND floppy_disks_collected <= (levels_completed + 6) * 3
    ),
    ADD CONSTRAINT byte_size_score_possible CHECK (
        score BETWEEN 1 AND LEAST(1000000, 120000 + 50000 * levels_completed + 30000 * worlds_completed)
    ),
    ADD CONSTRAINT byte_size_time_possible CHECK (completion_time_seconds >= levels_completed * 8);

-- Slows down floods: one score per name every 20 seconds, 30 scores a minute in total.
-- No addresses or other personal details are stored for this.
CREATE OR REPLACE FUNCTION public.byte_size_leaderboard_guard()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  NEW.created_at := pg_catalog.now();
  IF EXISTS (
       SELECT 1 FROM public.byte_size_leaderboard s
       WHERE s.created_at > pg_catalog.now() - INTERVAL '20 seconds'
         AND pg_catalog.lower(s.player_name) = pg_catalog.lower(NEW.player_name))
     OR (SELECT pg_catalog.count(*) FROM public.byte_size_leaderboard s
         WHERE s.created_at > pg_catalog.now() - INTERVAL '1 minute') >= 30 THEN
    RAISE EXCEPTION 'too fast' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END
$$;
REVOKE ALL ON FUNCTION public.byte_size_leaderboard_guard() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS byte_size_leaderboard_guard ON public.byte_size_leaderboard;
CREATE TRIGGER byte_size_leaderboard_guard
    BEFORE INSERT ON public.byte_size_leaderboard
    FOR EACH ROW EXECUTE FUNCTION public.byte_size_leaderboard_guard();

ALTER TABLE public.byte_size_leaderboard ENABLE ROW LEVEL SECURITY;

-- Visitors may read everything and add a row. They can't choose its id or date, or change a row later.
REVOKE ALL ON TABLE public.byte_size_leaderboard FROM anon, authenticated;
GRANT SELECT ON TABLE public.byte_size_leaderboard TO anon, authenticated;
GRANT INSERT (player_name, score, worlds_completed, levels_completed, floppy_disks_collected, enemies_defeated, completion_time_seconds)
    ON TABLE public.byte_size_leaderboard TO anon, authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.byte_size_leaderboard_id_seq TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.byte_size_leaderboard_name_ok(TEXT) TO anon, authenticated;

DROP POLICY IF EXISTS "Public can view leaderboard" ON public.byte_size_leaderboard;
CREATE POLICY "Public can view leaderboard"
    ON public.byte_size_leaderboard FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Public can submit scores" ON public.byte_size_leaderboard;
CREATE POLICY "Public can submit scores"
    ON public.byte_size_leaderboard FOR INSERT TO anon, authenticated
    WITH CHECK (
        char_length(player_name) BETWEEN 2 AND 16
        AND player_name ~ '^[A-Za-z0-9 _-]+$'
        AND score BETWEEN 0 AND 100000000
        AND worlds_completed BETWEEN 0 AND 5
        AND levels_completed BETWEEN 0 AND 25
        AND floppy_disks_collected BETWEEN 0 AND 75
        AND enemies_defeated BETWEEN 0 AND 100000
        AND completion_time_seconds BETWEEN 0 AND 10000000
    );

-- Tells the API about the new table straight away.
NOTIFY pgrst, 'reload schema';

-- The query the game runs for its top 10:
--   SELECT player_name, score, worlds_completed, levels_completed, floppy_disks_collected, created_at
--   FROM public.byte_size_leaderboard
--   ORDER BY score DESC, created_at ASC
--   LIMIT 10;

-- Maintenance. These are examples, so leave them commented out and run them
-- one at a time when you need them.
--
-- See the newest entries, with the id needed to remove one:
--   SELECT * FROM public.byte_size_leaderboard ORDER BY created_at DESC LIMIT 50;
--
-- Remove one entry:
--   DELETE FROM public.byte_size_leaderboard WHERE id = 123;
--
-- Wipe the whole board:
--   TRUNCATE TABLE public.byte_size_leaderboard;
