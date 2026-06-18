import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

const STORYBOOK_URL =
  process.env.STORYBOOK_URL || "https://pds.phenom.com/react";

// Simple in-memory cache (per function instance)
const cache = new Map<string, { data: unknown; time: number }>();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

async function fetchCached(url: string): Promise<unknown> {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.time < CACHE_TTL) return hit.data;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`);
  const data = await res.json();
  cache.set(url, { data, time: Date.now() });
  return data;
}

type IndexEntry = {
  id: string;
  title: string;
  name: string;
  type: string;
};

type StorybookIndex = {
  entries: Record<string, IndexEntry>;
};

function formatStoryDocs(story: Record<string, unknown>): string {
  const lines: string[] = [];

  lines.push(`# ${story.title} / ${story.name}`);
  lines.push(`ID: ${story.id}`);

  const params = story.parameters as Record<string, unknown> | undefined;
  const docsDesc = (
    params?.docs as Record<string, unknown> | undefined
  )?.description;
  if (docsDesc && typeof docsDesc === "object") {
    const storyDesc = (docsDesc as Record<string, string>).story;
    if (storyDesc) lines.push(`\nDescription: ${storyDesc}`);
  }

  const argTypes = story.argTypes as Record<
    string,
    Record<string, unknown>
  > | null;
  if (argTypes && Object.keys(argTypes).length > 0) {
    lines.push("\n## Props");
    for (const [key, at] of Object.entries(argTypes)) {
      const control = at.control as Record<string, string> | undefined;
      const typeObj = at.type as Record<string, string> | undefined;
      const table = at.table as Record<string, unknown> | undefined;
      const defaultVal = table?.defaultValue as
        | Record<string, string>
        | undefined;

      const type = control?.type || typeObj?.name || "unknown";
      const desc = at.description ? ` — ${at.description}` : "";
      const def = defaultVal?.summary ? ` (default: ${defaultVal.summary})` : "";

      lines.push(`- **${key}**: ${type}${def}${desc}`);
    }
  }

  const args = story.args;
  if (args && typeof args === "object" && Object.keys(args).length > 0) {
    lines.push("\n## Default Args");
    lines.push("```json");
    lines.push(JSON.stringify(args, null, 2));
    lines.push("```");
  }

  return lines.join("\n");
}

export function createMcpServer() {
  const server = new McpServer({
    name: "phenom-react-ds-mcp",
    version: "1.0.0",
  });

  // ─── connect ────────────────────────────────────────────────────────────────
  server.tool(
    "connect",
    "Connect to Phenom React Design System Storybook and verify connection",
    {},
    async () => {
      const index = (await fetchCached(
        `${STORYBOOK_URL}/index.json`
      )) as StorybookIndex;
      const count = Object.keys(index.entries ?? {}).length;
      return {
        content: [
          {
            type: "text",
            text: [
              `✅ Connected to Phenom React Design System`,
              `URL: ${STORYBOOK_URL}`,
              `Stories: ${count}`,
            ].join("\n"),
          },
        ],
      };
    }
  );

  // ─── list ────────────────────────────────────────────────────────────────────
  server.tool(
    "list",
    "List all components and their stories",
    {},
    async () => {
      const index = (await fetchCached(
        `${STORYBOOK_URL}/index.json`
      )) as StorybookIndex;
      const entries = index.entries ?? {};

      const components: Record<string, { id: string; name: string }[]> = {};
      for (const [id, entry] of Object.entries(entries)) {
        if (!components[entry.title]) components[entry.title] = [];
        components[entry.title].push({ id, name: entry.name });
      }

      const lines = Object.entries(components).map(
        ([title, stories]) =>
          `## ${title}\n${stories.map((s) => `  - ${s.name}  (id: ${s.id})`).join("\n")}`
      );

      return {
        content: [{ type: "text", text: lines.join("\n\n") }],
      };
    }
  );

  // ─── search ──────────────────────────────────────────────────────────────────
  server.tool(
    "search",
    "Search components and stories by name or path",
    {
      query: z.string().describe("Search term — component name or story name"),
    },
    async ({ query }) => {
      const index = (await fetchCached(
        `${STORYBOOK_URL}/index.json`
      )) as StorybookIndex;
      const q = query.toLowerCase();

      const matches = Object.entries(index.entries ?? {}).filter(
        ([id, e]) =>
          e.title?.toLowerCase().includes(q) ||
          e.name?.toLowerCase().includes(q) ||
          id.toLowerCase().includes(q)
      );

      if (!matches.length) {
        return {
          content: [{ type: "text", text: `No results for "${query}"` }],
        };
      }

      const lines = matches.map(
        ([id, e]) => `${e.title} / ${e.name}\n  id: ${id}`
      );
      return {
        content: [
          {
            type: "text",
            text: `Found ${matches.length} results:\n\n${lines.join("\n\n")}`,
          },
        ],
      };
    }
  );

  // ─── get_docs ────────────────────────────────────────────────────────────────
  server.tool(
    "get_docs",
    "Get full documentation for a component — props, types, defaults, descriptions",
    {
      story_id: z
        .string()
        .describe("Story ID (from list or search, e.g. button--primary)"),
    },
    async ({ story_id }) => {
      // Try stories.json first — it contains argTypes / props
      try {
        const stories = (await fetchCached(
          `${STORYBOOK_URL}/stories.json`
        )) as Record<string, unknown>;
        const storyMap =
          (stories.stories as Record<string, Record<string, unknown>>) ??
          (stories.entries as Record<string, Record<string, unknown>>);
        const story = storyMap?.[story_id];
        if (story) {
          return {
            content: [{ type: "text", text: formatStoryDocs(story) }],
          };
        }
      } catch {
        // stories.json not available, fall through
      }

      // Fallback to index.json entry
      const index = (await fetchCached(
        `${STORYBOOK_URL}/index.json`
      )) as StorybookIndex;
      const entry = (index.entries ?? {})[story_id];

      if (!entry) {
        return {
          content: [
            { type: "text", text: `Story "${story_id}" not found` },
          ],
          isError: true,
        };
      }

      return {
        content: [
          { type: "text", text: JSON.stringify(entry, null, 2) },
        ],
      };
    }
  );

  // ─── screenshot ──────────────────────────────────────────────────────────────
  server.tool(
    "screenshot",
    "Get the rendered view URL for a component story",
    {
      story_id: z
        .string()
        .describe("Story ID (from list or search, e.g. button--primary)"),
    },
    async ({ story_id }) => {
      const storyUrl = `${STORYBOOK_URL}/?path=/story/${story_id}`;
      const iframeUrl = `${STORYBOOK_URL}/iframe.html?id=${story_id}&viewMode=story`;
      return {
        content: [
          {
            type: "text",
            text: [
              `Story page:  ${storyUrl}`,
              `Direct render: ${iframeUrl}`,
            ].join("\n"),
          },
        ],
      };
    }
  );

  return server;
}
