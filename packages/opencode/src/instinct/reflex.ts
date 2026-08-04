import type { Instinct } from "./schema"

export interface ReflexResult {
  matched: boolean
  instinct?: Instinct
  matches: string[]
}

export function evaluateReflex(content: string, instincts: Instinct[]): ReflexResult {
  const matches: string[] = []
  let matchedInstinct: Instinct | undefined

  for (const instinct of instincts) {
    const regex = new RegExp(instinct.pattern, "gi")
    const found = content.match(regex)
    if (found) {
      matches.push(...found)
      if (!matchedInstinct) {
        matchedInstinct = instinct
      }
    }
  }

  return {
    matched: matches.length > 0,
    instinct: matchedInstinct,
    matches,
  }
}
