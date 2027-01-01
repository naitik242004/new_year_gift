# New Year 2027

A short walk through a night garden. Edit one file, add two assets, and the rest of the story stays the same.

## Make it hers

Open [src/config.js](src/config.js):

- `herName` — shown on the opening screen
- `noteTitle` and `noteText` — the parchment card, in this same file
- `music` — file name inside `public/`, default `music.mp3`
- `walkDuration` — seconds of the walk, default 10

Put your pictures in [src/photos](src/photos). Every jpg, jpeg, png, or webp in that folder appears inside the heart, one after another. Put the song here:

```
public/music.mp3
```

If the photos folder is empty, or the song is missing, the walk still plays. The heart stays empty without a photo, and the mute button does nothing without a song.

## Run it

```bash
npm install
npm run dev
```

Open the local URL. On a phone-sized window, drag to look around, then use **Tap to walk with me**.

Jump straight to a scene while you tune it:

```
?scene=intro
?scene=walk
?scene=garden
?scene=fireworks
?scene=magic
?scene=photo
?scene=note
```

`garden` parks the camera in the flowers. The others play from that moment. Any other value starts at the intro.

## Build

```bash
npm run build
```

The site is static. `vite.config.js` sets `base` to `./`, so the `dist` folder works on GitHub Pages and on Netlify. Do not commit a song you do not have the rights to share.

## Netlify

1. Push the project (without `node_modules`).
2. New site from that repo.
3. Build command: `npm run build`
4. Publish directory: `dist`

[netlify.toml](netlify.toml) already sets those two values.

## GitHub Pages

1. Push the project to the `main` branch.
2. In the repo, open Settings → Pages.
3. Build and deployment: **GitHub Actions**.
4. The workflow in [.github/workflows/pages.yml](.github/workflows/pages.yml) builds `dist` and publishes it on every push to `main`.

The first run needs Pages enabled once. After that, the action prints the site URL.
