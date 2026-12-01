# shinecoreX

A responsive React + Vite company website with a Node.js/Express REST API, PostgreSQL, and Prisma.

## Requirements

- Node.js 20.19+ or 22.12+
- PostgreSQL 14+

## Local development

1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env` and set `DATABASE_URL`, a random `JWT_SECRET` of at least 32 characters, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`. For enquiry email alerts, set `MAIL_USER` to the sending Gmail address, `MAIL_APP_PASSWORD` to a Google App Password, and `NOTIFY_EMAIL` to the company inbox receiving enquiries.
3. Generate the Prisma client and create the database schema: `npm run db:generate` then `npm run db:deploy` (or `npm run db:migrate` for local development).
4. Add the initial services, portfolio projects, and admin user: `npm run db:seed`.
5. Start Vite and Express together: `npm run dev`.

The website runs at `http://localhost:5173`, the REST API at `http://localhost:4000/api`, and the protected admin workspace at `/admin/login`.

## API

- Public: `GET /api/health`, `GET /api/services`, `GET /api/projects`, `POST /api/contact`
- Admin session: `POST /api/admin/login`, `POST /api/admin/logout`, `GET /api/admin/me`
- Protected CRUD: `/api/admin/services`, `/api/admin/projects`, `/api/admin/inquiries`

The contact form stores inquiries in PostgreSQL. Admin authentication uses a signed, HTTP-only, same-site cookie; the seed command creates an administrator only when `ADMIN_EMAIL` and `ADMIN_PASSWORD` are configured. Set `ADMIN_EMAIL` to `Shinecorex.admin@gmail.com` if you want the company mailbox to be the admin login. The public contact email is also `Shinecorex.admin@gmail.com`. Never commit `.env` or use development credentials in production.

### Contact email notifications

1. Enable 2-Step Verification for the sender's Google account and create a Google App Password. Use it in `MAIL_APP_PASSWORD`; do not use the account's normal password. Spaces in the copied App Password are removed automatically.
2. Set `MAIL_USER` to the sender's Gmail address, `MAIL_APP_PASSWORD` to its App Password, and `NOTIFY_EMAIL` to the company inbox receiving enquiries and used as the contact address in confirmations. For Vercel, add these under **Project Settings → Environment Variables** for Production (and Preview if needed). Enter values without quote marks, then redeploy; changing an environment variable does not update an existing deployment.
3. Submit the contact form with a valid, non-disposable address. Verify the inquiry is stored, the alert reaches `NOTIFY_EMAIL`, and the visitor receives a confirmation with their service and a safely truncated message.
4. Submit another enquiry using an obviously disposable address such as a `mailinator.com` address; it should be rejected without being stored or emailed.
5. Temporarily use an invalid SMTP password and submit a fresh enquiry. It should still return 201 and be stored even if either email fails; the response and form must not claim a confirmation was sent unless SMTP accepted it. Check the logs to confirm the other email was attempted and SMTP errors were not exposed to the visitor.

If `MAIL_USER`, `MAIL_APP_PASSWORD`, or `NOTIFY_EMAIL` is missing, the inquiry is still saved and email delivery is logged as skipped. The success page only says a confirmation was sent when SMTP accepted the auto-reply. To diagnose delivery, inspect Vercel's function logs after a fresh form submission: “Inquiry notification email sent” and “Inquiry auto-reply email sent” confirm SMTP accepted each message; a configuration warning means a variable is missing; an SMTP error code such as `EAUTH` usually means the App Password or sender account configuration is incorrect. Check Spam and Gmail filters too. Never share or commit the App Password. No database migration is needed.

## Deployment

- **Frontend + API:** import this repository into Vercel. The root `vercel.json` sends `/api/*` to the Express serverless function in `api/index.js` and routes browser paths to the React app.
- **Database:** use a managed PostgreSQL provider and configure `DATABASE_URL` in the deployment environment. Run `npm run db:deploy` against the production database before launch and seed the initial content with secure admin credentials.
- **Environment:** configure `DATABASE_URL`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `MAIL_USER`, `MAIL_APP_PASSWORD`, and `NOTIFY_EMAIL` as Vercel environment variables for every environment that should serve contact requests. Same-origin website/API requests are accepted automatically. Set `CLIENT_ORIGIN` to the exact frontend origin (or comma-separated origins) only when hosting the API separately. `VITE_API_URL` is only needed when the API is hosted separately; do not put email credentials or other server secrets in any `VITE_` variable. Do not commit credentials.
- **Custom domain:** add the domain in Vercel's project settings and configure its DNS records with your registrar.
- **GitHub:** import the GitHub repository into Vercel to enable automatic deployments for new commits.

The app reads API requests from the same origin by default. For a separately hosted API, set `VITE_API_URL` to its origin and set `CLIENT_ORIGIN` to the frontend origin. Provide a PostgreSQL connection string that supports your hosting provider's serverless connections.
