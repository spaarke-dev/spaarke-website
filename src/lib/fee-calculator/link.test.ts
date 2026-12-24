import { describe, expect, it } from "vitest";
import bundled from "./config.default.json";
import { exampleInput, type FeeConfig } from "./engine";
import { parseAmount, money, moneyShort } from "./format";
import { decodeInHouse, decodeMargins, decodeMatter, encodeMatter } from "./link";

const cfg = bundled as unknown as FeeConfig;

describe("matter links", () => {
  it("round-trips every active matter type and the optional facts", () => {
    for (const m of cfg.matterTypes.filter((t) => t.active)) {
      const input = { ...exampleInput(m), quotedRate: 712.5, resultAchievedPct: 0 };
      expect(decodeMatter(encodeMatter(input), cfg)).toEqual(input);
    }
  });
  it("carries lowered margins, and drops ones that do not fit", () => {
    const input = exampleInput(cfg.matterTypes[0]);
    const link = encodeMatter(input, { techLed: 30, aiNative: 0 });
    expect(decodeMatter(link, cfg)).toEqual(input);
    expect(decodeMargins(link, cfg)).toEqual({ techLed: 30, aiNative: 0 });
    expect(decodeMargins(encodeMatter(input, { gone: 10, techLed: 100, traditional: -5 }), cfg)).toEqual({});
  });
  it("carries in-house assumptions, and drops ones that do not fit", () => {
    const link = encodeMatter(exampleInput(cfg.matterTypes[0]), {}, { senior: 210.5, outsideCounselPct: 0 });
    expect(decodeInHouse(link)).toEqual({ senior: 210.5, outsideCounselPct: 0 });
    expect(decodeInHouse(`${link}&inhouse=gone:1&inhouse=outsideCounselPct:101&inhouse=mid:-1`)).toEqual({ senior: 210.5, outsideCounselPct: 0 });
  });
  it("refuses a link that does not fit the configuration", () => {
    const good = encodeMatter(exampleInput(cfg.matterTypes[0]));
    for (const bad of ["", "#other", good.replace("type=nda", "type=gone"), good.replace("type=nda", "type=contract-review"), good.replace("sizes=5%2C1", "sizes=5"), good.replace("value=250000", "value=-1"), good.replace("standard", "none")]) {
      expect(bad).not.toBe(good);
      expect(decodeMatter(bad, cfg)).toBeNull();
    }
  });
});

describe("format", () => {
  it("shows whole dollars from $10 and cents below", () => {
    expect([0, 0.004, 9.5, 9.999, 10, 539.6, -20.4, -0.001].map(money)).toEqual(["$0", "$0.00", "$9.50", "$10", "$10", "$540", "-$20", "$0.00"]);
    expect([14700, 99999.6, 489100, 999600, 1616725, -2500000].map(moneyShort)).toEqual(["$14,700", "$100K", "$489K", "$1M", "$1.62M", "-$2.5M"]);
  });
  it("reads typed amounts", () => {
    expect(["", " $1,250.50 ", "0", ".5", "-1", "abc", "1.2.3"].map(parseAmount)).toEqual([null, 1250.5, 0, 0.5, undefined, undefined, undefined]);
  });
});
