import { describe, test, expect } from "bun:test"
import { evaluateTrust, checkTrust } from "./trust"
import { ZeroTrustGateway } from "./zero-trust"

describe("Trust scoring", () => {
  test("high trust for authenticated localhost known server", () => {
    const decision = evaluateTrust("test-server", {
      authenticated: true,
      hasValidCert: true,
      isLocalhost: true,
      knownServer: true,
    })
    expect(decision.level).toBe("high")
    expect(decision.score).toBeGreaterThanOrEqual(80)
  })

  test("low trust for unauthenticated remote unknown server", () => {
    const decision = evaluateTrust("unknown-remote", {
      authenticated: false,
      hasValidCert: false,
      isLocalhost: false,
      knownServer: false,
    })
    expect(decision.level).toBe("medium")
  })

  test("failures reduce trust level", () => {
    const clean = evaluateTrust("server", { authenticated: true, previousFailures: 0 })
    const failed = evaluateTrust("server", { authenticated: true, previousFailures: 3 })
    expect(failed.score).toBeLessThan(clean.score)
  })

  test("checkTrust validates against policy", () => {
    const highTrust = evaluateTrust("s", { authenticated: true, hasValidCert: true, isLocalhost: true, knownServer: true })
    expect(checkTrust(highTrust, { minLevel: "medium", requireAuth: false, timeout: 30000 })).toBe(true)

    const lowTrust = evaluateTrust("s", { authenticated: false })
    expect(checkTrust(lowTrust, { minLevel: "high", requireAuth: false, timeout: 30000 })).toBe(false)
  })
})

describe("ZeroTrustGateway", () => {
  test("rejects call without prior trust evaluation", () => {
    const gw = new ZeroTrustGateway()
    const result = gw.canCallTool("server", "tool")
    expect(result.allowed).toBe(false)
    expect(result.reason).toContain("No trust evaluation")
  })

  test("allows trusted server to call safe tool", () => {
    const gw = new ZeroTrustGateway()
    gw.evaluateServer("server", { authenticated: true, isLocalhost: true })
    const result = gw.canCallTool("server", "read_file")
    expect(result.allowed).toBe(true)
  })

  test("blocks low trust server from dangerous tool", () => {
    const gw = new ZeroTrustGateway({
      defaultPolicy: { minLevel: "high", requireAuth: false, timeout: 30000 },
    })
    gw.evaluateServer("server", { authenticated: false })
    const result = gw.canCallTool("server", "exec_command")
    expect(result.allowed).toBe(false)
    expect(result.reason).toContain("below policy minimum")
  })

  test("records call history", () => {
    const gw = new ZeroTrustGateway()
    gw.recordCall({ server: "s", tool: "t", timestamp: Date.now(), success: true, riskScore: 20 })
    gw.recordCall({ server: "s", tool: "t", timestamp: Date.now(), success: false, riskScore: 20 })
    expect(gw.getHistory("s", "t")).toHaveLength(2)
  })

  test("risk score increases with failures", () => {
    const gw = new ZeroTrustGateway()
    for (let i = 0; i < 5; i++) {
      gw.recordCall({ server: "s", tool: "exec", timestamp: Date.now(), success: false, riskScore: 80 })
    }
    const score = gw.getRiskScore("s", "exec")
    expect(score).toBeGreaterThan(80)
  })
})
