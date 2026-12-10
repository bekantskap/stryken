'use server'

import { timingSafeEqual } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { getDb } from '../src/db/client.ts'
import { draw, playedSystem } from '../src/db/schema.ts'
import { and, eq } from 'drizzle-orm'
import { loadDrawView, customSystem } from '../src/lib/draw-view.ts'
import { parseSigns } from '../src/lib/system.ts'

function keyMatches(given: string, key: string): boolean {
  const a = Buffer.from(given)
  const b = Buffer.from(key)
  return a.length === b.length && timingSafeEqual(a, b)
}

/**
 * Sparar ett inlämnat system. Sajten är publik, så skrivning kräver koden i
 * LOGG_NYCKEL. Saknas variabeln är loggning avstängd.
 */
export async function logPlay(_prev: string | null, form: FormData): Promise<string> {
  const key = process.env['LOGG_NYCKEL']
  if (!key) return 'Loggning är avstängd: LOGG_NYCKEL är inte satt på servern.'
  if (!keyMatches(String(form.get('nyckel') ?? ''), key)) return 'Fel kod.'

  const product = String(form.get('produkt') ?? '')
  const drawNumber = Number(form.get('draw'))
  const view = await loadDrawView(product, drawNumber)
  if (!view || view.drawNumber !== drawNumber) return 'Omgången hittades inte.'
  if (view.matches.length !== 13) return 'Omgången saknar odds för alla 13 matcher.'
  const val = String(form.get('val') ?? '')
  const signs = parseSigns(val, 13)
  if (!signs) return 'Ogiltigt tips.'
  const sys = customSystem(view, signs)

  const db = getDb()
  const [d] = await db
    .select({ id: draw.id })
    .from(draw)
    .where(and(eq(draw.product, product), eq(draw.drawNumber, drawNumber)))
  if (!d) return 'Omgången hittades inte.'
  await db.insert(playedSystem).values({ drawId: d.id, signs: val, rows: sys.rows, costOre: sys.costOre })

  revalidatePath('/spelat')
  return `Sparat: ${sys.rows} rader för ${(sys.costOre / 100).toLocaleString('sv-SE')} kr.`
}
