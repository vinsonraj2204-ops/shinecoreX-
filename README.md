# shinecoreX

A frontend-only React website built with Vite. The production output is static HTML, CSS, JavaScript, and assets; it does not need Node.js, a database, or an application server on the web host.

## Local development

1. Install the frontend dependencies: `npm install`
2. Start the Vite development server: `npm run dev`
3. Open the local URL printed by Vite.

## Build

- `npm run build` creates the production site in `dist/`.
- `npm run preview` serves that build locally for a final check.
- React Router paths are served through the `.htaccess` file copied from `public/` into `dist/`.

## Hostinger shared hosting

1. Run `npm install` and `npm run build` on your computer.
2. In Hostinger hPanel, open **Websites → Manage → File Manager** and open the domain's `public_html` directory.
3. Upload the **contents** of the generated `dist/` directory, including `.htaccess`, `index.html`, and the `assets/` directory. Do not upload the repository, `node_modules/`, or `.env` files.
4. If asked, enable Apache `mod_rewrite`; keep `.htaccess` in `public_html`.
5. Visit `/`, `/about`, `/services`, `/portfolio`, `/contact`, and `/admin/login` directly and refresh each page to confirm SPA routing works.

The site is built for a domain served from the web root. No Node.js runtime, PostgreSQL database, migrations, or backend environment variables are needed on Hostinger.

## Frontend-only behavior and external services

- The contact form validates fields in the browser and opens a prefilled email draft addressed to the displayed contact address. The visitor must send it from their own email app. This website cannot confirm delivery, store enquiries, or send notifications.
- To submit enquiries directly from the website or provide delivery confirmations, connect a third-party form/email provider and configure its public client integration. Do not put private API keys or email credentials in frontend code. No provider is configured in this project.
- The admin/content-management workspace is not available in a static deployment; `/admin/*` explains this and links back to the public site.
- Google Fonts and the existing Unsplash portfolio images are loaded from their respective external hosts. Those assets require an internet connection.

The public pages currently implemented are Home, About, Services, Portfolio, and Contact. Products and Industries pages are not present in the existing application.
