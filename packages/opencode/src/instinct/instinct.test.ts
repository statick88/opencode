import { describe, expect, it } from "bun:test"
import { evaluateReflex } from "./reflex"
import type { Instinct } from "./schema"

const testInstincts: Instinct[] = [
  {
    name: "no-hardcoded-secrets",
    pattern: "(password|secret|api_key)\\s*=\\s*[\"'][^\"']+[\"']",
    severity: "critical",
    action: "block",
    category: "security",
  },
  {
    name: "no-todo-fixme",
    pattern: "(TODO|FIXME|HACK|XXX)",
    severity: "warning",
    action: "warn",
    category: "code-quality",
  },
  {
    name: "no-console-log",
    pattern: "console\\.log\\(",
    severity: "info",
    action: "log",
    category: "debug",
  },
]

describe("evaluateReflex", () => {
  it("should match hardcoded secrets", () => {
    const result = evaluateReflex('const password = "abc123"', testInstincts)
    expect(result.matched).toBe(true)
    expect(result.instinct?.name).toBe("no-hardcoded-secrets")
    expect(result.matches.length).toBe(1)
  })

  it("should match TODO comments", () => {
    const result = evaluateReflex("// TODO: fix this", testInstincts)
    expect(result.matched).toBe(true)
    expect(result.instinct?.name).toBe("no-todo-fixme")
  })

  it("should match console.log", () => {
    const result = evaluateReflex('console.log("debug")', testInstincts)
    expect(result.matched).toBe(true)
    expect(result.instinct?.name).toBe("no-console-log")
  })

  it("should not match clean code", () => {
    const result = evaluateReflex("const x = 42", testInstincts)
    expect(result.matched).toBe(false)
    expect(result.instinct).toBeUndefined()
    expect(result.matches.length).toBe(0)
  })

  it("should match multiple patterns", () => {
    const result = evaluateReflex(
      'const api_key = "test"\n// TODO: remove',
      testInstincts
    )
    expect(result.matched).toBe(true)
    expect(result.matches.length).toBe(2)
  })
})
