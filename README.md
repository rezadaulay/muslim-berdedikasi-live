# Muslim Berdedikasi Live

Muslim Berdedikasi 9 brings participants together for Islamic learning sessions and reflection. On the final day, selected visitor reflections are shared on the event display, celebrating the experiences and lessons participants take away.

A live testimonial platform for Muslim Berdedikasi 9. Visitors submit testimonials through a form, curators review submissions, and approved testimonials appear in rotation on a large display.

**Event website:** [muslimberdedikasi.com](https://muslimberdedikasi.com)  

## Features

- Visitor submission form accessible via QR code.
- Curator panel for approving or rejecting testimonials.
- 16:9 display with rotating testimonials and a fallback visual when connectivity is interrupted.
- Separate controls for accepting submissions and displaying testimonials.
- PostgreSQL storage with Supabase for cloud deployments and PGlite for local development.

## Tech stack

Next.js 16, React 19, TypeScript, PostgreSQL, Supabase Auth, and Netlify.

## Local development

Requires Node.js 24 and pnpm 11.

```bash
pnpm install
node scripts/local-setup.mjs
pnpm dev
```

The setup script creates local configuration in `.env.development.local`. Use the `LOCAL_ADMIN_PASSWORD` value in that file to sign in as a local curator.

| Route | Purpose |
| --- | --- |
| `/` | Live display |
| `/isi` | Visitor submission form |
| `/atur` | Curator login and moderation |

## Cloud configuration

Add the variables listed in `.env.example` to your hosting environment settings. Set `DATABASE_URL`, `DATABASE_CA_CERT_BASE64`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `CURATOR_USER_ID`, and `APP_ORIGIN` for your project. For the production review site, set `APP_ORIGIN=https://review.muslimberdedikasi.com`. Configure the custom domain and HTTPS in Netlify and point its DNS record to the Netlify project. Use the official Supabase CA certificate for TLS verification. Keep `LOCAL_MODE` disabled on hosting.

Apply the migrations in `supabase/migrations` to your Supabase project. Create a curator account through Supabase Auth and use its user ID in the configuration. For least-privilege database access, prepare the runtime role and apply `supabase/runtime-grants.sql` to match your database configuration.

Netlify build settings are included in `netlify.toml`. Store credentials in the hosting environment and keep them out of Git.

## Testing

```bash
pnpm typecheck
pnpm test
pnpm build
```

With the local server running, use `pnpm test:browser` and `pnpm test:http`. Browser tests require local Chrome or `CHROME_PATH`. Cloud tests require a dedicated test project and private configuration because they can temporarily change display settings.

## Event operations

Before the event, test the QR code, submissions, moderation, and display controls on the venue devices. Measure display update latency on the venue network.
