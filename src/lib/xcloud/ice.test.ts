import { describe, expect, it } from "vitest";

import { decodeTeredo, diagnoseVideo, ipv6Groups, prepareRemoteCandidates } from "./ice";

describe("xCloud remote ICE candidates", () => {
  it("expands compressed IPv6", () => {
    expect(ipv6Groups("2001:0:4136:e378:8000:63bf:3fff:fdd2")).toEqual([0x2001, 0, 0x4136, 0xe378, 0x8000, 0x63bf, 0x3fff, 0xfdd2]);
    expect(ipv6Groups("2001::1")).toEqual([0x2001, 0, 0, 0, 0, 0, 0, 1]);
    expect(ipv6Groups("10.0.0.1")).toBeNull();
  });

  it("decodes the RFC 4380 Teredo example (client 192.0.2.45, port 40000)", () => {
    expect(decodeTeredo("2001:0:4136:e378:8000:63bf:3fff:fdd2")).toEqual({ client4: "192.0.2.45", udpPort: 40000 });
    expect(decodeTeredo("2a01:111:f100::1")).toBeNull();
  });

  it("adds the decoded IPv4 on port 9002 and on the Teredo port, keeping the original", () => {
    const out = prepareRemoteCandidates([
      { candidate: "a=candidate:1 1 UDP 100 2001:0:4136:e378:8000:63bf:3fff:fdd2 9002 typ host ", sdpMid: "0", sdpMLineIndex: "0" },
      { candidate: "a=end-of-candidates" },
    ]);
    expect(out.map((c) => c.candidate.split(" ").slice(4, 6).join(":"))).toEqual(["192.0.2.45:9002", "192.0.2.45:40000", "2001:0:4136:e378:8000:63bf:3fff:fdd2:9002"]);
    expect(out.every((c) => c.candidate.startsWith("candidate:") && c.sdpMid === "0" && c.sdpMLineIndex === 0)).toBe(true);
  });

  it("strips the a= prefix of ordinary IPv4 candidates and drops TCP entries", () => {
    const out = prepareRemoteCandidates([
      { candidate: "a=candidate:2 1 UDP 1 20.1.2.3 1234 typ host", sdpMid: "0", sdpMLineIndex: 0 },
      { candidate: "a=candidate:3 1 UDP 1 20.1.2.3 1234 typ host tcptype passive", sdpMid: "0", sdpMLineIndex: 0 },
    ]);
    expect(out).toEqual([{ candidate: "candidate:2 1 UDP 1 20.1.2.3 1234 typ host", sdpMid: "0", sdpMLineIndex: 0 }]);
  });
});

describe("no-picture diagnosis", () => {
  const base = { connected: true, packetsReceived: 100, bytesReceived: 9000, framesDecoded: 10, rendered: true, codec: "H264" };
  it("blames the network when no UDP path opened", () => expect(diagnoseVideo({ ...base, connected: false })).toBe("ice"));
  it("detects connected-but-no-video-packets", () => expect(diagnoseVideo({ ...base, packetsReceived: 0, bytesReceived: 0 })).toBe("no-packets"));
  it("detects packets that never decode", () => expect(diagnoseVideo({ ...base, framesDecoded: 0 })).toBe("no-decode"));
  it("detects decoded frames that never reach the screen", () => expect(diagnoseVideo({ ...base, rendered: false })).toBe("not-rendered"));
});
