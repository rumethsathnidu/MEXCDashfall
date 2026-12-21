# MEXC Dashfall

Mr Vik runs across Sri Lanka, Pakistan and Bangladesh in one continuous loop. The Telegram Mini App has an optional Cloudflare D1 leaderboard. The standalone edition works without Telegram or a network connection.

## Play locally

Open **MEXC-Dashfall.html** in a desktop browser and press **Play**. If you only have the source repository, run `node tools/offline.cjs` from the project folder to create the standalone edition. No package installation is needed.

| Action | Phone | Keyboard |
| --- | --- | --- |
| Start or resume | Play or Resume | Space or Enter |
| Jump | Jump or tap the running scene | Space, Up or W |
| Double jump | Tap again while airborne | Press a jump key again in midair |
| Punch | Tap or hold Punch | Tap or hold F or X |
| Pause | Pause at the top right | P or Escape |
| Restart | Run again | Space or Enter |

- Jump through a block from below and land on top. The first row of blocks holds a blue heart. Look for the cyan mark under Mr Vik's feet to see when you still have a second jump. Landing on a platform or the ground resets both jumps.
- Each coin adds 1 point. Defeating an enemy with a punch adds 5 coins, even in midair. Deflecting a projectile earns no coins.
- Start each run with three blue hearts. Each hit costs one heart, followed by 1.45 seconds of protection while Mr Vik flashes. At zero hearts the run ends.
- The soundtrack loops during runs and pauses when you pause, switch apps or finish. Tap the sliders icon beside the speaker to set Music and SFX independently from 0–100%. Changes preview immediately for music and on release for effects. Opening the panel pauses a run. Close it and tap Resume to continue. The speaker mutes both channels without changing the saved levels.
- The best distance and sound preference stay in the browser or Telegram webview when local storage is available. Coins reset every run. They are game points with no cash value. The standalone edition never sends scores or account details.

### Pickups

Collect a glowing item to activate it. Timers appear in the upper left of the scene and freeze during a pause.

| Item | Effect |
| --- | --- |
| Blue heart | Gain one heart up to five. At five hearts, get 5 coins instead. |
| Shield | Clear slime and block damage for 7 seconds. |
| Coin magnet | Pull nearby coins toward Mr Vik for 9 seconds. |
| Fire fist | Punch farther and faster for 8 seconds. |

### Enemy guide

Choose **? → Enemies** on the title screen or **Pause → Enemies** during a run. Use the arrows to preview each attack. Enemies patrol back and forth until they spot Mr Vik. A red **!** warns you before they strike.

After 200 m, two enemies can appear together. Watch for the high arc of coins and save your second jump for the enemy behind the first. Pairs appear every fifth encounter at first, every fourth from 600 m, every third from 1,000 m and every other encounter from 1,600 m. From 600 m, a cobra can also have a fireball, bouncing spark or frog's tongue coming up behind it.

| Enemy | How to get past it |
| --- | --- |
| Cobra | Jump as it coils or punch during the lunge to avoid its bite. |
| Slime | Clear its pounce. If it coats you in goo, double-jump to regain speed immediately. |
| Snapdragon | Punch away the fireball or jump over it and use your second jump to clear the flower. |
| Wild boar | Jump when it starts charging or punch just before its tusks reach you. |
| Tree frog | Jump over the tongue or punch its tip to parry. Punch again to defeat the frog. |
| Mushroom | Stay above its leap and use your second jump to clear the shockwave. |
| Wisp | Punch as it dives or double-jump above it. |
| Ember | Jump over the bouncing spark or punch it away. |
| Snail | Jump over the rolling shell or punch it as it approaches. |

## Leaderboard

Open the game from the Telegram bot menu. On first launch, choose Sri Lanka, Pakistan or Bangladesh and tap **Join**, or choose **Play locally**. The country is permanent for that Telegram account. Open **Leaderboard** on the title or game-over screen to join later or change the view. Runs completed before joining stay local.

- Global and country boards show up to 100 players plus your own rank, even outside the top 100. Each player keeps one best run per period. More metres wins, then more coins, then the earlier submission. The final tie-break uses the stored player ID.
- Today starts at midnight UTC and this week starts Monday UTC. The server uses the finish time. Older period records remain in D1.
- Opening a board sends Telegram launch data to the same-origin Worker for verification. Joining stores your Telegram ID, first name and country. Signed-in players see first names, countries, distances and coins. The API never returns Telegram IDs.
- A ranked run needs a network connection at start and finish. A new run replaces the previous ticket for that account. Failed submissions stay local and are not uploaded later. Reopen Telegram after 24 hours to refresh authentication.
- The Worker checks signed launch data, single-use tickets, a two-hour run limit including pauses, maximum travel speed and a conservative coin limit. Plausible fabricated scores can still pass. For prize competitions, add authoritative gameplay verification and abuse controls.

## Deploy to the existing Cloudflare Worker

The GitHub-connected Worker is **mexcdashfall**. Keep the project root at `/`, build command `exit 0`, and deploy command `npx wrangler deploy`. [Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/binding/) serves `public/`. The Worker handles `/api/ranks`. Only the public directory is exposed as static files.

1. Open the existing **dashfall** D1 database in Cloudflare. In **Console**, run [the schema](migrations/0001_rankings.sql) if needed. It is safe to rerun. Check for both `players` and `scores` in Studio.
2. Push the game, `worker.js`, `wrangler.jsonc`, `functions/` and `migrations/` to the connected production branch. The configuration binds **DB** to the existing database. If deploying to another account, change the Worker name and database ID first.
3. Wait for a successful deployment. A static-only deployment disables runtime secrets and bindings. Uploading just the public folder skips the Worker script.
4. In **mexcdashfall → Settings → Runtime variables and secrets**, add **BOT_TOKEN** as a **Secret** with your BotFather token, then deploy the change. Keep the token out of source control and build variables.
5. Visit `/api/ranks` on the existing game domain. A browser GET should return HTTP 405 with “POST required.” This confirms routing only. In Telegram, join, finish a run, and check your rank under Global and your country. HTTP 503 on POST means a runtime binding or secret is missing.

For local testing use a test token in the ignored `.dev.vars` file as `BOT_TOKEN=...`. Run `npx wrangler d1 execute DB --local --file=migrations/0001_rankings.sql` and `npx wrangler dev`. Ranked requests require signed launch data.

### Launch from Telegram

1. Open the verified [@BotFather](https://t.me/BotFather). Use your existing bot or send `/newbot` and follow the prompts. Keep the token private. Complete the D1 setup above before testing ranked runs.
2. Send `/setmenubutton`, choose the bot, supply the Worker’s production HTTPS address and use **Play MEXC Dashfall** as the button label.
3. To add a profile launch button too, go to `/mybots`, choose the bot, then **Bot Settings → Configure Mini App**. Enable the main Mini App and supply the same address. The exact wording can vary by Telegram client.
4. Open your bot's chat, start it if prompted and use the new menu button. Check Jump, Punch, Pause and Resume. Check that returning from another app pauses an active run.
5. If you configured a main Mini App, test the link `https://t.me/YOUR_BOT_USERNAME?startapp` after replacing the username without the @.

The Telegram build loads the official Web App script. Inside compatible clients it expands the view, handles the Telegram back button, requests haptics, and disables vertical swipes during play. The Worker verifies [Telegram launch data](https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app) using the bot token.

### Troubleshooting

- **404 on Cloudflare** — Check that Wrangler runs in the directory containing wrangler.jsonc and that public/index.html exists.
- **Missing artwork** — Keep the lowercase filenames and the whole public/assets folder together. Verify that the production address followed by `/assets/vik.png` opens the sprite sheet.
- **Old build in Telegram** — Confirm the latest deployment succeeded, then close and reopen the Mini App. Check that the bot uses the production address.
- **No sound** — Unmute the top-right speaker and tap a game control. Some devices require a touch before playing audio.

## Development

Use Node.js 22.16+ or 24+ for the tests, which use built-in SQLite. The published game itself runs in the browser.

```sh
node --test tests/*.cjs
node tools/offline.cjs
```

| Path | Purpose |
| --- | --- |
| public/index.html and game.css | Responsive interface and Telegram SDK |
| public/engine.js | 120 Hz simulation, spawning, jump physics, collisions and scoring |
| public/ranks.js | Telegram leaderboard dialog and run submissions |
| functions/api/ranks.js | Shared handler for authentication, run tickets and rankings |
| migrations/0001_rankings.sql | D1 players, scores and ranking indexes |
| public/game.js | Canvas renderer, input, Telegram controls, particles and synthesized sound |
| public/assets/background-music.mp3 | Looping gameplay music, embedded in the offline edition |
| public/assets/day.png and night.png | Matching 2304 × 256 routes, in three 768-pixel stretches |
| public/assets/vik.png | 64 × 64 frames, four columns of idle, walk, run, jump and punch |
| public/assets/enemies.png | Four 64 × 64 idle frames per row for cobra, slime, flower, boar, frog, mushroom, wisp, ember and snail |
| public/assets/strikes.png | Nine 64 × 64 attack poses in the same order, left to right across three rows |
| public/assets/boosts.png | Four 64 × 64 pickup icons in a 2 × 2 grid, heart and shield above magnet and fire fist |
| public/assets/items.png | Spinning logo coin, fireball, hearts and platform tiles |
| public/_headers | Static asset response headers |

The terrain surface is at y = 232 in the map artwork. The backgrounds scroll at 30.5% of the ground speed. The lighting cycle is 36 seconds with nine-second dusk and dawn fades. The route and clock advance independently. Tune the simulation in engine.js and regenerate the offline file after editing the public directory.
