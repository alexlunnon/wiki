# Wiki

A Confluence-style wiki: write with a rich editor, hit **Save**, and the page flips to a clean reading view. Built with Next.js 16, Tiptap 3 and Vercel Blob.

## What's in it

- **Editor**: toolbar, `/` slash menu, bubble menus, ⌘S to save, unsaved-changes guard
- **Markdown**: type Markdown shortcuts (`#`, `**`, `-`, `[]`, `>`, ```` ``` ````), paste Markdown, import a `.md` file, copy or download a page as Markdown
- **Images**: upload, paste or drag-and-drop; small / fit / wide / full-bleed sizes, float left or right, rounded corners, shadow, frame and captions
- **Tables** with header rows, resizable columns, merge/split
- **Links**, highlights, checklists, code blocks with syntax highlighting, info / warning / success panels
- **Dates**: inline date or date-and-time chips in six colours, with "in 3 days" style hints and the reader's own time zone on hover
- **Embeds**: X posts (saved into the page with playable video), X author cards, YouTube, Vimeo, Loom, Spotify, Figma, CodePen, Google Maps, and a preview card (or live iframe) for any other web page
- **Pages**: cover image, emoji icon, normal / wide / full page width, "On this page" outline on wide screens
- **Passwords**: one editor password for the whole wiki, plus an optional password per page. Locked pages, and their images, are only served after the password is entered, and are hidden from the home page.

## Environment variables

| Name | Required | What it does |
| --- | --- | --- |
| `ADMIN_PASSWORD` | Yes, in production | Password for signing in to create and edit pages. Defaults to `admin` in local dev only. |
| `SESSION_SECRET` | Recommended | Random string used to sign sign-in cookies. Changing it signs everyone out. |
| `BLOB_READ_WRITE_TOKEN` | On Vercel | Added automatically when you connect a **private** Vercel Blob store to the project. |

Without Blob credentials the app stores pages and images in `./.data`, which is handy for local development.

## Develop

```bash
npm install
npm run dev
```

Open http://localhost:3000, click **Sign in to edit** and use `admin`.

## Deploy

1. Import the repo into Vercel.
2. In the project's **Storage** tab, create a Blob store with **private** access and connect it.
3. Add `ADMIN_PASSWORD` and `SESSION_SECRET` under **Settings → Environment Variables**, then redeploy.
