# M.A. Mastatine

Next.js 16 (App Router) + PostgreSQL on [Bun](https://bun.sh), self-hosted with Docker Compose.

## Run locally

```bash
bun install
bun run dev            # everything: Docker-free Postgres (data kept in ./.pglite) + http://localhost:3000; Ctrl+C stops both
```

Just one part: `bun run db:dev:local` (database only) and `bun run dev:next` (Next dev server only, e.g. with your own database).
If something already listens on port 5432, `bun run dev` uses it instead of starting the bundled database.

With Docker installed you can use `bun run db:dev` instead (Postgres in a container). Either way the same migrations run,
and `.env.local` needs `DATABASE_URL`, `SITE_URL` and `BETTER_AUTH_SECRET` (see `.env.example`); with `db:dev:local` also set
`DATABASE_POOL_MAX=1`, because that database handles one query at a time and pages hang without it. With any other Postgres,
point `DATABASE_URL` at it and run `bun run db:migrate`. With `MAIL_TRANSPORT=log` sign-in emails are printed in the dev
server's terminal instead of being sent. Set `ADMIN_EMAILS` to get the admin role on first sign-in.

`dev` deliberately runs on Node: Next's dev tooling is not fully supported on Bun's runtime (slow, noisy
source-map errors). Production builds and the Docker image run on Bun.

## Deploy to the VPS

GitHub Actions (`.github/workflows/ci.yml`) lints, builds and typechecks every push and pull request. On pushes to
`master` it also builds the Docker image and publishes it to `ghcr.io/mteij/mastatine` (tags `latest` and the short
commit hash). The VPS only pulls it; nothing is compiled there.

```bash
git clone <repo> && cd mastatine
cp .env.example .env           # fill in the required values (compose refuses to start without them)
docker compose pull
docker compose up -d
```

If the repository or package is private, log in once on the VPS with a token that has `read:packages`:
`echo $TOKEN | docker login ghcr.io -u <github-user> --password-stdin`.

Migrations run automatically on every container start. The app listens on `127.0.0.1:3000`; point your existing reverse
proxy at it and make sure it **overwrites** `X-Forwarded-For` (rate limits trust it) and sets `Host`. Example Caddy block:

```
mastatine.com {
    reverse_proxy 127.0.0.1:3000
}

www.mastatine.com, mastatine.nl, www.mastatine.nl {
    redir https://mastatine.com{uri} permanent
}
```

Serve the app on one domain only, the one in `SITE_URL`: sign-in, session cookies and every generated link (emails,
calendar feeds, sitemap) use it. Other domains only redirect. Mail stays on `mastatine.nl`.

Let the app set its own response headers. Shared "secure headers" presets in reverse proxies (Traefik middlewares,
Nginx Proxy Manager, Cloudflare transform rules) often add `X-Robots-Tag: none,noindex,...` to everything, which keeps
the whole site out of Google even though `robots.txt` and the page metadata allow indexing. Check with
`curl -sI https://mastatine.com | grep -i x-robots`: it should print nothing.

All settings are runtime environment variables (see `.env.example`), including `SHOP_URL`: change one and run
`docker compose up -d`, no rebuild needed. Data lives in named volumes: `pgdata` (database), `uploads` (tower photos)
and `imgcache`. Back up the first two, and `finance` (receipts, private) as well.

### Backups

Back up the database and the uploaded photos regularly, and test a restore once:

```bash
docker compose exec -T db pg_dump -U mastatine mastatine | gzip > mastatine-$(date +%F).sql.gz
docker run --rm -v mastatine_uploads:/data -v "$PWD":/backup alpine tar czf /backup/uploads-$(date +%F).tgz -C /data .
docker run --rm -v mastatine_finance:/data -v "$PWD":/backup alpine tar czf /backup/finance-$(date +%F).tgz -C /data .
```

(The volume name is prefixed with the compose project name; check `docker volume ls`.) Restore with
`gunzip -c dump.sql.gz | docker compose exec -T db psql -U mastatine mastatine`. Dumps contain email addresses, so store
them encrypted and delete old ones; see `docs/privacy-processing-record.md`.

### Compliance

`/privacy`, `/terms` and the contact page are part of the site. Before launch set `CONTACT_EMAIL` (and `LEGAL_NAME`,
`LEGAL_ADDRESS`, `KVK_NUMBER` if you have them) and fill in the blanks in `docs/`. A daily job removes expired
sessions and unconfirmed newsletter sign-ups (look for `[purge] removed` in the logs).

### Updating and rolling back

```bash
docker compose pull && docker compose up -d                 # latest build from master
MASTATINE_IMAGE=ghcr.io/mteij/mastatine:<short-sha> docker compose up -d   # pin an earlier build
```

To build the image on the VPS instead (no registry), use `docker compose up -d --build`.

### First admin

Put your address in `ADMIN_EMAILS`, open `/login`, request a link and click it. Addresses on that list get the admin
role the first time they sign in (never before the emailed link is opened). Admins see `/admin`.

### Email (Purelymail)

Sign-in links and the newsletter are sent over SMTP (`SMTP_*`, `MAIL_FROM` in `.env`). Before the first send:

- Add the **SPF, DKIM and DMARC** DNS records Purelymail shows for your domain, and check reverse DNS is not needed (you send via their servers).
- Send yourself a test issue from the admin newsletter page and read the headers (`dkim=pass`, `spf=pass`).
- Check Purelymail's terms and sending limits for bulk mail; `NEWSLETTER_RATE_PER_MIN` (default 60) throttles delivery.

### Newsletter

`/admin/newsletter`: write an issue, **Send test to me**, then **Send**. Subscribers must confirm by email (double opt-in)
and every message carries a signed one-click unsubscribe link (also exposed as `List-Unsubscribe` headers). Delivery is
logged per recipient, so an interrupted send is resumed with the same button and never duplicates.

### Site structure

Every page shares one layout (`src/app/layout.tsx`): the sidebar and footer from the original homepage design
(`src/classic`). The homepage is `src/app/page.tsx`; all other pages live in `src/app/(pages)` and render inside a white
panel on the orange background. The original stylesheet sits in a low-priority CSS layer in `src/app/globals.css`, below
the Tailwind utilities, so utility classes always win over its global element rules. Editorial text lives in `src/content/`.

## License

[MIT](LICENSE.md) for the code. The name, logo and editorial text are a parody; see the notice in the license file.

## Finance (treasurer)

A private MastApp at `/mastapps/finance` for donations, spending and activity budgets. Admins give the **treasurer** (can add
entries, receipts and budgets) and **auditor** (read only, e.g. the kascommissie) roles under Admin → Finance access. Being an
admin gives no finance access by itself. Every grant and revoke is written to the append-only `finance_audit` table and shown to
everyone with finance access. `FINANCE_TREASURER_EMAILS` / `FINANCE_AUDITOR_EMAILS` in `.env` are an optional fixed bootstrap
list (handy for the very first treasurer) that the UI cannot remove.

- The ledger is append-only: the database refuses updates, deletes and truncates. A mistake is fixed with a reversing entry.
- Every entry stores the hash of the one before it; the overview re-checks the whole chain on each visit and says if anything
  was changed behind the app's back. Note the latest fingerprint in the minutes now and then to also catch removed last entries.
- Receipts live in the private `finance` volume and are only served to people with access, after checking their hash.
- Budget changes, receipt uploads and CSV exports are written to `finance_audit`.
- Money is stored as integer cents. `Download CSV` gives the full ledger with hashes for the annual accounts.
- The app database user can still change its own tables if the server itself is compromised; the hash chain makes that visible
  but cannot prevent it. Keep dated backups (see Backups).
