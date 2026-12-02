# GameSphere

### Our Games. Our Universe.

Welcome to GameSphere, a gaming platform project designed to bring games together in one place.

## About GameSphere

GameSphere aims to provide a modern gaming experience where players can discover, explore, and play games.

## Planned Features

- Game collection and discovery
- HTML5 game support
- Game information and descriptions
- User-friendly interface
- Game submission system
- Downloadable game versions
- Responsive design for different devices

## Website

https://gamesphereofficial.github.io

## GameSphere sign-in

GameSphere account sign-in uses Firebase Authentication for Google, Facebook, X/Twitter, GitHub, Yahoo, Apple, and Microsoft. Enable each provider in Firebase Console under Authentication → Sign-in method, and add `gamesphereofficial.github.io` to Authentication → Settings → Authorized domains. The Firebase web app configuration in `scripts/build.mjs` is public client configuration, not a service-account credential. Game Center and Google Play Games require native app APIs and a custom token flow, so their web sign-in buttons are disabled. This change only replaces GameSphere account authentication; existing game storage is unchanged.

## Project Status

🚧 Under development.

More features and updates will be added as development continues.

## Browser retro games

The browser player supports N64 (`.n64`, `.v64`, `.z64`), PlayStation and PSP (`.pbp`), NES (`.nes`), GBA (`.gba`), GBC (`.gbc`), GB (`.gb`), SNES/SFC (`.smc`, `.sfc`), FBNeo/FBA arcade (`.zip`), and PlayStation BIN+CUE bundles. BIN+CUE games are selected together and packaged in the browser. EmulatorJS is loaded from its official CDN, so playback needs an internet connection. PSP playback additionally requires cross-origin isolation headers from the website host.

Public retro-game publishing uses the Cloudflare Pages Function at `/api/roms`, the existing R2 game bucket, and the game-host Worker. The static GitHub Pages site calls the backend at `https://gamesphere.pages.dev` by default; override this with `GAMESPHERE_ROM_API_ORIGIN` when the Pages project uses another URL. Configure the Pages `GAME_ORIGIN` variable and `TURNSTILE_SECRET_KEY` secret, keep the game host on its own origin, and set `SITE_ORIGIN` to `https://gamesphereofficial.github.io`. Build with `GAMESPHERE_TURNSTILE_SITE_KEY` for the public site. GitHub Pages remains static; the Cloudflare Pages project must separately be deployed with its R2 binding and Functions. Public uploads must be homebrew, public-domain, or otherwise authorized for distribution.

The Extras page publishes download-only HTML/ZIP, MakeCode Arcade UF2/HEX, and supported retro game files as public GitHub Release assets, so downloadable files do not require Cloudflare. To publish, create a fine-grained personal access token limited to `gamesphereofficial/gamesphereofficial.github.io` with Contents read/write permission, then paste it into the Extras form. Use an expiration and revoke the token when it is no longer needed. GameSphere sends it only to GitHub, holds it in memory, and clears it when disconnected or when the page closes; it is not saved in browser storage. Visitors can download published assets without signing in. The website never executes these downloadable files.

## Contact

For questions or suggestions, please use the GitHub repository's Issues section.

---

**GameSphere — Our Games. Our Universe.**

