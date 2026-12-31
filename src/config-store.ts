import { world } from "@minecraft/server";
import defaults from "./config";

export type Config = typeof defaults & { tags: string[] };
export type ConfigSection = "general" | "events" | "effects" | "access" | "tools" | "cobblestoneBlocks" | "basaltBlocks" | "dimensions" | "mobs" | "commands";
export const sections: Record<ConfigSection, (keyof Config)[]> = {
  general: [
    "cobblestone",
    "basalt",
    "delay",
    "disableGeneratorTag",
    "teleportItemAndXP",
  ],
  events: ["player", "explosion", "piston"],
  effects: [
    "enableParticle",
    "particle",
    "enableSound",
    "sound",
    "noPermissionSound",
  ],
  access: ["tags", "players"],
  tools: ["tools"],
  cobblestoneBlocks: ["cobblestoneGeneratorblocks"],
  basaltBlocks: ["basaltGeneratorblocks"],
  dimensions: ["enablePerDimensionGenerator", "overworld", "nether", "the_end"],
  mobs: ["enableSummonMobs", "mobs"],
  commands: ["enableCommands", "commands"],
};
const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const config = copy(defaults) as Config;
const property = (section: ConfigSection) => `ccbg:${section}`;
let loaded = false;

export function loadConfig(): void {
  if (loaded) return;
  loaded = true;
  for (const section of Object.keys(sections) as ConfigSection[]) {
    const raw = world.getDynamicProperty(property(section));
    if (typeof raw !== "string") continue;
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
        throw new Error("expected object");
      for (const key of sections[section]) {
        if (!(key in parsed)) throw new Error(`missing ${String(key)}`);
        (config as any)[key] = (parsed as any)[key];
      }
      if (!validSection(section, config)) throw new Error("invalid values");
    } catch (error) {
      for (const key of sections[section])
        (config as any)[key] = copy((defaults as any)[key]);
      console.warn(
        `[CCBG] Ignoring invalid saved ${section} settings: ${error}`,
      );
    }
  }
}

export function saveSection(
  section: ConfigSection,
  values: Partial<Config>,
): string | undefined {
  const candidate = copy(config) as Config;
  for (const key of sections[section])
    if (key in values) (candidate as any)[key] = (values as any)[key];
  if (!validSection(section, candidate)) {
    const chanceInput = sections[section].some((key) =>
      Array.isArray((values as any)[key]) &&
      (values as any)[key].some((item: any) => item && "chance" in item),
    );
    if (chanceInput)
      return "Chances must be finite and positive, and their total must be finite.";
    return "Invalid values for this section.";
  }
  const json = JSON.stringify(
    Object.fromEntries(
      sections[section].map((key) => [key, (candidate as any)[key]]),
    ),
  );
  if (encodeURIComponent(json).replace(/%[0-9A-F]{2}/g, "x").length > 32767)
    return "This section is too large to save (maximum 32,767 bytes).";
  try {
    world.setDynamicProperty(property(section), json);
  } catch (error) {
    return `Could not save settings: ${error}`;
  }
  for (const key of sections[section])
    (config as any)[key] = copy((candidate as any)[key]);
  return undefined;
}

export function resetSection(section: ConfigSection): void {
  world.setDynamicProperty(property(section), undefined);
  for (const key of sections[section])
    (config as any)[key] = copy((defaults as any)[key]);
}

function validSection(section: ConfigSection, value: Config): boolean {
  if (!Number.isFinite(value.delay) || value.delay < 0.1) return false;
  for (const key of sections[section]) {
    const v = (value as any)[key];
    const baseline = (defaults as any)[key];
    if (typeof baseline === "boolean" && typeof v !== "boolean") return false;
    if (
      typeof baseline === "number" &&
      (typeof v !== "number" || !Number.isFinite(v))
    )
      return false;
    if (typeof baseline === "string" && typeof v !== "string") return false;
    if (Array.isArray(baseline)) {
      if (!Array.isArray(v)) return false;
      if (
        ["tools", "tags", "players"].includes(String(key)) &&
        v.some((x) => typeof x !== "string")
      )
        return false;
      if (
        baseline.length &&
        typeof baseline[0] === "string" &&
        v.some((x) => typeof x !== "string")
      )
        return false;
      if (baseline.length && typeof baseline[0] === "object") {
        for (const item of v) {
          if (!item || typeof item !== "object") return false;
          if (
            "identifier" in baseline[0] &&
            (typeof item.identifier !== "string" ||
              typeof item.chance !== "number" ||
              !Number.isFinite(item.chance) ||
              item.chance <= 0)
          )
            return false;
          if (
            "block" in baseline[0] &&
            (typeof item.block !== "string" ||
              typeof item.command !== "string" ||
              !item.command)
          )
            return false;
        }
        if (
          "identifier" in baseline[0] &&
          !Number.isFinite(
            v.reduce((total: number, item: any) => total + item.chance, 0),
          )
        )
          return false;
      }
      if (
        [
          "cobblestoneGeneratorblocks",
          "basaltGeneratorblocks",
          "overworld",
          "nether",
          "the_end",
        ].includes(String(key)) &&
        v.length === 0
      )
        return false;
    }
  }
  return true;
}
export default config;
