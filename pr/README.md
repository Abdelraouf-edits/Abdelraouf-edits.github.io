# Abdelraouf — portfolio site

Source of <https://abdelraouf-edits.github.io/>: React 18 + Vite + Tailwind, with GSAP for
animations and Lenis for smooth wheel scrolling on desktop.

## Run it locally

Requires Node.js 20.19 or newer.

```sh
cd pr
npm ci
npm run dev       # http://localhost:8080
npm run build     # production build in pr/dist
npm run preview   # serve the production build
```

## Videos

The project, reel and entertainment lists live in `src/data/videos.json`. They are edited with
the private Video Manager app, which commits this file through the GitHub API. Editing the file
by hand works too. Only Streamable links are accepted: `src/data/videos.ts` drops any entry
that fails validation.

Thumbnails: `npm run build` downloads each video's Streamable thumbnail and writes small WebP
copies at a few widths (`plugins/streamable-thumbnails.ts`), so phones get ~360 KiB of
thumbnails instead of ~1.2 MB. If Streamable can't be reached the build still succeeds and those
cards use the original image. `npm run dev` always uses the originals.

## Deploy

Every push to `main` runs `.github/workflows/deploy.yml`, which builds `pr/` and publishes
`pr/dist` to GitHub Pages (Settings → Pages → Source: **GitHub Actions**).

The production build adds a Content-Security-Policy `<meta>` tag (see `vite.config.ts`). If you
embed something from a new site, add its origin there.
