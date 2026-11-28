import itemsJson from '../data/app/items.json'
import championsJson from '../data/app/champions.json'
import traitsJson from '../data/app/traits.json'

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
  unlocks: string[] // conditions to unlock this champion (empty = always in the shop)
}
export interface Trait extends Base {
  kind: 'traits'
  id: string
  type: string // origin | class | unique
  description: string
  effects: string[]
  breakpoints: number[]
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

/** Origins and classes: the traits shared between champions (unique ones excluded). */
export const sharedTraitsOf = (c: Champion) => traitsOf(c).filter((t) => t.type !== 'unique')
/** "Flex" champions have 3+ shared traits: great for splashing traits while transitioning. */
export const isFlex = (c: Champion) => sharedTraitsOf(c).length >= 3

/** How many breakpoints `count` units reach (0 = inactive). Placeholder 0 breakpoints are ignored. */
export const traitTier = (t: Trait, count: number) => t.breakpoints.filter((b) => b > 0 && count >= b).length
/** Like traitTier, but only counting breakpoints that need 2+ units (a real synergy). */
export const synergyTier = (t: Trait, count: number) => t.breakpoints.filter((b) => b >= 2 && count >= b).length

/** Shared traits a group of champions has, with their counts and reached tier. */
export function teamTraits(team: Champion[]) {
  const counts = new Map<Trait, number>()
  for (const c of team) for (const t of sharedTraitsOf(c)) counts.set(t, (counts.get(t) ?? 0) + 1)
  return [...counts]
    .map(([trait, count]) => ({ trait, count, tier: traitTier(trait, count) }))
    .sort((a, b) => b.tier - a.tier || b.count - a.count || a.trait.name.localeCompare(b.trait.name))
}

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
  Flex: champions.filter(isFlex),
}
const unlockables = champions.filter((c) => c.unlocks.length)
export const UNLOCK_MODES: Modes = {
  All: unlockables,
  ...Object.fromEntries(
    COSTS.map((c) => [`${c}-cost`, unlockables.filter((ch) => ch.cost === c)]).filter(([, list]) => list.length),
  ),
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
