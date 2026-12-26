import { describe, expect, it } from "vitest";
import {
  canRejectRequest,
  isRequestManageable,
  scheduleActionLabel,
} from "./request-actions";

describe("request action visibility", () => {
  it("shows schedule and payment actions for open requests", () => {
    expect(isRequestManageable("PENDING")).toBe(true);
    expect(isRequestManageable("APPROVED")).toBe(true);
    expect(isRequestManageable("RESCHEDULED")).toBe(true);
  });

  it("hides actions for paid, rejected and cancelled requests", () => {
    expect(isRequestManageable("PAID")).toBe(false);
    expect(isRequestManageable("REJECTED")).toBe(false);
    expect(isRequestManageable("CANCELLED")).toBe(false);
  });

  it("only allows rejecting a pending request with no payments", () => {
    expect(canRejectRequest("PENDING", 0)).toBe(true);
    expect(canRejectRequest("PENDING", 1)).toBe(false);
    expect(canRejectRequest("APPROVED", 0)).toBe(false);
    expect(canRejectRequest("PAID", 0)).toBe(false);
  });

  it("labels the schedule action by whether an appointment exists", () => {
    expect(scheduleActionLabel(null)).toBe("تحديد موعد");
    expect(scheduleActionLabel("2026-12-27T07:00:00.000Z")).toBe(
      "تغيير الموعد",
    );
  });
});
