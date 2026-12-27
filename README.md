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
| `content/site.json` | Brand name, web address (used in share tags, sitemap and robots.txt) and booking link |
| `content/work.json` | Videos shown on the site |
| `content/logos.json` | Partner logos |
| `content/jobs.json` | Roles on the hiring page |
| `src/` | Styles, scripts, the logo, `favicon.ico` and the share image `og.jpg` |
| `api/clip.js` | Saves contact and hiring form entries to private Vercel Blob storage |
| `vercel.json` | URL settings |

## Publish

```bash
npx vercel deploy --prod
```

The forms need a Vercel Blob store connected to the project. Never commit `.env` files.

## CI/CD

`.github/workflows/ci.yml` runs on GitHub Actions for every push to `main` and every pull request. On Node 24 it installs, builds, checks the syntax of `api/clip.js` and checks that both pages were built. The built `dist/` can be downloaded from the run for 7 days. The build needs Node 22.2 or newer.

Pushes to `main` also deploy to Vercel production once the repo owner adds these repository secrets on GitHub (Settings, Secrets and variables, Actions). Until then the deploy is skipped.

| Secret | Where it comes from |
|---|---|
| `VERCEL_TOKEN` | A token created in the Vercel account settings |
| `VERCEL_ORG_ID` | `orgId` in `.vercel/project.json` after `npx vercel link`, or the team ID in the Vercel team settings |
| `VERCEL_PROJECT_ID` | `projectId` in the same file, or the project ID in the Vercel project settings |

Alternative: connect this GitHub repo to the project in the Vercel dashboard and Vercel deploys each push itself. In that case leave the secrets unset, so the site is not deployed twice.
