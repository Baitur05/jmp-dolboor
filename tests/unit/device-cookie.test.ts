import { beforeAll, describe, expect, it, vi } from "vitest";
import { createDeviceCookie, DEVICE_COOKIE, deviceCookieFromHeader, readDeviceCookie } from "@/lib/device-cookie";

describe("метка браузера", () => {
  beforeAll(() => {
    vi.stubEnv("AUTH_SECRET", "test-secret");
  });

  it("действует только для логина, под которым входили", () => {
    const value = createDeviceCookie("Cap1");
    expect(readDeviceCookie(value, "cap1")).toBeTruthy();
    expect(readDeviceCookie(value, "cap2")).toBeNull();
  });
  it("подделанная или пустая метка не принимается", () => {
    const [id, sig] = createDeviceCookie("cap1").split(".");
    expect(readDeviceCookie(`${"0".repeat(id.length)}.${sig}`, "cap1")).toBeNull();
    expect(readDeviceCookie("abc", "cap1")).toBeNull();
    expect(readDeviceCookie(undefined, "cap1")).toBeNull();
  });
  it("читается из заголовка Cookie", () => {
    expect(deviceCookieFromHeader(new Headers({ cookie: `a=1; ${DEVICE_COOKIE}=xyz; b=2` }))).toBe("xyz");
    expect(deviceCookieFromHeader(new Headers())).toBeNull();
  });
});
