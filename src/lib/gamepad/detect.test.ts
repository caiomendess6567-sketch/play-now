import { describe, expect, it } from "vitest";

import { BUTTON_ACTIONS, detectControllerFamily, glyphFor, heldDirections } from "./detect";

describe("controller detection", () => {
  it("recognises PlayStation pads by Sony vendor id or name", () => {
    expect(detectControllerFamily("DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)")).toBe("playstation");
    expect(detectControllerFamily("Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)")).toBe("playstation");
  });

  it("recognises Xbox / XInput pads", () => {
    expect(detectControllerFamily("Xbox 360 Controller (XInput STANDARD GAMEPAD)")).toBe("xbox");
    expect(detectControllerFamily("045e-0b13-Xbox Wireless Controller")).toBe("xbox");
  });

  it("falls back to generic for other pads", () => {
    expect(detectControllerFamily("8BitDo Pro 2 (Vendor: 2dc8 Product: 6006)")).toBe("generic");
  });

  it("shows the symbols of the controller in use", () => {
    expect(glyphFor("xbox", "confirm")).toBe("A");
    expect(glyphFor("xbox", "back")).toBe("B");
    expect(glyphFor("playstation", "confirm")).toBe("✕");
    expect(glyphFor("playstation", "back")).toBe("○");
  });

  it("maps the bottom face button to confirm and the right one to back", () => {
    expect(BUTTON_ACTIONS[0]).toBe("confirm");
    expect(BUTTON_ACTIONS[1]).toBe("back");
  });

  it("reads directions from the D-pad and the left stick dead zone", () => {
    const none = Array(17).fill(false);
    const dpadDown = none.map((_, i) => i === 13);
    expect(heldDirections(dpadDown, [0, 0])).toEqual(["down"]);
    expect(heldDirections(none, [0.9, -0.8])).toEqual(["up", "right"]);
    expect(heldDirections(none, [0.3, 0.2])).toEqual([]);
  });
});
