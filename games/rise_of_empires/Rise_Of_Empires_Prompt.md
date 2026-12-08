AI GAME DEVELOPMENT MASTER PROMPT
RISE OF EMPIRES
3D HTML5 MEDIEVAL FANTASY STRATEGY BOARD GAME
You are an expert 3D game developer, technical designer, gameplay programmer, Blender artist, multiplayer engineer, and UI/UX designer.
Your task is to develop a complete, polished, professional-quality 3D HTML5 strategy board game called RISE OF EMPIRES.
This is a medieval fantasy turn-based strategy board game where two opposing armies battle across a 3D battlefield. Players select a faction, build an army from available units, deploy their pieces onto their side of the board, and take turns moving and attacking until one army is completely defeated.
The game must support:

1. Single-player matches against computer-controlled opponents.
2. Online multiplayer against other players using Supabase.
3. Persistent player profiles and progression.
4. Unlockable units and faction progression.
5. Matchmaking, public matches, private matches, and friend invitations.
6. Detailed 3D chess-style miniature game pieces created using Blender.
   IMPORTANT: This must be a fully playable game, not a prototype, mockup, or visual demonstration. All menus, buttons, gameplay mechanics, AI behavior, multiplayer systems, and progression systems must work.

---

1. TECHNOLOGY REQUIREMENTS
   Build the game using:
   • HTML5
   • CSS3
   • JavaScript or TypeScript
   • Three.js for 3D rendering.
   • WebGL rendering.
   • Blender for all major 3D game models.
   • GLB format for exported 3D assets.
   • Supabase for online multiplayer, authentication, profiles, databases, and persistent progression.
   • Supabase Realtime for multiplayer synchronization.
   • Supabase Edge Functions for secure server-side game operations.
   • IndexedDB or localStorage for appropriate local settings and temporary data.
   The game must be hosted on GitHub Pages and function entirely through a modern web browser.
   Do not require players to download or install anything.
   Create a modular project architecture that makes it easy to add new units, factions, maps, abilities, and features in future updates.
   Recommended project structure:
   /RiseOfEmpires
   /assets
   /models
   /units
   /environment
   /props
   /effects
   /textures
   /audio
   /ui
   /icons
   /blender
   /units
   /environment
   /props
   /src
   /core
   /board
   /combat
   /units
   /factions
   /ai
   /multiplayer
   /supabase
   /progression
   /ui
   /audio
   /supabase
   /functions
   /migrations
   /styles
   /index.html
   /README.md
   Preserve existing functionality when adding or changing systems.

---

2. BLENDER 3D GAME ASSET DEVELOPMENT RULES
   You have access to Blender through the Blender MCP connection.
   Whenever the game requires 3D assets:
1. Use Blender to create actual 3D models, not flat images pretending to be 3D.
1. Create detailed, polished, original game-ready models.
1. Use appropriate geometry, materials, textures, lighting and UV mapping.
1. Optimize geometry and materials for real-time HTML5 gaming.
1. Use separate objects and materials when appropriate.
1. Create rigs and animations when required.
1. Keep model origins, scale, rotations and naming consistent.
1. Save editable Blender projects in the project's blender folder.
1. Export finished models in GLB format.
1. Place exported models in the appropriate assets/models folder.
1. Verify that exported models load correctly in Three.js.
1. Preserve existing game functionality when integrating new models.
   Visual Quality
   Do not rush model creation.
   Prioritize:
   • Polished silhouettes.
   • Interesting details.
   • Clean materials.
   • Consistent art direction.
   • Recognizable character designs.
   • Detailed weapons and armor.
   • High-quality miniature bases.
   • Visually distinct factions.
   • Professional lighting and presentation.
   Performance
   • Avoid unnecessarily high polygon counts.
   • Use texture atlases where appropriate.
   • Reuse materials.
   • Optimize animations.
   • Use efficient GLB exports.
   • Consider mobile device performance.
   • Use instancing where appropriate.
   • Avoid excessive draw calls.
   Workflow
   Create → Preview → Inspect → Refine → Optimize → Export → Integrate → Test.
   Never overwrite existing game assets without permission.

---

3. OVERALL GAME CONCEPT
   RISE OF EMPIRES is a 3D turn-based tactical board game inspired by traditional tabletop strategy games and chess.
   Two players command opposing medieval fantasy armies.
   Each player chooses a faction and constructs an army using available units.
   Players deploy their units onto their respective sides of the battlefield before the match begins.
   Once deployment is complete:
   • The game randomly determines who goes first.
   • Players alternate turns.
   • Players move their units across the battlefield.
   • Units have different movement distances.
   • Units have different attack ranges.
   • Units have individual health, attack, and defense attributes.
   • Attacks are determined using dice rolls.
   • Special abilities give individual units unique tactical advantages.
   • Defeated units are permanently removed from that match.
   Victory Condition
   The objective is to eliminate every unit belonging to the opposing army.
   The player whose entire army is defeated loses.
   The player who eliminates the opposing army wins the match.
   There should be no arbitrary turn limit that ends a match before the victory condition is reached.
   Include a resignation option and a draw/disconnection resolution system.

---

4. 3D BOARD AND BATTLEFIELD DESIGN
   The battlefield should look like a beautiful physical medieval fantasy tabletop board.
   Board Design
   Create a 3D square grid board.
   Recommended starting configuration:
   • 10 x 10 playable grid.
   • 100 individual spaces.
   • Two opposing deployment zones.
   • Two clearly distinguishable team sides.
   • Each square must be selectable.
   • Each square must support a 3D unit miniature.
   • Grid coordinates should be visible when useful.
   Create a detailed medieval battlefield environment.
   Visual elements:
   • Stone or dark wooden board surface.
   • Ornamental borders.
   • Medieval kingdom emblems.
   • Decorative gold and silver trim.
   • Engraved grid lines.
   • Detailed terrain around the board.
   • Medieval castle architecture in the background.
   • Flags and banners representing the two opposing armies.
   The board should look like an expensive tabletop strategy game.
   Battlefield Themes
   Create multiple selectable battlefield environments:
1. Royal Castle Courtyard.
1. Frozen Northern Fortress.
1. Enchanted Forest.
1. Volcanic Wasteland.
1. Ancient Desert Kingdom.
1. Haunted Graveyard.
1. Dwarven Mountain Stronghold.
1. Celestial Temple.
   Each map should have its own:
   • 3D environment.
   • Lighting.
   • Ground materials.
   • Background scenery.
   • Atmospheric effects.
   • Decorative elements.
   Maps should not change gameplay rules unless a specific map modifier is enabled.
   Camera
   Use a polished 3D camera system.
   Requirements:
   • Default elevated isometric camera.
   • Ability to rotate around the battlefield.
   • Ability to zoom in and out.
   • Smooth camera movement.
   • Ability to focus on selected units.
   • Camera angle must clearly show the entire board.
   • Responsive camera controls for desktop and mobile.
   Do not allow camera movement to interfere with selecting or moving pieces.

---

5. 3D GAME PIECE DESIGN
   This is one of the most important parts of the game.
   All units should resemble detailed chess pieces or collectible tabletop miniatures.
   They should NOT look like ordinary full-sized video game characters standing on a flat map.
   Each unit should have:
   • A miniature-style base.
   • A detailed 3D character or creature.
   • Recognizable weapons and armor.
   • Faction-specific colors.
   • Unique silhouettes.
   • Individual visual identity.
   • A consistent miniature scale.
   For example:
   A Swordsman should look like a miniature knight holding a sword and shield.
   An Archer should have a bow, arrows, armor, and an appropriate miniature base.
   A Dragon Rider should feature a miniature dragon and mounted warrior.
   A Treant should look like a miniature magical tree creature.
   A Trebuchet should be a detailed miniature siege machine.
   The King should look like an elaborate royal chess king piece, but with detailed medieval armor, a crown, and a weapon.
   Unit Bases
   Every piece should have a base that fits its size.
   Base designs should:
   • Have consistent circular or decorative shapes.
   • Display the owning player's faction color.
   • Include subtle faction emblems.
   • Have selection highlights.
   • Show health information when selected.
   Larger creatures and siege machines may use larger bases and occupy multiple grid spaces only if their gameplay footprint is explicitly defined.
   Team Identification
   Player 1 and Player 2 must be visually distinguishable.
   Use:
   • Team-colored base rings.
   • Faction banners.
   • Small ownership indicators.
   • Distinct faction armor materials.
   Do not simply recolor every unit. Each faction should have its own visual identity.
   Unit Animations
   Create appropriate animations for:
   • Idle.
   • Movement.
   • Attack.
   • Taking damage.
   • Blocking.
   • Critical hit.
   • Defeat.
   • Special ability activation.
   Use subtle idle animations to make the pieces feel alive.
   Animations should be short, polished, and appropriate for a tabletop strategy game.

---

6. UNIT ROSTER – 60 PLAYABLE UNIT TYPES
   Implement all 60 units listed below.
   Each unit must have its own:
   • 3D Blender model.
   • Health.
   • Attack.
   • Defense.
   • Movement range.
   • Attack range.
   • Attack speed.
   • Unit cost.
   • Special ability.
   • Unit class.
   • Rarity.
   • Faction availability.
   • Unlock requirements.
   All units must be balanced for turn-based gameplay.
   CATEGORY 1: INFANTRY – GROUND SOLDIERS
1. Swordsman – Basic melee infantry unit with balanced attack and defense.
1. Spearman – Uses a long spear for extended melee reach and keeping enemies at a distance.
1. Axeman – Heavy melee damage, especially effective against armored units.
1. Mace Warrior – Uses a heavy mace to deliver powerful armor-breaking attacks.
1. Duelist – Fast fighter who specializes in quick attacks, agility, and dodging.
1. Shield Guard – Defensive infantry unit with excellent blocking and damage resistance.
   CATEGORY 2: RANGED UNITS – DISTANCE ATTACKERS
1. Archer – Standard ranged attacker who fires arrows at enemies from a distance.
1. Crossbowman – Powerful ranged attacker with slower firing speed but greater damage.
1. Mounted Archer – Mobile ranged attacker who fires arrows while riding a horse.
1. Javelin Thrower – Throws powerful javelins at medium range, capable of piercing armor.
1. Slinger – Fast and inexpensive ranged unit that attacks with stones.
1. Fire Archer – Fires flaming arrows that deal additional fire damage.
   CATEGORY 3: CAVALRY – MOUNTED UNITS
1. Knight Cavalry – Heavily armored knight riding a warhorse, specializing in powerful charges.
1. Light Cavalry – Fast-moving mounted unit specializing in flanking and quick attacks.
1. Heavy Horseman – Powerful mounted warrior with high health and devastating impact attacks.
1. Royal Cavalier – Elite cavalry unit with exceptional armor, weapons, and defensive capabilities.
1. Charioteer – Fast-moving chariot unit capable of disrupting enemy formations.
1. Wolf Rider – Fantasy cavalry unit riding a giant wolf, featuring quick movement and attacks.
   CATEGORY 4: HEAVY UNITS – ELITE WARRIORS
1. Warhammer Brute – Massive warrior wielding a giant hammer capable of dealing enormous melee damage.
1. Greatsword Knight – Elite knight wielding a massive two-handed sword with powerful sweeping attacks.
1. Berserker – Aggressive warrior who becomes more dangerous as their health decreases.
1. Paladin – Heavily armored holy warrior with high defense and protective support abilities.
1. Black Knight – Elite heavily armored warrior with exceptional defense and powerful melee attacks.
1. Executioner – Brutal warrior specializing in powerful attacks against weakened opponents.
   CATEGORY 5: SUPPORT UNITS – BATTLEFIELD SPECIALISTS
1. Standard Bearer – Carries the army's banner and boosts the abilities of nearby friendly units.
1. Field Medic – Provides battlefield healing to nearby friendly soldiers.
1. War Horn – Uses a battle horn to temporarily increase the attack speed and morale of nearby troops.
1. Commander – Experienced military leader who improves the performance of nearby friendly units.
1. Engineer – Battlefield specialist who can construct defensive structures and fortifications.
1. Battle Monk – Support fighter who combines defensive combat abilities with healing and protective buffs.
   CATEGORY 6: SIEGE UNITS – BATTLEFIELD MACHINES
1. Battering Ram – Heavy siege machine designed to deal significant damage to structures and defenses.
1. Trebuchet – Long-range siege weapon that launches massive projectiles capable of damaging groups of enemies.
1. Siege Tower – Large mobile structure that provides protection and battlefield access for troops.
1. Ballista – Large crossbow-like siege weapon that fires powerful piercing projectiles.
1. Catapult – Siege weapon that launches heavy projectiles capable of dealing area damage.
1. War Wagon – Armored mobile vehicle that provides protection and defensive support to nearby troops.
   CATEGORY 7: FANTASY UNITS – MAGICAL WARRIORS
1. Fire Mage – Spellcaster who launches fire attacks and deals area damage.
1. Ice Mage – Uses ice magic to slow down enemy movement and attacks.
1. Storm Mage – Controls lightning and delivers chain lightning attacks against multiple enemies.
1. Druid – Nature-based spellcaster who heals and supports friendly troops.
1. Necromancer – Dark spellcaster capable of summoning temporary skeleton allies.
1. Battle Mage – Combines traditional melee combat with powerful magical attacks.
   CATEGORY 8: UNIQUE UNITS – UNUSUAL BATTLEFIELD PIECES
1. Stone Golem – Massive magical stone creature with extremely high health and defensive capabilities.
1. Dragon Rider – Elite warrior riding a dragon, capable of flying over the battlefield and attacking enemies.
1. War Bear – Giant armored bear with powerful charging attacks and high damage resistance.
1. Skeleton Warrior – Cheap fantasy infantry unit with basic weapons and relatively low health.
1. Assassin – Fast and fragile specialist who excels at surprise attacks and eliminating vulnerable targets.
1. Troll – Large creature with enormous strength, high health, and powerful melee attacks.
1. Falconer – Battlefield scout who uses a trained falcon to reveal enemy positions.
1. Champion – Powerful unique hero unit with exceptional combat abilities and stats.
1. Boar Rider – Mounted warrior riding a giant boar, specializing in charges that disrupt enemy formations.
1. Minotaur – Massive horned warrior wielding a powerful weapon with devastating melee attacks.
1. Griffin Rider – Flying cavalry unit riding a griffin, combining mobility with powerful aerial attacks.
1. Shadow Ranger – Stealthy ranged specialist who can remain hidden and attack from a distance.
1. Ogre – Extremely strong and durable creature with slow movement and devastating attacks.
1. Treant – Giant living tree creature with high health and powerful defensive abilities.
1. Holy Guardian – Elite magical warrior wielding a glowing holy weapon with exceptional defensive abilities.
1. Spectral Knight – Ghostly armored warrior with supernatural abilities and ethereal attacks.
1. Phoenix – Rare magical flying creature with powerful fire-based attacks.
1. The King – Special army leader unit with unique abilities that can influence the entire battlefield.

---

7. UNIT ATTRIBUTES AND GAMEPLAY BALANCING
   Every unit must have the following attributes:
   • Health: Maximum amount of damage the unit can withstand.
   • Attack: Base attack damage.
   • Defense: Amount of incoming damage reduced.
   • Movement: Maximum number of grid spaces the unit can move during a turn.
   • Attack Range: Maximum grid distance at which the unit can attack.
   • Attack Speed: Determines attack characteristics and any applicable status effects.
   • Unit Cost: Army-building points required to deploy the unit.
   • Special Ability: Unique gameplay ability.
   • Unit Class: Infantry, Ranged, Cavalry, Heavy, Support, Siege, Fantasy, or Unique.
   • Rarity: Common, Uncommon, Rare, Epic, or Legendary.
   Create a centralized unit database.
   Do not hardcode individual unit stats throughout the game.
   All unit statistics must be stored in a reusable configuration system.
   Initial Balance Requirements
   Use sensible starting values and playtest them.
   Example:
   Swordsman:
   • Health: 100
   • Attack: 20
   • Defense: 10
   • Movement: 3
   • Attack Range: 1
   • Class: Infantry
   • Rarity: Common
   Archer:
   • Health: 65
   • Attack: 25
   • Defense: 5
   • Movement: 2
   • Attack Range: 4
   • Class: Ranged
   • Rarity: Common
   Knight Cavalry:
   • Health: 140
   • Attack: 35
   • Defense: 15
   • Movement: 5
   • Attack Range: 1
   • Class: Cavalry
   • Rarity: Uncommon
   Stone Golem:
   • Health: 250
   • Attack: 40
   • Defense: 35
   • Movement: 1
   • Attack Range: 1
   • Class: Unique
   • Rarity: Epic
   These are starting examples, not final balancing restrictions.

---

8. TURN-BASED MOVEMENT SYSTEM
   Movement is one of the most important gameplay systems.
   When a player selects a friendly unit:
   • Highlight the selected unit.
   • Display its movement range.
   • Highlight all valid movement squares.
   • Show occupied squares as unavailable.
   • Show enemy units as potential attack targets when appropriate.
   Players must be able to click or tap a highlighted square to move their unit.
   Movement Rules
   • Each unit has an individual movement allowance.
   • Movement is calculated using grid spaces.
   • A unit cannot move through occupied spaces unless its ability explicitly allows it.
   • Units cannot move outside the board.
   • Units cannot move into an invalid deployment or restricted area.
   • Flying units may ignore certain terrain restrictions.
   • Movement must be validated by the game rules.
   • Players cannot move enemy units.
   Use pathfinding such as A\* where appropriate.
   Display the movement path before confirming movement.
   Movement should be animated smoothly in 3D.
   Turn Action Rules
   Each player's turn consists of:
1. Select one friendly unit and perform one legal movement action, if desired.
1. Perform one legal attack action, if desired.
1. Activate an eligible special ability when allowed.
1. End the turn.
   A player may move one unit and attack with one unit during the same turn. The attacking unit can be the moved unit if it still has a legal attack available.
   A player may also skip movement or attack.
   Do not allow unlimited movement or unlimited attacks in one turn.
   Display clearly which actions have already been used.

---

9. ATTACK SYSTEM AND DICE MECHANICS
   Combat must use an actual dice-based attack system.
   When a player selects an enemy unit within attack range, display an attack preview.
   Show:
   • Attacking unit.
   • Target unit.
   • Base attack value.
   • Target defense.
   • Attack range.
   • Potential damage.
   • Dice roll animation.
   Dice System
   Use a virtual six-sided dice.
   The dice determines the attack quality:
   • Roll 1–2: Weak Hit.
   • Roll 3–4: Medium Hit.
   • Roll 5: Hard Hit.
   • Roll 6: Critical Hit.
   Suggested damage multipliers:
   Dice result Hit type Damage multiplier
   1–2 Weak 0.50x
   3–4 Medium 1.00x
   5 Hard 1.50x
   6 Critical 2.00x
   Calculate damage using:
   Final Damage = (Base Attack × Dice Multiplier) - Effective Defense
   Minimum damage must be at least 1 when an attack successfully connects.
   Apply special unit abilities and faction modifiers after the basic calculation.
   Critical hits should have an exciting visual presentation.
   Dice Animation
   Create a 3D dice object that:
   • Rolls across a small presentation area.
   • Shows realistic rolling animation.
   • Stops on the final result.
   • Displays the hit category.
   • Displays the calculated damage.
   Use a deterministic, server-validated dice result for online matches. Never trust a client-submitted dice result.
   Do not allow players to manipulate dice outcomes.

---

10. HEALTH AND DAMAGE SYSTEM
    Every unit has its own health.
    Display a health bar when:
    • A unit is selected.
    • A unit takes damage.
    • A unit is inspected.
    • A unit is targeted for an attack.
    Health bars should show:
    • Current health.
    • Maximum health.
    • Percentage remaining.
    Use clear visual indicators for:
    • Healthy units.
    • Damaged units.
    • Critically damaged units.
    When health reaches zero:
    • Play the defeat animation.
    • Remove the unit from the active battlefield.
    • Update the army count.
    • Update the match state.
    • Play a visual effect appropriate to the unit.
    Do not allow defeated units to return unless an explicitly defined special ability permits summoning a new temporary unit.

---

11. UNIT SPECIAL ABILITIES
    Every unit must have a meaningful special ability.
    Examples:
    • Berserker: Gains attack strength as health decreases.
    • Paladin: Provides defensive buffs to nearby allies.
    • Field Medic: Heals a friendly unit.
    • Standard Bearer: Increases nearby allies' combat effectiveness.
    • Ice Mage: Slows an enemy unit.
    • Fire Mage: Deals area damage.
    • Necromancer: Summons a temporary Skeleton Warrior.
    • Assassin: Has a special high-damage attack against isolated targets.
    • Treant: Can create temporary defensive terrain.
    • Dragon Rider: Can fly over ground obstacles.
    • Falconer: Reveals hidden enemy units.
    • Engineer: Builds a temporary defensive structure.
    • King: Provides a leadership bonus to friendly units.
    Each ability must have:
    • An activation rule.
    • A range.
    • An effect.
    • A cooldown or usage restriction where appropriate.
    • Clear visual feedback.
    • A description in the unit information panel.
    Do not allow abilities to break the basic turn-action rules.

---

12. FACTION SYSTEM – 10 PLAYABLE FACTIONS
    At the beginning of every match, each player chooses a faction.
    Each faction must have:
    • A unique emblem.
    • Unique visual identity.
    • A faction color palette.
    • A faction leader.
    • Unique faction bonuses.
    • Exclusive units.
    • Shared units.
    • Unique strengths and weaknesses.
    • A faction description.
    Create a visually impressive faction selection screen.
    Players should be able to inspect each faction before selecting it.
    FACTION 1: KINGDOM OF VALOR
    Theme: Honor & Defense
    Colors: Royal Blue, Gold, Silver
    Army Identity: Noble knights, royal guards, and disciplined soldiers.
    Strengths: Strong defense and balanced armies.
    Weaknesses: No extreme specialization; relies on balanced tactics.
    Signature Units:
    • Royal Cavalier
    • Paladin
    • Holy Guardian
    Description:
    A powerful kingdom built on honor, loyalty, and tradition. Its knights are among the most disciplined warriors in the known realms. The Kingdom of Valor believes in protecting its people and maintaining peace throughout the kingdoms.
    FACTION 2: THE SHADOW LEGION
    Theme: Darkness & Destruction
    Colors: Black, Crimson, Dark Steel
    Army Identity: Dark knights, assassins, and cursed warriors.
    Strengths: High damage and aggressive attacks.
    Weaknesses: Lower defensive capabilities.
    Signature Units:
    • Black Knight
    • Assassin
    • Spectral Knight
    Description:
    A ruthless military empire ruled by a mysterious warlord. Its armies rely on fear, overwhelming force, and brutal warriors. The Shadow Legion seeks to conquer every kingdom and establish an age of darkness.
    FACTION 3: THE FROSTBORN CLANS
    Theme: Strength & Endurance
    Colors: Ice Blue, White, Steel, Fur
    Army Identity: Northern warriors, berserkers, and giant beasts.
    Strengths: High health and powerful melee attacks.
    Weaknesses: Slower movement and limited ranged options.
    Signature Units:
    • Berserker
    • War Bear
    • Axeman
    Description:
    Fierce warriors from the frozen northern mountains. Hardened by brutal winters and endless battles, the Frostborn Clans fear no opponent. Their armies are built around raw strength, endurance, and devastating close-range combat.
    FACTION 4: THE EMERALD COVENANT
    Theme: Nature & Precision
    Colors: Forest Green, Gold, Brown
    Army Identity: Elven warriors, archers, druids, and forest creatures.
    Strengths: Ranged attacks, mobility, and healing.
    Weaknesses: Weaker frontline units.
    Signature Units:
    • Shadow Ranger
    • Druid
    • Treant
    Description:
    Guardians of ancient forests who fight to protect their sacred lands. Their warriors combine extraordinary precision with powerful nature magic. The Emerald Covenant uses the forest itself as an ally on the battlefield.
    FACTION 5: THE IRONFORGE DOMINION
    Theme: Armor & Engineering
    Colors: Bronze, Iron, Dark Red
    Army Identity: Dwarven warriors, engineers, and siege machines.
    Strengths: Heavy armor and powerful siege units.
    Weaknesses: Slow movement and expensive units.
    Signature Units:
    • Warhammer Brute
    • Engineer
    • Ballista
    Description:
    A powerful mountain kingdom famous for its master blacksmiths and legendary engineering. Its armies bring some of the toughest armor and deadliest war machines to battle. Ironforge warriors believe that superior craftsmanship wins wars.
    FACTION 6: THE SUNFIRE SULTANATE
    Theme: Speed & Mobility
    Colors: Gold, Orange, Ivory, Red
    Army Identity: Desert warriors, mounted fighters, and fire magic.
    Strengths: Fast movement and powerful cavalry.
    Weaknesses: Lower durability and weaker defensive units.
    Signature Units:
    • Light Cavalry
    • Javelin Thrower
    • Fire Mage
    Description:
    A wealthy desert empire whose armies travel swiftly across the battlefield. Its commanders specialize in mobile warfare, cavalry charges, and devastating surprise attacks. The Sunfire Sultanate controls vast desert territories and ancient trade routes.
    FACTION 7: THE UNDYING KINGDOM
    Theme: Undead & Summoning
    Colors: Bone White, Black, Purple, Sickly Green
    Army Identity: Skeletons, necromancers, ghosts, and cursed knights.
    Strengths: Summoning and overwhelming numbers.
    Weaknesses: Weaker individual units and reliance on magical support.
    Signature Units:
    • Skeleton Warrior
    • Necromancer
    • Spectral Knight
    Description:
    An ancient kingdom ruled by an immortal monarch. Its armies are made up of fallen warriors who have been brought back to serve their eternal ruler. The Undying Kingdom believes death is merely another weapon of war.
    FACTION 8: THE DRAGONCREST EMPIRE
    Theme: Fire & Power
    Colors: Crimson, Gold, Black
    Army Identity: Dragon riders, fire warriors, and elite knights.
    Strengths: Powerful elite units and area attacks.
    Weaknesses: Expensive units and smaller army sizes.
    Signature Units:
    • Dragon Rider
    • Phoenix
    • Fire Archer
    Description:
    An empire that has built its power around the legendary dragons. Its warriors are feared for their mastery of fire and their mighty flying creatures. Dragoncrest rulers believe that only the strongest deserve to rule.
    FACTION 9: THE SAVAGE HORDE
    Theme: Brute Force & Chaos
    Colors: Dark Green, Bronze, Charcoal
    Army Identity: Orcs, trolls, ogres, and giant beasts.
    Strengths: High damage and powerful charging units.
    Weaknesses: Limited ranged options and weaker battlefield support.
    Signature Units:
    • Ogre
    • Troll
    • Minotaur
    Description:
    A massive alliance of savage tribes united under a single war chief. Its armies favor overwhelming strength and terrifying battlefield monsters. The Savage Horde respects strength above everything and seeks to dominate the kingdoms through sheer force.
    FACTION 10: THE CELESTIAL ORDER
    Theme: Magic & Divine Power
    Colors: White, Silver, Celestial Blue
    Army Identity: Holy warriors, battle monks, magical guardians, and mythical creatures.
    Strengths: Healing, buffs, and defensive magic.
    Weaknesses: Lower damage output and reliance on support abilities.
    Signature Units:
    • Holy Guardian
    • Battle Monk
    • Griffin Rider
    Description:
    A mysterious order of warriors devoted to protecting the balance of the realms. Its armies combine ancient magic with extraordinary discipline and powerful defensive abilities. The Celestial Order believes its purpose is to prevent any single kingdom from controlling the world.
    Faction Design Requirements
    Each faction must eventually have:
    • One unique faction leader.
    • Two exclusive legendary units.
    • Three faction-exclusive regular units.
    • Five to eight shared units available to multiple factions.
    • One unique faction ability.
    • Individual strengths and weaknesses.
    • Unique faction emblems and artwork.
    Make sure the faction-specific units are implemented consistently with the 60-unit roster. Do not invent additional units that do not exist in the unit database without explicitly adding them to the roster.

---

13. ARMY BUILDING AND UNIT SELECTION
    Before every match, players must build their army.
    Create a dedicated Army Builder screen.
    The player selects:
1. Faction.
1. Available units.
1. Number of each unit.
1. Total army composition.
   Army Point System
   Each unit has a deployment point cost.
   Example:
   • Swordsman: 10 points.
   • Archer: 12 points.
   • Shield Guard: 15 points.
   • Knight Cavalry: 25 points.
   • Paladin: 30 points.
   • Dragon Rider: 60 points.
   These are initial examples.
   Set an initial army budget of 200 points.
   Players cannot exceed the army point budget.
   Include a maximum deployment capacity of 12 units initially.
   The army builder must show:
   • Available units.
   • Locked units.
   • Unit descriptions.
   • Unit statistics.
   • Unit rarity.
   • Unit cost.
   • Selected army.
   • Remaining army points.
   • Total number of units.
   Players must be able to add and remove units before confirming their army.
   Do not allow locked units to be selected.

---

14. UNIT UNLOCKING AND PROGRESSION
    Do not make all 60 units available at the beginning.
    Each player should begin with a selection of basic units.
    Starting Unit Availability
    Every faction should have access to a few basic units from the beginning.
    Recommended starting availability:
    • Swordsman.
    • Spearman.
    • Archer.
    • Shield Guard.
    • Axeman.
    • Slinger.
    • Basic faction-specific infantry.
    Some units should be unlocked through progression.
    Unit Rarity
    Use five rarity levels:
    • Common.
    • Uncommon.
    • Rare.
    • Epic.
    • Legendary.
    The rarity system should influence unlock costs and availability.
    Unlocking
    Players spend virtual gold coins to unlock additional units.
    Every unit should have its own unlock cost.
    Higher rarity units should generally cost more.
    Show a detailed unit unlock screen with:
    • 3D model preview.
    • Unit description.
    • Unit stats.
    • Special ability.
    • Rarity.
    • Unlock price.
    • Unlock button.
    Once unlocked, the unit remains available permanently for that player's account.
    Faction-exclusive units should only be usable with their corresponding faction.

---

15. MATCH SETUP AND DEPLOYMENT
    Once both players finish building their armies, begin deployment.
    Display the 3D battlefield.
    Each player receives their own deployment zone.
    The deployment zone should cover the first two rows on their respective side of the board.
    Players must position their units before the match begins.
    Deployment rules:
    • Units can only be placed in their own deployment zone.
    • Two units cannot occupy the same square.
    • Units must fit their designated board footprint.
    • Players must deploy all selected units before confirming.
    • Players may reposition units freely during deployment.
    • Players cannot see the opponent's deployment choices until the deployment phase ends.
    After both players confirm:
1. Lock the deployment.
1. Reveal both armies.
1. Display a short battlefield introduction.
1. Randomly determine the first player.
1. Begin the first turn.
   Display the current player clearly.

---

16. SINGLE-PLAYER MODE
    Create a full single-player experience against computer-controlled opponents.
    Difficulty Levels
    Include:
1. Easy.
1. Normal.
1. Hard.
1. Expert.
   AI Behavior
   The computer opponent must:
   • Select a faction.
   • Build a valid army.
   • Deploy its units strategically.
   • Move units intelligently.
   • Protect vulnerable units.
   • Use ranged units appropriately.
   • Use special abilities.
   • Attack enemies within range.
   • Avoid obviously disadvantageous trades.
   • Prioritize victory.
   AI difficulty should influence decision-making quality, not secretly manipulate dice outcomes.
   Use a tactical evaluation system that considers:
   • Unit health.
   • Enemy health.
   • Movement.
   • Attack opportunities.
   • Unit value.
   • Position.
   • Threat range.
   • Support bonuses.
   • Victory conditions.
   The AI should understand that losing valuable units unnecessarily is a bad tactical decision.
   Do not make the AI wait excessively between turns.
   Use short, natural delays to make its turns feel believable.
   Single-player matches must work without an internet connection once the game assets are loaded, except for account-based progression synchronization.

---

17. ONLINE MULTIPLAYER – SUPABASE
    Online multiplayer is a major feature.
    Use Supabase for:
    • Player authentication.
    • Player profiles.
    • Player progression.
    • Unit unlocks.
    • Matchmaking.
    • Public matches.
    • Private matches.
    • Match history.
    • Leaderboards.
    • Multiplayer game-state synchronization.
    Use an architecture similar to the online multiplayer system developed for my Droid Factory game.
    Support both public matchmaking and private hosting/joining.
    Supabase Architecture
    Use:
    • Supabase Authentication.
    • Supabase PostgreSQL database.
    • Supabase Realtime.
    • Supabase Edge Functions.
    • Row Level Security.
    • Server-side match validation.
    The game is hosted on GitHub Pages.
    Never place the Supabase service-role key inside client-side JavaScript.
    The browser should only contain:
    • Supabase project URL.
    • Supabase publishable key.
    All privileged operations must run through secure Edge Functions.
    Supabase Setup Instructions
    The development process MUST include detailed, beginner-friendly instructions for setting up Supabase.
    Do not assume that Supabase is already configured.
    Provide instructions for:
1. Creating a new Supabase project.
1. Selecting the project region.
1. Retrieving the project URL.
1. Retrieving the publishable key.
1. Configuring environment variables.
1. Installing the Supabase JavaScript client.
1. Configuring authentication.
1. Creating database tables.
1. Creating database relationships.
1. Enabling Row Level Security.
1. Creating RLS policies.
1. Enabling required Realtime functionality.
1. Creating Edge Functions.
1. Configuring server-side secrets.
1. Deploying Edge Functions.
1. Testing public matchmaking.
1. Testing private matchmaking.
1. Testing multiplayer synchronization.
1. Connecting the game to GitHub Pages.
   Include the actual SQL scripts needed to create the database.
   Include the actual Edge Function code required for the multiplayer systems.
   Do not simply tell me to configure Supabase. Build the required implementation and provide clear instructions.
   Supabase Database Structure
   Create the following tables.
   profiles
   Stores player account information.
   Fields:
   • id: UUID referencing auth.users.
   • username.
   • display_name.
   • avatar_url.
   • level.
   • experience.
   • gold_balance.
   • wins.
   • losses.
   • draws.
   • total_matches.
   • created_at.
   • updated_at.
   player_units
   Stores unlocked units.
   Fields:
   • id.
   • player_id.
   • unit_id.
   • faction_id.
   • unlocked_at.
   • unlock_source.
   player_factions
   Stores faction progression.
   Fields:
   • id.
   • player_id.
   • faction_id.
   • faction_level.
   • experience.
   • unlocked_at.
   matches
   Stores match information.
   Fields:
   • id.
   • match_code.
   • match_type.
   • status.
   • player_one_id.
   • player_two_id.
   • active_player_id.
   • winner_id.
   • board_state.
   • current_turn.
   • created_at.
   • started_at.
   • completed_at.
   match_players
   Stores information about players participating in matches.
   Fields:
   • id.
   • match_id.
   • player_id.
   • faction_id.
   • army_configuration.
   • deployment_ready.
   • result.
   • reward_amount.
   matchmaking_queue
   Stores players searching for public matches.
   Fields:
   • id.
   • player_id.
   • selected_faction.
   • preferred_game_mode.
   • status.
   • created_at.
   match_events
   Stores validated match actions.
   Fields:
   • id.
   • match_id.
   • player_id.
   • turn_number.
   • event_type.
   • event_data.
   • created_at.
   Use appropriate UUIDs, foreign keys, indexes, constraints, and timestamps.
   Create any additional tables needed for reliable multiplayer and progression.
   Authentication and Player Profiles
   Players should be able to:
   • Create an account.
   • Log in.
   • Log out.
   • Choose a unique username.
   • Choose a profile avatar.
   • View their statistics.
   • View their unlocked units.
   • View their faction collection.
   • View their match history.
   • View their progression.
   Create a polished player profile screen.
   Profile information must persist across sessions and devices.
   Use Supabase Auth for account identity.
   Ensure usernames are unique and validated.
   Do not allow one player to edit another player's profile or progression.
   Public Matchmaking
   Create a public matchmaking system.
   The player selects:
   • Play Online.
   • Public Match.
   • Choose faction.
   • Enter matchmaking queue.
   The system searches for another available player.
   Once a match is found:
   • Create a match record.
   • Assign each player to a side.
   • Load the selected factions.
   • Begin the deployment phase.
   • Synchronize both players.
   Show:
   • Searching animation.
   • Matchmaking status.
   • Cancel matchmaking button.
   • Opponent found notification.
   • Match loading screen.
   Prevent the same player from entering multiple active matchmaking queues.
   Use atomic server-side operations to prevent duplicate match creation.
   Private Matches
   Players must also be able to host and join private games.
   Host flow:
1. Select Private Match.
1. Select faction or defer faction selection until the lobby.
1. Create a match.
1. Generate a unique six-character room code.
1. Display the room code.
1. Share the code with another player.
1. Wait for the opponent to join.
1. Start the match once both players are ready.
   Join flow:
1. Select Join Private Match.
1. Enter the room code.
1. Validate the room.
1. Join the lobby.
1. Select faction.
1. Confirm readiness.
   Include:
   • Copy room code button.
   • Player slots.
   • Player usernames.
   • Faction selections.
   • Ready indicators.
   • Host start button.
   • Leave lobby button.
   Private matches must not appear in public matchmaking.
   Only the host should be allowed to start the match.
   Use secure server-side validation for room creation and joining.
   Multiplayer Synchronization
   Both players must always see the same battlefield.
   Synchronize:
   • Player turns.
   • Unit positions.
   • Unit health.
   • Movement actions.
   • Attack actions.
   • Dice outcomes.
   • Damage.
   • Special abilities.
   • Defeated units.
   • Match results.
   Use Supabase Realtime for updates and presence.
   However, Realtime messages must not be treated as trusted game actions.
   All important gameplay actions must be validated server-side.
   The server must verify:
   • It is the player's turn.
   • The unit belongs to that player.
   • The requested movement is legal.
   • The destination is available.
   • The target is within attack range.
   • The player has not already used the applicable action.
   • The unit has sufficient health.
   • The action is permitted by the rules.
   Store accepted match events in the database.
   Use an authoritative match state and atomic transactions to prevent simultaneous conflicting actions.
   Do not allow a modified browser client to send arbitrary health, damage, dice results, rewards, or unit positions.
   Disconnections
   Handle unexpected disconnections gracefully.
   Include:
   • Reconnection support.
   • Match-state recovery.
   • Opponent disconnected notification.
   • Reconnection countdown.
   • Clear rules for abandoned matches.
   If a player disconnects temporarily, preserve the match state.
   Do not immediately declare a winner because of a short network interruption.

---

18. PLAYER PROGRESSION AND REWARDS
    Create a persistent progression system.
    Players earn virtual gold coins and experience points from completed matches.
    Gold coins are used to unlock additional units.
    Experience points increase the player's level.
    Match Rewards
    For completed matches:
    • Winner receives 100 virtual gold coins.
    • Loser receives 50 virtual gold coins.
    • Both players receive experience points.
    • Additional experience can be awarded for completing matches.
    Single-player matches also award virtual gold coins and experience.
    Adjust the AI match rewards if necessary to prevent progression farming.
    Important economic rules:
    • Gold is fictional in-game currency.
    • Gold has no real-world monetary value.
    • Gold cannot be withdrawn or exchanged for cash.
    • Matches do not require real-money entry fees.
    • No real-money wagering or cash prizes.
    • Players cannot transfer gold between accounts.
    Reward Security
    Rewards must be calculated and issued server-side.
    Never allow the browser to submit its own reward amount.
    Prevent:
    • Duplicate rewards.
    • Repeated completion requests.
    • Fake victories.
    • Altered match results.
    • Reward manipulation.
    • Match farming through repeated account exploits.
    A completed match should only issue rewards once.
    Player Statistics
    Track:
    • Total wins.
    • Total losses.
    • Total draws.
    • Win percentage.
    • Total matches.
    • Favorite faction.
    • Most-used units.
    • Highest player level.
    • Total gold earned.
    • Total units unlocked.
    Leaderboards
    Create online leaderboards for:
    • Highest player level.
    • Most wins.
    • Highest win percentage.
    • Most matches played.
    • Best faction performance.
    Include filters for:
    • All time.
    • Monthly.
    • Weekly.
    Only use completed, validated matches for leaderboard statistics.

---

19. USER INTERFACE AND MAIN MENU
    Create a polished, professional medieval fantasy interface.
    The UI should feel like a premium tabletop strategy game.
    Use:
    • Dark medieval backgrounds.
    • Gold ornamental borders.
    • Royal banners.
    • Medieval typography.
    • Detailed faction emblems.
    • Subtle animations.
    • High-quality buttons.
    • Beautiful menu transitions.
    Main Menu
    Include:
1. Play Single Player.
1. Play Online.
1. Army Builder.
1. Unit Collection.
1. Faction Selection.
1. Player Profile.
1. Leaderboards.
1. Match History.
1. Settings.
1. Credits.
   Display the player's:
   • Username.
   • Avatar.
   • Level.
   • Gold balance.
   • Experience progress.
   Unit Collection
   Create a gallery displaying all 60 units.
   Organize by category.
   Include filters for:
   • Unit class.
   • Faction.
   • Rarity.
   • Unlocked.
   • Locked.
   When selecting a unit, display:
   • Large 3D model preview.
   • Unit name.
   • Unit description.
   • Health.
   • Attack.
   • Defense.
   • Movement.
   • Attack range.
   • Special ability.
   • Rarity.
   • Unlock requirements.
   Allow the player to rotate the 3D model in the preview window.
   In-Game HUD
   During battle display:
   • Current player's turn.
   • Both faction names.
   • Remaining army sizes.
   • Selected unit information.
   • Selected unit health.
   • Movement range.
   • Attack range.
   • Action status.
   • Turn counter.
   • End Turn button.
   • Match menu.
   The interface must not obstruct the battlefield.

---

20. AUDIO AND VISUAL EFFECTS
    Create an immersive medieval fantasy atmosphere.
    Audio
    Include:
    • Medieval fantasy background music.
    • Main menu music.
    • Faction selection music.
    • Battlefield ambience.
    • Sword sounds.
    • Shield impacts.
    • Arrow sounds.
    • Siege weapon sounds.
    • Dice rolling sounds.
    • Critical hit sounds.
    • Magic effects.
    • Unit defeat sounds.
    • Victory and defeat music.
    Allow players to adjust:
    • Master volume.
    • Music volume.
    • Sound effects volume.
    Visual Effects
    Create polished effects for:
    • Sword impacts.
    • Arrow projectiles.
    • Crossbow projectiles.
    • Fire attacks.
    • Ice attacks.
    • Lightning attacks.
    • Healing magic.
    • Critical hits.
    • Unit defeat.
    • Special abilities.
    Use Three.js particle systems and optimized visual effects.
    Keep all effects readable and avoid cluttering the battlefield.

---

21. DESKTOP AND MOBILE SUPPORT
    The game must be fully responsive.
    Desktop
    Support:
    • Mouse selection.
    • Mouse movement.
    • Camera rotation.
    • Mouse wheel zoom.
    • Keyboard shortcuts where useful.
    Mobile
    Support:
    • Touch selection.
    • Tap-to-move.
    • Tap-to-attack.
    • Touch camera rotation.
    • Pinch-to-zoom.
    • Responsive menus.
    • Large touch-friendly buttons.
    The battlefield should automatically adjust to the available screen size.
    Do not sacrifice the 3D presentation on mobile.
    Use performance scaling where necessary.

---

22. GAME SETTINGS
    Include:
    • Graphics quality.
    • Shadows on/off.
    • Particle effects on/off.
    • Camera sensitivity.
    • Music volume.
    • Sound effects volume.
    • Master volume.
    • Camera reset.
    • UI scaling where appropriate.
    Graphics presets:
    • Low.
    • Medium.
    • High.
    • Ultra.
    Automatically recommend a graphics setting based on detected device capabilities.

---

23. SECURITY AND ANTI-CHEAT
    Online multiplayer must be designed securely.
    Requirements:
    • Supabase service-role credentials must never be exposed in the browser.
    • Use Row Level Security on all player-specific tables.
    • Validate every important multiplayer action server-side.
    • Validate movement and attack calculations server-side.
    • Generate and validate dice results server-side.
    • Calculate rewards server-side.
    • Prevent duplicate match completion.
    • Prevent unauthorized match access.
    • Prevent players from modifying opponent data.
    • Prevent clients from directly changing match outcomes.
    • Prevent unauthorized unit unlocks.
    • Validate faction and army selection.
    • Use transaction-safe match updates.
    The client should primarily display the game state and send requested actions.
    The server should decide whether those actions are legal.
    Provide clear database migration files and RLS policies.

---

24. DEVELOPMENT PHASES
    Develop the game in manageable phases.
    Do not attempt to rush all systems simultaneously.
    PHASE 1 – CORE FOUNDATION
    • Create the HTML5 project.
    • Set up Three.js.
    • Create the main menu.
    • Create the basic 3D board.
    • Implement the camera.
    • Implement grid selection.
    • Implement unit placement.
    • Create the initial unit database.
    PHASE 2 – 3D ASSET DEVELOPMENT
    • Create the first batch of Blender models.
    • Create unit bases.
    • Create faction visual styles.
    • Create environment models.
    • Export GLB assets.
    • Integrate models into Three.js.
    • Test model loading and performance.
    Prioritize building a complete first playable collection before creating every remaining model.
    PHASE 3 – CORE GAMEPLAY
    • Implement unit selection.
    • Implement movement.
    • Implement attack ranges.
    • Implement dice mechanics.
    • Implement health.
    • Implement damage.
    • Implement special abilities.
    • Implement turns.
    • Implement victory conditions.
    PHASE 4 – SINGLE PLAYER
    • Create AI opponents.
    • Implement AI difficulty.
    • Implement army building.
    • Implement faction selection.
    • Implement deployment.
    • Test complete matches.
    PHASE 5 – SUPABASE MULTIPLAYER
    • Create Supabase project.
    • Configure authentication.
    • Create database tables.
    • Configure RLS.
    • Implement profiles.
    • Implement public matchmaking.
    • Implement private rooms.
    • Implement Realtime synchronization.
    • Implement authoritative match validation.
    • Implement disconnection handling.
    • Test with two separate browser sessions.
    PHASE 6 – PROGRESSION
    • Implement gold rewards.
    • Implement experience.
    • Implement levels.
    • Implement unit unlocks.
    • Implement player statistics.
    • Implement match history.
    • Implement leaderboards.
    PHASE 7 – FINAL POLISH
    • Improve 3D environments.
    • Improve animations.
    • Improve UI.
    • Add audio.
    • Add visual effects.
    • Optimize performance.
    • Test desktop.
    • Test mobile.
    • Test multiplayer reliability.
    • Fix bugs.

---

25. QUALITY ASSURANCE AND TESTING
    Before considering the game complete, test all major systems.
    Gameplay Testing
    • Can players select factions?
    • Can players build armies?
    • Are locked units unavailable?
    • Can players deploy their armies?
    • Is the first player randomly selected?
    • Can units move correctly?
    • Are movement restrictions enforced?
    • Are attack ranges calculated correctly?
    • Do dice rolls work?
    • Is damage calculated correctly?
    • Do special abilities work?
    • Are defeated units removed?
    • Does the match end when an army is eliminated?
    Single-Player Testing
    • Can players start a match?
    • Does the AI deploy correctly?
    • Does the AI make legal moves?
    • Does the AI attack intelligently?
    • Do all difficulty settings work?
    • Are rewards issued correctly?
    Multiplayer Testing
    • Can players create accounts?
    • Can players log in?
    • Can players find public matches?
    • Can players host private matches?
    • Can players join using room codes?
    • Do both players see the same board?
    • Are turns synchronized?
    • Are dice outcomes synchronized?
    • Are invalid moves rejected?
    • Can players reconnect?
    • Are match results saved?
    • Are rewards issued only once?
    Progression Testing
    • Do player profiles persist?
    • Do unlocked units remain unlocked?
    • Does gold persist?
    • Does experience persist?
    • Are statistics updated correctly?
    • Do leaderboards update correctly?
    Do not mark a feature complete until it has been tested.

---

26. IMPORTANT DEVELOPMENT INSTRUCTIONS
    The following requirements are mandatory.
1. Build a complete playable game, not a prototype.
1. Prioritize the actual gameplay systems over decorative menus.
1. Create real 3D models using Blender.
1. Do not use flat images as substitutes for 3D game pieces.
1. Do not use placeholder cubes or capsules as the final unit models.
1. All 60 units must eventually have their own recognizable 3D models.
1. All 10 factions must be selectable.
1. All major gameplay systems must work.
1. Multiplayer must use Supabase.
1. Player progression must persist between sessions.
1. Do not expose private Supabase credentials.
1. Do not implement client-authoritative multiplayer.
1. Do not make all units available at the beginning.
1. Do not make all factions look identical.
1. Do not sacrifice visual quality for development speed.
1. Do not remove existing working features when adding new ones.
1. Keep the code modular and well documented.
1. Include a README with installation, development, and deployment instructions.
1. Include all Supabase SQL scripts and Edge Function source code.
1. Test the game in an actual browser throughout development.
   If a feature cannot be completed immediately, implement the underlying architecture properly and clearly document what remains.
   Do not create fake multiplayer, fake player profiles, fake matchmaking, or fake progression.

---

27. FINAL VISION
    RISE OF EMPIRES should feel like a premium 3D fantasy tabletop strategy game.
    Imagine a beautiful physical chess set combined with a deep medieval fantasy army-building game.
    Players should feel like they are commanding an actual army of miniature knights, archers, cavalry, monsters, siege weapons, and magical warriors.
    Every unit should look like a collectible miniature.
    Every faction should feel unique.
    Every battle should require strategy, positioning, and smart unit selection.
    The dice system should make combat exciting, while unit attributes and tactical decisions determine the outcome.
    The online multiplayer experience should be reliable and allow players to build their armies, challenge friends, compete against strangers, and progress through the game.
    VISUAL QUALITY IS A TOP PRIORITY. GAMEPLAY DEPTH IS A TOP PRIORITY. MULTIPLAYER RELIABILITY IS A TOP PRIORITY.
    Take the time necessary to build this correctly.
    Do not rush the Blender models, gameplay systems, or multiplayer architecture.
    I use supabase for my mutliplayer system, so please provide me with any SQL scripts i need to use to get this to work.
    My Project ID is rhlwushiprnnivtksvlu
    My project API URL is sb_publishable_6wecWNZ6eUBc2VDVNv0q9Q\_\_GSboSQe

Leave a readme file in an audio folder to add custom music later.
Make sure the game supports full screen and goes into full screen mode when you first
Be sure to add the game to the coming soon section of the catalog and update all appropriate information needed in the catalog

The final result should be a polished, fully playable 3D HTML5 game that can be published on GitHub Pages and enjoyed on desktop and mobile browsers.
GAME TITLE: RISE OF EMPIRES
TAGLINE: BUILD YOUR ARMY. COMMAND YOUR KINGDOM. CONQUER THE REALMS.
