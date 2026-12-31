# Prabhat Singh Chauhan: Portfolio and Admin Panel

React + Tailwind + Framer Motion on the front, Node + Express in the back, PostgreSQL (through Sequelize) for data.

## Run it on your computer

Needs Node 20+ and a running PostgreSQL.

```powershell
npm run install:all
npm run setup
npm run dev
```

`setup` asks for your PostgreSQL password and lets you choose an admin password. Both are written only to `server/.env`.

- Website: http://localhost:5173
- Admin: http://localhost:5173/admin

The database, its tables and the starting content are created on first start.

To use a hosted database instead, put its connection string in `server/.env` as `DATABASE_URL`, set `DATABASE_SSL=true`, and create or reset the admin with `npm run admin`. Never put real credentials in `.env.example`.

## Before you publish

Do these in the admin panel:

1. **Hero:** upload your photo (initials are shown until then).
2. **Resume:** upload your PDF. The download button appears after that.
3. **Experience, Education, Certifications:** each has one hidden placeholder. Replace it with real details and tick "Visible on website".
4. **Skills:** MySQL, VS Code, Postman and MongoDB Compass are hidden because no repository showed them. Show the ones you use.
5. **Learning Journey:** statuses are a cautious guess. Correct them.
6. **Projects:** check the descriptions. "Online Voting Machine" is hidden until you write one.
7. **GitHub:** choose "Refresh from GitHub" and tick the repositories to show.

LinkedIn does not allow automated reading, so nothing was taken from it.

## Email notifications

Set `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` and `NOTIFY_EMAIL` in `server/.env`, then restart. For Gmail use `smtp.gmail.com`, port `587` and an App Password. Messages are saved in the admin panel even without email.

## Put it on GitHub

`.gitignore` keeps `server/.env` (your passwords and keys) out of the repository. Create an empty repository on github.com, then from the project folder:

```powershell
git init -b main
git add .
git commit -m "Portfolio website and admin panel"
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPOSITORY.git
git push -u origin main
```

## Deploy on Vercel

1. On vercel.com choose **Add New → Project** and import the repository. `vercel.json` defines two [services](https://vercel.com/docs/services) (Beta): `client` (the Vite site, public only under `/assets/`) and `server` (Express: pages, API, uploads). `server` reads the built page from `client` through a binding that sets `CLIENT_URL`; do not set that variable yourself.
2. Add these environment variables before deploying:

| Name | Value |
|---|---|
| `DATABASE_URL` | Your hosted PostgreSQL connection string |
| `DATABASE_SSL` | `true` |
| `JWT_SECRET` | A new random string of 32+ characters |
| `ADMIN_EMAIL` | Your admin email |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `NOTIFY_EMAIL` | For contact notifications and password reset |
| `SITE_URL` | Only with a custom domain, for example `https://yourname.com` |

3. Deploy, then open `/api/health` (it should say `{"ok":true}`) and `/admin`.

The admin account lives in the database. If the database is new, set `ADMIN_PASSWORD` too for the first deploy, then remove it.

Notes for Vercel:

- Uploads are limited to 4 MB and are stored in your PostgreSQL database. No file storage service is needed.
- If your database still points at files hosted elsewhere, run `npm run migrate-files` once to copy them in.
- Request limits are counted per running instance, so they are looser than on a single server. The account lock after repeated wrong passwords is stored in the database and still applies.
- After an admin change, visitors may see the previous content for up to 30 seconds.
- `vercel.json` sets the region to `cle1` to sit next to a database in AWS us-east-2. Change it if your database is elsewhere.
- To run both services locally the way Vercel does: `vercel dev -L` (needs the Vercel CLI).

The same code also runs as a normal Node server (Render, Railway, VPS): build with `npm run install:all && npm run build`, start with `npm start`, and set `NODE_ENV=production` and `SITE_URL`.

A new database starts from the built-in content, not from your local edits. To carry local edits over, copy the database with `pg_dump` and `pg_restore`.

## Tests

The test run **erases** the database it is given, so use a separate one whose name contains `test`:

```powershell
$env:TEST_DATABASE_URL="postgres://postgres:YOUR_PASSWORD@localhost:5432/portfolio_test"; npm test
```

Create that empty database first.

## Where things live

| Path | Contents |
|---|---|
| `server/src/schema.js` | Every editable field. Database columns, validation and admin forms come from it. |
| `server/src/seed.js` | First-run content |
| `server/src/api.js` | Public and admin API |
| `client/src/components/Sections.jsx` | Public page sections |
| `client/src/admin/` | Admin panel |

Schema changes: new tables and new fields are added automatically at startup. Renaming or removing a field needs a manual migration.

## Security and recovery

- **Forgot password:** the sign-in page emails a 30-minute, single-use link. It needs the SMTP settings and, in production, `SITE_URL`. Without email in development, the link is printed in the server terminal. `npm run admin` on the server always works.
- **Protections:** hashed passwords, HttpOnly same-site session cookie, sign-in rate limit and account lock, request limits, file type checks, security headers.
- **Outages:** the server retries the database and serves the last loaded content meanwhile. `GET /api/health` reports database status; point your host’s health check at it.
- **Yours to do:** use a unique password, keep `server/.env` private, serve over HTTPS, keep packages updated and enable database backups.
