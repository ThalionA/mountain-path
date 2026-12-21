# The Mountain Path

A [Quartz v5](https://quartz.jzhao.xyz/) site publishing a curated subset of my notes — neuroscience, climbing, training, books, and the musings that don't fit anywhere else.

The site lives at [themountainpath.uk](https://themountainpath.uk/). The
[Everest Base Camp guide](https://themountainpath.uk/expeditions/everest-base-camp/)
and [article feed](https://themountainpath.uk/index.xml) share the same domain.

## Working on the site locally

You need **Node v22+** and **npm v10.9+**.

```bash
# Clone (first time on a new machine)
git clone https://github.com/ThalionA/mountain-path.git
cd mountain-path
npm ci
npx quartz plugin install
mkdir -p .quartz/plugins
ln -sfn ../../plugins/open-comments .quartz/plugins/open-comments

# Preview locally with hot reload
npx quartz build --serve
# → http://localhost:8080
```

Edit anything under `content/`. Files are plain Markdown with frontmatter; Obsidian opens this folder as a vault unchanged.

## Repo layout

```
content/                  ← all published Markdown lives here
  index.md                ← landing page
  _plugins/               ← Field Notebook layout and article RSS feed
  neuroscience/           ← neuroscience paper / concept notes
  book-club/              ← book notes
  training/               ← climbing, lifting, running, telemetry analyses
  expeditions/            ← goals and trip write-ups
  musings/                ← essays and half-formed thoughts
  youtube/                ← video plans, transcripts, links
  gear/                   ← equipment notes
  side-projects/          ← side projects
comments-worker/          ← moderation and owner notifications
plugins/open-comments/    ← Buttondown signup and comment forms
quartz.config.yaml        ← site configuration (title, theme, plugins)
.github/workflows/        ← GitHub Pages deploy workflow
```

## Deploy

Pushing to `main` triggers `.github/workflows/deploy.yml`, which builds Quartz with
the full Git history for publication dates and publishes to GitHub Pages.
GitHub Pages enforces HTTPS and redirects the previous project address and
`www` to the apex domain. Cloudflare hosts the DNS records.

GoatCounter records visits, including navigation between notes. The subscription
form uses [Buttondown](https://buttondown.com/theoamvr). Newsletters are sent
separately from publishing new notes. Changes to the comments service require
a [separate Worker deployment](comments-worker/README.md).

## What's published vs. private

The site is fed by a *curated copy* of selected notes from several private Obsidian vaults. Source vaults are not mounted into this repo; nothing here is auto-synced. Publishing happens by deliberately copying a note in, lightly editing it for a public reader, and committing.
