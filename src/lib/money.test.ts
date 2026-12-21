import { describe, expect, it } from "vitest";
import {
  formatMoney,
  formatMoneyInput,
  fromCents,
  parseMoneyInput,
  remainingBalanceCents,
  toCents,
} from "./money";

describe("money helpers", () => {
  it("converts decimal strings and JSON numbers to exact cents", () => {
    expect(toCents("0.10")).toBe(10n);
    expect(toCents(0.2)).toBe(20n);
    expect(toCents("1.05")).toBe(105n);
  });

  it("rejects invalid precision, zero, negative, and out-of-range amounts", () => {
    expect(toCents("1.005")).toBeNull();
    expect(toCents("0")).toBeNull();
    expect(toCents("-1")).toBeNull();
    expect(toCents("1000000000000")).toBeNull();
  });

  it("formats cents without floating-point arithmetic", () => {
    expect(fromCents(30n)).toBe("0.30");
    expect(fromCents(12345n)).toBe("123.45");
  });

  it("keeps remaining balances exact after partial payments", () => {
    const remaining = remainingBalanceCents("0.30", ["0.10", "0.10"]);
    expect(remaining).toBe(10n);
    expect(fromCents(remaining!)).toBe("0.10");
  });

  it("formats amounts with dot thousands separators for display", () => {
    expect(formatMoney("100000")).toBe("100.000");
    expect(formatMoney("200000.00")).toBe("200.000");
    expect(formatMoney(1000000)).toBe("1.000.000");
    expect(formatMoney("999")).toBe("999");
    expect(formatMoney("0")).toBe("0");
    expect(formatMoney("0.00")).toBe("0");
    expect(formatMoney("123.45")).toBe("123,45");
    expect(formatMoney("123.40")).toBe("123,4");
  });

  it("formats amount input while typing and parses it back for the server", () => {
    expect(formatMoneyInput("1000000")).toBe("1.000.000");
    expect(formatMoneyInput("100.000")).toBe("100.000");
    expect(formatMoneyInput("999")).toBe("999");
    expect(formatMoneyInput("")).toBe("");
    expect(parseMoneyInput("1.000.000")).toBe("1000000");
    expect(parseMoneyInput("100.000")).toBe("100000");
    expect(parseMoneyInput("1,000,000")).toBe("1000000");
    expect(parseMoneyInput("١٠٠٠٠٠")).toBe("100000");
    expect(parseMoneyInput("123,45")).toBe("123.45");
    expect(parseMoneyInput("123.45")).toBe("123.45");
    expect(formatMoneyInput("123,45")).toBe("123,45");
    expect(parseMoneyInput(formatMoneyInput("200000"))).toBe("200000");
  });
});
