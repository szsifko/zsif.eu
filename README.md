# zsif.eu

Personal website of Stefan Zsifkovits – a handcrafted 3D scene built with [Vite](https://vite.dev) and [three.js](https://threejs.org). Three cats (Loki, Mira and Odin) sit on a fence in a procedurally generated landscape, with seasonal variations and festive decorations.

## Stack

- **Vite 8** (dev server + build)
- **three.js** (3D rendering)
- Plain JavaScript modules, no framework

## Project structure

```
index.html          page shell (topbar links, loader, dialogs)
src/main.js         entry point, wires up the scene and UI controls
src/cats.js         cat models and profiles (see catProfiles.js)
src/scenery.js      landscape geometry
src/nature.js       vegetation and details
src/environment.js  lighting, sky, day/night
src/season.js       season switching
src/festive.js      christmas & other festive decorations
src/palette.js      color palettes
public/             static assets
models/             additional 3D models
```

The e-mail address in the footer is filled dynamically by `main.js` to keep it away from simple spam scrapers.

## Development

```bash
npm install
npm run dev     # http://localhost:5173
```

## Build & deployment

```bash
npm run build   # outputs dist/
```

Deployment runs fully automated via GitHub Actions (`.github/workflows/deploy.yml`): every push to `main` builds the site and deploys it to **GitHub Pages**. The workflow writes a `CNAME` file (`zsif.eu`) into `dist/`.

DNS lives at GoDaddy: four `A` records for the apex pointing to the GitHub Pages IPs and a `www` CNAME to `szsifko.github.io`. HTTPS is enforced through GitHub Pages (Let's Encrypt).

## License

Private project – all rights reserved.