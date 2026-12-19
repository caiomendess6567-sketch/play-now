import { describe, expect, it } from "vitest";
import { addNotification, markAllRead, parseNotifications, unreadCount, type PlayNowNotification } from "./notifications";

const n = (id: string, at: number, title = `t${id}`): PlayNowNotification => ({ id, kind: "system", title, at, read: false });

describe("notifications", () => {
  it("keeps the newest first and caps the list", () => {
    let list: PlayNowNotification[] = [];
    for (let i = 0; i < 5; i++) list = addNotification(list, n(String(i), i * 10_000), 3);
    expect(list.map((x) => x.id)).toEqual(["4", "3", "2"]);
  });
  it("replaces an identical event posted within a few seconds", () => {
    const list = addNotification([n("a", 1000, "Controle conectado")], n("b", 2000, "Controle conectado"));
    expect(list.map((x) => x.id)).toEqual(["b"]);
  });
  it("counts and clears unread", () => {
    const list = [n("a", 1), n("b", 2)];
    expect(unreadCount(list)).toBe(2);
    expect(unreadCount(markAllRead(list))).toBe(0);
  });
  it("ignores malformed storage", () => {
    expect(parseNotifications("{")).toEqual([]);
    expect(parseNotifications(JSON.stringify([{ id: 1 }, n("ok", 5)])).map((x) => x.id)).toEqual(["ok"]);
  });
});
