import { BlockTypes, CommandPermissionLevel, CustomCommandStatus, EntityTypes, ItemTypes, system, world } from "@minecraft/server";
import type { Player } from "@minecraft/server";
import { ActionFormData, MessageFormData, ModalFormData } from "@minecraft/server-ui";
import { blockIcon, icons, mobIcon, toolIcon } from "./icons";
import config, { loadConfig, resetSection, saveSection, sections, type Config, type ConfigSection } from "./config-store";

const names: ConfigSection[] = [
  "general",
  "events",
  "effects",
  "access",
  "tools",
  "cobblestoneBlocks",
  "basaltBlocks",
  "dimensions",
  "mobs",
  "commands",
];
const fieldLabels: Record<string, string> = {
  cobblestone: "Cobblestone enabled",
  basalt: "Basalt enabled",
  delay: "Delay (seconds)",
  disableGeneratorTag: "Disable generator tag",
  teleportItemAndXP: "Teleport items and XP",
  player: "Player event",
  explosion: "Explosion event",
  piston: "Piston event",
  enableParticle: "Particles enabled",
  particle: "Particle ID",
  enableSound: "Sounds enabled",
  sound: "Sound ID",
  noPermissionSound: "No permission sound",
  enablePerDimensionGenerator: "Per dimension tables",
  enableSummonMobs: "Summon mobs",
  enableCommands: "Commands enabled",
};
const sectionTitles: Record<ConfigSection, string> = {
  general: "General",
  events: "Events",
  effects: "Effects",
  access: "Access",
  tools: "Tools",
  cobblestoneBlocks: "Cobblestone chances",
  basaltBlocks: "Basalt chances",
  dimensions: "Dimension tables",
  mobs: "Mobs",
  commands: "Commands",
};
const listTitles: Record<string, string> = {
  tags: "Required tags",
  players: "Allowed players",
  tools: "Tools",
  cobblestoneGeneratorblocks: "Cobblestone blocks",
  basaltGeneratorblocks: "Basalt blocks",
  overworld: "Overworld",
  nether: "Nether",
  the_end: "The End",
  mobs: "Weighted mobs",
  commands: "Block commands",
};
const ui = (name: string) => `textures/ui/${name}`;
const arr = (key: string): any[] => (config as any)[key];
const retries = new WeakMap<Player, number>();
function schedule(player: Player, task: () => void, tries = 0): void {
  system.run(() => {
    try {
      task();
    } catch (e) {
      if (tries < 4)
        system.runTimeout(() => schedule(player, task, tries + 1), 2);
      else player.sendMessage(`§cCCBG form error: ${e}`);
    }
  });
}
function retryMain(player: Player): void {
  const attempt = retries.get(player) ?? 0;
  if (attempt >= 3 || !player.isValid) return;
  retries.set(player, attempt + 1);
  system.runTimeout(
    () => schedule(player, () => showMain(player)),
    2 + attempt,
  );
}
const sectionIcons: Record<ConfigSection, string> = {
  general: icons.general,
  events: icons.events,
  effects: icons.effects,
  access: icons.access,
  tools: icons.tools,
  cobblestoneBlocks: icons.cobblestone,
  basaltBlocks: icons.basalt,
  dimensions: icons.dimensions,
  mobs: icons.mobs,
  commands: icons.commands,
};
const state = (on: boolean) => (on ? "§2On" : "§4Off");
const count = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`;
function summary(section: ConfigSection): string {
  switch (section) {
    case "general":
      return `§8Cobblestone ${state(config.cobblestone)}§8, basalt ${state(config.basalt)}`;
    case "events":
      return `§8${[config.player, config.explosion, config.piston].filter(Boolean).length} of 3 on`;
    case "effects":
      return `§8Particles ${state(config.enableParticle)}§8, sound ${state(config.enableSound)}`;
    case "access":
      return `§8${count(config.tags.length, "tag")}, ${count(config.players.length, "player")}`;
    case "tools":
      return `§8${count(config.tools.length, "tool")}`;
    case "cobblestoneBlocks":
      return `§8${count(config.cobblestoneGeneratorblocks.length, "block")}`;
    case "basaltBlocks":
      return `§8${count(config.basaltGeneratorblocks.length, "block")}`;
    case "dimensions":
      return state(config.enablePerDimensionGenerator);
    case "mobs":
      return `${state(config.enableSummonMobs)}§8, ${count(config.mobs.length, "entry", "entries")}`;
    case "commands":
      return `${state(config.enableCommands)}§8, ${count(config.commands.length, "command")}`;
  }
}
const groups: [string, ConfigSection[]][] = [
  ["Generator", ["general", "cobblestoneBlocks", "basaltBlocks", "dimensions"]],
  ["Rules", ["events", "tools", "access"]],
  ["Extras", ["effects", "mobs", "commands"]],
];
function showMain(player: Player): void {
  loadConfig();
  const form = new ActionFormData().title("CCBG settings");
  const actions: (() => void)[] = [];
  for (const [heading, members] of groups) {
    form.header(heading);
    for (const section of members) {
      form.button(
        `${sectionTitle(section)}\n${summary(section)}`,
        sectionIcons[section],
      );
      actions.push(() => showSection(player, section));
    }
  }
  form.divider();
  form.button("Reset to defaults", icons.reset);
  actions.push(() => resetMenu(player));
  form
    .show(player)
    .then((r) => {
      retries.delete(player);
      if (r.canceled || r.selection === undefined) return;
      actions[r.selection]?.();
    })
    .catch(() => retryMain(player));
}
const fieldIcons: Record<string, string> = {
  cobblestone: icons.cobblestone,
  basalt: icons.basalt,
  delay: icons.timer,
  disableGeneratorTag: icons.tag,
  particle: ui("particles"),
  sound: ui("sound_glyph_color_2x"),
  noPermissionSound: ui("sound_glyph_color_2x"),
};
const listIcons: Record<string, string> = {
  tags: icons.tag,
  players: icons.player,
  tools: icons.tools,
  cobblestoneGeneratorblocks: icons.cobblestone,
  basaltGeneratorblocks: icons.basalt,
  overworld: icons.overworld,
  nether: icons.nether,
  the_end: icons.end,
  mobs: icons.mobs,
  commands: icons.commands,
};
function showSection(
  player: Player,
  section: ConfigSection,
  notice = "",
): void {
  const form = new ActionFormData().title(sectionTitle(section));
  if (notice) form.label(notice);
  const actions: (() => void)[] = [];
  const keys = sections[section].map(String);
  for (const key of keys.filter((k) => !Array.isArray((config as any)[k]))) {
    const value = (config as any)[key];
    const isToggle = typeof value === "boolean";
    form.button(
      `${fieldLabels[key] ?? key}\n${isToggle ? state(value) : `§8${value}`}`,
      isToggle
        ? value
          ? icons.on
          : icons.off
        : (fieldIcons[key] ?? icons.edit),
    );
    actions.push(() => editScalar(player, section, key));
  }
  for (const key of keys.filter((k) => Array.isArray((config as any)[k]))) {
    form.button(
      `${listTitle(key)}\n§8${count(arr(key).length, "entry", "entries")}`,
      listIcons[key],
    );
    actions.push(() => listMenu(player, section, key));
  }
  form.divider();
  form.button("Back", icons.back);
  actions.push(() => showMain(player));
  form
    .show(player)
    .then((r) => {
      if (r.canceled || r.selection === undefined) return;
      actions[r.selection]?.();
    })
    .catch(() => retryMain(player));
}
function sectionTitle(s: ConfigSection): string {
  return sectionTitles[s];
}
function listTitle(key: string): string {
  return listTitles[key] ?? key;
}
function editScalar(player: Player, section: ConfigSection, key: string): void {
  const value = (config as any)[key];
  const form = new ModalFormData().title(fieldLabels[key] ?? key);
  if (typeof value === "boolean")
    form.toggle("Enabled", { defaultValue: value });
  else
    form.textField(fieldLabels[key] ?? key, "Enter a value", {
      defaultValue: String(value),
    });
  form.submitButton("Save");
  form
    .show(player)
    .then((r) => {
      if (r.canceled || !r.formValues) return showSection(player, section);
      const raw: any = r.formValues[0];
      let next: any = raw;
      if (key === "delay") {
        next = Number(raw);
        if (!Number.isFinite(next) || next < 0.1)
          return showSection(
            player,
            section,
            "§cDelay must be a number of at least 0.1 seconds.",
          );
      }
      if (
        ["particle", "sound", "noPermissionSound"].includes(key) &&
        !String(raw).trim()
      )
        return showSection(player, section, "§cValue cannot be empty.");
      const error = saveSection(section, { [key]: next } as Partial<Config>);
      showSection(player, section, error ? `§c${error}` : "§aSaved.");
    })
    .catch(() => retryMain(player));
}
function entryIcon(key: string, entry: any): string {
  if (key === "tools") return toolIcon(entry);
  if (key === "tags") return icons.tag;
  if (key === "players") return icons.player;
  if (key === "commands") return blockIcon(entry.block);
  return key === "mobs"
    ? mobIcon(entry.identifier)
    : blockIcon(entry.identifier);
}
const pretty = (id: string) =>
  id
    .replace(/^minecraft:/, "")
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
function entryText(key: string, entry: any): string {
  if (key === "players" || key === "tags") return entry;
  if (key === "tools") return pretty(entry);
  if (key === "commands")
    return `${entry.block === "*" ? "Any block" : pretty(entry.block)}\n§8${entry.command}`;
  const total = arr(key).reduce((n, x) => n + Number(x.chance || 0), 0);
  const percent = total ? ((entry.chance / total) * 100).toFixed(2) : "0.00";
  return `${pretty(entry.identifier)}\n§8${percent}% (weight ${entry.chance})`;
}
function listMenu(
  player: Player,
  section: ConfigSection,
  key: string,
  notice = "",
): void {
  const entries = arr(key);
  const form = new ActionFormData().title(listTitle(key));
  if (notice) form.label(notice);
  form.label(
    entries.length
      ? "Select an entry to edit or remove it."
      : "Nothing here yet. Add the first entry.",
  );
  entries.forEach((entry) =>
    form.button(entryText(key, entry).slice(0, 240), entryIcon(key, entry)),
  );
  form.divider();
  form.button("Add entry", icons.add);
  form.button("Back", icons.back);
  form
    .show(player)
    .then((r) => {
      if (r.canceled || r.selection === undefined) return;
      if (r.selection < entries.length)
        return entryMenu(player, section, key, r.selection);
      if (r.selection === entries.length)
        return editEntry(player, section, key);
      showSection(player, section);
    })
    .catch(() => retryMain(player));
}
function entryMenu(
  player: Player,
  section: ConfigSection,
  key: string,
  index: number,
): void {
  const entry = arr(key)[index];
  const form = new ActionFormData()
    .title("List entry")
    .body(entryText(key, entry))
    .button("Edit", icons.edit)
    .button("Remove", icons.remove)
    .button("Back", icons.back);
  form
    .show(player)
    .then((r) => {
      if (r.canceled || r.selection === undefined || r.selection === 2)
        return listMenu(player, section, key);
      if (r.selection === 0) editEntry(player, section, key, index);
      else {
        const copy = [...arr(key)];
        copy.splice(index, 1);
        if (isBlockList(key) && !copy.length)
          return listMenu(
            player,
            section,
            key,
            "§cAt least one block entry is required.",
          );
        persistList(player, section, key, copy);
      }
    })
    .catch(() => retryMain(player));
}
function isBlockList(key: string): boolean {
  return [
    "cobblestoneGeneratorblocks",
    "basaltGeneratorblocks",
    "overworld",
    "nether",
    "the_end",
  ].includes(key);
}
function normalizeId(input: string): string {
  const id = input.trim().toLowerCase();
  return id.includes(":") ? id : `minecraft:${id}`;
}
function validId(input: string, kind: "block" | "item" | "entity"): boolean {
  const id = normalizeId(input);
  try {
    return kind === "block"
      ? !!BlockTypes.get(id)
      : kind === "item"
        ? !!ItemTypes.get(id)
        : !!EntityTypes.get(id);
  } catch {
    return false;
  }
}
function editEntry(
  player: Player,
  section: ConfigSection,
  key: string,
  index?: number,
): void {
  const old: any = index === undefined ? undefined : arr(key)[index];
  const form = new ModalFormData().title(
    `${index === undefined ? "Add" : "Edit"} ${listTitle(key)}`,
  );
  const stringList = ["tools", "tags", "players"].includes(key);
  const command = key === "commands";
  if (stringList)
    form.textField("Identifier", "ID or name", { defaultValue: old ?? "" });
  else if (command) {
    form.textField("Block ID or *", "* or block ID", {
      defaultValue: old?.block ?? "",
    });
    form.textField("Command", "Command without slash", {
      defaultValue: old?.command ?? "",
    });
  } else {
    form.textField(key === "mobs" ? "Entity ID or nothing" : "Block ID", "ID", {
      defaultValue: old?.identifier ?? "",
    });
    form.textField("Chance (positive number)", "Chance", {
      defaultValue: old ? String(old.chance) : "1",
    });
  }
  form.submitButton(index === undefined ? "Add entry" : "Save");
  form
    .show(player)
    .then((r) => {
      if (r.canceled || !r.formValues) return listMenu(player, section, key);
      const values = r.formValues as any[];
      let entry: any;
      if (stringList) {
        const id = String(values[0]).trim();
        if (!id)
          return listMenu(player, section, key, "§cValue cannot be empty.");
        if (key === "tools" && !validId(id, "item"))
          return listMenu(player, section, key, "§cUnknown item ID.");
        entry = normalizeId(id);
      } else if (command) {
        const block = String(values[0]).trim();
        const cmd = String(values[1]).trim();
        if (!cmd || !(block === "*" || validId(block, "block")))
          return listMenu(
            player,
            section,
            key,
            "§cEnter a valid block ID or * and a command.",
          );
        entry = {
          block: block === "*" ? "*" : normalizeId(block),
          command: cmd,
        };
      } else {
        const id = String(values[0]).trim();
        const chance = Number(values[1]);
        const kind = key === "mobs" ? "entity" : "block";
        if (
          !(key === "mobs" && id.toLowerCase() === "nothing") &&
          !validId(id, kind)
        )
          return listMenu(player, section, key, `§cUnknown ${kind} ID.`);
        if (!Number.isFinite(chance) || chance <= 0)
          return listMenu(
            player,
            section,
            key,
            "§cChance must be a positive number.",
          );
        entry = {
          identifier:
            key === "mobs" && id.toLowerCase() === "nothing"
              ? "nothing"
              : normalizeId(id),
          chance,
        };
      }
      const next = [...arr(key)];
      if (index === undefined) next.push(entry);
      else next[index] = entry;
      if (isBlockList(key) && !next.length)
        return listMenu(
          player,
          section,
          key,
          "§cAt least one block entry is required.",
        );
      persistList(player, section, key, next);
    })
    .catch(() => retryMain(player));
}
function persistList(
  player: Player,
  section: ConfigSection,
  key: string,
  value: any[],
): void {
  const error = saveSection(section, { [key]: value } as Partial<Config>);
  listMenu(player, section, key, error ? `§c${error}` : "§aSaved.");
}
function resetMenu(player: Player): void {
  const form = new ActionFormData()
    .title("Reset settings")
    .button("Reset one section", icons.reset)
    .button("Reset everything", icons.remove)
    .button("Back", icons.back);
  form
    .show(player)
    .then((r) => {
      if (r.canceled || r.selection === undefined || r.selection === 2)
        return showMain(player);
      if (r.selection === 1) return confirmReset(player, names);
      const picker = new ActionFormData().title("Choose section");
      names.forEach((n) => picker.button(sectionTitle(n), sectionIcons[n]));
      picker.divider();
      picker.button("Back", icons.back);
      picker
        .show(player)
        .then((s) => {
          if (
            s.canceled ||
            s.selection === undefined ||
            s.selection === names.length
          )
            return resetMenu(player);
          const section = names[s.selection];
          if (section) confirmReset(player, [section]);
        })
        .catch(() => retryMain(player));
    })
    .catch(() => retryMain(player));
}
function confirmReset(player: Player, targets: ConfigSection[]): void {
  const form = new MessageFormData()
    .title("Confirm reset")
    .body(
      `Reset ${targets.length === names.length ? "all settings" : sectionTitle(targets[0] ?? "general")} to config.ts defaults?`,
    )
    .button1("Reset")
    .button2("Cancel");
  form.show(player).then((r) => {
    if (r.canceled) return;
    if (r.selection === 0) targets.forEach(resetSection);
    showMain(player);
  });
}
export function registerConfigCommand(): void {
  system.beforeEvents.startup.subscribe(({ customCommandRegistry }) =>
    customCommandRegistry.registerCommand(
      {
        name: "ccbg:config",
        description: "Open CCBG settings",
        permissionLevel: CommandPermissionLevel.GameDirectors,
        cheatsRequired: false,
      },
      (origin) => {
        if (
          origin.sourceType !== "Entity" ||
          !origin.sourceEntity ||
          origin.sourceEntity.typeId !== "minecraft:player" ||
          !origin.sourceEntity.isValid
        )
          return {
            status: CustomCommandStatus.Failure,
            message: "Players only.",
          };
        const player = origin.sourceEntity as Player;
        system.run(() => schedule(player, () => showMain(player)));
        return { status: CustomCommandStatus.Success };
      },
    ),
  );
  world.afterEvents.worldLoad.subscribe(() => loadConfig());
}
