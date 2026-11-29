# shinecoreX

A responsive React + Vite company website with a Node.js/Express REST API, PostgreSQL, and Prisma.

## Requirements

- Node.js 20.19+ or 22.12+
- PostgreSQL 14+

## Local development

1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env` and set `DATABASE_URL`, `JWT_SECRET`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`.
3. Generate the Prisma client and create the database schema: `npm run db:generate` then `npm run db:deploy` (or `npm run db:migrate` for local development).
4. Add the initial services, portfolio projects, and admin user: `npm run db:seed`.
5. Start Vite and Express together: `npm run dev`.

The website runs at `http://localhost:5173`, the REST API at `http://localhost:4000/api`, and the protected admin workspace at `/admin/login`.

## API

- Public: `GET /api/health`, `GET /api/services`, `GET /api/projects`, `POST /api/contact`
- Admin session: `POST /api/admin/login`, `POST /api/admin/logout`, `GET /api/admin/me`
- Protected CRUD: `/api/admin/services`, `/api/admin/projects`, `/api/admin/inquiries`

The contact form stores inquiries in PostgreSQL. Admin authentication uses a signed, HTTP-only, same-site cookie; the seed command creates an administrator only when `ADMIN_EMAIL` and `ADMIN_PASSWORD` are configured. Never commit `.env` or use development credentials in production.

## Deployment

- **Frontend + API:** import this repository into Vercel. The root `vercel.json` sends `/api/*` to the Express serverless function in `api/index.js` and routes browser paths to the React app.
- **Database:** use a managed PostgreSQL provider and configure `DATABASE_URL` in the deployment environment. Run `npm run db:deploy` against the production database before launch and seed the initial content with secure admin credentials.
- **Environment:** configure `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `DATABASE_URL`, and `CLIENT_ORIGIN` as provider environment variables. `CLIENT_ORIGIN` accepts a comma-separated allowlist; use the exact deployed website origin.
- **Custom domain:** add the domain in Vercel's project settings and configure its DNS records with your registrar.
- **GitHub:** import the GitHub repository into Vercel to enable automatic deployments for new commits.

The app reads API requests from the same origin by default. For a separately hosted API, set `VITE_API_URL` to its origin and set `CLIENT_ORIGIN` to the frontend origin. Provide a PostgreSQL connection string that supports your hosting provider's serverless connections.
