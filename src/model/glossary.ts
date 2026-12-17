/**
 * The glossary (the main menu's): every enemy and every technique, with all
 * of its data laid out as label and value rows. Pure, so it's tested; read
 * generically from the data, so a new field shows up by itself. It may later
 * become where these are edited.
 */

/** One row: what it is (a path of words, "Hits 1 / windup") and its value. */
export type Fact = { label: string; value: string };

export type GlossaryEntry = {
  id: string;
  name: string;
  /** A line in plain words, if it has one. */
  description?: string;
  facts: Fact[];
};

export type GlossarySection = { title: string; entries: GlossaryEntry[] };

/** "cooldownMs" → "cooldown", "breakDamage" → "break damage". */
export const labelOf = (key: string): string =>
  key
    .replace(/Ms$/, '')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/-/g, ' ')
    .toLowerCase();

const seconds = (ms: number): string => `${Number((ms / 1000).toFixed(2))}s`;

/** A value as words: times in seconds, ranges as "a–b", ID lists through `names`. */
const valueOf = (key: string, value: unknown, names: (id: string) => string): string | null => {
  const timed = /Ms$/.test(key);
  if (typeof value === 'number') return timed ? seconds(value) : String(Number(value.toFixed(3)));
  if (typeof value === 'string') return names(value);
  if (typeof value === 'boolean') return value ? 'yes' : 'no';
  if (Array.isArray(value) && value.every((v) => typeof v === 'number')) {
    const nums = value as number[];
    const show = (n: number) => (timed ? seconds(n) : String(n));
    return nums.length === 2 ? `${show(nums[0])}–${show(nums[1])}` : nums.map(show).join(', ');
  }
  if (Array.isArray(value) && value.every((v) => typeof v === 'string')) return value.length ? (value as string[]).map(names).join(', ') : 'none';
  return null;
};

/**
 * Every leaf of a piece of data as facts, nested objects and lists of objects
 * as paths ("Rotation 1 / hits 1 / damage"). `skip` leaves out top-level keys
 * shown elsewhere (the name, the description).
 */
export const factsOf = (data: object, names: (id: string) => string = (id) => id, skip: readonly string[] = [], path = ''): Fact[] => {
  const out: Fact[] = [];
  for (const [key, value] of Object.entries(data)) {
    if (value === undefined || (path === '' && skip.includes(key))) continue;
    const label = path ? `${path} / ${labelOf(key)}` : labelOf(key);
    const simple = valueOf(key, value, names);
    if (simple !== null) {
      out.push({ label, value: simple });
    } else if (Array.isArray(value)) {
      value.forEach((item, i) => {
        const at = value.length > 1 ? `${label} ${i + 1}` : label;
        if (item && typeof item === 'object') out.push(...factsOf(item as object, names, [], at));
        else out.push({ label: at, value: String(item) });
      });
    } else if (value && typeof value === 'object') {
      out.push(...factsOf(value as object, names, [], label));
    }
  }
  return out;
};

type Named = { name: string; description?: string };

/** A table of data by ID as entries, each with its name, its description and the rest as facts. */
export const entriesOf = (table: Record<string, Named & object>, names?: (id: string) => string, extra: (id: string) => Fact[] = () => []): GlossaryEntry[] =>
  Object.entries(table).map(([id, def]) => ({
    id,
    name: def.name,
    description: def.description,
    facts: [...extra(id), ...factsOf(def, names, ['name', 'description'])],
  }));
