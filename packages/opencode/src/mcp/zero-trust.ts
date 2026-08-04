import { Effect } from "effect"
import { type TrustDecision, evaluateTrust, checkTrust, type TrustPolicy } from "./trust"

export interface ToolCallRecord {
  readonly server: string
  readonly tool: string
  readonly timestamp: number
  readonly success: boolean
  readonly riskScore: number
}

export interface ZeroTrustConfig {
  readonly defaultPolicy: TrustPolicy
  readonly toolPolicies: Record<string, TrustPolicy>
  readonly serverPolicies: Record<string, TrustPolicy>
  readonly maxHistorySize: number
  readonly cooldownMs: number
}

const DEFAULT_CONFIG: ZeroTrustConfig = {
  defaultPolicy: { minLevel: "medium", requireAuth: false, timeout: 30_000 },
  toolPolicies: {},
  serverPolicies: {},
  maxHistorySize: 1000,
  cooldownMs: 60_000,
}

function classifyToolRisk(toolName: string): number {
  const dangerous = ["exec", "eval", "spawn", "shell", "run", "write", "delete", "remove", "unlink"]
  const moderate = ["read", "list", "query", "get", "fetch", "search"]

  const lower = toolName.toLowerCase()
  if (dangerous.some((d) => lower.includes(d))) return 80
  if (moderate.some((m) => lower.includes(m))) return 40
  return 20
}

export class ZeroTrustGateway {
  private history: ToolCallRecord[] = []
  private trustCache = new Map<string, TrustDecision>()
  private config: ZeroTrustConfig

  constructor(config: Partial<ZeroTrustConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config }
  }

  evaluateServer(
    serverName: string,
    opts: {
      authenticated?: boolean
      hasValidCert?: boolean
      isLocalhost?: boolean
      knownServer?: boolean
    } = {},
  ): TrustDecision {
    const failures = this.getFailureCount(serverName)
    const decision = evaluateTrust(serverName, { ...opts, previousFailures: failures })
    this.trustCache.set(serverName, decision)
    return decision
  }

  canCallTool(serverName: string, toolName: string): { allowed: boolean; reason: string; policy?: TrustPolicy } {
    const trust = this.trustCache.get(serverName)
    if (!trust) {
      return { allowed: false, reason: `No trust evaluation for server "${serverName}"` }
    }

    const policy = this.getPolicy(serverName, toolName)
    const allowed = checkTrust(trust, policy)

    if (!allowed) {
      return {
        allowed: false,
        reason: `Trust level "${trust.level}" (score ${trust.score}) below policy minimum "${policy.minLevel}" for ${serverName}:${toolName}`,
        policy,
      }
    }

    const cooldown = this.getCooldownViolation(serverName, toolName)
    if (cooldown) {
      return { allowed: false, reason: cooldown, policy }
    }

    return { allowed: true, reason: "Trust check passed", policy }
  }

  recordCall(record: ToolCallRecord): void {
    this.history.push(record)
    if (this.history.length > this.config.maxHistorySize) {
      this.history = this.history.slice(-this.config.maxHistorySize)
    }
  }

  getHistory(serverName?: string, toolName?: string): readonly ToolCallRecord[] {
    return this.history.filter(
      (r) =>
        (serverName === undefined || r.server === serverName) && (toolName === undefined || r.tool === toolName),
    )
  }

  getRiskScore(serverName: string, toolName: string): number {
    const toolRisk = classifyToolRisk(toolName)
    const recentCalls = this.getHistory(serverName, toolName).slice(-10)
    const failureRate =
      recentCalls.length > 0 ? recentCalls.filter((r) => !r.success).length / recentCalls.length : 0

    const volumePenalty = Math.min(recentCalls.length * 2, 20)

    return Math.min(100, toolRisk + failureRate * 30 + volumePenalty)
  }

  private getPolicy(serverName: string, toolName: string): TrustPolicy {
    const toolKey = `${serverName}:${toolName}`
    if (this.config.toolPolicies[toolKey]) return this.config.toolPolicies[toolKey]
    if (this.config.toolPolicies[toolName]) return this.config.toolPolicies[toolName]
    if (this.config.serverPolicies[serverName]) return this.config.serverPolicies[serverName]
    return this.config.defaultPolicy
  }

  private getFailureCount(serverName: string): number {
    return this.history.filter((r) => r.server === serverName && !r.success).length
  }

  private getCooldownViolation(serverName: string, toolName: string): string | undefined {
    const recent = this.getHistory(serverName, toolName)
    if (recent.length === 0) return undefined
    const last = recent[recent.length - 1]
    const elapsed = Date.now() - last.timestamp
    if (elapsed < this.config.cooldownMs) {
      const remaining = Math.ceil((this.config.cooldownMs - elapsed) / 1000)
      return `Cooldown active: ${remaining}s remaining for ${serverName}:${toolName}`
    }
    return undefined
  }
}
