import { describe, it, expect, beforeAll } from "vitest";
import { createHmac } from "node:crypto";
import { gradeSession, guardrailFlags, matchesMovement, kgToLbs } from "@/lib/grader";
import { demoTemplates, demoWorkouts } from "@/lib/demo";
import { defaultProfile } from "@/lib/types";
import { draftProposal, proposalToRoutine } from "@/lib/proposal";
import { verifyHevySignature, markSeen } from "@/lib/webhook";
import { makeState, stateMatches, encryptSession, decryptSession } from "@/lib/session";

const map = new Map(demoTemplates.map(t => [t.id, t]));
beforeAll(() => { process.env.SESSION_SECRET = "test-secret-at-least-16-chars"; });

describe("grader", () => {
  it("converts kg to lbs and excludes warmups from volume", () => {
    const g = gradeSession(demoWorkouts[0], map, demoWorkouts);
    // bench 64*10+64*10+64*9=1856, row 64*35=2240, ohp 40*20=800, curl 30*24=720 => 5616
    expect(g.totalVolumeLbs).toBe(5616);
    expect(kgToLbs(100)).toBeCloseTo(220.46, 1);
  });
  it("stamps RPE creep and muscle split summing to 100", () => {
    const g = gradeSession(demoWorkouts[0], map, demoWorkouts);
    expect(g.lines.find(l => l.key === "rpe-creep")!.value).toContain("+1.5");
    const split = g.lines.find(l => l.key === "muscle-split")!.value;
    const pcts = [...split.matchAll(/(\d+)%/g)].map(m => Number(m[1]));
    expect(pcts.reduce((a, b) => a + b, 0)).toBe(100);
    expect(g.lines.every(l => l.evidence !== undefined)).toBe(true);
  });
});
describe("guardrails", () => {
  it("flags modify-list movement and over-max RPE, never says medically safe", () => {
    const flags = guardrailFlags(demoWorkouts[0], defaultProfile);
    expect(flags.some(f => f.level === "CAUTION" && f.rule === "Modify list")).toBe(true);
    expect(flags.some(f => f.rule.startsWith("Max RPE"))).toBe(true);
    expect(JSON.stringify(flags).toLowerCase()).not.toContain("medically safe\"");
  });
  it("matches Seated Overhead Press against 'overhead press'", () => {
    expect(matchesMovement("Seated Overhead Press (Dumbbell)", ["overhead press"])).toBe("overhead press");
  });
  it("STOP on failure set when no-failure rule on", () => {
    const w = structuredClone(demoWorkouts[0]); w.exercises[0].sets[1].type = "failure";
    expect(guardrailFlags(w, defaultProfile).some(f => f.level === "STOP")).toBe(true);
  });
});
describe("proposal", () => {
  it("drafts with rest floor and routine shape without rpe", () => {
    const p = draftProposal(demoWorkouts[0], defaultProfile);
    expect(p.exercises.every(e => e.rest_seconds >= 90)).toBe(true);
    const routine: any = proposalToRoutine(p);
    expect(routine.exercises[0].sets[0].rep_range).toBeTruthy();
    expect(JSON.stringify(routine)).not.toContain('"rpe"');
  });
});
describe("oauth state + session crypto", () => {
  it("state matches only exact value", () => {
    const s = makeState(); expect(stateMatches(s, s)).toBe(true); expect(stateMatches(s, s + "x")).toBe(false); expect(stateMatches(undefined, s)).toBe(false);
  });
  it("encrypts and decrypts session, rejects tampering", () => {
    const raw = encryptSession({ profile: defaultProfile, username: "billy" });
    expect(raw).not.toContain("billy");
    expect(decryptSession(raw)?.username).toBe("billy");
    expect(decryptSession(raw.slice(0, -2) + "xx")).toBeNull();
  });
});
describe("webhook", () => {
  it("verifies HMAC signature and dedupes", () => {
    const body = JSON.stringify({ type: "workout.created", workoutId: "w1", userId: "u1" });
    const sig = "sha256=" + createHmac("sha256", "secret").update(body).digest("hex");
    expect(verifyHevySignature(body, sig, "secret")).toBe(true);
    expect(verifyHevySignature(body, sig, "wrong")).toBe(false);
    expect(markSeen("k1")).toBe(true); expect(markSeen("k1")).toBe(false);
  });
});

describe("walks / cardio", () => {
  const walk = demoWorkouts.find(w => w.title === "Walking Silvia")!;
  it("grades a walk on time/distance/pace, never as 0-lb lifting", () => {
    const g = gradeSession(walk, map, demoWorkouts);
    expect(g.kind).toBe("cardio");
    expect(g.distanceMiles).toBeCloseTo(1.19, 2);
    expect(g.lines.map(l => l.key)).toEqual(expect.arrayContaining(["duration", "distance", "pace", "consistency"]));
    expect(g.lines.some(l => ["volume", "density", "muscle-split", "idle-tail"].includes(l.key))).toBe(false);
    expect(g.lines.find(l => l.key === "consistency")!.value).toContain("cardio / 28 days");
    expect(g.lines.find(l => l.key === "consistency")!.note).toContain("lifting");
  });
  it("keeps lifting consistency free of walks", () => {
    const g = gradeSession(demoWorkouts[0], map, demoWorkouts);
    expect(g.kind).toBe("lifting");
    // 4 lifting demo sessions in 28 days; the 2 walks count only as cardio.
    expect(g.lines.find(l => l.key === "consistency")!.value).toBe("4 lifting / 28 days");
    expect(g.lines.find(l => l.key === "consistency")!.note).toContain("2 cardio");
  });
  it("proposal drafts exclude cardio exercises from a mixed session", () => {
    const mixed = structuredClone(demoWorkouts[0]);
    mixed.exercises.push(structuredClone(walk.exercises[0]));
    expect(gradeSession(mixed, map, demoWorkouts).kind).toBe("mixed");
    const p = draftProposal(mixed, defaultProfile);
    expect(p.exercises.some(e => e.title === "Walking")).toBe(false);
  });
});
