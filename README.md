# Trace & Decide

A Rovo agent and Jira project page for teams that build regulated medical software.

- **Decision log.** Picks up decisions written in Jira comments, Confluence pages and Bitbucket commits ("Decision: … because …", "We decided to …"). It keeps them in an append-only ledger with supersession ("Decision (supersedes D-3): …").
- **"Why did we decide this?"** The agent answers only from recorded decisions, with id, date, author, rationale and source. If nothing was recorded, it says so.
- **Contradictions.** Flags issues that go against a decision in force (for example, a task to sync readings to the cloud when the team decided to store locally). A human always confirms.
- **Traceability (IEC 62304) and risk controls (ISO 14971).** Builds the matrix requirement → risk → task → code → test → decisions and lists the gaps: a requirement with no test, task or code, a risk with no control, a commit with no issue, a task with no requirement.
- **Audit pack.** One Markdown document with the matrix, gaps, decision log and contradictions.

Built for Atlassian Codegeist 2026. The demo project **GlucoTrack** is fictional. Demo video: `media/demo.mp4`.

## Try it offline (no Atlassian account)

```bash
npm install
npm test                                   # 8 tests of the core logic
node demo/run.mjs > glucotrack-audit.md    # audit pack for the demo project
```

## Deploy to your Atlassian site

1. Get a free developer site at https://developer.atlassian.com/platform/forge/getting-started/ and install the CLI: `npm i -g @forge/cli`, then `forge login`.
2. Register the app. This replaces the placeholder app id in `manifest.yml`:
   ```bash
   forge register
   forge deploy
   forge install --product jira
   forge install --product confluence   # optional, for decisions on pages
   ```
3. Turn on Rovo on the site (Settings → Rovo) and open the **Trace & Decide** agent in Rovo Chat.
4. Jira link types used for traceability: **Implements**, **Tests**, **Mitigates** (Settings → Issues → Issue linking). Common aliases are also accepted ("is verified by", "risk control").
5. Bitbucket commits: run `forge webtrigger` and pick `bitbucket-push` to get the URL. Add it as a repository webhook with the "Repository push" trigger. Commit messages should carry issue keys (`GT-12 encrypt store`).

### Seed the demo project

Create an empty project with key `GT` and the issue types Requirement, Risk, Task and Test. Then:

```bash
JIRA_SITE=https://your-site.atlassian.net JIRA_EMAIL=you@example.com JIRA_TOKEN=<api token> node demo/seed.mjs
```

The token is read from the environment only. It is never written to disk.

## Layout

| Path | What |
|---|---|
| `src/core/` | Pure logic (decision extraction, ledger, contradictions, matrix, report); tested without Forge |
| `src/index.js` | Rovo actions, triggers, Bitbucket web trigger, page resolver |
| `src/store.js` | Forge KVS storage (ledger, commits) |
| `src/jira.js` | Jira / Confluence REST |
| `src/frontend/index.jsx` | Jira project page (UI Kit): matrix, gaps, decisions, contradictions, audit pack |
| `resource/prompt.txt` | Agent instructions |
| `demo/` | GlucoTrack demo data, offline runner, Jira seeder |

## Limits

- Decisions are found by explicit markers, not guessed from free text. This is deliberate: an audit trail must not invent decisions.
- Contradiction detection is rule-based (negations and option pairs such as local/cloud and encrypt/plaintext). It flags for review and never changes anything.
- This is not a certified QMS tool. It helps a team see gaps before an audit.

## License

MIT
