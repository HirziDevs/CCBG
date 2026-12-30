import { BlockTypes, EntityTypes, ItemTypes, system } from "@minecraft/server";
import type { Player } from "@minecraft/server";
import { ActionFormData, ModalFormData } from "@minecraft/server-ui";
import { blockIcon, icons, mobIcon, toolIcon } from "./icons";

let home: (player: Player) => void = () => {};
export function setHome(show: (player: Player) => void): void {
  home = show;
}
export const retries = new WeakMap<Player, number>();
export function schedule(player: Player, task: () => void, tries = 0): void {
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
export function retryMain(player: Player): void {
  const attempt = retries.get(player) ?? 0;
  if (attempt >= 3 || !player.isValid) return;
  retries.set(player, attempt + 1);
  system.runTimeout(() => schedule(player, () => home(player)), 2 + attempt);
}
export function showMenu(
  player: Player,
  form: ActionFormData,
  actions: (() => void)[],
): void {
  form
    .show(player)
    .then((r) => {
      retries.delete(player);
      if (r.canceled || r.selection === undefined) return;
      actions[r.selection]?.();
    })
    .catch(() => retryMain(player));
}
export const state = (on: boolean) => (on ? "§2On" : "§4Off");
export const pretty = (id: string) =>
  id
    .replace(/^minecraft:/, "")
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
export function normalizeId(input: string): string {
  const id = input.trim().toLowerCase();
  return id.includes(":") ? id : `minecraft:${id}`;
}
export function validId(
  input: string,
  kind: "block" | "item" | "entity",
): boolean {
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

export type ListKind =
  | "text" // tags and player names
  | "item"
  | "source" // generator side block, may be WATERLOGGED
  | "under"
  | "block" // weighted
  | "mob" // weighted
  | "command";

export type List = {
  kind: ListKind;
  title: string;
  help: string;
  /** Refuse to remove the last entry. */
  required?: boolean;
  /** Undefined when the owner of the list no longer exists. */
  read: () => any[] | undefined;
  write: (next: any[]) => string | undefined;
  back: () => void;
};

function entryIcon(kind: ListKind, entry: any): string {
  if (kind === "item") return toolIcon(entry);
  if (kind === "text") return icons.tag;
  if (kind === "source" || kind === "under") return blockIcon(entry);
  if (kind === "command") return blockIcon(entry.block);
  return kind === "mob"
    ? mobIcon(entry.identifier)
    : blockIcon(entry.identifier);
}
function entryText(kind: ListKind, entry: any, entries: any[]): string {
  if (kind === "text") return entry;
  if (kind === "item") return pretty(entry);
  if (kind === "under") return pretty(entry);
  if (kind === "source")
    return entry === "WATERLOGGED" ? "Any waterlogged block" : pretty(entry);
  if (kind === "command")
    return `${entry.block === "*" ? "Any block" : pretty(entry.block)}\n§8${entry.command}`;
  const total = entries.reduce((n, x) => n + Number(x.chance || 0), 0);
  const percent = total ? ((entry.chance / total) * 100).toFixed(2) : "0.00";
  return `${pretty(entry.identifier)}\n§8${percent}% (weight ${entry.chance})`;
}

export function listMenu(player: Player, list: List, notice = ""): void {
  const entries = list.read();
  if (!entries) return list.back();
  const form = new ActionFormData().title(list.title);
  form.body(list.help);
  if (notice) form.label(notice);
  if (!entries.length) form.label("Nothing here yet.");
  entries.forEach((entry) =>
    form.button(
      entryText(list.kind, entry, entries).slice(0, 240),
      entryIcon(list.kind, entry),
    ),
  );
  form.divider();
  form.button("Add entry", icons.add);
  form.button("Back", icons.back);
  form
    .show(player)
    .then((r) => {
      if (r.canceled || r.selection === undefined) return;
      if (r.selection < entries.length)
        return entryMenu(player, list, r.selection);
      if (r.selection === entries.length) return editEntry(player, list);
      list.back();
    })
    .catch(() => retryMain(player));
}
function entryMenu(player: Player, list: List, index: number): void {
  const entries = list.read();
  if (!entries || index >= entries.length) return listMenu(player, list);
  const form = new ActionFormData()
    .title("List entry")
    .body(entryText(list.kind, entries[index], entries))
    .button("Edit", icons.edit)
    .button("Remove", icons.remove)
    .button("Back", icons.back);
  form
    .show(player)
    .then((r) => {
      if (r.canceled || r.selection === undefined || r.selection === 2)
        return listMenu(player, list);
      if (r.selection === 0) return editEntry(player, list, index);
      const next = [...(list.read() ?? [])];
      next.splice(index, 1);
      persist(player, list, next);
    })
    .catch(() => retryMain(player));
}
function editEntry(player: Player, list: List, index?: number): void {
  const { kind } = list;
  const old: any = index === undefined ? undefined : list.read()?.[index];
  const form = new ModalFormData().title(
    `${index === undefined ? "Add" : "Edit"} ${list.title}`,
  );
  if (kind === "text" || kind === "item" || kind === "under")
    form.textField(kind === "under" ? "Block ID" : "Identifier", "ID or name", {
      defaultValue: old ?? "",
    });
  else if (kind === "source")
    form.textField("Block ID or WATERLOGGED", "ID", {
      defaultValue: old ?? "",
    });
  else if (kind === "command") {
    form.textField("Block ID or *", "* or block ID", {
      defaultValue: old?.block ?? "",
    });
    form.textField("Command", "Command without slash", {
      defaultValue: old?.command ?? "",
    });
  } else {
    form.textField(kind === "mob" ? "Entity ID or nothing" : "Block ID", "ID", {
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
      if (r.canceled || !r.formValues) return listMenu(player, list);
      const values = r.formValues as any[];
      const first = String(values[0]).trim();
      const fail = (message: string) =>
        listMenu(player, list, `§c${message}`);
      let entry: any;
      if (kind === "text") {
        if (!first) return fail("Value cannot be empty.");
        entry = first;
      } else if (kind === "item") {
        if (!validId(first, "item")) return fail("Unknown item ID.");
        entry = normalizeId(first);
      } else if (kind === "source" || kind === "under") {
        if (kind === "source" && first.toUpperCase() === "WATERLOGGED")
          entry = "WATERLOGGED";
        else if (validId(first, "block")) entry = normalizeId(first);
        else return fail("Unknown block ID.");
      } else if (kind === "command") {
        const cmd = String(values[1]).trim();
        if (!cmd || !(first === "*" || validId(first, "block")))
          return fail("Enter a valid block ID or * and a command.");
        entry = {
          block: first === "*" ? "*" : normalizeId(first),
          command: cmd,
        };
      } else {
        const chance = Number(values[1]);
        const nothing = kind === "mob" && first.toLowerCase() === "nothing";
        const type = kind === "mob" ? "entity" : "block";
        if (!nothing && !validId(first, type))
          return fail(`Unknown ${type} ID.`);
        if (!Number.isFinite(chance) || chance <= 0)
          return fail("Chance must be a positive number.");
        entry = {
          identifier: nothing ? "nothing" : normalizeId(first),
          chance,
        };
      }
      const next = [...(list.read() ?? [])];
      if (index === undefined) next.push(entry);
      else next[index] = entry;
      persist(player, list, next);
    })
    .catch(() => retryMain(player));
}
function persist(player: Player, list: List, next: any[]): void {
  if (list.required && !next.length)
    return listMenu(player, list, "§cAt least one entry is required.");
  const error = list.write(next);
  listMenu(player, list, error ? `§c${error}` : "§aSaved.");
}
