import { describe, expect, it } from "vitest";
import ky from "../../messages/ky.json";
import ru from "../../messages/ru.json";

function keys(obj: Record<string, unknown>, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === "object" ? keys(v as Record<string, unknown>, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
}

describe("i18n", () => {
  it("ky и ru содержат одинаковый набор ключей", () => {
    expect(keys(ky).sort()).toEqual(keys(ru).sort());
  });
  it("нет пустых строк", () => {
    for (const [name, m] of [["ky", ky], ["ru", ru]] as const) {
      for (const k of keys(m)) {
        const v = k.split(".").reduce<unknown>((o, p) => (o as Record<string, unknown>)[p], m);
        expect(v, `${name}:${k}`).not.toBe("");
      }
    }
  });
});
