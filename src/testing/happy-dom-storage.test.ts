// @vitest-environment happy-dom
import { expect, it } from "vitest";

it("reads a key written on localStorage back through window.localStorage", () => {
  localStorage.setItem("vietduo", "kept");
  expect(window.localStorage.getItem("vietduo")).toBe("kept");
  localStorage.removeItem("vietduo");
  expect(window.localStorage.getItem("vietduo")).toBeNull();
});
