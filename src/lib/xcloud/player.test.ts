import { afterEach, describe, expect, it, vi } from "vitest";

import { XcloudPlayer } from "./player";

// Records the order in which the player builds its WebRTC connection. Xbox Cloud Gaming only sent
// video once the offer had XStreaming's layout: data channels, then audio, then video.
class FakePc {
  static calls: string[] = [];
  addEventListener() {}
  createDataChannel(name: string) {
    FakePc.calls.push(`channel:${name}`);
    return { binaryType: "", readyState: "connecting", addEventListener() {}, close() {}, send() {} };
  }
  addTransceiver(kind: string, init: { direction: string }) {
    FakePc.calls.push(`${kind}:${init.direction}`);
    return { setCodecPreferences() {} };
  }
  close() {}
}

afterEach(() => vi.unstubAllGlobals());

describe("xCloud WebRTC offer layout", () => {
  it("opens input, chat, control, message channels before the audio and video transceivers", () => {
    FakePc.calls = [];
    vi.stubGlobal("RTCPeerConnection", FakePc);
    new XcloudPlayer(document.createElement("video"), 1);
    expect(FakePc.calls).toEqual(["channel:input", "channel:chat", "channel:control", "channel:message", "audio:sendrecv", "video:recvonly"]);
  });
});
