import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  BotAvatar,
  InitialsAvatar,
  DuoAvatar,
  resolveBotAvatarOutcome,
  type BotAvatarProps,
  type DuoAvatarProps,
} from "./Avatar";
import { MASCOT_BODIES } from "../../shared/mascot-bodies";

const render = (props: Partial<DuoAvatarProps>) =>
  renderToStaticMarkup(createElement(DuoAvatar, { color: "green", animated: false, ...props }));

// The default (cursor) body always wears the QACI Duo character picture, tinted or not: a custom body colour only
// paints its ring.
const renderTinted = (props: Partial<DuoAvatarProps>) => render({ bodyColor: "#009957", ...props });

const renderBot = (bot: Partial<BotAvatarProps["bot"]>) =>
  renderToStaticMarkup(
    createElement(BotAvatar, { bot: { color: "green", ...bot }, animated: false }),
  );

describe("DuoAvatar colour", () => {
  const tint = (markup: string) => /data-duo-tint="([^"]+)"/.exec(markup)?.[1];

  it("repaints the character in the bot's colour through the mask", () => {
    expect(tint(render({ color: "green" }))).toBe("#009957");
    expect(tint(render({ color: "orange" }))).toBe("#E78531");
    expect(render({ color: "purple" })).toMatch(/<mask id="[^"]+-tint"><image href="[^"]*mask/);
  });

  it("repaints in a custom body colour over the named one", () => {
    expect(tint(render({ color: "green", bodyColor: "#123456" }))).toBe("#123456");
  });

  it("keeps the character's own navy for silver and chrome", () => {
    for (const color of ["silver", "chrome"] as const) expect(tint(render({ color })), color).toBeUndefined();
  });
});

describe("DuoAvatar body", () => {
  it("wears the QACI Duo character, never the drawn cursor, when no body is given", () => {
    for (const markup of [render({}), renderTinted({}), render({ faceColor: "white" })]) {
      expect(markup).toContain("data-mascot-picture");
      expect(markup).not.toContain(MASCOT_BODIES.cursor.fit);
    }
  });

  it("shows the pose for the bot's state", () => {
    const pose = (state: DuoAvatarProps["state"]) => /data-duo-pose="([a-z]+)"/.exec(render({ state }))?.[1];
    expect(pose("idle")).toBe("idle");
    expect(pose("thinking")).toBe("thinking");
    expect(pose("working")).toBe("working");
    expect(pose("celebrate")).toBe("success");
    expect(pose("notifying")).toBe("waiting");
    expect(pose("alerting")).toBe("apologetic");
    expect(pose("sleeping")).toBe("idle");
  });

  it("wears the QACI Duo character on every saved body too: shapes, objects and festival bodies are never drawn", () => {
    for (const bodyId of ["star", "circle", "blob", "pumpkin", "jalebi", "obj-mug"] as const) {
      const markup = render({ bodyId, faceColor: "white", material: "fluffy" });
      expect(markup, bodyId).toContain("data-mascot-picture");
      expect(markup, bodyId).not.toContain("data-object-body");
      expect(markup, bodyId).not.toMatch(/<mask(?![^>]*-tint")/);
    }
  });

  it("keeps the QACI Duo character when the default body has a finish saved, a bot with no body included", () => {
    for (const material of ["matte", "metallic", "fluffy"] as const) {
      expect(render({ bodyId: "cursor", material })).toContain("data-mascot-picture");
      expect(renderBot({ mascotMaterial: material })).toContain("data-mascot-picture");
      expect(renderBot({ mascotMaterial: material })).not.toContain("data-object-body");
    }
    expect(render({ material: "matte" }), "a decorative mascot has no body to finish").not.toContain("data-object-body");
  });

  it("paints the cursor in a gradient of its custom colour", () => {
    const stops = (markup: string) => [...markup.matchAll(/stop-color="([^"]+)"/g)].map((m) => m[1]);
    expect(stops(render({ bodyColor: "#123456" }))).toContain("#123456");
    expect(stops(render({ bodyColor: "not a colour" }))).not.toContain("not a colour");
  });

  it("falls back to the cursor for an unknown body", () => {
    // SAFETY: "hexagram" is deliberately not a MascotBodyId, to exercise the runtime fallback for persisted or streamed
    // data.
    expect(renderTinted({ bodyId: "hexagram" as DuoAvatarProps["bodyId"] })).toContain("data-mascot-picture");
  });

  it("paints the cursor with the per-bot gradient, never a flat black fill", () => {
    const markup = render({});
    expect(markup).not.toContain('fill="#000000"');
    expect(markup).not.toContain("{{GRADIENT}}");
    expect(markup).toContain("url(#");
  });
});

describe("mascot facial feature colors", () => {
  it("ignores a saved face colour: the Duo picture has no drawn face", () => {
    for (const mascotBody of ["cursor", "pumpkin", "vampire"] as const) {
      for (const mascotFaceColor of ["white", "black"] as const) {
        const markup = renderBot({ mascotBody, mascotFaceColor });
        expect(markup).toContain("data-mascot-picture");
        expect(markup).not.toContain('stroke="#ffffff"');
      }
    }
  });

  it("does not paint features over an uploaded image", () => {
    const markup = renderBot({ mascotFaceColor: "black", avatarUrl: "/api/attachments/photo.png", avatarCrop: "circle" });
    expect(markup).toContain("<img");
    expect(markup).not.toContain("<svg");
  });
});

describe("BotAvatar's two avatar outcomes", () => {
  it("zooms and positions a custom image inside its crop", () => {
    const markup = renderBot({
      avatarUrl: "/api/attachments/cat.webp",
      avatarCrop: "circle",
      avatarZoom: 2,
      avatarFocusX: 0.25,
      avatarFocusY: 0.75,
    });
    expect(markup).toContain("scale(2)");
    expect(markup).toContain("25% 75%");
    expect(markup).toContain("border-radius:50%");
  });

  it("renders a flat cropped image for circle/rounded/square, with no mascot at all", () => {
    const markup = renderBot({ avatarUrl: "/api/attachments/cat.webp", avatarCrop: "circle" });
    expect(markup).toContain("<img");
    expect(markup).not.toContain("<svg");
  });

  it("shows the image as it is, with no mascot face painted on it", () => {
    const markup = renderBot({ avatarUrl: "/api/attachments/cat.webp", avatarCrop: "square" });
    expect(markup).toContain("border-radius:0");
    expect(markup).toContain("<img");
    expect(markup).not.toContain("<image");
    expect(markup).not.toContain("radialGradient");
  });

  it("renders the gradient mascot when the crop is mascot, image or not", () => {
    const markup = renderBot({ avatarUrl: "/api/attachments/cat.webp", avatarCrop: "mascot" });
    expect(markup).not.toContain("<img");
    expect(markup).toContain("<svg");
  });

  it("falls back to the gradient mascot when a flat crop has no valid image", () => {
    const markup = renderBot({ avatarUrl: undefined, avatarCrop: "circle" });
    expect(markup).not.toContain("<img");
    expect(markup).toContain("<svg");
  });
});

describe("theme hooks on faces", () => {
  it("marks a bot's picture, its gradient, carved and object mascots, and leaves a decorative mascot unmarked", () => {
    expect(renderBot({ avatarUrl: "/api/attachments/a.png", avatarCrop: "circle" })).toMatch(/<span data-avatar="picture" data-avatar-kind="bot"/);
    expect(renderBot({})).toMatch(/<span data-avatar="mascot" data-avatar-kind="bot"/);
    expect(renderBot({ mascotBody: "ghost" })).toMatch(/<span data-avatar="mascot" data-avatar-kind="bot"/);
    expect(renderBot({ mascotBody: "obj-ghost" })).toMatch(/<span data-avatar="mascot" data-avatar-kind="bot"/);
    expect(render({})).not.toContain("data-avatar");
  });

  it("says which state a bot's custom picture is in, so a theme can show it", () => {
    const picture = (state?: DuoAvatarProps["state"]) => renderToStaticMarkup(createElement(BotAvatar, {
      bot: { color: "green", avatarUrl: "/api/attachments/a.png", avatarCrop: "circle" }, animated: false, ...(state ? { state } : {}),
    }));
    expect(picture("working")).toMatch(/data-avatar="picture"[^>]*data-bot-state="working"/);
    expect(picture("thinking")).toContain('data-bot-state="thinking"');
    expect(picture(), "a picture with no state is idle").toContain('data-bot-state="idle"');
  });

  it("marks the person's picture and their initials", () => {
    expect(renderToStaticMarkup(createElement(InitialsAvatar, { initials: "AL", avatarUrl: "/api/attachments/me.png" }))).toMatch(/<img data-avatar="picture" data-avatar-kind="person"/);
    expect(renderToStaticMarkup(createElement(InitialsAvatar, { initials: "AL" }))).toMatch(/<div data-avatar="initials" data-avatar-kind="person"/);
  });
});

describe("resolveBotAvatarOutcome", () => {
  // imageFailed is set by the <img>'s onError, which renderToStaticMarkup never fires, so the decision is a pure
  // function.
  it("falls back to the gradient mascot for an image that failed to load", () => {
    expect(
      resolveBotAvatarOutcome({ avatarCrop: "circle", hasUrl: true, imageFailed: true }),
    ).toBe("gradientMascot");
  });

  it("renders a good flat image flat", () => {
    expect(
      resolveBotAvatarOutcome({ avatarCrop: "rounded", hasUrl: true, imageFailed: false }),
    ).toBe("flatImage");
  });

  it("keeps the mascot crop on the gradient mascot even with a loaded image", () => {
    expect(
      resolveBotAvatarOutcome({ avatarCrop: "mascot", hasUrl: true, imageFailed: false }),
    ).toBe("gradientMascot");
  });

  it("falls back to the gradient mascot when there is no image at all", () => {
    expect(
      resolveBotAvatarOutcome({ avatarCrop: "square", hasUrl: false, imageFailed: false }),
    ).toBe("gradientMascot");
  });
});
