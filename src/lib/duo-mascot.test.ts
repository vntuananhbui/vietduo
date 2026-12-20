import { describe, expect, it } from "vitest";

import { DUO_MASK_IMAGES, DUO_POSE_IMAGES, duoMascotImage, duoMascotMask, duoTintLift } from "./duo-mascot";

describe("Duo masks", () => {
  it("has a mask for every picture, at the same pose and size", () => {
    const key = (image: { pose: string; px: number }) => `${image.pose}-${image.px}`;
    expect(DUO_MASK_IMAGES.map(key).sort()).toEqual(DUO_POSE_IMAGES.map(key).sort());
  });

  it("picks the mask that matches the picture", () => {
    for (const [state, size, density] of [["idle", 40, 2], ["working", 128, 1], ["celebrate", 300, 2]] as const) {
      const picture = duoMascotImage(state, size, density)!;
      const mask = duoMascotMask(state, size, density)!;
      expect(mask.split("/").at(-1)?.replace(/\?.*/, "")).toBe(picture.split("/").at(-1)?.replace(/\?.*/, ""));
      expect(mask).toContain("mask");
    }
  });
});

describe("duoTintLift", () => {
  it("lifts light colours and leaves dark ones", () => {
    expect(duoTintLift("#D8A729")).toBeGreaterThan(duoTintLift("#8057C8"));
    expect(duoTintLift("#123456")).toBe(0);
    expect(duoTintLift("#ffffff")).toBe(0.6);
  });

  it("gives nothing for a value that is not a hex colour", () => {
    expect(duoTintLift("var(--identity-green)")).toBe(0);
  });
});
