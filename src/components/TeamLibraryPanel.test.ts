import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = readFileSync(new URL("./TeamLibraryPanel.tsx", import.meta.url), "utf8");
const explore = readFileSync(new URL("./LibraryExplore.tsx", import.meta.url), "utf8");

describe("TeamLibraryPanel", () => {
  it("dims the app behind Templates without a full-window backdrop blur", () => {
    // Without a GPU (software rendering) a full-window blur is redrawn on every frame, so the page lags while it is open.
    const overlay = source.match(/className="(fixed inset-0 [^"]*)"/)?.[1];
    expect(overlay).toContain("bg-black/55");
    expect(source).not.toMatch(/backdrop-blur|backdrop-filter|backdropFilter/);
  });

  it("is a store with the organization's library, Explore and the ready-made bots, and no import, scout, share or backup inside it", () => {
    expect(source).toContain("<LibraryTopBar");
    expect(source).toMatch(/shownTab === "ready" \? \(\s*<ReadyBotGallery/);
    expect(source).not.toMatch(/teams\/scout|team-library\/github|ShareTeamDialog|vietduo\.backup|type="file"/);
  });

  it("shows community templates as cards with every bot's face, and adds a template folder through Import", () => {
    expect(source).toContain("<LibraryExplore");
    expect(explore).toContain("<TeamCatalogCard");
    // Import keeps a one-bot template out of a department; an older team's file still goes through the team import.
    expect(source).toMatch(/previewImport\(\{ url: link \}\)/);
    expect(source).toMatch(/addImport\(\{ url: from\.link \}, dispatch\)/);
  });

  it("keeps the store's colours to the skin's tokens", () => {
    for (const file of ["./TeamLibraryPanel.tsx", "./LibraryExplore.tsx", "./LibraryTopBar.tsx", "./TeamCatalogCard.tsx"]) {
      const text = readFileSync(new URL(file, import.meta.url), "utf8");
      expect(text, file).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|\b(?:bg|text|ring|border)-(?:white|gray|orange|slate)-?/i);
    }
  });
});
