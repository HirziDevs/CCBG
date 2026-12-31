import { world } from "@minecraft/server";
import defaults from "./custom-generator";

export type Weighted = { identifier: string; chance: number };
export type BlockCommand = { block: string; command: string };
export type CustomGenerator = {
  dimension: string[];
  left_block: string[];
  right_block: string[];
  under_block: string[];
  commands: BlockCommand[];
  tags: string[];
  players: string[];
  particle: string | false;
  sound: string | false;
  events: { player: boolean; explosion: boolean; piston: boolean };
  tools: string[];
  mobs: Weighted[];
  blocks: Weighted[];
};
export type CustomConfig = { enable: boolean; generators: CustomGenerator[] };

const property = "ccbg:custom";
const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
// Fields may be omitted in custom-generator.ts, so fill them in.
const normalize = (g: any): CustomGenerator => ({
  dimension: [],
  left_block: [],
  right_block: [],
  under_block: [],
  commands: [],
  tags: [],
  players: [],
  particle: false,
  sound: false,
  tools: [],
  mobs: [],
  blocks: [],
  ...g,
  events: { player: true, explosion: true, piston: true, ...g?.events },
});
const fromDefaults = (): CustomConfig => ({
  enable: defaults.enable,
  generators: copy(defaults.generators as any[]).map(normalize),
});
const custom: CustomConfig = fromDefaults();
let loaded = false;

const strings = (v: unknown) =>
  Array.isArray(v) && v.every((x) => typeof x === "string");
const weighted = (v: unknown) =>
  Array.isArray(v) &&
  v.every(
    (x: any) =>
      typeof x?.identifier === "string" &&
      Number.isFinite(x.chance) &&
      x.chance > 0,
  ) &&
  Number.isFinite(v.reduce((total, x) => total + x.chance, 0));
function valid(g: CustomGenerator): boolean {
  return (
    [g.dimension, g.under_block, g.tags, g.players, g.tools].every(strings) &&
    [g.left_block, g.right_block].every((v) => strings(v) && v.length > 0) &&
    weighted(g.blocks) &&
    g.blocks.length > 0 &&
    weighted(g.mobs) &&
    Array.isArray(g.commands) &&
    g.commands.every(
      (c) => typeof c?.block === "string" && typeof c.command === "string",
    )
  );
}

export function loadCustom(): void {
  if (loaded) return;
  loaded = true;
  const raw = world.getDynamicProperty(property);
  if (typeof raw !== "string") return;
  try {
    const parsed = JSON.parse(raw);
    const generators: CustomGenerator[] = parsed.generators.map(normalize);
    if (typeof parsed.enable !== "boolean" || !generators.every(valid))
      throw new Error("invalid values");
    custom.enable = parsed.enable;
    custom.generators = generators;
  } catch (error) {
    console.warn(`[CCBG] Ignoring invalid saved custom generators: ${error}`);
  }
}

export function saveCustom(next: CustomConfig): string | undefined {
  if (!next.generators.every(valid)) {
    const invalidChances = next.generators.some(
      (g) => !weighted(g.blocks) || !weighted(g.mobs),
    );
    return invalidChances
      ? "Chances must be finite and positive, and their total must be finite."
      : "Invalid generator settings.";
  }
  const json = JSON.stringify(next);
  if (encodeURIComponent(json).replace(/%[0-9A-F]{2}/g, "x").length > 32767)
    return "Custom generators are too large to save (maximum 32,767 bytes).";
  try {
    world.setDynamicProperty(property, json);
  } catch (error) {
    return `Could not save settings: ${error}`;
  }
  Object.assign(custom, copy(next));
  return undefined;
}

export function resetCustom(): void {
  world.setDynamicProperty(property, undefined);
  Object.assign(custom, fromDefaults());
}

export default custom;
