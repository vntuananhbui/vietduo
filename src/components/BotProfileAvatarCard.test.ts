import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { StoreProvider, type Bot } from "@/state/store";
import { BotProfileAvatarCard } from "./BotProfileAvatarCard";

function makeBot(overrides: Partial<Bot> = {}): Bot {
  return {
    id: "bot-1",
    threadId: "thread-1",
    name: "Duo",
    title: "Duo",
    description: "",
    notifications: false,
    color: "green",
    unread: false,
    modelSelection: { instanceId: "local", model: "test-model" },
    messages: [],
    ...overrides,
  };
}

function renderCard(bot: Bot) {
  return renderToStaticMarkup(
    createElement(
      StoreProvider,
      null,
      createElement(BotProfileAvatarCard, {
        bot,
        activeState: "idle",
        mascotMotion: null,
        onPatch: vi.fn(),
      }),
    ),
  );
}

describe("BotProfileAvatarCard look", () => {
  it("offers no body, festival, face colour or finish pickers: every bot wears the QACI Duo character", () => {
    for (const bot of [makeBot(), makeBot({ mascotBody: "star" }), makeBot({ mascotBody: "jalebi", mascotMaterial: "fluffy" })]) {
      const markup = renderCard(bot);
      expect(markup).not.toContain(">Body<");
      expect(markup).not.toContain(">Halloween<");
      expect(markup).not.toContain(">Diwali<");
      expect(markup).not.toMatch(/aria-label="Use the [\w ]+ body"/);
      expect(markup).not.toContain("data-avatar-face-color");
      expect(markup).not.toContain("data-avatar-material");
    }
  });
});

describe("BotProfileAvatarCard framing", () => {
  it("offers zoom and drag framing for a custom image", () => {
    const markup = renderCard(makeBot({
      avatarUrl: "/api/attachments/cat.webp",
      avatarCrop: "circle",
      avatarZoom: 1.5,
    }));
    expect(markup).toContain('aria-label="Zoom avatar"');
    expect(markup).toContain("Drag the picture to reposition it");
    expect(markup).toContain("150%");
    expect(markup).toContain("Reset framing");
  });

  it("hides zoom controls for the mascot", () => {
    const markup = renderCard(makeBot());
    expect(markup).not.toContain('aria-label="Zoom avatar"');
  });

});

function colorButton(markup: string, color: string): string {
  const tag = markup.match(new RegExp(`<button[^>]*aria-label="Use ${color} mascot color"[^>]*>`))?.[0];
  expect(tag, `${color} color button`).toBeDefined();
  return tag ?? "";
}

describe("BotProfileAvatarCard color picker", () => {
  it("keeps the color picker for a custom photo in every flat crop", () => {
    for (const crop of ["circle", "rounded", "square"] as const) {
      const markup = renderCard(makeBot({ avatarUrl: "/api/attachments/cat.webp", avatarCrop: crop, color: "blue" }));

      expect(markup).toContain(">Color<");
      expect(colorButton(markup, "blue")).toContain('aria-pressed="true"');
      expect(colorButton(markup, "green")).toContain('aria-pressed="false"');
      expect(markup).not.toContain(">Expression<");
    }
  });

  it("shows the color picker for the mascot too", () => {
    const markup = renderCard(makeBot());

    expect(markup).toContain(">Expression<");
    expect(markup).toContain(">Color<");
    expect(markup).toContain('aria-label="Use green mascot color"');
  });
});

describe("BotProfileAvatarCard shape and expression labels (#9018)", () => {
  it("hides the photo-only Circle, Rounded and Square shapes for a mascot bot with no photo", () => {
    const markup = renderCard(makeBot());

    expect(markup).not.toContain(">Shape<");
    expect(markup).not.toContain(">Circle<");
    expect(markup).not.toContain(">Rounded<");
    expect(markup).not.toContain(">Square<");
  });

  it("offers every shape once the bot has a custom photo", () => {
    const markup = renderCard(makeBot({ avatarUrl: "/api/attachments/cat.webp" }));

    expect(markup).toContain(">Shape<");
    for (const label of ["Mascot", "Circle", "Rounded", "Square"]) {
      expect(markup).toContain(`>${label}<`);
    }
  });

  it("keeps the shapes for an old bot left on a flat shape without a photo, so it can switch back", () => {
    const markup = renderCard(makeBot({ avatarCrop: "circle" }));

    expect(markup).toContain(">Shape<");
    expect(markup).toContain(">Mascot<");
  });

  it("shows each expression's name as a hover label", () => {
    const markup = renderCard(makeBot());

    for (const name of ["Thinking", "Happy", "Sleeping"]) {
      expect(markup).toMatch(new RegExp(`<span[^>]*data-expression-label[^>]*>${name}</span>`));
    }
  });
});
