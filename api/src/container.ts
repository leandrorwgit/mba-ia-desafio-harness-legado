import { createApp } from './http/app'
import { createHealthRouter } from './http/routes/health'
import { createAuthRouter } from './http/routes/auth'
import { createTicketRouter } from './http/routes/tickets'
import { createAttachmentRouter } from './http/routes/attachments'
import { createStatsRouter } from './http/routes/stats'
import { prisma } from './repositories/prisma'
import { ticketRepository } from './repositories/ticket-repository'
import { replyRepository } from './repositories/reply-repository'
import { attachmentRepository } from './repositories/attachment-repository'
import { userRepository } from './repositories/user-repository'
import { statsRepository } from './repositories/stats-repository'
import { TicketService } from './services/ticket-service'
import { AuthService } from './services/auth-service'
import { AttachmentService } from './services/attachment-service'
import { StatsService } from './services/stats-service'
import { runtime } from './config/runtime'

const tickets = new TicketService(ticketRepository, replyRepository, userRepository)
const attachments = new AttachmentService(attachmentRepository, tickets)
const auth = new AuthService(userRepository)
const stats = new StatsService(statsRepository)

export const app = createApp({
  health: createHealthRouter(async () => { await prisma.$queryRaw`SELECT 1` }),
  auth: createAuthRouter(auth),
  tickets: createTicketRouter(tickets, attachments),
  attachments: createAttachmentRouter(attachments),
  stats: createStatsRouter(stats),
}, runtime.WEB_ORIGIN)
