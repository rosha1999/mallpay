import { describe, expect, it } from "vitest";
import {
  matchesCompanySearch,
  normalizeArabicSearchText,
  requestMatchesSearch,
} from "./request-search";

describe("dashboard company search", () => {
  it("matches a partial name while typing", () => {
    expect(matchesCompanySearch("ريا", ["الرياح والقواس"])).toBe(true);
    expect(matchesCompanySearch("قوا", ["الرياح والقواس"])).toBe(true);
    expect(matchesCompanySearch("رياح قواس", ["الرياح والقواس"])).toBe(true);
  });

  it("tolerates hamza, ة/ه and ي/ى spellings", () => {
    expect(matchesCompanySearch("الامانه", ["شركة الأمانة"])).toBe(true);
    expect(matchesCompanySearch("إسلام", ["اسلام للتجارة"])).toBe(true);
    expect(matchesCompanySearch("مصطفي", ["مصطفى للتجارة"])).toBe(true);
    expect(matchesCompanySearch("مصطفى", ["مصطفي للتجارة"])).toBe(true);
  });

  it("tolerates extra spaces and the presence or absence of شركة and ال", () => {
    expect(
      matchesCompanySearch("  شركة   الرياح  ", ["الرياح والقواس"]),
    ).toBe(true);
    expect(matchesCompanySearch("رياح", ["شركة الرياح والقواس"])).toBe(true);
    expect(matchesCompanySearch("الرياح", ["رياح وقواس"])).toBe(true);
  });

  it("searches the registered name and the linked company name", () => {
    const request = {
      companyName: "اسم مكتوب بالطلب",
      company: { name: "الرياح والقواس" },
    };
    expect(requestMatchesSearch("مكتوب", request)).toBe(true);
    expect(requestMatchesSearch("قواس", request)).toBe(true);
    expect(requestMatchesSearch("غير موجودة", request)).toBe(false);
  });

  it("returns no match for a different company and matches all on empty query", () => {
    expect(matchesCompanySearch("الشرق", ["الرياح والقواس"])).toBe(false);
    expect(matchesCompanySearch("", ["الرياح والقواس"])).toBe(true);
    expect(matchesCompanySearch("   ", [null, undefined])).toBe(true);
    expect(matchesCompanySearch("رياح", [null, undefined])).toBe(false);
  });

  it("normalizes names for comparison", () => {
    expect(normalizeArabicSearchText("شركة الأمانة")).toBe("امانه");
    expect(normalizeArabicSearchText("  الرياح   والقواس ")).toBe(
      "رياح قواس",
    );
  });
});
