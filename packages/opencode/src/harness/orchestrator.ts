import * as Effect from "effect/Effect"
import type { Instinct } from "../instinct/schema"
import { evaluateReflex } from "../instinct/reflex"
import { generatePlan, type HarnessPlan } from "./plan"

export type OrchestratorState =
  | { status: "idle" }
  | { status: "planning"; plan: HarnessPlan }
  | { status: "executing"; plan: HarnessPlan; currentPhase: number }
  | { status: "complete"; plan: HarnessPlan }
  | { status: "error"; error: string }

export interface OrchestratorContext {
  instincts: Instinct[]
  scope: string
}

export function createOrchestrator(context: OrchestratorContext) {
  let state: OrchestratorState = { status: "idle" }

  return {
    getState: () => state,

    plan: () =>
      Effect.gen(function* () {
        const plan = yield* generatePlan(context.instincts, context.scope)
        state = { status: "planning", plan }
        return plan
      }),

    execute: (content: string) =>
      Effect.gen(function* () {
        if (state.status !== "planning") {
          return yield* Effect.fail(new Error("Must plan before executing"))
        }

        const result = evaluateReflex(content, context.instincts)
        state = { status: "executing", plan: state.plan, currentPhase: 0 }

        return result
      }),

    complete: () =>
      Effect.gen(function* () {
        if (state.status !== "executing") {
          return yield* Effect.fail(new Error("Must be executing to complete"))
        }
        state = { status: "complete", plan: state.plan }
      }),
  }
}
