import { Schema } from "effect"

export const TrustLevel = Schema.Literals(["high", "medium", "low", "untrusted"])
export type TrustLevel = typeof TrustLevel.Type

export const TrustDecision = Schema.Struct({
  level: TrustLevel,
  score: Schema.Number,
  reason: Schema.String,
  server: Schema.String,
})
export type TrustDecision = typeof TrustDecision.Type

export interface TrustPolicy {
  readonly minLevel: TrustLevel
  readonly requireAuth: boolean
  readonly timeout: number
}

const TRUST_SCORES: Record<TrustLevel, number> = {
  high: 100,
  medium: 70,
  low: 40,
  untrusted: 0,
}

function levelScore(level: TrustLevel): number {
  return TRUST_SCORES[level]
}

function scoreLevel(score: number): TrustLevel {
  if (score >= 80) return "high"
  if (score >= 50) return "medium"
  if (score >= 20) return "low"
  return "untrusted"
}

export function evaluateTrust(
  serverName: string,
  opts: {
    authenticated?: boolean
    hasValidCert?: boolean
    isLocalhost?: boolean
    knownServer?: boolean
    previousFailures?: number
  },
): TrustDecision {
  let score = 50

  if (opts.authenticated) score += 25
  if (opts.hasValidCert) score += 15
  if (opts.isLocalhost) score += 10
  if (opts.knownServer) score += 10

  const failures = opts.previousFailures ?? 0
  score -= failures * 15

  score = Math.max(0, Math.min(100, score))
  const level = scoreLevel(score)

  return {
    level,
    score,
    reason: describeTrust(score, opts),
    server: serverName,
  }
}

function describeTrust(
  score: number,
  opts: {
    authenticated?: boolean
    hasValidCert?: boolean
    isLocalhost?: boolean
    knownServer?: boolean
    previousFailures?: number
  },
): string {
  const reasons: string[] = []
  if (opts.authenticated) reasons.push("authenticated")
  if (opts.hasValidCert) reasons.push("valid certificate")
  if (opts.isLocalhost) reasons.push("local server")
  if (opts.knownServer) reasons.push("known server")
  if ((opts.previousFailures ?? 0) > 0) reasons.push(`${opts.previousFailures} previous failures`)

  if (score >= 80) return `High trust: ${reasons.join(", ")}`
  if (score >= 50) return `Medium trust: ${reasons.join(", ")}`
  if (score >= 20) return `Low trust: ${reasons.join(", ")}`
  return `Untrusted: ${reasons.join(", ")}`
}

export function checkTrust(decision: TrustDecision, policy: TrustPolicy): boolean {
  const decisionScore = levelScore(decision.level)
  const policyMinScore = levelScore(policy.minLevel)
  return decisionScore >= policyMinScore
}
