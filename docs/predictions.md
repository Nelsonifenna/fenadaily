# FenaDaily Predictions — setup & publishing guide

Predictions are written in WordPress and appear automatically on
`https://www.fenadaily.com/predictions`. No code changes are needed to
publish.

## One-time setup

1. **Install the plugin.** Zip the folder `wordpress/fenadaily-predictions/`
   (or use `wordpress/fenadaily-predictions.zip` if present), then in WordPress:
   **Plugins → Add New → Upload Plugin → choose the zip → Install → Activate**.
   A **Predictions** menu appears in the admin sidebar. Requires WordPress 6.4+.
2. **Connect instant updates.** Make sure `REVALIDATE_SECRET` is set in
   Vercel (see `docs/wordpress-revalidate-webhook.md`). In WordPress go to
   **Predictions → Settings** and paste the same secret. (Or add
   `define('FENADAILY_REVALIDATE_SECRET', '...');` to `wp-config.php`.)
   Without this, changes still appear within ~10 minutes.
3. **LiteSpeed Cache** (installed on the CMS): if a change doesn't show up,
   purge LiteSpeed's cache once — or exclude `/wp-json/wp/v2/predictions`
   from its REST API caching.
4. Check: `https://cms.fenadaily.com/wp-json/wp/v2/predictions` should return
   `[]` (not a "rest_no_route" error) once the plugin is active.

## Publishing a prediction

**Predictions → Add Prediction**

| Field | Where | Notes |
|---|---|---|
| Title | top | Becomes the URL slug, e.g. "Weekend Accumulator November 28" → `/predictions/weekend-accumulator-november-28`. Edit the slug under the title if you want. |
| Analysis | main editor | Your reasoning: form, head-to-head, team news. Only include facts you've verified. |
| Excerpt | Excerpt box | 1–2 sentences. Used in share previews and Google. Recommended. |
| Featured image | sidebar | Optional. A branded share card is generated automatically either way. |
| Type | Prediction details | Single, Accumulator, Goals, BTTS, Over/Under, Match analysis. |
| Featured | Prediction details | Tick to pin it at the top of /predictions. |
| Total odds | Prediction details | Optional — leave blank and the site multiplies the selection odds (shown as "calculated"). |
| Stake (units) | Prediction details | Optional. Profit/ROI is only shown publicly when every settled prediction has odds and a stake. |
| Confidence | Prediction details | Optional, 1–5. Shown as a subjective opinion. |
| Matches & selections | table | One row per match: teams, competition, kickoff (Lagos time), market, selection, odds. "+ Add match" for more rows. |
| Booking code | sidebar | Code, bookmaker, bookmaker URL, status, expiry. |

Click **Publish**, or use WordPress's **Schedule** (edit the publish date)
to publish later. Drafts and scheduled predictions are never visible on the site.

### Booking code status
- Leave status as **Not verified** unless you've checked it works — the site
  shows "Not verified" and still lets readers copy it.
- **Active** = you checked it works.
- The site automatically shows **Expired** after the expiry date, once all
  matches have kicked off, or once the prediction is settled.

## Settling results

After the matches: edit the prediction, fill in each row's **score** and
**result** (Won / Lost / Void / Postponed), and click **Update**.

- Leave **Overall result** as *Pending* and the site works it out from the
  rows (any lost leg = lost; all won/void = won).
- Or set it explicitly to override.
- The first settlement time and every result change are recorded and shown
  on the page; all fields are kept in WordPress **Revisions**.
- Don't delete losing predictions — the results page and track record are
  calculated from everything published.

## Sharing

Every published prediction has its own URL, a Share panel
(WhatsApp, X, Telegram, Facebook, Copy link, native share on phones) and a
"Download image" button for the generated 1200×630 card.

After editing a prediction that's already been shared, platforms may keep
their old preview for a while. To refresh: Facebook → Sharing Debugger
"Scrape Again"; X refreshes on its own within about a week; WhatsApp/Telegram
use the new card for new shares.
