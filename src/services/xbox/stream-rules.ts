// Pure decisions for the xCloud session loop (tested in stream-rules.test.ts).

export const SESSION_LIMITS = {
  /** A saved console is only reused within this window. */
  reuseMs: 3 * 60 * 60_000,
  /** Total time we accept in the Game Pass queue + provisioning. */
  queueMs: 20 * 60_000,
  /** Max time in "Provisioning" before giving up. */
  provisioningMs: 5 * 60_000,
  /** Re-send the authorisation if the session stays ReadyToConnect this long. */
  reconnectAuthMs: 15_000,
  /** Authorisation attempts before failing. */
  maxConnectTries: 3,
  /** Max time in a state we don't know. */
  unknownStateMs: 60_000,
  /** SDP / ICE polling attempts (1 s apart). */
  exchangeTries: 30,
  /** After ICE, time allowed for the first video frame. */
  firstFrameMs: 45_000,
  /** Time allowed to recover a dropped connection. */
  reconnectMs: 12_000,
} as const;

export function isActiveSessionFor(saved: { titleId: string; createdAt: number }, titleId: string, now: number): boolean {
  return saved.titleId === titleId && now - saved.createdAt < SESSION_LIMITS.reuseMs;
}

export type WaitDecision =
  | { kind: "ready" }
  | { kind: "wait" }
  | { kind: "connect" }
  | { kind: "fail"; reason: "failed" | "authorize" | "provisioning-timeout" | "queue-timeout" | "unknown-state" };

export function nextWaitStep(s: { state: string; now: number; startedAt: number; stateSince: number; connectTries: number; lastConnect: number }): WaitDecision {
  if (s.state === "Provisioned") return { kind: "ready" };
  if (s.state === "Failed") return { kind: "fail", reason: "failed" };
  if (s.now - s.startedAt > SESSION_LIMITS.queueMs) return { kind: "fail", reason: "queue-timeout" };
  if (s.state === "ReadyToConnect") {
    if (s.connectTries === 0) return { kind: "connect" };
    if (s.now - s.lastConnect < SESSION_LIMITS.reconnectAuthMs) return { kind: "wait" };
    if (s.connectTries >= SESSION_LIMITS.maxConnectTries) return { kind: "fail", reason: "authorize" };
    return { kind: "connect" };
  }
  if (s.state === "Provisioning") return s.now - s.stateSince > SESSION_LIMITS.provisioningMs ? { kind: "fail", reason: "provisioning-timeout" } : { kind: "wait" };
  if (s.state === "WaitingForResources") return { kind: "wait" };
  return s.now - s.stateSince > SESSION_LIMITS.unknownStateMs ? { kind: "fail", reason: "unknown-state" } : { kind: "wait" };
}
