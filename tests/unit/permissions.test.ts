import { describe, expect, it } from "vitest";
import {
  canAccessPath,
  canAppeal,
  canManageTeam,
  canReviewSubmission,
  canReviseReport,
  canSubmitReport,
  canViewTeamCabinet,
  canWithdrawReport,
  type Actor,
  type SubmissionRef,
  type TeamRef,
} from "@/lib/permissions";
import { safeNextPath } from "@/lib/safe-redirect";

const actor = (over: Partial<Actor>): Actor => ({
  id: "u1",
  role: "MEMBER",
  teamId: null,
  schoolId: null,
  juryCategoryIds: [],
  juryDistrictIds: [],
  ...over,
});

const team: TeamRef = {
  id: "t1",
  schoolId: "school-A",
  districtId: "d1",
  captainId: "cap",
  membersCanSubmit: false,
  status: "ACTIVE",
};

const sub = (over: Partial<SubmissionRef> = {}): SubmissionRef => ({
  teamId: "t1",
  status: "PENDING",
  task: { categoryId: "eco" },
  team: { schoolId: "school-A", districtId: "d1" },
  ...over,
});

describe("доступ к маршрутам", () => {
  it("гость видит публичные страницы, но не кабинет и не админку", () => {
    for (const p of ["/", "/rating", "/tasks", "/tasks/x", "/teams/x", "/news", "/about", "/contacts", "/login", "/live"]) {
      expect(canAccessPath(null, p), p).toBe(true);
    }
    expect(canAccessPath(null, "/cabinet")).toBe(false);
    expect(canAccessPath(null, "/admin")).toBe(false);
    expect(canAccessPath(null, "/admin/review")).toBe(false);
  });
  it("admin-панель только для JURY и ADMIN", () => {
    expect(canAccessPath("JURY", "/admin/review")).toBe(true);
    expect(canAccessPath("ADMIN", "/admin")).toBe(true);
    expect(canAccessPath("CAPTAIN", "/admin")).toBe(false);
    expect(canAccessPath("MEMBER", "/admin/tasks")).toBe(false);
  });
  it("кабинет только для участников команд", () => {
    expect(canAccessPath("MEMBER", "/cabinet")).toBe(true);
    expect(canAccessPath("CAPTAIN", "/cabinet/reports")).toBe(true);
    expect(canAccessPath("JURY", "/cabinet")).toBe(false);
  });
  it("префикс не срабатывает на похожие пути", () => {
    expect(canAccessPath(null, "/administration")).toBe(true);
    expect(canAccessPath(null, "/cabinets")).toBe(true);
  });
});

describe("кабинет и управление командой", () => {
  it("участник видит только свою команду", () => {
    expect(canViewTeamCabinet(actor({ teamId: "t1" }), "t1")).toBe(true);
    expect(canViewTeamCabinet(actor({ teamId: "t2" }), "t1")).toBe(false);
    expect(canViewTeamCabinet(null, "t1")).toBe(false);
  });
  it("составом управляет только капитан этой команды или admin", () => {
    expect(canManageTeam(actor({ id: "cap", role: "CAPTAIN", teamId: "t1" }), team)).toBe(true);
    expect(canManageTeam(actor({ id: "other", role: "CAPTAIN", teamId: "t1" }), team)).toBe(false);
    expect(canManageTeam(actor({ role: "MEMBER", teamId: "t1" }), team)).toBe(false);
    expect(canManageTeam(actor({ role: "ADMIN" }), team)).toBe(true);
    expect(canManageTeam(actor({ role: "JURY" }), team)).toBe(false);
  });
});

describe("отправка отчётов", () => {
  const captain = actor({ id: "cap", role: "CAPTAIN", teamId: "t1" });
  const member = actor({ id: "m", role: "MEMBER", teamId: "t1" });
  it("капитан может отправить", () => {
    expect(canSubmitReport(captain, team)).toBe(true);
  });
  it("участник — только если капитан разрешил", () => {
    expect(canSubmitReport(member, team)).toBe(false);
    expect(canSubmitReport(member, { ...team, membersCanSubmit: true })).toBe(true);
  });
  it("чужая команда, жюри, admin и заблокированная команда — нет", () => {
    expect(canSubmitReport(actor({ role: "CAPTAIN", id: "cap", teamId: "t2" }), team)).toBe(false);
    expect(canSubmitReport(actor({ role: "JURY" }), team)).toBe(false);
    expect(canSubmitReport(actor({ role: "ADMIN" }), team)).toBe(false);
    expect(canSubmitReport(captain, { ...team, status: "BLOCKED" })).toBe(false);
  });
  it("отозвать можно только PENDING и только капитану", () => {
    expect(canWithdrawReport(captain, team, { teamId: "t1", status: "PENDING" })).toBe(true);
    expect(canWithdrawReport(captain, team, { teamId: "t1", status: "ACCEPTED" })).toBe(false);
    expect(canWithdrawReport(member, { ...team, membersCanSubmit: true }, { teamId: "t1", status: "PENDING" })).toBe(false);
  });
  it("дополнить можно только NEEDS_REVISION", () => {
    expect(canReviseReport(captain, team, { teamId: "t1", status: "NEEDS_REVISION" })).toBe(true);
    expect(canReviseReport(captain, team, { teamId: "t1", status: "REJECTED" })).toBe(false);
  });
  it("апелляция — одна, только на REJECTED, только капитан", () => {
    expect(canAppeal(captain, team, { teamId: "t1", status: "REJECTED", appealUsed: false })).toBe(true);
    expect(canAppeal(captain, team, { teamId: "t1", status: "REJECTED", appealUsed: true })).toBe(false);
    expect(canAppeal(captain, team, { teamId: "t1", status: "NEEDS_REVISION", appealUsed: false })).toBe(false);
    expect(canAppeal(member, team, { teamId: "t1", status: "REJECTED", appealUsed: false })).toBe(false);
  });
});

describe("проверка отчётов жюри", () => {
  it("admin проверяет всё", () => {
    expect(canReviewSubmission(actor({ role: "ADMIN" }), sub())).toBe(true);
  });
  it("жюри без назначений проверяет все категории и районы", () => {
    expect(canReviewSubmission(actor({ role: "JURY" }), sub())).toBe(true);
  });
  it("жюри не проверяет команду своей школы (конфликт интересов)", () => {
    expect(canReviewSubmission(actor({ role: "JURY", schoolId: "school-A" }), sub())).toBe(false);
    expect(canReviewSubmission(actor({ role: "JURY", schoolId: "school-B" }), sub())).toBe(true);
  });
  it("жюри ограничено назначенными категориями", () => {
    const j = actor({ role: "JURY", juryCategoryIds: ["sport"] });
    expect(canReviewSubmission(j, sub())).toBe(false);
    expect(canReviewSubmission(j, sub({ task: { categoryId: "sport" } }))).toBe(true);
  });
  it("жюри ограничено назначенными районами", () => {
    const j = actor({ role: "JURY", juryDistrictIds: ["d2"] });
    expect(canReviewSubmission(j, sub())).toBe(false);
    expect(canReviewSubmission(j, sub({ team: { schoolId: "x", districtId: "d2" } }))).toBe(true);
  });
  it("участники и гости не проверяют", () => {
    expect(canReviewSubmission(actor({ role: "CAPTAIN" }), sub())).toBe(false);
    expect(canReviewSubmission(null, sub())).toBe(false);
  });
});

describe("safeNextPath", () => {
  it("пропускает только внутренние пути", () => {
    expect(safeNextPath("/cabinet")).toBe("/cabinet");
    expect(safeNextPath("//evil.com")).toBeNull();
    expect(safeNextPath("https://evil.com")).toBeNull();
    expect(safeNextPath("/\\evil.com")).toBeNull();
    expect(safeNextPath("/api/auth/signout")).toBeNull();
    expect(safeNextPath(undefined)).toBeNull();
  });
});

describe("повторная проверка после апелляции", () => {
  it("первый проверяющий больше не решает судьбу отчёта, остальные решают", () => {
    const again = sub({ excludedReviewerId: "j1" });
    expect(canReviewSubmission(actor({ id: "j1", role: "JURY" }), again)).toBe(false);
    expect(canReviewSubmission(actor({ id: "j2", role: "JURY" }), again)).toBe(true);
    expect(canReviewSubmission(actor({ id: "j1", role: "ADMIN" }), again)).toBe(true);
  });
});
