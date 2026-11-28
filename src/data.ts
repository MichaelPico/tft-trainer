import itemsJson from '../data/items.json'
import championsJson from '../data/champions.json'
import traitsJson from '../data/traits.json'

export type Stats = Record<string, number>
export type Kind = 'items' | 'champions' | 'traits'

interface Base {
  kind: Kind
  apiName: string
  name: string
}
export interface Item extends Base {
  kind: 'items'
  type: string
  description: string
  composition: string[]
  stats: Stats | null
}
export interface Champion extends Base {
  kind: 'champions'
  cost: number
  role: string
  abilityName: string
  ability: string
  traits: string[] // trait ids
}
export interface Trait extends Base {
  kind: 'traits'
  id: string
  type: string // origin | class | unique
  description: string
  effects: string[]
}
export type Entity = Item | Champion | Trait

const load = <T extends Entity>(list: unknown, kind: T['kind']) =>
  (list as T[]).map((e) => ({ ...e, kind }) as T).sort((a, b) => a.name.localeCompare(b.name))

export const items = load<Item>(itemsJson.items, 'items')
export const itemByApi = new Map(items.map((i) => [i.apiName, i]))

// Entries with no traits (instruments, Flex units) aren't real champions.
export const champions = load<Champion>(championsJson.champions, 'champions').filter((c) => c.traits.length)
const traitById = new Map(load<Trait>(traitsJson.traits, 'traits').map((t) => [t.id, t]))
export const traitsOf = (c: Champion) => c.traits.map((id) => traitById.get(id)!)
export const championsWith = (t: Trait) => champions.filter((c) => c.traits.includes(t.id))
export const traits = [...traitById.values()].filter((t) => championsWith(t).length)

export const icon = (e: Entity) => `${import.meta.env.BASE_URL}${e.kind}/${e.apiName}.webp`

const ofType = (...types: string[]) => items.filter((i) => types.includes(i.type))

// Radiants and consumables ("others") are excluded everywhere.
// Artifacts ("ornns") only appear in the description quiz.
export const components = ofType('components')
const craftables = ofType('craftables')
const withRecipe = (list: Item[]) => list.filter((i) => i.composition.length === 2)

/** Quiz modes: label -> pool. The first entry is the default. */
export type Modes = Record<string, Entity[]>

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
export const STATS_MODES: Modes = {
  All: craftables.filter((i) => i.stats && Object.keys(i.stats).length),
}

export const COSTS = [...new Set(champions.map((c) => c.cost))].sort((a, b) => a - b)
export const CHAMPION_MODES: Modes = {
  All: champions,
  ...Object.fromEntries(COSTS.map((c) => [`${c}-cost`, champions.filter((ch) => ch.cost === c)])),
}
export const TRAIT_MODES: Modes = {
  All: traits,
  Origins: traits.filter((t) => t.type === 'origin'),
  Classes: traits.filter((t) => t.type === 'class'),
  Unique: traits.filter((t) => t.type === 'unique'),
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

export const sameSet = (a: string[], b: string[]) => [...a].sort().join() === [...b].sort().join()

const byRecipe = new Map(
  withRecipe(ofType('craftables', 'emblems')).map((i) => [[...i.composition].sort().join(), i]),
)
/** The item two components build, if any. */
export const itemForRecipe = (c: string[]) => byRecipe.get([...c].sort().join()) ?? null

/** Strips the game's markup tags (<stat>, <TFTCurveTable/>, ...). */
export const cleanText = (s: string | null) => (s ?? '').replace(/<[^>]*>/g, '').trim()

/** Replaces a name (and its plural) in a text, so the clue doesn't give the answer away. */
export const maskName = (text: string, name: string) =>
  text.replace(new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}s?\\b`, 'gi'), '___')
