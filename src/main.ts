import { system, world, GameMode } from "@minecraft/server";
import type { Block, Player, ItemStack } from "@minecraft/server";
import config from "./config-store";
import customGenerator from "./custom-store";
import { registerConfigCommand } from "./config-ui";

registerConfigCommand();
const pendingRefills = new Set<string>();
function runOptional(label: string, action: () => void): void {
  try {
    action();
  } catch (error) {
    console.warn(`[CCBG] ${label} failed: ${error}`);
  }
}
function getBlockIfAvailable(
  dimension: Block["dimension"],
  location: Block["location"],
): Block | undefined {
  try {
    const { min, max } = dimension.heightRange;
    if (location.y < min || location.y > max) return undefined;
    if (!dimension.isChunkLoaded(location)) return undefined;
    return dimension.getBlock(location);
  } catch {
    return undefined;
  }
}

function pickWeighted(entries: { identifier: string; chance: number }[]) {
  let roll =
    Math.random() * entries.reduce((total, entry) => total + entry.chance, 0);
  for (const entry of entries) {
    roll -= entry.chance;
    if (roll < 0) return entry.identifier.toLowerCase();
  }
  return (entries[entries.length - 1]?.identifier.toLowerCase() ?? "minecraft:air");
}

function Generator(
  generatorType: number,
  generatorBlock: Block,
  player?: Player,
  tool?: ItemStack,
  previousBlock?: string,
) {
  if (generatorType === 0 && !player) return;
  if (
    generatorType === 0 &&
    config.disableGeneratorTag &&
    player?.hasTag(config.disableGeneratorTag)
  )
    return;
  const { dimension, location } = generatorBlock;

  const locations = [
    getBlockIfAvailable(dimension, { x: location.x + 1, y: location.y, z: location.z }),
    getBlockIfAvailable(dimension, { x: location.x - 1, y: location.y, z: location.z }),
    getBlockIfAvailable(dimension, { x: location.x, y: location.y, z: location.z + 1 }),
    getBlockIfAvailable(dimension, { x: location.x, y: location.y, z: location.z - 1 }),
    getBlockIfAvailable(dimension, { x: location.x, y: location.y + 1, z: location.z }),
    getBlockIfAvailable(dimension, { x: location.x, y: location.y - 1, z: location.z }),
  ];
  const [east, west, south, north, above, below] = locations;
  if (!east || !west || !south || !north || !above || !below) return;

  const Water = ["minecraft:flowing_water", "minecraft:water"];
  const Lava = ["minecraft:flowing_lava", "minecraft:lava"];
  let isCobblestoneGenerator = false;
  let isBasaltGenerator = false;
  let isCustomGenerator = false;
  let customGeneratorID = -1;

  customGenerator.generators.forEach((generator, i) => {
    if (
      customGenerator.enable &&
      customGeneratorID < 0 &&
      generator.left_block &&
      Array.isArray(generator.left_block) &&
      generator.left_block.length > 0 &&
      generator.right_block &&
      Array.isArray(generator.right_block) &&
      generator.right_block.length > 0
    ) {
      if (
        generator.left_block.includes(east.type.id) &&
        generator.right_block.includes(west.type.id)
      )
        isCustomGenerator = true;
      if (
        generator.left_block.includes(west.type.id) &&
        generator.right_block.includes(east.type.id)
      )
        isCustomGenerator = true;
      if (
        generator.left_block.includes(south.type.id) &&
        generator.right_block.includes(north.type.id)
      )
        isCustomGenerator = true;
      if (
        generator.left_block.includes(north.type.id) &&
        generator.right_block.includes(south.type.id)
      )
        isCustomGenerator = true;

      if (
        generator.left_block.includes("WATERLOGGED") &&
        east.isWaterlogged &&
        generator.right_block.includes(west.type.id)
      )
        isCustomGenerator = true;
      if (
        generator.left_block.includes("WATERLOGGED") &&
        west.isWaterlogged &&
        generator.right_block.includes(east.type.id)
      )
        isCustomGenerator = true;
      if (
        generator.left_block.includes("WATERLOGGED") &&
        south.isWaterlogged &&
        generator.right_block.includes(north.type.id)
      )
        isCustomGenerator = true;
      if (
        generator.left_block.includes("WATERLOGGED") &&
        north.isWaterlogged &&
        generator.right_block.includes(south.type.id)
      )
        isCustomGenerator = true;

      if (
        generator.left_block.includes(east.type.id) &&
        generator.right_block.includes("WATERLOGGED") &&
        west.isWaterlogged
      )
        isCustomGenerator = true;
      if (
        generator.left_block.includes(west.type.id) &&
        generator.right_block.includes("WATERLOGGED") &&
        east.isWaterlogged
      )
        isCustomGenerator = true;
      if (
        generator.left_block.includes(south.type.id) &&
        generator.right_block.includes("WATERLOGGED") &&
        north.isWaterlogged
      )
        isCustomGenerator = true;
      if (
        generator.left_block.includes(north.type.id) &&
        generator.right_block.includes("WATERLOGGED") &&
        south.isWaterlogged
      )
        isCustomGenerator = true;

      if (
        generator.under_block &&
        Array.isArray(generator.under_block) &&
        generator.under_block.length > 0 &&
        !generator.under_block.includes(below.type.id)
      )
        isCustomGenerator = false;

      if (isCustomGenerator) customGeneratorID = i;
    }
  });

  if (Water.includes(east.type.id) && Lava.includes(west.type.id))
    isCobblestoneGenerator = true;
  if (Water.includes(west.type.id) && Lava.includes(east.type.id))
    isCobblestoneGenerator = true;
  if (Water.includes(south.type.id) && Lava.includes(north.type.id))
    isCobblestoneGenerator = true;
  if (Water.includes(north.type.id) && Lava.includes(south.type.id))
    isCobblestoneGenerator = true;

  if (east.isWaterlogged && Lava.includes(west.type.id))
    isCobblestoneGenerator = true;
  if (west.isWaterlogged && Lava.includes(east.type.id))
    isCobblestoneGenerator = true;
  if (south.isWaterlogged && Lava.includes(north.type.id))
    isCobblestoneGenerator = true;
  if (north.isWaterlogged && Lava.includes(south.type.id))
    isCobblestoneGenerator = true;

  if ("minecraft:blue_ice" === east.type.id && Lava.includes(west.type.id))
    isBasaltGenerator = true;
  if ("minecraft:blue_ice" === west.type.id && Lava.includes(east.type.id))
    isBasaltGenerator = true;
  if ("minecraft:blue_ice" === south.type.id && Lava.includes(north.type.id))
    isBasaltGenerator = true;
  if ("minecraft:blue_ice" === north.type.id && Lava.includes(south.type.id))
    isBasaltGenerator = true;

  if (below.type.id !== "minecraft:soul_soil") isBasaltGenerator = false;

  if (!getBlockIfAvailable(dimension, location)?.isAir) {
    isCobblestoneGenerator = false;
    isBasaltGenerator = false;
    isCustomGenerator = false;
  }

  if (isCobblestoneGenerator || isBasaltGenerator || isCustomGenerator) {
    let generator = false;

    if (isCustomGenerator && customGenerator.enable) generator = true;
    if (!generator && isCobblestoneGenerator && config.cobblestone)
      generator = true;
    if (!generator && isBasaltGenerator && config.basalt) generator = true;

    if (!generator) return;

    let blocks: { identifier: string; chance: number }[] = [];
    if (isCobblestoneGenerator) blocks = config.cobblestoneGeneratorblocks;
    else if (isBasaltGenerator) blocks = config.basaltGeneratorblocks;

    if (config.enablePerDimensionGenerator && !isCustomGenerator) {
      switch (dimension.id) {
        case "minecraft:overworld":
          blocks = config.overworld;
          break;
        case "minecraft:nether":
          blocks = config.nether;
          break;
        case "minecraft:the_end":
          blocks = config.the_end;
          break;
      }
    }

    let tags: string[] = config.tags;
    let players: string[] = config.players;
    let particle: any = config.particle;
    let sound: any = config.sound;
    let commands: any = config.commands;
    let enableParticle = config.enableParticle;
    let enableSound = config.enableSound;
    let enableCommands = config.enableCommands;
    if (isCustomGenerator && customGenerator.enable) {
      const selectedCustom = customGenerator.generators[customGeneratorID];
      if (!selectedCustom) return;
      blocks = selectedCustom.blocks;

      if (selectedCustom.tags) tags = selectedCustom.tags;

      if (selectedCustom.players) players = selectedCustom.players;

      if (selectedCustom.commands) {
        enableCommands = true;
        commands = selectedCustom.commands;
      }

      if (selectedCustom.particle) {
        enableParticle = true;
        particle = selectedCustom.particle;
      }

      if (selectedCustom.sound) {
        enableSound = true;
        sound = selectedCustom.sound;
      }

      if (selectedCustom.events)
        switch (generatorType) {
          case 0:
            if (!selectedCustom.events.player) return;
            break;
          case 1:
            if (!selectedCustom.events.explosion) return;
            break;
          case 2:
            if (!selectedCustom.events.piston) return;
            break;
        }

      if (
        generatorType === 0 &&
        player?.getGameMode() === GameMode.Survival &&
        selectedCustom.tools?.length > 0 &&
        (!tool?.typeId || !selectedCustom.tools.includes(tool.typeId))
      )
        return;

      if (
        selectedCustom.dimension?.length > 0 &&
        !selectedCustom.dimension.includes(dimension.id)
      )
        return;
    }

    if (
      generatorType === 0 &&
      !isCustomGenerator &&
      player?.getGameMode() === GameMode.Survival &&
      config.tools.length > 0 &&
      (!tool?.typeId || !config.tools.includes(tool.typeId))
    )
      return;

    if (generatorType === 0) {
      if (tags.length > 0) {
        let hasTag = false;
        for (const tag of tags) if (player?.hasTag(tag)) hasTag = true;

        if (!hasTag && enableSound && config.noPermissionSound)
          player?.playSound(config.noPermissionSound);
        if (!hasTag) return;
      }
      if (players.length > 0 && player && !players.includes(player.name)) {
        player.playSound(config.noPermissionSound);
        return;
      }
    }

    if (blocks.length > 0) {
      const selectedBlock = pickWeighted(blocks);
      const refillKey = `${dimension.id}:${location.x},${location.y},${location.z}`;
      if (pendingRefills.has(refillKey)) return;
      pendingRefills.add(refillKey);

      let itemLocation = location.y;

      if (below.isAir) itemLocation = location.y - 1;
      if (above.isAir) itemLocation = location.y + 1;

      system.runTimeout(
        () => {
          try {
            if (!getBlockIfAvailable(dimension, location)?.isAir) return;

            if (config.teleportItemAndXP) {
              if (
                player &&
                player.getGameMode() === GameMode.Survival &&
                below.type.id !== "minecraft:hopper" &&
                dimension.getEntities({
                  location: location,
                  maxDistance: 3,
                  type: "minecraft:hopper_minecart",
                }).length === 0
              )
                runOptional("Item teleport", () =>
                  dimension.runCommand(
                    `execute positioned ${location.x} ${itemLocation} ${location.z} run tp @e[r=2,type=minecraft:item] ~~~`,
                  ),
                );

              if (player && player.getGameMode() === GameMode.Survival)
                runOptional("XP teleport", () =>
                  dimension.runCommand(
                    `execute positioned ${location.x} ${itemLocation} ${location.z} run tp @e[r=2,type=minecraft:xp_orb] ${player.location.x} ${player.location.y} ${player.location.z}`,
                  ),
                );
            }

          if (enableCommands && commands) {
            for (const command of commands) {
              if (
                previousBlock &&
                player &&
                (command.block === previousBlock || command.block === "*")
              )
                runOptional("Configured command", () =>
                  dimension.runCommand(
                    command.command.replaceAll("((PLAYER))", player.name),
                  ),
                );
              else if (command.block === "*" && !previousBlock)
                runOptional("Configured command", () =>
                  dimension.runCommand(command.command),
                );
            }
          }
          if (enableParticle && particle) {
            for (const [x, z] of [
              [location.x, location.z],
              [location.x + 1, location.z],
              [location.x + 1, location.z + 1],
              [location.x, location.z + 1],
            ])
              runOptional("Particle", () =>
                dimension.spawnParticle(particle.toLowerCase(), {
                  x,
                  y: location.y + 1.5,
                  z,
                }),
              );
          }
          if (enableSound && sound)
            runOptional("Sound", () =>
              dimension.playSound(sound.toLowerCase(), location),
            );
          dimension.runCommand(
            `setblock ${location.x} ${location.y} ${location.z} ${selectedBlock}`,
          );
          } finally {
            pendingRefills.delete(refillKey);
          }
        },
        Math.max(0.1, config.delay) * 20,
      );

      if (config.enableSummonMobs) {
        let mobs = config.mobs;
        const customMobs = isCustomGenerator
          ? customGenerator.generators[customGeneratorID]?.mobs
          : undefined;
        if (customMobs?.length) mobs = customMobs;

        if (mobs.length > 0) {
          const selectedMob = pickWeighted(mobs);

          system.runTimeout(
            () => {
              if (selectedMob !== "nothing")
                dimension.runCommand(
                  `summon ${selectedMob} ${location.x} ${location.y + 1} ${location.z}`,
                );
            },
            Math.max(0.1, config.delay) * 20 + 5,
          );
        }
      }
    }
  }
}

world.beforeEvents.playerBreakBlock.subscribe((event) => {
  if (!config.player) return;
  const previousBlock = `${event.block.type.id}`;

  system.runTimeout(
    () =>
      Generator(0, event.block, event.player, event.itemStack, previousBlock),
    1,
  );
});

world.afterEvents.blockExplode.subscribe((event) => {
  if (config.explosion) Generator(1, event.block);
});

world.afterEvents.pistonActivate.subscribe((event) => {
  if (!config.piston) return;
  const { dimension, location } = event.block;

  const locations = [
    getBlockIfAvailable(dimension, { x: location.x + 1, y: location.y, z: location.z }),
    getBlockIfAvailable(dimension, { x: location.x - 1, y: location.y, z: location.z }),
    getBlockIfAvailable(dimension, { x: location.x, y: location.y, z: location.z + 1 }),
    getBlockIfAvailable(dimension, { x: location.x, y: location.y, z: location.z - 1 }),
    getBlockIfAvailable(dimension, { x: location.x, y: location.y + 1, z: location.z }),
    getBlockIfAvailable(dimension, { x: location.x, y: location.y - 1, z: location.z }),
  ];

  for (const block of locations) {
    if (!block) return;
    if (block.isAir) Generator(2, block);
  }
});
