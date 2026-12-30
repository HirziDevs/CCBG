<div align="center">

# CCBG

**Custom cobblestone and basalt generators for Minecraft Bedrock.**

Customize which blocks, ores and mobs your generators create, with support for custom dimensions and generator layouts.

[![Minecraft Bedrock](https://img.shields.io/badge/Minecraft-Bedrock-62B47A?style=for-the-badge)](https://www.minecraft.net/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Script%20API-3178C6?style=for-the-badge&logo=typescript&logoColor=FFFFFF)](https://www.typescriptlang.org/)
[![Version](https://img.shields.io/badge/version-1.3.0-blue?style=for-the-badge)](https://github.com/HirziDevs/CCBG/releases)
![Minecraft Server API](https://img.shields.io/badge/Minecraft%20Server%20API-2.12.0-62B47A?style=for-the-badge)

[Documentation](https://docs.znproject.my.id/ccbg) · [Releases](https://github.com/HirziDevs/CCBG/releases) · [Discord](https://discord.znproject.my.id)

</div>

---

## About the project

CCBG is a Minecraft Bedrock addon that replaces the drops produced by cobblestone and basalt generators. It requires no player data changes and does not use command blocks or add extra blocks and entities that must first be crafted.

Build a normal generator, configure CCBG, and the addon handles it automatically.

## Features

- **Custom generator blocks:** choose which blocks can spawn and set weighted chances.
- **Cobblestone and basalt support:** configure both generator types independently.
- **Ores by default:** includes common ores and ancient debris.
- **Custom generators:** create layouts using different source blocks or waterlogged blocks.
- **Per-dimension configuration:** use separate block tables for the Overworld, Nether and The End.
- **Generator controls:** limit use by player, tags, tools and dimensions.
- **Events and effects:** react to player, explosion and piston events, with optional particles and sounds.
- **Mobs and commands:** optionally summon mobs or run commands for all blocks or specific blocks.
- **In-game settings:** operators can configure CCBG with `/ccbg:config`.
- **No extra dependencies:** compatible with addons that do not replace `player.json`.

## Video and Screenshots
<img width="1249" height="679" alt="ccbg_basalt" src="https://github.com/user-attachments/assets/a14bd1cc-d2e8-4836-860d-a48f9d5a7f53" />
<img width="1249" height="679" alt="ccbg_cobblestone" src="https://github.com/user-attachments/assets/f4fabf38-6323-48f6-b9bf-0655f55cf545" />

Check this video (click the image):

<a href="https://www.youtube.com/watch?v=sDB8kqgZz1w">
  <img alt="CCBG YouTube preview" src="https://usercontent.catto.pictures/hirzi/37cfaf78-d0f6-4064-8ad7-ac29517567cb.png" width="555"/>
</a>

## Requirements

- Minecraft Bedrock Edition 26.70 or newer.
- The Beta APIs experiment is not required.

## Getting started

### Download a release

Download the latest `.mcpack`, `.mcaddon` or `.zip` release from the [CCBG releases page](https://github.com/HirziDevs/CCBG/releases).

Import the `.mcpack` or `.mcaddon` file into Minecraft Bedrock Edition, then enable CCBG in the world behavior pack settings.

### Build it yourself

Building requires Node.js, npm and TypeScript.

```bash
npm install
npm run build
```

The build uses `tsconfig.json` and generates JavaScript under `scripts/`.

## Available scripts

| Command | Description |
| --- | --- |
| `npm run build` | Compile the TypeScript sources |
| `npm run package` | Build and create `.mcpack` and `.zip` files under `dist/` |
| `npm run watch` | Watch for source changes and compile |
| `npm run clean` | Remove generated scripts on Linux or macOS |
| `npm run cleanWin` | Remove generated scripts on Windows |

## Configuration

CCBG is configured in the following source files:

| File | Purpose |
| --- | --- |
| `src/config.ts` | Main generator settings, block tables, tools, effects and commands |
| `src/custom-generator.ts` | Custom generator layouts and custom block tables |
| `src/main.ts` | Generator detection and event handling |

The main configuration covers:

- Cobblestone and basalt generators
- Disable tags
- Player, explosion and piston events
- Required tools
- Block spawn delay
- Item and XP teleport behavior
- Particles and sounds
- Player and tag restrictions
- Weighted block tables
- Mob spawning
- Commands
- Per-dimension generators
- Custom generator layouts

Operators can open the in-game configuration menu with `/ccbg:config`. Saved
settings are stored per section in world dynamic properties and override the
matching values in `src/config.ts` until that section (or all settings) is reset
from the menu. Closing a form without submitting does not save its changes.

If a block identifier does not work, verify it with the `/setblock` command in-game. Add-ons can expose additional block and tool identifiers that CCBG can use.

## Documentation

The documentation is not up to date yet. You can find it at [docs.znproject.my.id/ccbg](https://docs.znproject.my.id/ccbg).
