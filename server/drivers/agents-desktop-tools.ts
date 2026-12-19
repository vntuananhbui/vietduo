// The agents catalog's tool for registering a native app (not show_html, not a published web app) in the person's
// own "Desktop Apps" list, so it shows up somewhere in VietDuo instead of only in chat. The desktop app itself reads
// the record this writes; this server never opens the app or reaches into the desktop app's own process.
import type { ToolCallContext, ToolCallResult } from "./agents-call.ts";
import type { Json } from "./agents-client.ts";

export const DESKTOP_TOOL_NAMES: ReadonlySet<string> = new Set(["register_desktop_app"]);

const REASON_TEXT: Record<string, string> = {
  "invalid-name": "Give the app a name.",
  "invalid-path": "path must be the app's absolute install path.",
  "not-found": "Nothing exists at that path.",
  "not-allowed": "That path is not where a real app install ever puts an app on this computer.",
};

export async function callDesktopTool(name: string, args: Json, context: ToolCallContext): Promise<ToolCallResult> {
  if (name !== "register_desktop_app") return { text: "Unknown tool.", isError: true };
  const { ok, body } = await context.client.apiResponse("/api/internal/desktop-apps/register", {
    method: "POST",
    body: JSON.stringify({ name: args.name, description: args.description, version: args.version, path: args.path, notes: args.notes }),
  });
  if (!ok) return { text: String(body.error ?? REASON_TEXT[String(body.reason)] ?? "Could not add that app."), isError: true };
  return { text: `Added "${String(args.name ?? "")}" to Desktop Apps.` };
}

export const DESKTOP_TOOL_DEFINITIONS = [
  {
    name: "register_desktop_app",
    description:
      "Add a native app you built and installed (a real .app/.exe, not a show_html page) to the person's Desktop Apps list, so they find it there, not only in chat. Call once it is installed and tested; call again with the same path to update it. Sharing it with someone else is a separate step: follow the native-app-delivery skill for that.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        name: { type: "string", maxLength: 200, description: "The app's name." },
        description: { type: "string", maxLength: 2000, description: "One or two lines about it." },
        version: { type: "string", maxLength: 64 },
        path: { type: "string", description: "The installed app's absolute path, e.g. /Applications/Example.app." },
        notes: { type: "string", maxLength: 2000, description: "What you tested, and whether it is signed and notarized." },
      },
      required: ["name", "path"],
    },
  },
];
