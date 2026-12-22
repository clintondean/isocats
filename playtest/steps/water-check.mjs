// Both water checks in one page load: the bank-probe numbers, then the water-banks close-ups.
import probe from './bank-probe.mjs'
import banks from './water-banks.mjs'
export default async (ctx) => { await probe(ctx); await banks(ctx) }
