# Phenom React Design System — MCP Server

MCP server for the Phenom React Storybook (`pds.phenom.com/react`).  
Deployed on Vercel. Provides the same tools as the Angular MCP.

## Tools

| Tool | Description |
|------|-------------|
| `connect` | Connect to Storybook and verify connection |
| `list` | All components and stories |
| `search` | Search by name or path |
| `get_docs` | Props, types, defaults, descriptions |
| `screenshot` | URL to rendered component story |

---

## Deploy to Vercel (5 minutes)

### 1. Push to GitHub

Create a new GitHub repo and push this folder to it.

### 2. Import to Vercel

1. Go to [vercel.com](https://vercel.com) → **Add New Project**
2. Import your GitHub repo
3. Framework: **Next.js** (auto-detected)
4. Click **Deploy**

### 3. Set Environment Variables

In Vercel → Project Settings → Environment Variables, add:

| Key | Value |
|-----|-------|
| `STORYBOOK_URL` | `https://pds.phenom.com/react` |
| `AUTH_TOKEN` | any secret string you choose |

Redeploy after adding the variables.

---

## Claude / MCP Config

After deploy, your MCP URL will be:  
`https://<your-project>.vercel.app/mcp`

Add to `claude_desktop_config.json` or `.mcp.json`:

```json
{
  "mcpServers": {
    "phenom-react-ds": {
      "url": "https://<your-project>.vercel.app/mcp",
      "headers": {
        "Authorization": "Bearer <your-AUTH_TOKEN>"
      }
    }
  }
}
```

---

## Local Development

```bash
npm install
cp .env.example .env.local
# edit .env.local with your values
npm run dev
```

MCP available at `http://localhost:3000/mcp`.
