import { StatsRepository } from '../repositories/stats-repository'

function counts<T extends string>(keys: T[], rows: { key: string | null; count: number }[], nullKey?: string): Record<string, number> {
  const result: Record<string, number> = Object.fromEntries(keys.map((key) => [key, 0]))
  if (nullKey) result[nullKey] = 0
  rows.forEach(({ key, count }) => { result[key || nullKey || 'untriaged'] = count })
  return result
}

export class StatsService {
  constructor(private stats: StatsRepository) {}

  async getStats() {
    const [status, category, priority] = await Promise.all([
      this.stats.byStatus(), this.stats.byCategory(), this.stats.byPriority(),
    ])
    return {
      byStatus: counts(['open', 'in_progress', 'resolved'], status),
      byCategory: counts(['billing', 'technical', 'account', 'other'], category, 'untriaged'),
      byPriority: counts(['low', 'medium', 'high', 'urgent'], priority, 'untriaged'),
    }
  }
}
