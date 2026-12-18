import express from 'express'
import cors from 'cors'
import type { Router } from 'express'
import { errorHandler, notFoundHandler } from './errors'

export function createApp(routes: { health: Router; auth: Router; tickets: Router; attachments: Router; stats: Router }, webOrigin: string) {
  const app = express()

  app.use(cors({ origin: webOrigin }))
  app.use(express.json())

  app.use('/api/health', routes.health)
  app.use('/api/auth', routes.auth)
  app.use('/api/tickets', routes.tickets)
  app.use('/api/attachments', routes.attachments)
  app.use('/api/stats', routes.stats)

  app.use(notFoundHandler)
  app.use(errorHandler)
  return app
}
