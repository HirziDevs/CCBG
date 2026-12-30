import type { Player } from "@minecraft/server";
import { ActionFormData, MessageFormData, ModalFormData } from "@minecraft/server-ui";
import { blockIcon, icons } from "./icons";
import custom, {
  loadCustom,
  saveCustom,
  type CustomConfig,
  type CustomGenerator,
} from "./custom-store";
import {
  listMenu,
  normalizeId,
  pretty,
  retryMain,
  showMenu,
  state,
  validId,
  type ListKind,
} from "./ui-common";

type ListKey =
  | "left_block"
  | "right_block"
  | "under_block"
  | "blocks"
  | "tools"
  | "tags"
  | "players"
  | "mobs"
  | "commands";

const lists: Record<
  ListKey,
  { title: string; kind: ListKind; help: string; required?: boolean }
> = {
  left_block: {
    title: "First side blocks",
    kind: "source",
    help: "Any one of these must be on one side of the empty space.",
    required: true,
  },
  right_block: {
    title: "Opposite side blocks",
    kind: "source",
    help: "Any one of these must be on the other side.",
    required: true,
  },
  under_block: {
    title: "Under blocks",
    kind: "under",
    help: "Blocks required underneath. Empty means any block.",
  },
  blocks: {
    title: "Block chances",
    kind: "block",
    help: "What this generator can produce. A higher weight is more common.",
    required: true,
  },
  tools: {
    title: "Tools",
    kind: "item",
    help: "Tools that work on this generator. Empty means any tool.",
  },
  tags: {
    title: "Required tags",
    kind: "text",
    help: "Players need one of these tags. Empty means everyone.",
  },
  players: {
    title: "Allowed players",
    kind: "text",
    help: "Only these players. Empty means everyone.",
  },
  mobs: {
    title: "Weighted mobs",
    kind: "mob",
    help: "Needs Summon mobs on in Extras. Empty uses the global mob list.",
  },
  commands: {
    title: "Block commands",
    kind: "command",
    help: "Commands for this generator. * means any block.",
  },
};
const dimensions = [
  ["minecraft:overworld", "Overworld"],
  ["minecraft:nether", "Nether"],
  ["minecraft:the_end", "The End"],
] as const;

const clone = (): CustomConfig => JSON.parse(JSON.stringify(custom));
const error = (message?: string) => (message ? `§c${message}` : "§aSaved.");

/** Apply a change to one generator and save. */
function update(
  index: number,
  change: (g: CustomGenerator) => void,
): string | undefined {
  const next = clone();
  const generator = next.generators[index];
  if (!generator) return "This generator no longer exists.";
  change(generator);
  return saveCustom(next);
}

const side = (ids: string[]) => {
  const first = ids[0] ?? "";
  const name = first === "WATERLOGGED" ? "Waterlogged" : pretty(first);
  // Water and flowing water read as one choice to a player.
  const others = ids.filter(
    (id) => id !== first && !id.includes("flowing_") && id !== "WATERLOGGED",
  ).length;
  return others ? `${name} +${others}` : name.replace("Flowing ", "");
};
const summary = (g: CustomGenerator) => {
  const under = g.under_block.length ? ` on ${side(g.under_block)}` : "";
  return `${side(g.left_block)} + ${side(g.right_block)}${under}`;
};

export function showCustom(
  player: Player,
  back: () => void,
  notice = "",
): void {
  loadCustom();
  const form = new ActionFormData().title("Custom generators");
  form.body("Your own layouts. If two match, the higher one wins.");
  if (notice) form.label(notice);
  const actions: (() => void)[] = [];
  form.button(
    `Custom generators: ${state(custom.enable)}`,
    custom.enable ? icons.on : icons.off,
  );
  actions.push(() => {
    const next = clone();
    next.enable = !next.enable;
    const message = saveCustom(next);
    showCustom(player, back, message ? `§c${message}` : "");
  });
  form.divider();
  if (!custom.generators.length) form.label("Nothing here yet.");
  custom.generators.forEach((g, i) => {
    form.button(
      `Generator ${i + 1}\n§8${summary(g)}`.slice(0, 240),
      blockIcon(g.under_block[0] ?? g.blocks[0]!.identifier),
    );
    actions.push(() => showGenerator(player, back, i));
  });
  form.divider();
  form.button("Add generator", icons.add);
  actions.push(() => addGenerator(player, back));
  form.button("Back", icons.back);
  actions.push(back);
  showMenu(player, form, actions);
}

function addGenerator(player: Player, back: () => void): void {
  const form = new ModalFormData().title("Add generator");
  form.textField("First side block", "ID or WATERLOGGED", {
    defaultValue: "water",
  });
  form.textField("Opposite side block", "ID or WATERLOGGED", {
    defaultValue: "lava",
  });
  form.textField("Under block (optional)", "Block ID", {
    tooltip: "Leave empty to allow any block underneath.",
  });
  form.textField("First block to generate", "Block ID", {
    defaultValue: "cobblestone",
  });
  form.submitButton("Add generator");
  form
    .show(player)
    .then((r) => {
      if (r.canceled || !r.formValues) return showCustom(player, back);
      const [left, right, under, block] = r.formValues.map((v) =>
        String(v).trim(),
      ) as [string, string, string, string];
      const source = (id: string): string[] | undefined => {
        if (id.toUpperCase() === "WATERLOGGED") return ["WATERLOGGED"];
        if (!validId(id, "block")) return undefined;
        const full = normalizeId(id);
        // A liquid has separate still and flowing blocks.
        const liquid = full.match(/^minecraft:(?:flowing_)?(water|lava)$/)?.[1];
        return liquid
          ? [`minecraft:flowing_${liquid}`, `minecraft:${liquid}`]
          : [full];
      };
      const first = source(left);
      const second = source(right);
      if (
        !first ||
        !second ||
        !validId(block, "block") ||
        (under && !validId(under, "block"))
      )
        return showCustom(player, back, "§cNot added. Unknown block ID.");
      const next = clone();
      next.generators.push({
        dimension: dimensions.map(([id]) => id),
        left_block: first,
        right_block: second,
        under_block: under ? [normalizeId(under)] : [],
        commands: [],
        tags: [],
        players: [],
        particle: false,
        sound: false,
        events: { player: true, explosion: true, piston: true },
        tools: [],
        mobs: [],
        blocks: [{ identifier: normalizeId(block), chance: 1 }],
      });
      const message = saveCustom(next);
      if (message) return showCustom(player, back, `§c${message}`);
      showGenerator(player, back, next.generators.length - 1, "§aAdded.");
    })
    .catch(() => retryMain(player));
}

function showGenerator(
  player: Player,
  back: () => void,
  index: number,
  notice = "",
): void {
  const g = custom.generators[index];
  if (!g) return showCustom(player, back);
  const form = new ActionFormData().title(`Generator ${index + 1}`);
  form.body(summary(g));
  if (notice) form.label(notice);
  const actions: (() => void)[] = [];
  const add = (text: string, icon: string, action: () => void) => {
    form.button(text, icon);
    actions.push(action);
  };
  const reopen = (message = "") =>
    showGenerator(player, back, index, message);
  const addList = (key: ListKey, icon: string) =>
    add(`${lists[key].title} §8(${g[key].length})`, icon, () =>
      listMenu(player, {
        ...lists[key],
        read: () => custom.generators[index]?.[key],
        write: (next) =>
          update(index, (target) => {
            (target as any)[key] = next;
          }),
        back: () => reopen(),
      }),
    );

  addList("blocks", icons.cobblestone);
  addList("left_block", blockIcon(g.left_block[0]!));
  addList("right_block", blockIcon(g.right_block[0]!));
  addList("under_block", blockIcon(g.under_block[0] ?? "stone"));
  form.divider();
  add("Dimensions", icons.dimensions, () => editDimensions(player, index, reopen));
  add("Events", icons.events, () => editEvents(player, index, reopen));
  addList("tools", icons.tools);
  addList("tags", icons.tag);
  addList("players", icons.player);
  form.divider();
  add("Effects", icons.effects, () => editEffects(player, index, reopen));
  addList("mobs", icons.mobs);
  addList("commands", icons.commands);
  form.divider();
  const move = (to: number) => {
    const next = clone();
    const [moved] = next.generators.splice(index, 1);
    next.generators.splice(to, 0, moved!);
    const message = saveCustom(next);
    showGenerator(player, back, message ? index : to, error(message));
  };
  if (index > 0) add("Move up", icons.up, () => move(index - 1));
  if (index < custom.generators.length - 1)
    add("Move down", icons.down, () => move(index + 1));
  add("Duplicate", icons.add, () => {
    const next = clone();
    next.generators.splice(index + 1, 0, clone().generators[index]!);
    const message = saveCustom(next);
    showGenerator(player, back, message ? index : index + 1, error(message));
  });
  add("Delete", icons.remove, () => confirmDelete(player, back, index));
  add("Back", icons.back, () => showCustom(player, back));
  showMenu(player, form, actions);
}

function showModal(
  player: Player,
  form: ModalFormData,
  submit: (values: any[]) => void,
  cancel: () => void,
): void {
  form.submitButton("Save");
  form
    .show(player)
    .then((r) => {
      if (r.canceled || !r.formValues) return cancel();
      submit(r.formValues);
    })
    .catch(() => retryMain(player));
}

type Reopen = (message?: string) => void;

function editDimensions(player: Player, index: number, reopen: Reopen): void {
  const g = custom.generators[index];
  if (!g) return reopen();
  const form = new ModalFormData().title("Dimensions");
  for (const [id, name] of dimensions)
    form.toggle(name, {
      defaultValue: !g.dimension.length || g.dimension.includes(id),
    });
  showModal(
    player,
    form,
    (values) => {
      const picked = dimensions.filter((_, i) => values[i]).map(([id]) => id);
      // An empty list means every dimension, so don't save "none".
      if (!picked.length)
        return reopen("§cNot saved. Pick at least one dimension.");
      // Keep dimensions added by other packs.
      const other = g.dimension.filter(
        (id) => !dimensions.some(([known]) => known === id),
      );
      reopen(error(update(index, (t) => (t.dimension = [...picked, ...other]))));
    },
    reopen,
  );
}

function editEvents(player: Player, index: number, reopen: Reopen): void {
  const g = custom.generators[index];
  if (!g) return reopen();
  const keys = ["player", "explosion", "piston"] as const;
  const form = new ModalFormData().title("Events");
  for (const key of keys)
    form.toggle(`${pretty(key)} event`, {
      defaultValue: g.events[key],
      tooltip: "Must also be on in Rules > Events.",
    });
  showModal(
    player,
    form,
    (values) =>
      reopen(
        error(
          update(index, (t) => keys.forEach((k, i) => (t.events[k] = values[i]))),
        ),
      ),
    reopen,
  );
}

function editEffects(player: Player, index: number, reopen: Reopen): void {
  const g = custom.generators[index];
  if (!g) return reopen();
  const form = new ModalFormData().title("Effects");
  form.textField("Particle ID", "Empty uses global effects", {
    defaultValue: g.particle || "",
    tooltip: "Leave empty to follow the settings in Extras > Effects.",
  });
  form.textField("Sound ID", "Empty uses global effects", {
    defaultValue: g.sound || "",
    tooltip: "Leave empty to follow the settings in Extras > Effects.",
  });
  showModal(
    player,
    form,
    (values) =>
      reopen(
        error(
          update(index, (t) => {
            t.particle = String(values[0]).trim() || false;
            t.sound = String(values[1]).trim() || false;
          }),
        ),
      ),
    reopen,
  );
}

function confirmDelete(player: Player, back: () => void, index: number): void {
  const form = new MessageFormData()
    .title("Delete generator")
    .body(`Delete Generator ${index + 1}?`)
    .button1("Delete")
    .button2("Cancel");
  form
    .show(player)
    .then((r) => {
      if (r.canceled || r.selection !== 0)
        return showGenerator(player, back, index);
      const next = clone();
      next.generators.splice(index, 1);
      const message = saveCustom(next);
      showCustom(player, back, message ? `§c${message}` : "§aDeleted.");
    })
    .catch(() => retryMain(player));
}
