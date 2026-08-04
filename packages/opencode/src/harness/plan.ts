import * as Effect from "effect/Effect"
import { pipe } from "effect/Function"
import type { Instinct } from "../instinct/schema"

export interface HarnessPlan {
  phases: PlanPhase[]
  estimatedLines: number
  risks: string[]
}

export interface PlanPhase {
  name: string
  tasks: string[]
  estimatedLines: number
}

export function generatePlan(
  instincts: Instinct[],
  scope: string
): Effect.Effect<HarnessPlan, never> {
  return Effect.gen(function* () {
    const phases: PlanPhase[] = [
      {
        name: "instincts",
        tasks: ["Evaluate instincts", "Apply reflexes"],
        estimatedLines: 50,
      },
      {
        name: "orchestrator",
        tasks: ["Build plan", "Track progress"],
        estimatedLines: 100,
      },
      {
        name: "zero-trust-mcp",
        tasks: ["Wrap MCP client", "Enforce policies"],
        estimatedLines: 150,
      },
    ]

    const risks: string[] = []
    if (instincts.length === 0) {
      risks.push("No instincts configured")
    }

    return {
      phases,
      estimatedLines: phases.reduce((acc, p) => acc + p.estimatedLines, 0),
      risks,
    }
  })
}
