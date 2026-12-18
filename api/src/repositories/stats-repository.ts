import { prisma } from './prisma'

export type CountBy<T extends string> = { key: T | null; count: number }

export interface StatsRepository {
  byStatus(): Promise<CountBy<string>[]>
  byCategory(): Promise<CountBy<string>[]>
  byPriority(): Promise<CountBy<string>[]>
}

class PrismaStatsRepository implements StatsRepository {
  async byStatus() {
    const rows = await prisma.ticket.groupBy({ by: ['status'], _count: { _all: true } })
    return rows.map((row) => ({ key: row.status, count: row._count._all }))
  }

  async byCategory() {
    const rows = await prisma.ticket.groupBy({ by: ['category'], _count: { _all: true } })
    return rows.map((row) => ({ key: row.category, count: row._count._all }))
  }

  async byPriority() {
    const rows = await prisma.ticket.groupBy({ by: ['priority'], _count: { _all: true } })
    return rows.map((row) => ({ key: row.priority, count: row._count._all }))
  }
}

export const statsRepository = new PrismaStatsRepository()
