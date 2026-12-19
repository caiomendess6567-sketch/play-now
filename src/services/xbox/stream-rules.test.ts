import { describe, expect, it } from "vitest";

import { isActiveSessionFor, nextWaitStep, SESSION_LIMITS } from "./stream-rules";
import { mergeRecent, xboxHistory, xboxHistoryId } from "./history";

const base = { now: 10_000, startedAt: 0, stateSince: 0, connectTries: 0, lastConnect: 0 };

describe("xCloud session loop", () => {
  it("is ready only when the console is Provisioned", () => {
    expect(nextWaitStep({ ...base, state: "Provisioned" })).toEqual({ kind: "ready" });
    expect(nextWaitStep({ ...base, state: "Provisioning" })).toEqual({ kind: "wait" });
  });

  it("authorises once on ReadyToConnect and does not re-send while waiting", () => {
    expect(nextWaitStep({ ...base, state: "ReadyToConnect" })).toEqual({ kind: "connect" });
    expect(nextWaitStep({ ...base, state: "ReadyToConnect", connectTries: 1, lastConnect: 5_000 })).toEqual({ kind: "wait" });
  });

  it("gives up after 3 authorisation attempts instead of looping forever", () => {
    const later = { ...base, now: 100_000, lastConnect: 0 };
    expect(nextWaitStep({ ...later, state: "ReadyToConnect", connectTries: 2 })).toEqual({ kind: "connect" });
    expect(nextWaitStep({ ...later, state: "ReadyToConnect", connectTries: 3 })).toEqual({ kind: "fail", reason: "authorize" });
  });

  it("fails on Failed, on a stuck provisioning and on an endless queue", () => {
    expect(nextWaitStep({ ...base, state: "Failed" })).toEqual({ kind: "fail", reason: "failed" });
    expect(nextWaitStep({ ...base, state: "Provisioning", now: SESSION_LIMITS.provisioningMs + 1 })).toEqual({ kind: "fail", reason: "provisioning-timeout" });
    expect(nextWaitStep({ ...base, state: "WaitingForResources", now: SESSION_LIMITS.queueMs + 1 })).toEqual({ kind: "fail", reason: "queue-timeout" });
  });

  it("does not wait forever on an unknown state", () => {
    expect(nextWaitStep({ ...base, state: "Weird", now: 1_000 })).toEqual({ kind: "wait" });
    expect(nextWaitStep({ ...base, state: "Weird", now: SESSION_LIMITS.unknownStateMs + 1 })).toEqual({ kind: "fail", reason: "unknown-state" });
  });

  it("reuses a saved console only for the same game and while recent", () => {
    expect(isActiveSessionFor({ titleId: "FORZA5", createdAt: 0 }, "FORZA5", 60_000)).toBe(true);
    expect(isActiveSessionFor({ titleId: "FORZA5", createdAt: 0 }, "HALO", 60_000)).toBe(false);
    expect(isActiveSessionFor({ titleId: "FORZA5", createdAt: 0 }, "FORZA5", SESSION_LIMITS.reuseMs + 1)).toBe(false);
  });
});

describe("real play history", () => {
  it("keeps only Xbox launches, newest first", () => {
    expect(xboxHistory([xboxHistoryId("9NBR2VXT87SJ"), "elden-ring", "xbox:bad", xboxHistoryId("BT5P2X999VH2")])).toEqual(["9NBR2VXT87SJ", "BT5P2X999VH2"]);
  });
  it("puts Play Now launches before Microsoft's recents without duplicates", () => {
    expect(mergeRecent(["A", "B"], ["B", "C"], 10)).toEqual(["A", "B", "C"]);
    expect(mergeRecent(["A", "B"], ["C"], 2)).toEqual(["A", "B"]);
  });
});
