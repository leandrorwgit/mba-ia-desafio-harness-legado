import { prisma } from './prisma'
import type { Prisma } from '@prisma/client'

const replyWithAuthor = { include: { author: { select: { id: true, name: true, role: true } } } } satisfies Prisma.ReplyDefaultArgs
type ReplyWithAuthor = Prisma.ReplyGetPayload<typeof replyWithAuthor>

export interface ReplyRepository {
  create(data: { ticketId: string; authorId: string; body: string }): Promise<ReplyWithAuthor>
}

class PrismaReplyRepository implements ReplyRepository {
  create(data: { ticketId: string; authorId: string; body: string }) {
    return prisma.reply.create({ data, ...replyWithAuthor })
  }
}

export const replyRepository = new PrismaReplyRepository()
