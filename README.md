# HackGrowth

Website for HackGrowth, part of Hackyard. Live at https://hackgrowth.vercel.app

## Run it

```bash
npm install
npm run build
```

The finished site is written to `dist/`.

## Where things are

| Path | What it is |
|---|---|
| `build.mjs` | Page text and layout, and the script that builds the site |
| `content/site.json` | Brand name and booking link |
| `content/work.json` | Videos shown on the site |
| `content/logos.json` | Partner logos |
| `content/jobs.json` | Roles on the hiring page |
| `src/` | Styles, scripts and the logo |
| `api/clip.js` | Saves contact and hiring form entries to private Vercel Blob storage |
| `vercel.json` | URL settings |

## Publish

```bash
npx vercel deploy --prod
```

The forms need a Vercel Blob store connected to the project. Never commit `.env` files.
