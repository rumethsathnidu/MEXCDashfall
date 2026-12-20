# Vik Run

Mr Vik runs across Sri Lanka, Pakistan and Bangladesh in one continuous loop. The game is a static Telegram Mini App. The standalone edition works without Telegram or a network connection.

## Play locally

Open **Vik-Run.html** in a desktop browser and press **Play**. If you only have the source repository, run `node tools/offline.cjs` from the project folder to create the standalone edition. No package installation is needed.

| Action | Phone | Keyboard |
| --- | --- | --- |
| Start or resume | Play or Resume | Space or Enter |
| Jump | Jump or tap the running scene | Space, Up or W |
| Punch | Tap or hold Punch | Tap or hold F or X |
| Pause | Pause at the top right | P or Escape |
| Restart | Run again | Space or Enter |

- Jump through the underside of a block and land on top. Follow the higher coin paths for extra pickups.
- Collecting a coin adds 1. Defeating an enemy with a punch adds 5. You can punch in midair.
- The pink flower charges a fireball. Jump over it or time a punch to stop it. Deflecting a projectile earns no coins.
- Contact costs one of three blue hearts. Mr Vik flashes for 1.45 seconds while protected. At zero hearts the run ends.
- The best distance and sound preference stay in the browser or Telegram webview when local storage is available. Coins reset every run. They are game points with no cash value. No scores or Telegram account details are sent to a game server.

## Publish when ready

Only the **public** directory is deployed. The standalone edition, tests and source tools stay outside it. The steps below will put the game online.

### 1. Put the project on GitHub

1. Sign in and [create a repository](https://github.com/new) named `vik-run`. A private repository works. Leave it empty.
2. On the repository page, choose **uploading an existing file**. If the repository already has a README, use **Add file → Upload files**.
3. Open the extracted VikRun folder on your computer. Drag the **public**, **tools** and **tests** directories and **README.md** into the upload area. Leave out the offline HTML, the ZIP and any hidden files.
4. Commit to **main**. Open the repository and confirm that you can find **public/index.html** directly under the top level.

[GitHub file upload instructions](https://docs.github.com/en/repositories/working-with-files/managing-files/adding-a-file-to-a-repository)

### 2. Connect Cloudflare Pages

1. Open [Cloudflare Workers & Pages](https://dash.cloudflare.com/) and choose **Create application**. Select the option to continue to **Pages**, then import an existing Git repository.
2. Connect GitHub, grant access to the game repository, and select **vik-run**.
3. Use these settings.

| Setting | Value |
| --- | --- |
| Production branch | main |
| Framework preset | None |
| Root directory | Leave blank for repository root |
| Build command | `exit 0` |
| Build output directory | `public` |
| Environment variables | None |

4. Select **Save and Deploy**. Copy the production HTTPS address ending in **.pages.dev**. Open it in a browser and check the Play button. Use this stable address for Telegram. Future pushes to main redeploy the game.
5. A private source repository still produces a publicly reachable game unless you separately restrict access.

[Cloudflare static HTML](https://developers.cloudflare.com/pages/framework-guides/deploy-anything/) · [Git integration](https://developers.cloudflare.com/pages/get-started/git-integration/)

### 3. Launch from Telegram

1. Open the verified [@BotFather](https://t.me/BotFather). Use your existing bot or send `/newbot` and follow the prompts. Keep the token private. The game has no need for a token in its files or Cloudflare settings.
2. Send `/setmenubutton`, choose the bot, supply the production HTTPS address and use **Play Vik Run** as the button label.
3. To add a profile launch button too, go to `/mybots`, choose the bot, then **Bot Settings → Configure Mini App**. Enable the main Mini App and supply the same address. The exact wording can vary by Telegram client.
4. Open your bot's chat, start it if prompted and use the new menu button. Check Jump, Punch, Pause and Resume. Check that returning from another app pauses an active run.
5. If you configured a main Mini App, test the link `https://t.me/YOUR_BOT_USERNAME?startapp` after replacing the username without the @.

The Telegram build loads the official Web App script. Inside compatible clients it expands the view, handles the Telegram back button, requests haptics, and disables vertical swipes during play. The Mini App does not implement chat replies, wallets, server-side scores or account sign-in.

[Telegram Mini Apps](https://core.telegram.org/bots/webapps) · [Creating a bot](https://core.telegram.org/bots/features#creating-a-new-bot)

### Troubleshooting

- **404 on Cloudflare** — Check that the output directory points to the folder containing index.html. If you uploaded a wrapper directory by mistake, set the root directory to VikRun.
- **Missing artwork** — Keep the lowercase filenames and the whole public/assets folder together. Verify that the production address followed by `/assets/vik.png` opens the sprite sheet.
- **Old build in Telegram** — Confirm the latest deployment succeeded, then close and reopen the Mini App. Check that the bot uses the production address.
- **No sound** — Unmute the top-right speaker and tap a game control. Some devices require a touch before playing audio.

## Development

Use Node.js 20 or newer for these local commands. The published game itself runs in the browser.

```sh
node --test tests/*.cjs
node tools/offline.cjs
```

| Path | Purpose |
| --- | --- |
| public/index.html and game.css | Responsive interface and Telegram SDK |
| public/engine.js | 120 Hz simulation, spawning, jump physics, collisions and scoring |
| public/game.js | Canvas renderer, input, Telegram controls, particles and synthesized sound |
| public/assets/day.png and night.png | Matching 2304 × 256 routes, in three 768-pixel stretches |
| public/assets/vik.png | 64 × 64 frames, four columns of idle, walk, run, jump and punch |
| public/assets/enemies.png | Four 64 × 64 idle frames per row for cobra, slime, flower, boar, frog, mushroom, wisp, ember and snail |
| public/assets/items.png | Spinning logo coin, fireball, hearts and platform tiles |
| public/_headers | Cloudflare Pages response headers |

The terrain surface is at y = 232 in the map artwork. The backgrounds scroll at 30.5% of the ground speed. The lighting cycle is 36 seconds with nine-second dusk and dawn fades. The route and clock advance independently. Tune the simulation in engine.js and regenerate the offline file after editing the public directory.
