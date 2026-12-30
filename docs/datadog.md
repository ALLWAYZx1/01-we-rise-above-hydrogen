# Datadog on We Rise Above

## Correct lane

Production `weriseabove.life` is Shopify Hydrogen on Oxygen (a Worker).
There is no Node host for the Datadog Agent or `dd-trace` APM, and the
Vercel project is a parked mirror, not production. The supported setup
is **Datadog Browser RUM**, wired in `app/lib/datadog.ts` and gated off
until its public values are set. No script loads and no CSP host is
added while it is off.

## Keys: what goes where

| Value | Secret? | Where it goes |
|---|---|---|
| RUM `applicationId` | No, browser-public | `PUBLIC_DD_RUM_APPLICATION_ID` in Oxygen env (and Vercel env only if the mirror is ever used) |
| RUM `clientToken` | No, browser-public | `PUBLIC_DD_RUM_CLIENT_TOKEN` in Oxygen env |
| `DD_API_KEY` | **Yes** | Not needed by this RUM setup. Keep in the vault; only add to a server env if a future server-logs lane is approved |
| `DD_APP_KEY` | **Yes** | Account administration only. Never in Oxygen/Vercel runtime env, GitHub, or chat |

Never paste secret values into chat, GitHub, or `.env.example`.

## ALLWAYZ account taps (one time)

1. Datadog → Digital Experience → Performance Summary → New Application.
2. Type: JS. Name: `we-rise-above`. Create Application.
3. Copy the `applicationId` and `clientToken` it shows.
4. Shopify admin → Hydrogen storefront → Environments → Production →
   Environment variables. Add, pasting values yourself:
   - `PUBLIC_DD_RUM_APPLICATION_ID`
   - `PUBLIC_DD_RUM_CLIENT_TOKEN`
   - `PUBLIC_DD_SITE=datadoghq.com` (match the Datadog account site;
     the signup screen showed `datadoghq.com`)
   - `PUBLIC_DD_SERVICE=we-rise-above`
   - `PUBLIC_DD_ENV=production`
5. Same names in Vercel → WRA mirror project → Settings →
   Environment Variables only if that mirror is used for previews.
   Production does not read Vercel env.
6. Merge/deploy is ALLWAYZ's tap. After deploy, open the store, then
   Datadog → Digital Experience → RUM: sessions/errors should appear
   within a few minutes at the 10% sample rate.

## Cost and kill switch

RUM bills by sessions ingested after the trial; Session Replay is a
separate, pricier product and is hard-off here
(`sessionReplaySampleRate: 0`). Defaults in code: 10% session sample,
resources + long tasks on, interaction tracking off, privacy `mask`.
Raise sampling only after seeing the first bill.

Kill it instantly: delete/blank `PUBLIC_DD_RUM_APPLICATION_ID` or
`PUBLIC_DD_RUM_CLIENT_TOKEN` in Oxygen env and redeploy. The script
and its CSP hosts disappear. To end billing entirely, also delete the
RUM application in Datadog and let the trial/plan lapse or cancel it
in Datadog billing — code removal alone does not cancel a paid plan.
