# Daily Detour scores

On the existing Cloudflare account, keep Workers and D1 on the Free plan. The production D1 database ID is already in `wrangler.toml`. From `daily/scores/`:

```sh
npx wrangler whoami
npx wrangler d1 execute foothill-daily-scores --remote --file schema.sql
npx wrangler deploy
```

Wrangler connects the Worker to `daily-scores.lessq.ing` using the existing Cloudflare zone. If the database ever needs to be rebuilt, run `npx wrangler d1 create foothill-daily-scores` and update `database_id` first. In a local test, `d1 execute ... --local --file schema.sql` and `wrangler dev` use a local database instead.

The comparison counts strictly lower scores among other browsers that finished today's route. Ties don't count as beaten. The first player sees no percentile until someone else finishes. The Worker stores only the Pacific game day, the total score and a day-specific random-looking key to prevent repeat scores from the same browser. It does not store names, pins, IP addresses or the browser's local ID. The cleanup runs daily at 08:05 UTC, after Pacific midnight. Clearing storage or switching browsers can bypass the one-per-browser limit; the API is not a proof of play.

If the Worker is unavailable or hits a free-plan limit, play, local records and sharing still work.
