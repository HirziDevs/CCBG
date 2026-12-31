import { CommandPermissionLevel, CustomCommandStatus, system, world } from "@minecraft/server";
import type { Player } from "@minecraft/server";
import { ActionFormData, MessageFormData, ModalFormData } from "@minecraft/server-ui";
import { icons } from "./icons";
import config, { loadConfig, resetSection, saveSection, sections, type Config, type ConfigSection } from "./config-store";
import { loadCustom, resetCustom } from "./custom-store";
import { showCustom } from "./custom-ui";
import {
  listMenu,
  retryMain,
  schedule,
  setHome,
  showMenu,
  state,
  type List,
  type ListKind,
} from "./ui-common";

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
  teleportItemAndXP: "Teleport items and XP (disabled)",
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

const fieldHelp: Record<string, string> = {
  cobblestone: "Turns the cobblestone generator on or off.",
  basalt: "Turns the basalt generator on or off.",
  delay: "Seconds before a new block appears. Minimum 0.1.",
  disableGeneratorTag: "The tag that disables the generator.",
  teleportItemAndXP: "Disabled: the stable API cannot identify drops from this block break safely.",
  player: "Regenerate blocks broken by players.",
  explosion: "Regenerate blocks destroyed by explosions.",
  piston: "Regenerate blocks moved by pistons.",
  enableParticle: "Show a particle when a block is generated.",
  particle: "ID of the particle to show.",
  enableSound: "Play a sound when a block is generated.",
  sound: "ID of the sound to play.",
  noPermissionSound: "Sound for a player who isn't allowed to use it.",
};
const sectionHelp: Record<ConfigSection, string> = {
  general: "Which generators run and how fast.",
  events: "What makes a generator refill.",
  effects: "Particles and sounds.",
  access: "Who can use generators. Empty lists mean everyone.",
  tools: "Tools that work on generators. Empty means any tool.",
  cobblestoneBlocks: "What cobblestone generators can produce. A higher weight is more common.",
  basaltBlocks: "What basalt generators can produce. A higher weight is more common.",
  dimensions: "Separate block chances for each dimension.",
  mobs: "Chance to summon a mob when a block is generated.",
  commands: "Run a command when a certain block is generated. * means any block.",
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
const arr = (key: string): any[] => (config as any)[key];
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
const groups: {
  title: string;
  hint: string;
  icon: string;
  members: ConfigSection[];
}[] = [
  {
    title: "Generator",
    hint: "Basics and block chances",
    icon: icons.cobblestone,
    members: ["general", "cobblestoneBlocks", "basaltBlocks", "dimensions"],
  },
  {
    title: "Rules",
    hint: "Events, tools and access",
    icon: icons.access,
    members: ["events", "tools", "access"],
  },
  {
    title: "Extras",
    hint: "Effects, mobs and commands",
    icon: icons.effects,
    members: ["effects", "mobs", "commands"],
  },
];
function showMain(player: Player): void {
  loadConfig();
  loadCustom();
  const form = new ActionFormData().title("CCBG settings");
  const actions: (() => void)[] = [];
  for (const group of groups) {
    form.button(`${group.title}\n§8${group.hint}`, group.icon);
    actions.push(() => showGroup(player, group.members[0]!));
  }
  form.button("Custom generators\n§8Your own layouts", icons.custom);
  actions.push(() => showCustom(player, () => showMain(player)));
  form.divider();
  form.button("Reset to defaults", icons.reset);
  actions.push(() => resetMenu(player));
  showMenu(player, form, actions);
}

function showGroup(player: Player, member: ConfigSection, notice = ""): void {
  const group = groups.find((g) => g.members.includes(member))!;
  const form = new ActionFormData().title(group.title);
  form.body(group.hint);
  if (notice) form.label(notice);
  const actions: (() => void)[] = [];
  for (const section of group.members) {
    form.button(sectionTitle(section), sectionIcons[section]);
    actions.push(() => showSection(player, section));
  }
  form.divider();
  form.button("Back", icons.back);
  actions.push(() => showMain(player));
  showMenu(player, form, actions);
}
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
const keysOf = (section: ConfigSection) => sections[section].map(String);
const isList = (key: string) => Array.isArray((config as any)[key]);

const isSingleList = (section: ConfigSection) => {
  const keys = keysOf(section);
  return keys.length === 1 && isList(keys[0]!);
};
function showSection(
  player: Player,
  section: ConfigSection,
  notice = "",
): void {
  const keys = keysOf(section);
  if (isSingleList(section))
    return openList(player, section, keys[0]!, notice);
  if (!keys.some(isList)) return editFields(player, section);
  const form = new ActionFormData().title(sectionTitle(section));
  form.body(sectionHelp[section]);
  if (notice) form.label(notice);
  const actions: (() => void)[] = [];
  for (const key of keys) {
    if (isList(key)) {
      form.button(
        `${listTitle(key)} §8(${arr(key).length})`,
        listIcons[key],
      );
      actions.push(() => openList(player, section, key));
    } else {
      const on = (config as any)[key] as boolean;
      form.button(
        `${fieldLabels[key] ?? key}: ${state(on)}`,
        on ? icons.on : icons.off,
      );
      actions.push(() => {
        const error = saveSection(section, { [key]: !on } as Partial<Config>);
        showSection(player, section, error ? `§c${error}` : "");
      });
    }
  }
  form.divider();
  form.button("Back", icons.back);
  actions.push(() => showGroup(player, section));
  showMenu(player, form, actions);
}
function sectionTitle(s: ConfigSection): string {
  return sectionTitles[s];
}
function listTitle(key: string): string {
  return listTitles[key] ?? key;
}

function editFields(player: Player, section: ConfigSection): void {
  const keys = keysOf(section);
  const form = new ModalFormData().title(sectionTitle(section));
  for (const key of keys) {
    const value = (config as any)[key];
    const label = fieldLabels[key] ?? key;
    if (typeof value === "boolean")
      form.toggle(label, { defaultValue: value, tooltip: fieldHelp[key]! });
    else
      form.textField(label, "Enter a value", {
        defaultValue: String(value),
        tooltip: fieldHelp[key]!,
      });
  }
  form.submitButton("Save");
  form
    .show(player)
    .then((r) => {
      if (r.canceled || !r.formValues) return showGroup(player, section);
      const next: Record<string, unknown> = {};
      for (const [i, key] of keys.entries()) {
        let value: unknown = r.formValues[i];
        if (key === "delay") {
          value = Number(value);
          if (!Number.isFinite(value) || (value as number) < 0.1)
            return showGroup(
              player,
              section,
              "§cNot saved. Delay must be at least 0.1 seconds.",
            );
        } else if (typeof value === "string" && !value.trim())
          return showGroup(
            player,
            section,
            `§cNot saved. ${fieldLabels[key] ?? key} cannot be empty.`,
          );
        next[key] = value;
      }
      const error = saveSection(section, next as Partial<Config>);
      showGroup(player, section, error ? `§c${error}` : "§aSaved.");
    })
    .catch(() => retryMain(player));
}
const listKinds: Record<string, ListKind> = {
  tags: "text",
  players: "text",
  tools: "item",
  mobs: "mob",
  commands: "command",
};
const requiredLists = [
  "cobblestoneGeneratorblocks",
  "basaltGeneratorblocks",
  "overworld",
  "nether",
  "the_end",
];
function openList(
  player: Player,
  section: ConfigSection,
  key: string,
  notice = "",
): void {
  const list: List = {
    kind: listKinds[key] ?? "block",
    title: listTitle(key),
    help: sectionHelp[section],
    required: requiredLists.includes(key),
    read: () => arr(key),
    write: (next) => saveSection(section, { [key]: next } as Partial<Config>),
    back: () =>
      isSingleList(section)
        ? showGroup(player, section)
        : showSection(player, section),
  };
  listMenu(player, list, notice);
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
      if (r.selection === 1) return confirmReset(player, names, true);
      const picker = new ActionFormData().title("Choose section");
      names.forEach((n) => picker.button(sectionTitle(n), sectionIcons[n]));
      picker.button("Custom generators", icons.custom);
      picker.divider();
      picker.button("Back", icons.back);
      picker
        .show(player)
        .then((s) => {
          if (
            s.canceled ||
            s.selection === undefined ||
            s.selection > names.length
          )
            return resetMenu(player);
          if (s.selection === names.length)
            return confirmReset(player, [], true);
          const section = names[s.selection];
          if (section) confirmReset(player, [section]);
        })
        .catch(() => retryMain(player));
    })
    .catch(() => retryMain(player));
}
function confirmReset(
  player: Player,
  targets: ConfigSection[],
  customToo = false,
): void {
  const what = !targets.length
    ? "custom generators"
    : customToo
      ? "all settings"
      : sectionTitle(targets[0]!);
  const form = new MessageFormData()
    .title("Confirm reset")
    .body(`Reset ${what} to the defaults in the pack?`)
    .button1("Reset")
    .button2("Cancel");
  form.show(player).then((r) => {
    if (r.canceled) return;
    if (r.selection === 0) {
      targets.forEach(resetSection);
      if (customToo) resetCustom();
    }
    showMain(player);
  });
}
export function registerConfigCommand(): void {
  setHome(showMain);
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
  world.afterEvents.worldLoad.subscribe(() => {
    loadConfig();
    loadCustom();
  });
}
