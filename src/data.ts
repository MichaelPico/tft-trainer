import itemsJson from '../data/items.json'

export type Stats = Record<string, number>

export interface Item {
  apiName: string
  name: string
  type: string
  description: string
  composition: string[]
  stats: Stats | null
}

export const items = (itemsJson as unknown as { items: Item[] }).items
export const itemByApi = new Map(items.map((i) => [i.apiName, i]))

export const icon = (kind: 'items' | 'champions' | 'traits', apiName: string) =>
  `${import.meta.env.BASE_URL}${kind}/${apiName}.webp`

const byName = (a: Item, b: Item) => a.name.localeCompare(b.name)
const ofType = (...types: string[]) =>
  items.filter((i) => types.includes(i.type)).sort(byName)

// Radiants and consumables ("others") are excluded everywhere.
// Artifacts ("ornns") only appear in the description quiz.
export const components = ofType('components')
const craftables = ofType('craftables')
const withRecipe = (list: Item[]) => list.filter((i) => i.composition.length === 2)

export const statsPool = craftables.filter((i) => i.stats && Object.keys(i.stats).length)

/** Quiz modes: label -> item pool. The first entry is the default. */
export type Modes = Record<string, Item[]>

export const DESCRIPTION_MODES: Modes = {
  Normal: craftables,
  Artifacts: ofType('ornns'),
  Both: ofType('craftables', 'ornns'),
}

export const RECIPE_MODES: Modes = {
  Normal: withRecipe(craftables),
  Emblems: withRecipe(ofType('emblems')),
  Both: withRecipe(ofType('craftables', 'emblems')),
}

export const STAT_LABELS: Record<string, string> = {
  ad: 'Attack Damage',
  ap: 'Ability Power',
  hp: 'Health',
  ar: 'Armor',
  mr: 'Magic Resist',
  as: 'Attack Speed',
  crit: 'Crit Chance',
  mana: 'Mana',
  manaRegen: 'Mana Regen',
  ov: 'Omnivamp',
  dr: 'Damage Reduction',
}

const statsKey = (s: Stats | null) =>
  JSON.stringify(Object.entries(s ?? {}).sort(([a], [b]) => a.localeCompare(b)))
export const sameStats = (a: Item, b: Item) => statsKey(a.stats) === statsKey(b.stats)

const recipeKey = (c: string[]) => [...c].sort().join()
export const sameRecipe = (a: string[], b: string[]) => recipeKey(a) === recipeKey(b)

const byRecipe = new Map(
  withRecipe(ofType('craftables', 'emblems')).map((i) => [recipeKey(i.composition), i]),
)
/** The item two components build, if any. */
export const itemForRecipe = (c: string[]) => byRecipe.get(recipeKey(c)) ?? null

/** Strips the game's markup tags (<stat>, <TFTCurveTable/>, ...) from descriptions. */
export const cleanText = (s: string) => s.replace(/<[^>]*>/g, '').trim()
