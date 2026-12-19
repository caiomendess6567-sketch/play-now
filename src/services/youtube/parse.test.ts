import { describe, expect, it } from "vitest";

import { parseYouTubeVideoId } from "./parse";

describe("YouTube links", () => {
  it("reads the video id from common link formats", () => {
    expect(parseYouTubeVideoId("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10")).toBe("dQw4w9WgXcQ");
    expect(parseYouTubeVideoId("https://youtu.be/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(parseYouTubeVideoId("https://www.youtube.com/shorts/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
  });

  it("treats plain text as a search, not a video", () => {
    expect(parseYouTubeVideoId("god of war trailer")).toBeNull();
    expect(parseYouTubeVideoId("https://vimeo.com/123")).toBeNull();
  });
});
