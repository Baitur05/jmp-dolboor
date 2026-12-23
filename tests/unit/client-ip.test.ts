import { describe, expect, it } from "vitest";
import { clientIp } from "@/lib/client-ip";

const h = (o: Record<string, string>) => new Headers(o);

describe("IP клиента для лимита входа", () => {
  it("X-Real-IP важнее X-Forwarded-For", () => {
    expect(clientIp(h({ "x-real-ip": "203.0.113.7", "x-forwarded-for": "1.1.1.1" }))).toBe("203.0.113.7");
  });
  it("подставленное клиентом первое значение X-Forwarded-For не используется", () => {
    expect(clientIp(h({ "x-forwarded-for": "6.6.6.6, 203.0.113.7" }))).toBe("203.0.113.7");
  });
  it("IPv4 в записи IPv6 — тот же адрес", () => {
    expect(clientIp(h({ "x-forwarded-for": "::ffff:203.0.113.7" }))).toBe("203.0.113.7");
  });
  it("без заголовков — local", () => {
    expect(clientIp(h({}))).toBe("local");
  });
});
