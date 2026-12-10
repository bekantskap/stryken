import { getDb } from '../db/client.ts'
import { draw, event, result, payoutTier, playedSystem } from '../db/schema.ts'
import { eq, desc, asc } from 'drizzle-orm'
import { parseSigns, rowsByCorrect, type Sign } from './system.ts'
import { TIERS, type Tier } from './payout.ts'

export type PlayedView = {
  id: number
  product: string
  drawNumber: number
  closeAt: Date
  rows: number
  costOre: number
  /** null tills omgången är avgjord och utdelningen publicerad. */
  outcome: {
    /** Bästa radens antal rätt. */
    best: number
    /** Antal rader med 13, 12, 11 och 10 rätt. */
    rowsPerTier: Record<Tier, number>
    wonOre: number
  } | null
}

/** Alla sparade system, nyast först, med utfall där det finns. */
export async function loadPlayed(): Promise<PlayedView[]> {
  const db = getDb()
  const played = await db
    .select({
      id: playedSystem.id,
      drawId: playedSystem.drawId,
      signs: playedSystem.signs,
      rows: playedSystem.rows,
      costOre: playedSystem.costOre,
      product: draw.product,
      drawNumber: draw.drawNumber,
      closeAt: draw.closeAt,
    })
    .from(playedSystem)
    .innerJoin(draw, eq(draw.id, playedSystem.drawId))
    .orderBy(desc(draw.closeAt), desc(playedSystem.id))

  // ponytail: två frågor per omgång, räcker för en persons spel. Batcha om det blir hundratals.
  const outcomes = new Map<number, { results: Sign[]; amounts: Map<number, number> }>()
  for (const drawId of new Set(played.map((p) => p.drawId))) {
    const results = await db
      .select({ outcome: result.outcome })
      .from(result)
      .innerJoin(event, eq(event.id, result.eventId))
      .where(eq(result.drawId, drawId))
      .orderBy(asc(event.eventNumber))
    const tiers = await db
      .select({ tier: payoutTier.tier, amountOre: payoutTier.amountOre })
      .from(payoutTier)
      .where(eq(payoutTier.drawId, drawId))
    if (tiers.length === 0) continue
    outcomes.set(drawId, {
      results: results.map((r) => r.outcome as Sign),
      amounts: new Map(tiers.map((t) => [t.tier, Number(t.amountOre)])),
    })
  }

  return played.map((p) => {
    const o = outcomes.get(p.drawId)
    const signs = o ? parseSigns(p.signs, o.results.length) : null
    if (!o || !signs) return { ...p, outcome: null }
    const counts = rowsByCorrect(signs, o.results)
    const rowsPerTier = Object.fromEntries(TIERS.map((t) => [t, counts[t] ?? 0])) as Record<Tier, number>
    return {
      ...p,
      outcome: {
        best: counts.findLastIndex((c) => c > 0),
        rowsPerTier,
        wonOre: TIERS.reduce((sum, t) => sum + rowsPerTier[t] * (o.amounts.get(t) ?? 0), 0),
      },
    }
  })
}
