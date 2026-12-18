import { z } from 'zod'

const schema = z.object({
  DATABASE_URL: z.string().default('postgresql://balcao:balcao@127.0.0.1:5432/balcao'),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  WEB_ORIGIN: z.string().url().default('http://localhost:5173'),
  UPLOAD_DIR: z.string().default('/tmp/balcao/uploads'),
  JWT_SECRET: z.string().default('dev-secret'),
  AI_MODE: z.enum(['fake', 'openai']).default('fake'),
  OPENAI_API_KEY: z.string().optional(),
  TRIAGE_INTERVAL_MS: z.coerce.number().positive().default(2000),
})

export const runtime = schema.parse(process.env)
