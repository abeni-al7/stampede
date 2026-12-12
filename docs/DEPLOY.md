# Deploying

## Database (Neon)

1. Create a project (Stampede uses `stampede`, aws-eu-central-1).
2. As the owner, run `docs/schema.sql`.
3. Create a role `stampede_api` with read_write access to `public` on `neondb`.
4. Use the pooled connection string for that role as `DATABASE_URL`.

## Share server (Render)

A Docker web service from this repository: context `projects/stampede/server`, Dockerfile `projects/stampede/server/Dockerfile`, Frankfurt.

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | the `stampede_api` pooled connection string |
| `ALLOWED_ORIGINS` | `https://stampede-retries.vercel.app` (space or comma separated) |
| `TRUSTED_PROXY_HOPS` | `1` (Render's proxy appends one address to `X-Forwarded-For`) |
| `TTL_DAYS` | optional, default 30 |
| `SHARES_PER_HOUR` | optional, default 20 |
| `READS_PER_MINUTE` | optional, default 120 |
| `MAX_BODY_KB` | optional, default 16 |

Without `DATABASE_URL` the server keeps links in memory, which is how it runs locally and in tests.

## Page (Vercel)

The web package imports the core from the workspace, so build locally and deploy the output:

```sh
cd projects/stampede/web
VITE_STAMPEDE_API=https://stampede-api-egfo.onrender.com npm run build
cp vercel.json dist/
cd dist && vercel deploy --prod --yes --name stampede-retries
```

`vercel.json` rewrites `/s/:id` to the page and sets a Content Security Policy whose `connect-src` names the share server and Gemini. Change both if the server moves.
