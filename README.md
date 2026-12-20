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

## Publish when ready

Cloudflare Pages serves **public** and builds **functions/api/ranks.js** as a Worker. The standalone edition, SQL migrations, tests and tools stay outside the web root.

### 1. Put the project on GitHub

1. Sign in and [create a repository](https://github.com/new) named `mexc-dashfall`. A private repository works. Leave it empty.
2. On the repository page, choose **uploading an existing file**. If the repository already has a README, use **Add file → Upload files**.
3. Open the extracted MEXCDashfall folder on your computer. Drag the **public**, **functions**, **migrations**, **tools** and **tests** directories and **README.md** into the upload area. Leave out the offline HTML, the ZIP and any hidden files.
4. Commit to **main**. Open the repository and confirm that you can find **public/index.html** directly under the top level.

[GitHub file upload instructions](https://docs.github.com/en/repositories/working-with-files/managing-files/adding-a-file-to-a-repository)

### 2. Connect Cloudflare Pages

1. Open [Cloudflare Workers & Pages](https://dash.cloudflare.com/) and choose **Create application**. Select the option to continue to **Pages**, then import an existing Git repository.
2. Connect GitHub, grant access to the game repository, and select **mexc-dashfall**.
3. Use these settings.

| Setting | Value |
| --- | --- |
| Production branch | main |
| Framework preset | None |
| Root directory | Leave blank for repository root |
| Build command | `exit 0` |
| Build output directory | `public` |
| Build environment variables | None |

4. Select **Save and Deploy**. Copy the production HTTPS address ending in **.pages.dev**. Open it in a browser and check the Play button. Use this stable address for Telegram. Future pushes to main redeploy the game.
5. A private source repository still produces a publicly reachable game unless you separately restrict access.

[Cloudflare static HTML](https://developers.cloudflare.com/pages/framework-guides/deploy-anything/) · [Git integration](https://developers.cloudflare.com/pages/get-started/git-integration/)

### 3. Launch from Telegram

1. Open the verified [@BotFather](https://t.me/BotFather). Use your existing bot or send `/newbot` and follow the prompts. Keep the token private. Complete the D1 setup below before testing ranked runs.
2. Send `/setmenubutton`, choose the bot, supply the production HTTPS address and use **Play MEXC Dashfall** as the button label.
3. To add a profile launch button too, go to `/mybots`, choose the bot, then **Bot Settings → Configure Mini App**. Enable the main Mini App and supply the same address. The exact wording can vary by Telegram client.
4. Open your bot's chat, start it if prompted and use the new menu button. Check Jump, Punch, Pause and Resume. Check that returning from another app pauses an active run.
5. If you configured a main Mini App, test the link `https://t.me/YOUR_BOT_USERNAME?startapp` after replacing the username without the @.

The Telegram build loads the official Web App script. Inside compatible clients it expands the view, handles the Telegram back button, requests haptics, and disables vertical swipes during play. The Worker verifies [Telegram launch data](https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app) using the bot token.

### 4. Enable D1 rankings

1. Create a Cloudflare D1 database named `dashfall`. Run [the schema](migrations/0001_rankings.sql) in its SQL console. Alternatively, use the following commands from the repository root while signed in to the same Cloudflare account.

   ```sh
   npx wrangler d1 create dashfall
   npx wrangler d1 execute dashfall --remote --file=migrations/0001_rankings.sql
   ```

2. In the Pages project production settings, add a [D1 database binding](https://developers.cloudflare.com/pages/functions/bindings/) named **DB** pointing to **dashfall**.
3. Under Variables and Secrets add **BOT_TOKEN** as an encrypted secret with the token from BotFather. Keep it out of Git and public files. Use separate credentials and a separate database for previews.
4. Redeploy Pages after saving these settings. Launch via the bot, join, complete a run and open **Leaderboard**. Check both **Global** and your country. Without either setting, the API returns 503 and gameplay remains available.

For a local Pages test, put a test bot token in the ignored `.dev.vars` file as `BOT_TOKEN=...`. Run `npx wrangler d1 execute dashfall --local --file=migrations/0001_rankings.sql` and `npx wrangler pages dev public --d1 DB=dashfall`. Ranked requests still require signed launch data. The automated tests use synthetic credentials.

[Telegram Mini Apps](https://core.telegram.org/bots/webapps) · [Creating a bot](https://core.telegram.org/bots/features#creating-a-new-bot)

### Troubleshooting

- **404 on Cloudflare** — Check that the output directory points to the folder containing index.html. If you uploaded a wrapper directory by mistake, set the root directory to MEXCDashfall.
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
| functions/api/ranks.js | Pages Function for authentication, run tickets and rankings |
| migrations/0001_rankings.sql | D1 players, scores and ranking indexes |
| public/game.js | Canvas renderer, input, Telegram controls, particles and synthesized sound |
| public/assets/day.png and night.png | Matching 2304 × 256 routes, in three 768-pixel stretches |
| public/assets/vik.png | 64 × 64 frames, four columns of idle, walk, run, jump and punch |
| public/assets/enemies.png | Four 64 × 64 idle frames per row for cobra, slime, flower, boar, frog, mushroom, wisp, ember and snail |
| public/assets/strikes.png | Nine 64 × 64 attack poses in the same order, left to right across three rows |
| public/assets/boosts.png | Four 64 × 64 pickup icons in a 2 × 2 grid, heart and shield above magnet and fire fist |
| public/assets/items.png | Spinning logo coin, fireball, hearts and platform tiles |
| public/_headers | Cloudflare Pages response headers |

The terrain surface is at y = 232 in the map artwork. The backgrounds scroll at 30.5% of the ground speed. The lighting cycle is 36 seconds with nine-second dusk and dawn fades. The route and clock advance independently. Tune the simulation in engine.js and regenerate the offline file after editing the public directory.
