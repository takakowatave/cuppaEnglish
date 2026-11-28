import data from '@/data/phrases.json'
import type { Phrase } from '@/types/Phrase'

export const PHRASES: Phrase[] = (data as Phrase[]).slice().sort((a, b) => a.volume - b.volume || a.position - b.position)

const byId = new Map(PHRASES.map((p) => [p.id, p]))

export function getPhrase(id: string): Phrase | null {
  return byId.get(id) ?? null
}
