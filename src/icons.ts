const ui = (name: string) => `textures/ui/${name}`;
const block = (name: string) => `textures/blocks/${name}`;
const item = (name: string) => `textures/items/${name}`;

export const icons = {
  general: ui("gear"),
  events: item("redstone_dust"),
  effects: ui("sound_glyph_color_2x"),
  access: ui("icon_lock"),
  tools: item("iron_pickaxe"),
  cobblestone: block("cobblestone"),
  basalt: block("basalt_side"),
  dimensions: ui("world_glyph_color_2x"),
  mobs: item("spawn_eggs/spawn_egg_cow"),
  commands: item("book_writable"),
  reset: ui("refresh_light"),
  back: ui("arrow_left"),
  add: ui("color_plus"),
  edit: ui("pencil_edit_icon"),
  remove: ui("trash_default"),
  on: ui("check"),
  off: ui("cancel"),
  custom: block("crafting_table_front"),
  up: ui("up_arrow"),
  down: ui("down_arrow"),
  timer: ui("icon_timer"),
  tag: item("name_tag"),
  player: ui("icon_steve"),
  overworld: block("stone"),
  nether: block("netherrack"),
  end: block("end_stone"),
  nothing: ui("cancel"),
  unknownBlock: ui("icon_recipe_nature"),
  unknownItem: ui("icon_recipe_item"),
  unknownMob: ui("icon_panda"),
};

const simpleBlocks = [
  "cobblestone",
  "coal_ore",
  "iron_ore",
  "copper_ore",
  "gold_ore",
  "redstone_ore",
  "lapis_ore",
  "diamond_ore",
  "emerald_ore",
  "quartz_ore",
  "nether_gold_ore",
  "end_stone",
  "netherrack",
  "obsidian",
  "crying_obsidian",
  "stone",
  "blackstone",
  "glowstone",
  "coal_block",
  "iron_block",
  "copper_block",
  "gold_block",
  "redstone_block",
  "lapis_block",
  "diamond_block",
  "emerald_block",
  "netherite_block",
  "raw_iron_block",
  "raw_copper_block",
  "raw_gold_block",
  "amethyst_block",
  "blue_ice",
  "soul_soil",
  "dripstone_block",
  "dirt",
];
const blockTextures: Record<string, string> = {
  ...Object.fromEntries(simpleBlocks.map((id) => [id, block(id)])),
  ...Object.fromEntries(
    [
      "coal",
      "iron",
      "copper",
      "gold",
      "redstone",
      "lapis",
      "diamond",
      "emerald",
    ].map((ore) => [
      `deepslate_${ore}_ore`,
      block(`deepslate/deepslate_${ore}_ore`),
    ]),
  ),
  ancient_debris: block("ancient_debris_side"),
  basalt: block("basalt_side"),
  water: item("bucket_water"),
  flowing_water: item("bucket_water"),
  WATERLOGGED: item("bucket_water"),
  lava: item("bucket_lava"),
  flowing_lava: item("bucket_lava"),
  grass_block: block("grass_side_carried"),
  podzol: block("dirt_podzol_side"),
  mycelium: block("mycelium_side"),
  deepslate: block("deepslate/deepslate"),
  smooth_basalt: block("smooth_basalt"),
  mossy_cobblestone: block("cobblestone_mossy"),
};

const toolTextures: Record<string, string> = Object.fromEntries(
  (
    [
      ["wooden", "wood"],
      ["stone", "stone"],
      ["copper", "copper"],
      ["iron", "iron"],
      ["golden", "gold"],
      ["diamond", "diamond"],
      ["netherite", "netherite"],
    ] as const
  ).map(([id, file]) => [`${id}_pickaxe`, item(`${file}_pickaxe`)]),
);

const spawnEggs = new Set([
  "allay",
  "armadillo",
  "axolotl",
  "bat",
  "bee",
  "blaze",
  "bogged",
  "breeze",
  "camel",
  "cat",
  "cave_spider",
  "chicken",
  "cod",
  "cow",
  "creeper",
  "dolphin",
  "donkey",
  "drowned",
  "elder_guardian",
  "enderman",
  "endermite",
  "fox",
  "frog",
  "ghast",
  "glow_squid",
  "goat",
  "guardian",
  "hoglin",
  "horse",
  "husk",
  "iron_golem",
  "llama",
  "magma_cube",
  "mooshroom",
  "mule",
  "ocelot",
  "panda",
  "parrot",
  "phantom",
  "pig",
  "piglin",
  "piglin_brute",
  "pillager",
  "polar_bear",
  "pufferfish",
  "rabbit",
  "ravager",
  "salmon",
  "sheep",
  "shulker",
  "silverfish",
  "skeleton",
  "slime",
  "sniffer",
  "snow_golem",
  "spider",
  "squid",
  "stray",
  "strider",
  "turtle",
  "vex",
  "villager",
  "vindicator",
  "warden",
  "witch",
  "wither",
  "wolf",
  "zoglin",
  "zombie",
  "zombie_villager",
  "zombified_piglin",
]);
const eggAliases: Record<string, string> = {
  villager_v2: "villager",
  zombie_villager_v2: "zombie_villager",
  zombie_pigman: "zombified_piglin",
  evocation_illager: "evoker",
};
spawnEggs.add("evoker");

const short = (id: string) => id.replace(/^minecraft:/, "");

export function blockIcon(id: string): string {
  return id === "*"
    ? icons.commands
    : (blockTextures[short(id)] ?? icons.unknownBlock);
}
export function toolIcon(id: string): string {
  return toolTextures[short(id)] ?? icons.unknownItem;
}
export function mobIcon(id: string): string {
  if (id === "nothing") return icons.nothing;
  const name = eggAliases[short(id)] ?? short(id);
  return spawnEggs.has(name)
    ? item(`spawn_eggs/spawn_egg_${name}`)
    : icons.unknownMob;
}
