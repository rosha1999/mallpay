import { describe, expect, it } from "vitest";
import {
  dateTimeInputFromIso,
  dateTimeToIsoInBaghdad,
  formatBaghdadRequestAge,
} from "./dates";

describe("Baghdad appointment dates", () => {
  it("converts local appointment input to UTC and back without shifting", () => {
    const iso = dateTimeToIsoInBaghdad("2026-01-15", "09:30");
    expect(iso).toBe("2026-01-15T06:30:00.000Z");
    expect(dateTimeInputFromIso(iso)).toEqual({
      date: "2026-01-15",
      time: "09:30",
    });
  });

  it("rejects malformed and impossible date/time values", () => {
    expect(dateTimeToIsoInBaghdad("2026-02-30", "09:30")).toBeNull();
    expect(dateTimeToIsoInBaghdad("2026-01-15", "24:00")).toBeNull();
    expect(dateTimeToIsoInBaghdad("2026/01/15", "09:30")).toBeNull();
  });

  it("returns blank date inputs for invalid stored values", () => {
    expect(dateTimeInputFromIso("not-a-date")).toEqual({ date: "", time: "" });
  });
});

describe("Baghdad request age", () => {
  const now = dateTimeToIsoInBaghdad("2026-12-22", "19:50")!;
  const sentOn = (date: string, time = "10:00") =>
    dateTimeToIsoInBaghdad(date, time)!;

  it("labels a request sent today as اليوم", () => {
    expect(formatBaghdadRequestAge(sentOn("2026-12-22", "08:00"), now)).toBe(
      "اليوم",
    );
  });

  it("labels yesterday and the following days relatively", () => {
    expect(formatBaghdadRequestAge(sentOn("2026-12-21"), now)).toBe(
      "قبل يوم",
    );
    expect(formatBaghdadRequestAge(sentOn("2026-12-20"), now)).toBe(
      "قبل يومين",
    );
    expect(formatBaghdadRequestAge(sentOn("2026-12-19"), now)).toBe(
      "قبل 3 أيام",
    );
    expect(formatBaghdadRequestAge(sentOn("2026-12-16"), now)).toBe(
      "قبل 6 أيام",
    );
  });

  it("labels seven calendar days as قبل أسبوع", () => {
    expect(formatBaghdadRequestAge(sentOn("2026-12-15"), now)).toBe(
      "قبل أسبوع",
    );
  });

  it("shows the sent date itself after a week", () => {
    expect(formatBaghdadRequestAge(sentOn("2026-12-14"), now)).toBe(
      "14/12/2026",
    );
    expect(formatBaghdadRequestAge(sentOn("2026-11-03"), now)).toBe(
      "03/11/2026",
    );
  });

  it("counts calendar days in Baghdad, not 24-hour spans", () => {
    const justAfterMidnight = dateTimeToIsoInBaghdad("2026-12-22", "00:30")!;
    // Sent one hour earlier, but on the previous Baghdad calendar day.
    expect(
      formatBaghdadRequestAge(
        dateTimeToIsoInBaghdad("2026-12-21", "23:30")!,
        justAfterMidnight,
      ),
    ).toBe("قبل يوم");
    expect(
      formatBaghdadRequestAge(
        dateTimeToIsoInBaghdad("2026-12-22", "00:10")!,
        justAfterMidnight,
      ),
    ).toBe("اليوم");
  });

  it("returns blank for invalid stored values", () => {
    expect(formatBaghdadRequestAge("not-a-date", now)).toBe("");
  });
});
