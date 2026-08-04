import { z } from "zod"

export const instinctSchema = z.object({
  name: z.string(),
  description: z.string().optional(),
  pattern: z.string(),
  severity: z.enum(["critical", "warning", "info"]).default("info"),
  action: z.enum(["block", "warn", "log"]).default("log"),
  category: z.string().optional(),
})

export type Instinct = z.infer<typeof instinctSchema>

export const instinctConfigSchema = z.object({
  instincts: z.array(instinctSchema).default([]),
  enabled: z.boolean().default(true),
})

export type InstinctConfig = z.infer<typeof instinctConfigSchema>
