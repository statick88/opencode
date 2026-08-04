import { describe, expect, it } from "bun:test"
import * as Effect from "effect/Effect"
import { generatePlan } from "./plan"
import { createOrchestrator } from "./orchestrator"
import type { Instinct } from "../instinct/schema"

const mockInstincts: Instinct[] = [
  {
    name: "test-instinct",
    pattern: "bad-pattern",
    severity: "warning",
    action: "warn",
  },
]

describe("Orchestrator", () => {
  it("should initialize in idle state", () => {
    const orch = createOrchestrator({ instincts: mockInstincts, scope: "test" })
    expect(orch.getState().status).toBe("idle")
  })

  it("should plan before executing", async () => {
    const orch = createOrchestrator({ instincts: mockInstincts, scope: "test" })
    const plan = await orch.plan().pipe(Effect.runPromise)
    expect(plan.phases.length).toBe(3)
    expect(orch.getState().status).toBe("planning")
  })

  it("should execute after planning", async () => {
    const orch = createOrchestrator({ instincts: mockInstincts, scope: "test" })
    await orch.plan().pipe(Effect.runPromise)
    const result = await orch.execute("this has bad-pattern").pipe(Effect.runPromise)
    expect(result.matched).toBe(true)
  })
})

describe("generatePlan", () => {
  it("should generate plan with instincts", async () => {
    const plan = await generatePlan(mockInstincts, "test").pipe(Effect.runPromise)
    expect(plan.phases.length).toBe(3)
    expect(plan.estimatedLines).toBeGreaterThan(0)
  })

  it("should flag risks for empty instincts", async () => {
    const plan = await generatePlan([], "test").pipe(Effect.runPromise)
    expect(plan.risks).toContain("No instincts configured")
  })
})
