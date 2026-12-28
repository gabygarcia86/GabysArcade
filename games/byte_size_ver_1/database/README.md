# Byte Size leaderboard database

The online top 10 is one table, `byte_size_scores`, in the arcade's shared Supabase project. Everything it needs is in [`supabase_leaderboard.sql`](supabase_leaderboard.sql).

## Create the table

1. Sign in at <https://supabase.com/dashboard> and open the project `rhlwushiprnnivtksvlu`.
2. Choose **SQL Editor > New query**.
3. Paste all of `supabase_leaderboard.sql` and choose **Run**. It should finish with "Success. No rows returned".
4. Open **Table Editor**. `byte_size_scores` should be there, marked as having row-level security on.

It's safe to run the file again. Existing scores stay, and the rules are updated.

## Project URL and key

They're already filled in, in `SUPABASE` in [`config.js`](../config.js). To use another project, change `projectId`, `url` and `publishableKey` there. Both values are in the dashboard under **Project Settings > API Keys** and **Data API**.

The publishable key is public by design. It only says which project to talk to, and the rules below decide what it can do. **Never put a service-role key or an `sb_secret_...` key in this game or anywhere in the repository.** Such a key ignores every rule.

## What visitors can do

| Action | Allowed? |
| --- | --- |
| Read the board | Yes |
| Add a score | Yes, if it passes the checks |
| Change or delete a score, or choose its date | No |

The database refuses:

- names that aren't 3 to 16 letters, numbers or underscores, and rude names
- scores above what the finished levels could give, and anything over 550,000 (the real maximum is 544,025)
- progress that doesn't fit together, such as a boss without its five levels, or the wrong evolution
- less than 8 seconds of play time per finished level
- a second score under the same name within 20 seconds, or more than 30 scores a minute from everyone together

Each score has an ID made by the game, so sending the same one twice adds it only once.

## Test it

1. Open **Leaderboard** in the game. A new table shows an empty board, not an error.
2. Lose all your hearts after scoring some points, choose **Submit Score**, and send a name. The board opens with your score highlighted.
3. In **Table Editor**, check that the row arrived.
4. Remove the test row:

   ```sql
   delete from public.byte_size_scores where nickname = 'YOUR_TEST_NAME';
   ```

To check the lock, run this in the SQL Editor. It must fail with "permission denied":

```sql
begin;
set local role anon;
delete from public.byte_size_scores;
rollback;
```

## Scores can't be fully trusted

The game runs in the player's browser and reports its own score. The checks stop impossible scores and simple floods, but someone with technical knowledge can still send a believable score they didn't earn. There is no server that replays or confirms a run.

- Look at the newest scores now and then. The queries for finding and deleting entries are at the end of the SQL file.
- Don't hand out prizes based on this board.
- Real protection would need an Edge Function that checks each run on the server, and visitors would lose the right to add rows themselves.

## If something goes wrong

| The game says | Cause |
| --- | --- |
| "The online leaderboard isn't set up yet." | The SQL hasn't been run in this project |
| "Can't reach the leaderboard." | No connection, a paused Supabase project, or a wrong URL |
| "The leaderboard refused the request." | The rules are missing. Run the SQL again |
| "The leaderboard didn't accept that name or score." | One of the checks above |
| "That was quick!" | The limit of one score per name every 20 seconds, or 30 a minute |

When a score can't be sent, the game keeps it on the player's device and says so.

## Privacy

The table stores the nickname, score, progress, play time and date. It has no email addresses, IP addresses or accounts.
