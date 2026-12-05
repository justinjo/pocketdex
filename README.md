# Pocketdex

Pocketdex is a Pokémon HOME Living Dex checklist organized into 60 boxes. Search by Pokémon name, form, or National Dex number, and check off the Pokémon you own.

## Run locally

Open `index.html` in a browser, or serve the repository with any static web server. If you have Python 3 installed, run this from the repository root and visit `http://localhost:8000`.

```sh
python3 -m http.server 8000
```

## Progress links

Checking a slot saves your progress in the URL fragment. Use **Copy progress link** to save or share your checklist.

The page shortens progress links automatically when opened. Version 3 links still work.

Progress links identify Pokémon by box and slot position in `catalog.js`. Reordering boxes or slots can make an existing link mark different Pokémon as owned.

## Credits

- Box order and Pokémon names come from [PokéPC Classic](https://classic.pokepc.net/apps/livingdex/cmmfdla1p023yrxxez6jfdhze).
- Pixel sprites come from Pokémon Showdown, with custom icons and recolors for some forms. [Pokémon Showdown](https://play.pokemonshowdown.com/)
