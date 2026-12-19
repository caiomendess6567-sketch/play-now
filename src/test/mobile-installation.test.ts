import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const manifest = JSON.parse(readFileSync(resolve("public/manifest.webmanifest"), "utf8")) as {
  id: string;
  start_url: string;
  scope: string;
  display: string;
  orientation: string;
  icons: { src: string; sizes: string; type: string }[];
};

describe("phone installation boundaries", () => {
  it("opens the existing profile flow at the root within this app's scope", () => {
    expect(manifest.id).toBe("/");
    expect(manifest.start_url).toBe("/");
    expect(manifest.scope).toBe("/");
  });

  it("requests a standalone window rather than a browser tab", () => {
    expect(manifest.display).toBe("standalone");
  });

  it("requests horizontal orientation for the installed mobile app", () => {
    expect(manifest.orientation).toBe("landscape");
  });

  it("ships real PNG icons in both Android installation sizes", () => {
    for (const size of [192, 512]) {
      const icon = manifest.icons.find((item) => item.sizes === `${size}x${size}`);
      expect(icon?.type).toBe("image/png");
      if (!icon) throw new Error(`Missing ${size}px icon`);
      const png = readFileSync(resolve(`public${icon.src}`));
      expect(png.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
      expect(png.readUInt32BE(16)).toBe(size);
      expect(png.readUInt32BE(20)).toBe(size);
    }
  });

  it("ships an Apple home-screen icon at 180 pixels", () => {
    const png = readFileSync(resolve("public/icons/apple-touch-icon.png"));
    expect(png.readUInt32BE(16)).toBe(180);
    expect(png.readUInt32BE(20)).toBe(180);
  });
});