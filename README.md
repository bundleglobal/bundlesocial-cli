# bundlesocial-cli

Command-line interface for the [bundle.social](https://bundle.social) social-media API — post to 15+ platforms (X, Instagram, TikTok, LinkedIn, YouTube, Facebook, Pinterest, Reddit, Threads, Bluesky, Mastodon, Discord, Slack, Google Business Profile, Snapchat) from your shell, CI, cron or an AI agent.

It is a thin, scriptable wrapper over the official [`bundlesocial`](https://www.npmjs.com/package/bundlesocial) Node SDK:

- **JSON on stdout by default** — one object per command, never interleaved with logs. Status messages go to stderr.
- `--pretty` switches to a human-readable table/tree.
- Errors are emitted as `{ "error": { "code", "message", "details"? } }` on stdout with a non-zero exit code.
- Stateless: configured entirely with environment variables (no config file, no interactive prompts) — friendly to agents and CI.

> Building an agent runtime (OpenClaw, Codex, …)? See [`SKILL.md`](./SKILL.md) — drop it into your skills folder and the agent can use this CLI directly.

## Install

```bash
# one-off
npx bundlesocial-cli --help

# global
npm install -g bundlesocial-cli
bundlesocial --help
```

Requires Node.js 20+. The older `bundle-social` command still works and runs the same CLI.

## Authentication

Create an API key in the dashboard: <https://bundle.social/dashboard/organization/api-keys>

```bash
export BUNDLESOCIAL_API_KEY="sk_live_..."
# optional — point at staging / self-hosted:
export BUNDLESOCIAL_API_URL="https://api.bundle.social"
# optional — if your organization has more than one team:
export BUNDLESOCIAL_TEAM_ID="team_..."
```

Every env var has a flag equivalent: `--api-key`, `--api-url`, `--team-id` (these work before *or* after the command name). If the org has exactly one team, `--team-id` / `BUNDLESOCIAL_TEAM_ID` is optional and resolved automatically.

Sanity-check your setup any time:

```bash
bundlesocial doctor
```

## Commands

Run `bundlesocial --help` or `bundlesocial <command> --help` for the authoritative reference.

### `integrations:list`

List connected social-media integrations (accounts). Scoped to the team from `--team-id` / `BUNDLESOCIAL_TEAM_ID`; without one it lists every team in the organization.

```bash
bundlesocial integrations:list
bundlesocial integrations:list --pretty
```

### `posts:create`

Publish a post immediately to one or more connected integrations.

```bash
# text post to X and Bluesky
bundlesocial posts:create -c "Shipped a new thing today 🚀" -i x -i bluesky

# image post to Instagram + X, media uploaded automatically (URL or local file)
bundlesocial posts:create -c "New banner" -i instagram -i x -m ./banner.png -m https://cdn.example.com/extra.jpg

# TikTok video with the required privacy level
bundlesocial posts:create -c "Behind the scenes" -i tiktok -m ./demo.mp4 \
  --platform-settings '{"TIKTOK":{"privacy":"PUBLIC_TO_EVERYONE"}}'

# different options per platform
bundlesocial posts:create -c "Launch day" -i youtube -i tiktok -m ./launch.mp4 \
  --platform-settings '{"YOUTUBE":{"type":"SHORT","privacyStatus":"PUBLIC","madeForKids":false},"TIKTOK":{"privacy":"PUBLIC_TO_EVERYONE"}}'

# save as a draft instead of publishing
bundlesocial posts:create -c "WIP" -i linkedin --draft

# full control: pass the post `data` object verbatim (advanced)
bundlesocial posts:create --data '{"REDDIT":{"sr":"r/test","text":"hello","uploadIds":[]}}'
```

Flags:

| Flag | Description |
|---|---|
| `-c, --content <text>` | Post text, applied to every targeted platform |
| `-i, --integration-id <id...>` | Target: a connected integration id (from `integrations:list`) **or** a platform name/alias. Repeatable. |
| `-p, --platform <platform...>` | Alias for `--integration-id` that only accepts platform names. Repeatable. |
| `-m, --media <ref...>` | Media to attach: a public `https://` URL or a local file path. Uploaded automatically. Repeatable. |
| `--platform-settings <json>` | Per-platform options as JSON — either keyed by platform (`{"TIKTOK":{...}}`) or a flat object applied to all targeted platforms |
| `--data <json>` | Advanced: the full post `data` object as JSON; overrides `--content` / `--media` / `--platform-settings` |
| `--data-file <path>` | Advanced: read the full post `data` object from a JSON file (alternative to `--data` — handy for large multi-platform campaigns) |
| `--title <text>` | Post title (defaults to the first line of `--content`) |
| `--reference-key <key>` | Your own identifier for the post — look it up later with `posts:get-by-reference-key` |
| `--first-comment <text\|json>` | Comment published as soon as the post goes live. Plain text applies to every comment-capable target; JSON keyed by platform targets specific ones (`'{"INSTAGRAM":"more below 👇"}'`) |
| `--draft` | Save as a `DRAFT` instead of publishing now |

Platform name aliases: `x`/`twitter`, `tiktok`, `youtube`/`yt`, `instagram`/`ig`, `facebook`/`fb`, `threads`, `linkedin`/`li`, `pinterest`/`pin`, `reddit`, `mastodon`, `discord`, `slack`, `bluesky`/`bsky`, `gbp`/`google-business`, `snapchat`/`snap`.

### `posts:schedule`

Same as `posts:create`, plus `--date`, or `--queue` for the next free slot of the team's [posting queue](#posting-queue).

```bash
bundlesocial posts:schedule -c "Tomorrow 9am UTC" -i linkedin -i x -d 2026-06-01T09:00:00Z
bundlesocial posts:schedule -c "Reel drop" -i instagram -m ./reel.mp4 \
  --platform-settings '{"INSTAGRAM":{"type":"REEL","shareToFeed":true}}' -d 2026-06-02T15:30:00Z
bundlesocial posts:schedule -c "Weekly tip" -i linkedin --queue
```

### `posts:validate`

Check a post without creating it. Takes the `posts:create` compose flags, `-d, --date` (defaults to now) and `--queue`. Prints `valid` and the first problem of every platform. The exit code is `0` for an invalid post too, so read `valid`. Files passed with `--media` are uploaded to your media library.

```bash
bundlesocial posts:validate -c "Launch day" -i x -i linkedin
```

### Posting queue

Weekly publishing slots of a team. `posts:schedule --queue` and `posts:update <id> --queue` take the next free one.

```bash
bundlesocial queue:get
bundlesocial queue:set --timezone Europe/Warsaw --slot "monday 09:00" --slot "thu 17:30"
bundlesocial queue:set --timezone Europe/Warsaw --clear
```

`queue:set` replaces every slot, so pass all the ones to keep. Posts that are already scheduled keep their dates.

### `posts:list`

List recent posts for the team, newest first.

```bash
bundlesocial posts:list --limit 10
bundlesocial posts:list --status SCHEDULED --pretty
bundlesocial posts:list --platform x --platform linkedin --from 2026-05-01 --to 2026-06-01
bundlesocial posts:list -q "launch" --order ASC --order-by postDate
```

Flags: `--limit <n>` (default 20), `--offset <n>`, `--status <DRAFT|SCHEDULED|POSTED|ERROR|DELETED|PROCESSING|REVIEW|RETRYING>`, `--platform <platform...>`, `--from <iso>`, `--to <iso>`, `-q, --query <text>`, `--order <ASC|DESC>`, `--order-by <createdAt|updatedAt|postDate|postedDate|deletedAt>`.

### `posts:update <id>`

Update an existing post — only the fields you pass change. If you change content/media without `-i`/`-p`, the post's current platforms are reused.

```bash
bundlesocial posts:update post_abc123 --title "Revised headline" --status DRAFT
bundlesocial posts:update post_abc123 -c "Updated copy" --date 2026-06-05T12:00:00Z
bundlesocial posts:update post_abc123 -i x -i bluesky -c "Now also on Bluesky"
```

Flags: the `posts:create` compose flags (`-c`, `-i/-p`, `-m`, `--platform-settings`, `--data`, `--data-file`, `--title`, `--reference-key`, `--first-comment`) plus `-d, --date <iso>`, `--queue` and `--status <DRAFT|SCHEDULED>`.

### `posts:get <id>` / `posts:delete <id>` / `posts:retry <id>`

```bash
bundlesocial posts:get post_abc123
bundlesocial posts:delete post_abc123
bundlesocial posts:retry post_abc123     # re-attempt a post that ended in ERROR
```

### `posts:get-by-reference-key <key>`

Look a post up by the `--reference-key` you set when creating it, so you don't have to keep a mapping from your ids to bundle.social's.

```bash
bundlesocial posts:create -c "Launch" -i x --reference-key campaign-2026-07-launch
bundlesocial posts:get-by-reference-key campaign-2026-07-launch
```

### `posts:reconnect-candidates` / `posts:reconnect`

After an account is reconnected, draft and scheduled posts that pointed at the old account can be reattached to the new one.

```bash
bundlesocial posts:reconnect-candidates -p instagram
bundlesocial posts:reconnect -p instagram                                       # every candidate
bundlesocial posts:reconnect -p instagram --post-id post_abc123 post_def456     # a subset
```

### `comments:create`

Post one or more comments on an existing post. Repeat `-c` to create a chain (the first replies to the post, each subsequent one replies to the previous comment) — useful for X-style threads-via-comments. Comments are supported on TIKTOK, YOUTUBE, INSTAGRAM, FACEBOOK, THREADS, LINKEDIN, REDDIT, MASTODON, DISCORD, SLACK, BLUESKY.

```bash
bundlesocial comments:create --post-id post_abc123 -c "Great thread 👇"
# a 3-comment chain on LinkedIn, 1 minute apart, starting tomorrow 9am UTC
bundlesocial comments:create --post-id post_abc123 -i linkedin --date 2026-06-01T09:00:00Z --delay 1 \
  -c "First reply" -c "Second reply" -c "Third reply"
```

Flags: `--post-id <id>` (required), `-c, --content <text...>` (repeatable), `-i, --integration-id <id...>` / `-p, --platform <platform...>` (defaults to the post's platforms), `--date <iso>`, `--delay <minutes>`, `--draft`.

### `comments:list` / `comments:get <id>` / `comments:update <id>` / `comments:delete <id>`

```bash
bundlesocial comments:list --post-id post_abc123 --status POSTED
bundlesocial comments:get cmt_abc123
bundlesocial comments:update cmt_abc123 --content "edited" -p linkedin
bundlesocial comments:delete cmt_abc123
```

`comments:update` mirrors `posts:update`: only the fields you pass change. Flags: `--title`, `--date`, `--status DRAFT|SCHEDULED`, `--content` (+ `-p` for the platforms), `--data` / `--data-file`.

Comment on imported content too: `--imported-post-id <id>` targets a post from `posts:import` (pass `-p` since there's no bundle.social post to infer platforms from), and `--fetched-parent-comment-id <id>` replies to a comment from `comments:import`.

```bash
bundlesocial comments:create --imported-post-id imp_abc123 -p instagram -c "Thanks all 🙏"
bundlesocial comments:create --post-id post_abc123 --fetched-parent-comment-id fcm_abc123 -c "Answering your question…"
```

### `comments:retry <id>` / `comments:import:action <commentId>`

```bash
bundlesocial comments:retry cmt_abc123                                   # re-attempt a comment in ERROR
bundlesocial comments:import:action fcm_abc123 --action HIDE             # moderate an imported comment
bundlesocial comments:import:action fcm_abc123 --action DELETE --reason spam
```

`comments:import:action` works on comments pulled in by `comments:import`. Actions: `DELETE`, `HIDE`, `UNHIDE`, `LIKE`, `UNLIKE`, `APPROVE`, `REJECT` (support varies by platform); add `--ban-author` where the platform allows it.

### `integrations:tools` / `integrations:trigger <method>`

Discover values the API needs (subreddit flair ids, YouTube category ids, LinkedIn mention URNs, Instagram locations, Google Business categories, TikTok trending music). `integrations:tools` lists the available helper methods and their params; `integrations:trigger` calls one. The TikTok Spark Ads helpers (`tiktok:ad-authorization`, `tiktok:enable-ad-authorization`, `tiktok:extend-ad-authorization`, `tiktok:disable-ad-authorization`) take `postId` or `platformPostId`; all but the first change the post (`writes: true`).

```bash
bundlesocial integrations:tools
bundlesocial integrations:trigger reddit:flairs --data '{"subreddit":"r/test"}'
bundlesocial integrations:trigger youtube:categories --data '{"regionCode":"US"}'
bundlesocial integrations:trigger linkedin:mentions --data '{"q":"Anthropic","scope":"organizations"}'
bundlesocial integrations:trigger tiktok:enable-ad-authorization --data '{"postId":"<post-id>","authorizationDays":30}'
```

### `platforms:describe [platform]`

Look up the exact per-platform `data.<PLATFORM>` field schema — for posting **and** commenting — so you build a correct `--platform-settings` / `--data` object instead of guessing. Each field reports its name, type, whether it's required and notes; each platform also reports its capabilities (posting / comments / analytics / comment imports) and a ready-to-use example. This command is offline — it needs no API key.

```bash
bundlesocial platforms:describe reddit                 # one platform, posts + comments
bundlesocial platforms:describe tiktok --operation post # narrow to the post schema
bundlesocial platforms:describe                        # every platform
```

### Managing social accounts

| Command | Description |
|---|---|
| `integrations:connect -p <platform> --redirect-url <url>` | Start an OAuth connect flow — returns a `url` to redirect the user to. `--server-url` for Mastodon/Bluesky; `--instagram-connection-method FACEBOOK\|INSTAGRAM`; `--snapchat-connection-method PERSONAL\|BUSINESS`; `--with-business-scope`; `--data`/`--data-file` for the full body. |
| `integrations:disconnect -p <platform>` | Disconnect a social account of that platform from the team. |
| `integrations:set-channel -p <platform> --channel-id <id>` | Pick the channel/page to post to (FACEBOOK, INSTAGRAM, LINKEDIN, YOUTUBE, GBP, SNAPCHAT Business profiles). |
| `integrations:unset-channel -p <platform>` | Clear the selected channel/page (keeps authorization). |
| `integrations:refresh-channels -p <platform>` | Refresh the cached channels (DISCORD, SLACK, REDDIT, PINTEREST, …). |
| `integrations:portal-link -p <platform...> [--redirect-url <url>] [--expires-in <min>] [--data <json>]` | Create a bundle.social-hosted portal link the user can use to connect/manage accounts. |
| `integrations:check -p <platform>` | Run a connection/disconnect check for that platform's account. |
| `integrations:refresh-profile -p <platform>` | Refresh the cached profile info (username, display name, avatar). |
| `integrations:by-type <type>` | Fetch the connected social account for a platform on the team. |
| `integrations:copy --from-team-id <id> --to-team-id <id> -p <platform...> [--reset-channel]` | Copy connected accounts between teams. |
| `integrations:to-delete [--page <n>] [--page-size <n>]` | List social accounts scheduled for deletion (paginated). |

```bash
bundlesocial integrations:connect -p instagram --redirect-url https://app.example.com/callback
bundlesocial integrations:set-channel -p youtube --channel-id UC_abc123
bundlesocial integrations:portal-link -p x -p instagram -p linkedin --expires-in 60
```

### Importing posts & comments

| Command | Description |
|---|---|
| `posts:import -p <platform> --count <n> [--with-analytics] [--import-carousels] [--surface <s>] [--media-type <t>] [--include-older]` | Start an async import of an account's recent posts (post history) into bundle.social. Platforms: FACEBOOK, INSTAGRAM, THREADS, TIKTOK, YOUTUBE, LINKEDIN, PINTEREST, REDDIT, MASTODON, BLUESKY, TWITTER, SNAPCHAT. |
| `posts:imports [-p <platform>]` | List post-history import statuses for the team. |
| `posts:import:get <importId>` | Fetch a single post-history import. |
| `posts:import:posts -p <platform> [--limit <n>] [--offset <n>]` | List imported posts (with analytics) for an account. |
| `posts:import:delete-posts --id <id...>` | Bulk-delete imported posts (and their analytics). |
| `posts:import:retry <importId>` | Retry a failed post-history import. |
| `comments:import --post-id <id> -p <platform>` | Start an async import of a post's comments. Platforms: FACEBOOK, INSTAGRAM, LINKEDIN, YOUTUBE, TIKTOK, REDDIT, THREADS, MASTODON, BLUESKY. |
| `comments:imports [--post-id <id>] [--status <s>]` | List comment-import jobs. |
| `comments:import:get <importId>` | Fetch a single comment-import job. |
| `comments:import:comments --post-id <id> [-p <platform>] [--social-account-id <id>]` | List the comments fetched for a post via `comments:import`. |

### CSV bulk import

| Command | Description |
|---|---|
| `posts:csv --file <path>` | Upload a CSV file for an async bulk post import. |
| `posts:csv:list [--limit <n>] [--offset <n>]` | List CSV import history. |
| `posts:csv:get <importId>` | Fetch a CSV import's details. |
| `posts:csv:status <importId>` | CSV import processing status. |
| `posts:csv:rows <importId> [--status SUCCESS\|FAILED]` | Per-row results of a CSV import. |

```bash
bundlesocial posts:import -p instagram --count 25 --with-analytics
bundlesocial posts:csv --file ./bulk-posts.csv
bundlesocial posts:csv:rows csv_abc123 --status FAILED
```

### `media:upload <path-or-url>`

Upload a media file (image, video or document) from a local path or a public `https://` URL. Returns the upload object — its `id` can be passed to `posts:create` / `posts:schedule` via `--data`.

```bash
bundlesocial media:upload ./hero.png
bundlesocial media:upload https://cdn.example.com/promo.mp4
ID=$(bundlesocial media:upload ./hero.png | jq -r .id)
bundlesocial posts:create --data "{\"TWITTER\":{\"text\":\"hi\",\"uploadIds\":[\"$ID\"]}}"
```

Local files over 90 MB go straight to storage (init → signed PUT → finalize), so they skip the API's request size limit. `media:upload` and `posts:create -m` switch automatically; `media:upload-large` forces that flow for any size up to 5 GB (jpg, jpeg, png, gif, mp4, mov, pdf):

```bash
bundlesocial media:upload-large ./huge-video.mp4   # init → PUT → finalize, returns the upload object
```

### `media:list` / `media:get <id>` / `media:delete <id>` / `media:delete-many --id <id...>`

```bash
bundlesocial media:list --type video --status UNUSED
bundlesocial media:get up_abc123
bundlesocial media:delete up_abc123
bundlesocial media:delete-many --id up_a --id up_b --id up_c
```

### `analytics:post <id>`

Engagement metrics for a single post. Add `--raw` for the unprocessed provider payload.

```bash
bundlesocial analytics:post post_abc123
bundlesocial analytics:post post_abc123 --platform instagram
bundlesocial analytics:post post_abc123 --raw
```

### `analytics:account -p <platform>`

Analytics (follower/engagement snapshots) for a connected social account on the team. Add `--raw` for the unprocessed provider payload.

```bash
bundlesocial analytics:account -p instagram
bundlesocial analytics:account -p tiktok --raw
```

### `analytics:bulk -p <platform> --post-id <id...>`

Analytics for multiple posts in one request (max 60 posts, paginated 20 per page).

```bash
bundlesocial analytics:bulk -p youtube --post-id post_a --post-id post_b --post-id post_c
```

### `analytics:refresh`

Force-refresh analytics — pass `--post-id` to refresh a post, otherwise `-p/--platform` to refresh a connected social account.

```bash
bundlesocial analytics:refresh --post-id post_abc123
bundlesocial analytics:refresh -p instagram
```

### `analytics:summary`

Organization-level summary: posts/comments/uploads usage for the org plus the latest analytics snapshot for each connected integration on the team.

```bash
bundlesocial analytics:summary
bundlesocial analytics:summary --from 2026-05-01 --to 2026-06-01 --pretty
```

(Analytics are not available for X/Twitter, Discord and Slack — those integrations are listed with `analytics: null`.)

### Teams & organization

| Command | Description |
|---|---|
| `teams:list [--limit <n>] [--offset <n>] [-q <text>]` | List teams in the organization. |
| `teams:get <id>` | Fetch a team (org, social accounts, bio). |
| `teams:create --name <name> [--avatar-url <url>]` | Create a team (or `--data`/`--data-file`). |
| `teams:update <id> [--name <name>] [--avatar-url <url>]` | Update a team — only the fields you pass change. |
| `teams:delete <id>` | Delete a team. |
| `org:get` | Fetch your organization — id, name, plan limits, feature flags (list teams with `teams:list`). |
| `org:usage [--page <n>] [--page-size <n>] [--social-account-type <p>] [--social-account-id <id>]` | Posts / comments / uploads usage plus the per-account imports breakdown (scoped to `--team-id`/`BUNDLESOCIAL_TEAM_ID` when set). |
| `org:daily-limits --social-account-id <id> [--date <yyyy-mm-dd>]` | One account's daily post/comment allowance — used, limit and remaining for that day. |

```bash
bundlesocial teams:list --pretty
bundlesocial teams:create --name "Marketing"
bundlesocial org:usage
```

### Everything else in the API: `api:actions` / `api:call`

Every public API action (~200) is reachable, including ones without a dedicated command: editing or deleting published posts per platform, YouTube playlists and thumbnails, Google Business profile, reviews and Facebook recommendations, direct messages and automations, credits.

```bash
bundlesocial api:actions youtube playlist          # search; a narrow search shows parameters
bundlesocial api:actions --writes                  # only actions that change data
bundlesocial api:call misc.youtube-edit-video --param postId=post_123 --param title="New title"
bundlesocial api:call misc.google-business-get-reviews --data '{"teamId":"Acme"}'
```

Path, query and body fields go side by side in `--data` or repeated `--param key=value` (values are parsed as JSON when they can be). `teamId` takes a team id or name and defaults to `--team-id` or the only team. The action list is generated from the `bundlesocial` SDK (`npm run generate:actions`).

### `credits:balance` / `credits:quote`

Prepaid credit balance for X (Twitter) pay-per-use actions, and a price quote before running them (`--data` / `--param` with the quote fields).

### `doctor`

Diagnose the CLI setup: API key, connectivity, organization API access, team selection, connected integrations, posts quota. Always prints a diagnostic JSON; exits non-zero if any check fails.

```bash
bundlesocial doctor
bundlesocial doctor --pretty
```

## Output contract (for scripts & agents)

- **stdout** carries exactly one JSON value per command (or a table when `--pretty`). Pipe it to `jq` etc.
- **stderr** carries human-readable progress (`Uploading media file: …`) and, with `--pretty`, a styled error line. Never parse stderr.
- On error: exit code `1` and `{ "error": { "code": "…", "message": "…", "details"?: … } }` on stdout.

Common error codes: `MISSING_API_KEY`, `TEAM_ID_REQUIRED`, `NO_TARGET`, `NO_CONTENT`, `NOTHING_TO_UPDATE`, `UNKNOWN_PLATFORM`, `INVALID_OPERATION`, `INTEGRATION_NOT_FOUND`, `COMMENTS_NOT_SUPPORTED`, `UNKNOWN_INTEGRATION_TOOL`, `MISSING_PARAMS`, `INVALID_JSON`, `INVALID_DATE`, `MEDIA_NOT_FOUND`, `FILE_NOT_FOUND`, `HTTP_<status>` (an error returned by the API — `details` includes the response body), `UNEXPECTED_ERROR`. Set `BUNDLESOCIAL_DEBUG=1` to include stack traces in `details`.

## References & examples

- **[`PROVIDER_SETTINGS.md`](./PROVIDER_SETTINGS.md)** — the exhaustive per-platform field reference for `--platform-settings` / `--data` (every accepted `data.<PLATFORM>` field, with types, required fields and minimal JSON examples). The same data is queryable on the command line with `platforms:describe`.
- **[`SKILL.md`](./SKILL.md)** — the OpenClaw / agent skill: command reference, per-platform notes, worked workflows, failure modes. Install into an agent runtime with `npx skills add bundleglobal/bundlesocial-cli`.
- **[`examples/`](./examples/README.md)** — ready-to-run `data` JSON templates (for `--data-file`) and shell recipes (`post-and-first-comment.sh`, `schedule-campaign.sh`, `reddit-prepared-post.sh`).

## Development

```bash
npm install
npm run build       # tsup → dist/index.js (ESM, with shebang)
npm test            # vitest — smoke tests for every command against a mocked SDK
npm run typecheck
```

Releases are automated with [semantic-release](https://semantic-release.gitbook.io/) on merge to `main` (conventional commits).

Distribution: published to npm as [`bundlesocial-cli`](https://www.npmjs.com/package/bundlesocial-cli); the [`SKILL.md`](./SKILL.md) skill is registered on ClawHub (`npx skills add bundleglobal/bundlesocial-cli`) and listed in agent-tooling awesome-lists.

## License

MIT — see [LICENSE](./LICENSE).
