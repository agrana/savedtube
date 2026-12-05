# SavedTube → Runway migration candidate

**Draft; do not merge or deploy.** This slice adopts the Runway verification layer, not Runway's provider launch or database bootstrap. Keep the existing repository, Git ancestry, hostname and app routes. No new GitHub repository was generated: this is a source adoption, not GitHub template-generation provenance.

## Source and overlay

- Runway `main` archive: `91c4dd68c4301bbe012e69aabcc89cf354b9a4fc`. Selected the APP-006 health endpoint, verifier, shell wrapper, HTTP smoke and verifier regression suite from that tree. Adapted App Quality to SavedTube's dependency lock, Node 22, source layout and tests.
- SavedTube `main` baseline: `2e8891c590f11b6bd41352389b219fcda7638b2c`. Keep all product code, asset URLs, Next.js headers, Google/NextAuth and YouTube scopes, existing Supabase SQL history, and operational workflows except for the additive read-only PR check. The new route lives at `src/app/api/health`; Runway's root `app/`, auth, demo pages/components, provisioning workflows, Terraform, and database fixtures are not imported.
- The draft branch is excluded from Vercel Git deployments. The candidate tree also contains an unconditional ignored build step as a backstop, including if this tree reaches `main`. Remove the hold only in a separately approved release change; do not redeploy the candidate with build skipping disabled. Existing production remains on its current deployment path.

## Local verification

Run in a clean checkout without `.env*`, production credentials, or provider links:

```sh
HUSKY=0 npm ci
npm run lint
npm run type-check
npm test
PYTHONDONTWRITEBYTECODE=1 python3 -m unittest discover -s tests -p '*_test.py'
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:9 \
  NEXT_PUBLIC_SUPABASE_ANON_KEY=local-fixture-public-value npm run build
python3 scripts/health-route-http-smoke.py
```

The build downloads the existing public Google Fonts assets; it does not require Google OAuth or YouTube credentials. The HTTP probe uses an owned loopback Next.js process. `/api/health` is liveness and immutable-revision evidence only, not a database or provider check. The verifier bounds DNS wait, but a blocked platform `getaddrinfo` call cannot be cancelled portably. A fixture revision is never production evidence.

The smoke also verifies that the home and privacy pages render, `/paths` redirects an anonymous browser to sign-in, `/api/paths` returns JSON 401, and NextAuth advertises `/api/auth/callback/google`. A second server without revision configuration must return 503. No OAuth exchange is performed.

Baseline database evidence: all 24 unchanged legacy SQL files replayed in order with `psql -X -1 -v ON_ERROR_STOP=1`, each in its own transaction, on a fresh no-network Supabase PostgreSQL `17.11.0.004` container. The `public.paths` catalog confirmed RLS enabled, no SELECT grant for `anon`/`authenticated`, and SELECT granted to `service_role`. This is a legacy DDL/ACL smoke, not an applied migration ledger, an RLS test through the application runtime, or a Runway-managed migration.

## Release holds and template follow-ups

| Hold | Evidence or decision needed |
| --- | --- |
| Adopt existing hosting instead of bootstrapping a new project | Verify repository/project ownership, production hostname, DNS and HTTPS without changing them. Agree on a reviewed release and rollback plan before removing the deploy hold. Runway needs a first-class existing-app adoption path separate from its fresh-project launcher. |
| Preserve existing users and data | SavedTube uses Google NextAuth JWTs and Google user IDs, including the read-only YouTube scope. Retain the exact `/api/auth/callback/google` callback on the intended hostname and rehearse sign-in, token refresh, YouTube discovery, path creation/watch and persisted progress with approved non-production accounts. Do not mount Runway's Supabase Auth flows as a substitute. Runway should make the existing OAuth provider contract pluggable. |
| Replace broad runtime access before sharing a database | SavedTube currently uses the Supabase server service role, which bypasses RLS; private routes rely on application-side ownership checks. Existing `public` tables and RPCs are not Runway managed migrations. Inventory SQL objects, grants, RPC dependencies, live ledger, data and external consumers read-only first; design the scoped runtime identity and data/ledger continuity with backup, reconciliation and rollback. Prove allowed reads/writes and cross-user/cross-app denials on the actual candidate runtime before any cutover. Do not replay legacy migrations into shared Supabase. Runway should provide an explicit import/reconciliation mode, not reuse fresh provisioning. |
| Dependency review | The unchanged lockfile yielded 10 affected packages in `npm audit --omit=dev`, including critical severity for `next` and `next-auth`. Triage and verify remediation before a production release; the candidate does not change the framework/auth dependency graph. |

Local tests and read-only CI do not verify authenticated production journeys, least-privilege shared database access, or a deployment.
