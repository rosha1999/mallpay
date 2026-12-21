import { describe, expect, it } from "vitest";
import {
  isPinnedCompanyName,
  sortRequestsForDashboard,
  type OrderableRequest,
} from "./request-order";

const row = (
  id: string,
  createdAt: string,
  companyName: string | null,
  company: { name: string } | null = null,
): OrderableRequest & { id: string } => ({
  id,
  createdAt,
  companyName,
  company,
});

describe("dashboard request order", () => {
  it("puts the oldest request on top and the newest below", () => {
    const sorted = sortRequestsForDashboard([
      row("new", "2026-12-21T10:00:00.000Z", "شركة أ"),
      row("old", "2026-12-19T10:00:00.000Z", "شركة ب"),
      row("middle", "2026-12-20T10:00:00.000Z", "شركة ج"),
    ]);

    expect(sorted.map((request) => request.id)).toEqual([
      "old",
      "middle",
      "new",
    ]);
  });

  it("keeps الرياح والقواس pinned on top even when newer requests arrive", () => {
    const sorted = sortRequestsForDashboard([
      row("newer", "2026-12-21T12:00:00.000Z", "شركة أخرى"),
      row("pinned", "2026-12-21T09:00:00.000Z", "الرياح والقواس"),
      row("older", "2026-12-18T09:00:00.000Z", "شركة ثالثة"),
    ]);

    expect(sorted.map((request) => request.id)).toEqual([
      "pinned",
      "older",
      "newer",
    ]);
  });

  it("orders multiple pinned requests oldest first, then the rest oldest first", () => {
    const sorted = sortRequestsForDashboard([
      row("other-new", "2026-12-21T12:00:00.000Z", "شركة أخرى"),
      row("pinned-new", "2026-12-21T11:00:00.000Z", null, {
        name: "شركة الرياح والقواس",
      }),
      row("other-old", "2026-12-19T12:00:00.000Z", "شركة ثالثة"),
      row("pinned-old", "2026-12-20T11:00:00.000Z", "الرياخ ولقواس"),
    ]);

    expect(sorted.map((request) => request.id)).toEqual([
      "pinned-old",
      "pinned-new",
      "other-old",
      "other-new",
    ]);
  });

  it("matches common spellings of the pinned company name only", () => {
    expect(isPinnedCompanyName("الرياح والقواس")).toBe(true);
    expect(isPinnedCompanyName("شركة الرياح والقواس")).toBe(true);
    expect(isPinnedCompanyName("  الرياح   و  القواس  ")).toBe(true);
    expect(isPinnedCompanyName("الرياخ ولقواس")).toBe(true);
    expect(isPinnedCompanyName("رياح وقواس")).toBe(true);

    expect(isPinnedCompanyName("الرياح")).toBe(false);
    expect(isPinnedCompanyName("القواس")).toBe(false);
    expect(isPinnedCompanyName("الرياح والشرق")).toBe(false);
    expect(isPinnedCompanyName("شركة الرياح للتجارة")).toBe(false);
    expect(isPinnedCompanyName(null)).toBe(false);
    expect(isPinnedCompanyName(undefined)).toBe(false);
  });
});
