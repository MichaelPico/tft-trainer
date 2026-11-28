# TFT Trainer

Quizzes and reference pages for learning Teamfight Tactics **Set 19**: champions, traits and items.

**Live:** https://michaelpico.github.io/tft-trainer/

## Features

- **Quizzes:** champion traits, champion from traits, cost, unlock conditions, abilities; trait members and descriptions; item recipes, descriptions and stats. Every quiz goes through the whole pool once, then reviews your misses. Progress is saved in your browser, and a **Weak** mode drills what you get wrong.
- **Browse:** traits with their members, champions with filters (cost, role, traits, Flex, unlockable).
- **Combos:** best groups of champions by trait points. Choose costs, size or a level preset, limit how many of each cost, require champions or mark the ones you already have.

## Run locally

```sh
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production build into dist/
```

Built with Vite, React, TypeScript, Tailwind and dnd-kit. No backend. Pushing to `master` deploys to GitHub Pages.

## Data scripts

- `python scripts/build_app_data.py`: rebuilds the slim `data/app/*.json` files from the raw `data/*.json`.
- `npm run combos -- 2-10`: precomputes the Combos results (one file per size, uses all cores). Re-run after data changes.
- `python scripts/download_*_icons.py`: downloads champion, item, trait and stat icons.

## Legal

This project's code is proprietary: see [LICENSE](LICENSE).

TFT Trainer isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games and all associated properties are trademarks or registered trademarks of Riot Games, Inc. Game data and icons belong to Riot Games.
