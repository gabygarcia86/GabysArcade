// @ts-nocheck
// GENERATED FILE: do not edit. Built by tools/build-edge.mjs from js/*.js,
// supabase/functions/super-mario-shuffle/server.js, supabase/functions/super-mario-shuffle/entry.js and data/*.json.
// Super Mario Shuffle multiplayer server (Supabase Edge Function).
import { createClient } from "npm:@supabase/supabase-js@2";

const CARDS_JSON = {"version":1,"notes":"Source of truth: the Super Mario Shuffle card spreadsheet. coinPower is the printed base value; Double Cherry uses multiplier instead. onReveal/ongoing are machine-readable ability specs run by js/gameRules.js. Star Power quantity is 2 (owner decision so Super Star Showdown can trigger).","backs":{"character":"assets/cards_characters/__Front_Character_Card.webp","powerup":"assets/card_powerups/__Front_PowerUp Card.webp","coin":"assets/card_coins/__Front_Coin_Card.webp","location":"assets/card_locations/__Front_Location_Card.webp"},"cards":[{"id":"mario","name":"Mario","type":"Character","subcategory":"Good","deck":"character","coinPower":4,"quantity":1,"description":"On Reveal: Draw and/or Play 1 Power Up Card","onReveal":[{"kind":"powerUpDrawPlay"}],"ongoing":[],"art":"assets/cards_characters/Char_Mario.webp","tags":[]},{"id":"luigi","name":"Luigi","type":"Character","subcategory":"Good","deck":"character","coinPower":4,"quantity":1,"description":"On Reveal: Draw and/or Play 1 Power Up Card","onReveal":[{"kind":"powerUpDrawPlay"}],"ongoing":[],"art":"assets/cards_characters/Char_Luigi.webp","tags":[]},{"id":"princess_peach","name":"Princess Peach","type":"Character","subcategory":"Good","deck":"character","coinPower":4,"quantity":1,"description":"On Reveal: Draw and/or Play 1 Power Up Card","onReveal":[{"kind":"powerUpDrawPlay"}],"ongoing":[],"art":"assets/cards_characters/Char_PrincessPeach.webp","tags":[]},{"id":"toad","name":"Toad","type":"Character","subcategory":"Good","deck":"character","coinPower":4,"quantity":1,"description":"On Reveal: Draw and/or Play 1 Power Up Card","onReveal":[{"kind":"powerUpDrawPlay"}],"ongoing":[],"art":"assets/cards_characters/Char_Toad.webp","tags":[]},{"id":"toadette","name":"Toadette","type":"Character","subcategory":"Good","deck":"character","coinPower":4,"quantity":1,"description":"On Reveal: Draw and/or Play 1 Power Up Card","onReveal":[{"kind":"powerUpDrawPlay"}],"ongoing":[],"art":"assets/cards_characters/Char_Toadette.webp","tags":[]},{"id":"rosalina","name":"Rosalina","type":"Character","subcategory":"Good","deck":"character","coinPower":4,"quantity":1,"description":"On Reveal: Draw 1 Coin Card and stack on top","onReveal":[{"kind":"drawCoin"}],"ongoing":[],"art":"assets/cards_characters/Char_Rosalina.webp","tags":[]},{"id":"daisy","name":"Daisy","type":"Character","subcategory":"Good","deck":"character","coinPower":4,"quantity":1,"description":"On Reveal: Draw 1 Coin Card and stack on top","onReveal":[{"kind":"drawCoin"}],"ongoing":[],"art":"assets/cards_characters/Char_Daisy.webp","tags":[]},{"id":"yoshi","name":"Yoshi","type":"Character","subcategory":"Good","deck":"character","coinPower":4,"quantity":1,"description":"On Reveal: Pull 1 Power Up or Coin Card from an enemy at this location and stack on top","onReveal":[{"kind":"steal","types":["powerup","coin"],"scope":"here","verb":"Pull"}],"ongoing":[],"art":"assets/cards_characters/Char_Yoshi.webp","tags":[]},{"id":"bowser","name":"Bowser","type":"Character","subcategory":"Bad","deck":"character","coinPower":5,"quantity":1,"description":"On Reveal: Draw and/or Play 1 Power Up Card","onReveal":[{"kind":"powerUpDrawPlay"}],"ongoing":[],"art":"assets/cards_characters/Char_Bowser.webp","tags":[]},{"id":"bowser_jr","name":"Bowser Jr","type":"Character","subcategory":"Bad","deck":"character","coinPower":4,"quantity":1,"description":"On Reveal: Draw and/or Play 1 Power Up Card","onReveal":[{"kind":"powerUpDrawPlay"}],"ongoing":[],"art":"assets/cards_characters/Char_BowserJr.webp","tags":[]},{"id":"wario","name":"Wario","type":"Character","subcategory":"Bad","deck":"character","coinPower":4,"quantity":1,"description":"On Reveal: Steal Enemy's Power Up Card or Coin Card and stack on top","onReveal":[{"kind":"steal","types":["powerup","coin"],"scope":"any","verb":"Steal"}],"ongoing":[],"art":"assets/cards_characters/Char_Wario.webp","tags":[]},{"id":"waluigi","name":"Waluigi","type":"Character","subcategory":"Bad","deck":"character","coinPower":4,"quantity":1,"description":"On Reveal: Steal Enemy's Power Up Card or Coin Card and stack on top","onReveal":[{"kind":"steal","types":["powerup","coin"],"scope":"any","verb":"Steal"}],"ongoing":[],"art":"assets/cards_characters/Char_Waluigi.webp","tags":[]},{"id":"lakitu","name":"Lakitu","type":"Character","subcategory":"Bad","deck":"character","coinPower":4,"quantity":1,"description":"On Reveal: Draw 1 Coin Card and stack on top","onReveal":[{"kind":"drawCoin"}],"ongoing":[],"art":"assets/cards_characters/Char_Lakitu.webp","tags":[]},{"id":"koopa_troopa","name":"Koopa Troopa","type":"Character","subcategory":"Bad","deck":"character","coinPower":4,"quantity":1,"description":"On Reveal: Play any Shell Character Card from your hand","onReveal":[{"kind":"playFromHand","filter":"shell","optional":true}],"ongoing":[],"art":"assets/cards_characters/Char_KoopaTroopa.webp","tags":[]},{"id":"spikey","name":"Spikey","type":"Character","subcategory":"Bad","deck":"character","coinPower":5,"quantity":1,"description":"On Reveal: If you have a Shell Character Card in your hand, play it immediately","onReveal":[{"kind":"playFromHand","filter":"shell","optional":false}],"ongoing":[],"art":"assets/cards_characters/Char_Spikey.webp","tags":[]},{"id":"parakoopa_troopa","name":"ParaKoopa Troopa","type":"Character","subcategory":"Bad","deck":"character","coinPower":5,"quantity":1,"description":"On Reveal: Play any Shell Character Card from your hand","onReveal":[{"kind":"playFromHand","filter":"shell","optional":true}],"ongoing":[],"art":"assets/cards_characters/Char_ParaKoopaTroopa.webp","tags":[]},{"id":"mecha_koopa","name":"Mecha Koopa","type":"Character","subcategory":"Bad","deck":"character","coinPower":4,"quantity":1,"description":"On Reveal: BOOM! Discard 1 Power Up or Coin Card from an enemy at this location","onReveal":[{"kind":"discard","types":["powerup","coin"],"shout":"BOOM!"}],"ongoing":[],"art":"assets/cards_characters/Char_MechaKoopa.webp","tags":[]},{"id":"dry_bones","name":"Dry Bones","type":"Character","subcategory":"Bad","deck":"character","coinPower":4,"quantity":1,"description":"On Reveal: Play any Shell Character Card from your hand","onReveal":[{"kind":"playFromHand","filter":"shell","optional":true}],"ongoing":[],"art":"assets/cards_characters/Char_DryBones.webp","tags":[]},{"id":"goomba","name":"Goomba","type":"Character","subcategory":"Bad","deck":"character","coinPower":1,"quantity":3,"description":"On Reveal: Play and Reveal 1 card from your hand. On Going: Can be stacked with other Goombas","onReveal":[{"kind":"playFromHand","filter":"any","optional":false}],"ongoing":[{"kind":"goombaStack"}],"art":"assets/cards_characters/Char_Goomba.webp","tags":["goomba"]},{"id":"goomba_stack","name":"Goomba Stack","type":"Character","subcategory":"Bad","deck":"character","coinPower":5,"quantity":2,"description":"On Going: Can be stacked with other Goombas","onReveal":[],"ongoing":[{"kind":"goombaStack"}],"art":"assets/cards_characters/Char_GoombaX5.webp","tags":["goomba"]},{"id":"paragoomba","name":"ParaGoomba","type":"Character","subcategory":"Bad","deck":"character","coinPower":2,"quantity":2,"description":"On Reveal: Play and Reveal 1 card from your hand. On Going: Can be stacked with other Goombas","onReveal":[{"kind":"playFromHand","filter":"any","optional":false}],"ongoing":[{"kind":"goombaStack"}],"art":"assets/cards_characters/Char_ParaGoomba.webp","tags":["goomba"]},{"id":"wiggler","name":"Wiggler","type":"Character","subcategory":"Bad","deck":"character","coinPower":5,"quantity":1,"description":"On Going: Can't have Coin Power reduced","onReveal":[],"ongoing":[{"kind":"protected"}],"art":"assets/cards_characters/Char_Wiggler.webp","tags":[]},{"id":"pokey","name":"Pokey","type":"Character","subcategory":"Bad","deck":"character","coinPower":5,"quantity":1,"description":"On Reveal: POKE! Discard 1 Power Up Card from an enemy at this location","onReveal":[{"kind":"discard","types":["powerup"],"shout":"POKE!"}],"ongoing":[],"art":"assets/cards_characters/Char_Pokey.webp","tags":[]},{"id":"shy_guy","name":"Shy Guy","type":"Character","subcategory":"Bad","deck":"character","coinPower":4,"quantity":1,"description":"On Reveal: Steal Enemy's Power Up Card or Coin Card and stack on top","onReveal":[{"kind":"steal","types":["powerup","coin"],"scope":"any","verb":"Steal"}],"ongoing":[],"art":"assets/cards_characters/Char_ShyGuy.webp","tags":[]},{"id":"hammer_bro","name":"Hammer Bro","type":"Character","subcategory":"Bad","deck":"character","coinPower":5,"quantity":1,"description":"On Reveal: Play any Hammer Card from your hand","onReveal":[{"kind":"playFromHand","filter":"hammer","optional":true}],"ongoing":[],"art":"assets/cards_characters/Char_HammerBro.webp","tags":[]},{"id":"cheep_cheep","name":"Cheep-Cheep","type":"Character","subcategory":"Bad","deck":"character","coinPower":4,"quantity":1,"description":"On Reveal: Draw 1 Coin Card and stack on top","onReveal":[{"kind":"drawCoin"}],"ongoing":[],"art":"assets/cards_characters/Char_CheepCheep.webp","tags":[]},{"id":"boomer_bill","name":"Boomer Bill","type":"Character","subcategory":"Bad","deck":"character","coinPower":5,"quantity":1,"description":"On Reveal: BOOOOM! Discard 1 Power Up or Coin Card from an enemy at this location","onReveal":[{"kind":"discard","types":["powerup","coin"],"shout":"BOOOOM!"}],"ongoing":[],"art":"assets/cards_characters/Char_BoomerBill.webp","tags":[]},{"id":"king_bomb_omb","name":"King Bomb-omb","type":"Character","subcategory":"Bad","deck":"character","coinPower":6,"quantity":1,"description":"On Reveal: EXPLODE! Discard 1 card from both players at this location","onReveal":[{"kind":"explode","shout":"EXPLODE!"}],"ongoing":[],"art":"assets/cards_characters/Char_KingBombomb.webp","tags":[]},{"id":"bomb_omb","name":"Bomb-omb","type":"Character","subcategory":"Bad","deck":"character","coinPower":5,"quantity":1,"description":"On Reveal: BOOM! Discard 1 Power Up or Coin Card from an enemy at this location","onReveal":[{"kind":"discard","types":["powerup","coin"],"shout":"BOOM!"}],"ongoing":[],"art":"assets/cards_characters/Char_Bombomb.webp","tags":[]},{"id":"boo","name":"Boo","type":"Character","subcategory":"Bad","deck":"character","coinPower":4,"quantity":1,"description":"On Reveal: Steal 1 Power Up or Coin Card from an enemy at this location and stack on top","onReveal":[{"kind":"steal","types":["powerup","coin"],"scope":"here","verb":"Steal"}],"ongoing":[],"art":"assets/cards_characters/Char_Boo.webp","tags":[]},{"id":"king_boo","name":"King Boo","type":"Character","subcategory":"Bad","deck":"character","coinPower":4,"quantity":1,"description":"On Reveal: Steal 1 Power Up or Coin Card from an enemy at this location and stack on top","onReveal":[{"kind":"steal","types":["powerup","coin"],"scope":"here","verb":"Steal"}],"ongoing":[],"art":"assets/cards_characters/Char_KingBoo.webp","tags":[]},{"id":"blooper","name":"Blooper","type":"Character","subcategory":"Bad","deck":"character","coinPower":5,"quantity":1,"description":"On Reveal: INKED! Discard 1 Power Up or Coin Card from an enemy at this location","onReveal":[{"kind":"discard","types":["powerup","coin"],"shout":"INKED!"}],"ongoing":[],"art":"assets/cards_characters/Char_Blooper.webp","tags":[]},{"id":"piranha_plant","name":"Piranha Plant","type":"Character","subcategory":"Bad","deck":"character","coinPower":4,"quantity":1,"description":"On Reveal: Steal 1 Power Up or Coin Card from an enemy at this location and stack on top","onReveal":[{"kind":"steal","types":["powerup","coin"],"scope":"here","verb":"Steal"}],"ongoing":[],"art":"assets/cards_characters/Char_PiranhaPlant.webp","tags":[]},{"id":"thwomp","name":"Thwomp","type":"Character","subcategory":"Bad","deck":"character","coinPower":5,"quantity":1,"description":"On Reveal: WHAM! Discard 1 Power Up or Coin Card from an enemy at this location","onReveal":[{"kind":"discard","types":["powerup","coin"],"shout":"WHAM!"}],"ongoing":[],"art":"assets/cards_characters/Char_Thwomp.webp","tags":[]},{"id":"monty_mole","name":"Monty Mole","type":"Character","subcategory":"Bad","deck":"character","coinPower":4,"quantity":1,"description":"On Reveal: Draw 1 Coin Card and stack on top","onReveal":[{"kind":"drawCoin"}],"ongoing":[],"art":"assets/cards_characters/Char_MontyMole.webp","tags":[]},{"id":"chain_chomp","name":"Chain Chomp","type":"Character","subcategory":"Bad","deck":"character","coinPower":5,"quantity":1,"description":"On Reveal: CHOMP! Discard 1 Power Up or Coin Card from an enemy at this location","onReveal":[{"kind":"discard","types":["powerup","coin"],"shout":"CHOMP!"}],"ongoing":[],"art":"assets/cards_characters/Char_ChainChomp.webp","tags":[]},{"id":"magikoopa","name":"MagiKoopa","type":"Character","subcategory":"Bad","deck":"character","coinPower":5,"quantity":1,"description":"On Reveal: ZAP! Discard 1 Power Up or Coin Card from an enemy at this location","onReveal":[{"kind":"discard","types":["powerup","coin"],"shout":"ZAP!"}],"ongoing":[],"art":"assets/cards_characters/Char_Magikoopa.webp","tags":[]},{"id":"green_shell","name":"Green Shell","type":"Character","subcategory":"Weapon","deck":"character","coinPower":-3,"quantity":3,"description":"On Reveal: Play on your side, then on reveal stack on enemy Character Card","onReveal":[{"kind":"attack"}],"ongoing":[],"art":"assets/cards_characters/Char_GreenShell.webp","tags":["shell"]},{"id":"dry_bones_shell","name":"Dry Bones Shell","type":"Character","subcategory":"Weapon","deck":"character","coinPower":-4,"quantity":3,"description":"On Reveal: Play on your side, then on reveal stack on enemy Character Card","onReveal":[{"kind":"attack"}],"ongoing":[],"art":"assets/cards_characters/Char_DryBonesShell.webp","tags":["shell"]},{"id":"spikey_shell","name":"Spikey Shell","type":"Character","subcategory":"Weapon","deck":"character","coinPower":-4,"quantity":3,"description":"On Reveal: Play on your side, then on reveal stack on enemy Character Card","onReveal":[{"kind":"attack"}],"ongoing":[],"art":"assets/cards_characters/Char_SpikeyShell.webp","tags":["shell"]},{"id":"blue_shell","name":"Blue Shell","type":"Character","subcategory":"Weapon","deck":"character","coinPower":-5,"quantity":2,"description":"On Reveal: Play on your side, then on reveal stack on enemy Character Card","onReveal":[{"kind":"attack"}],"ongoing":[],"art":"assets/cards_characters/Char_BlueShell.webp","tags":["shell"]},{"id":"hammer","name":"Hammer","type":"Character","subcategory":"Weapon","deck":"character","coinPower":-4,"quantity":2,"description":"On Reveal: Play any Hammer Card from your hand","onReveal":[{"kind":"attack"},{"kind":"playFromHand","filter":"hammer","optional":true}],"ongoing":[],"art":"assets/cards_characters/Char_Hammer.webp","tags":["hammer"]},{"id":"nabbit","name":"Nabbit","type":"Character","subcategory":"Neutral","deck":"character","coinPower":4,"quantity":1,"description":"On Reveal: Steal 1 Power Up Card from an enemy at this location and stack on top. On Going: Can't have Coin Power reduced","onReveal":[{"kind":"steal","types":["powerup"],"scope":"here","verb":"Steal"}],"ongoing":[{"kind":"protected"}],"art":"assets/cards_characters/Char_Nabbit.webp","tags":[]},{"id":"question_block","name":"Question Block","type":"Character","subcategory":"Neutral","deck":"character","coinPower":4,"quantity":5,"description":"On Reveal: Draw and/or Play 1 Power Up Card","onReveal":[{"kind":"powerUpDrawPlay"}],"ongoing":[],"art":"assets/cards_characters/Char_QuestionBlock.webp","tags":[]},{"id":"brick_block","name":"Brick Block","type":"Character","subcategory":"Neutral","deck":"character","coinPower":4,"quantity":5,"description":"On Reveal: Draw 1 Coin Card and stack on top","onReveal":[{"kind":"drawCoin"}],"ongoing":[],"art":"assets/cards_characters/Char_BrickBlock.webp","tags":[]},{"id":"red_mushroom","name":"Red Mushroom","type":"Power Ups","subcategory":"Positive","deck":"powerup","coinPower":3,"quantity":1,"description":"Coin Power added to any character card","onReveal":[],"ongoing":[],"art":"assets/card_powerups/PowerUp_RedMushroom.webp","tags":[]},{"id":"bee_mushroom","name":"Bee Mushroom","type":"Power Ups","subcategory":"Positive","deck":"powerup","coinPower":4,"quantity":1,"description":"Coin Power added to any character card. On Going: Can move at the beginning of each round","onReveal":[],"ongoing":[{"kind":"movable"}],"art":"assets/card_powerups/PowerUp_BeeMushroom.webp","tags":[]},{"id":"propeller_mushroom","name":"Propeller Mushroom","type":"Power Ups","subcategory":"Positive","deck":"powerup","coinPower":4,"quantity":1,"description":"Coin Power added to any character card. On Going: Can move at the beginning of each round","onReveal":[],"ongoing":[{"kind":"movable"}],"art":"assets/card_powerups/PowerUp_PropellerMushroom.webp","tags":[]},{"id":"mega_mushroom","name":"Mega Mushroom","type":"Power Ups","subcategory":"Positive","deck":"powerup","coinPower":5,"quantity":1,"description":"Coin Power added to any character card","onReveal":[],"ongoing":[],"art":"assets/card_powerups/PowerUp_MegaMushroom.webp","tags":[]},{"id":"one_up","name":"1-Up","type":"Power Ups","subcategory":"Positive","deck":"powerup","coinPower":6,"quantity":1,"description":"Coin Power added to any character card","onReveal":[],"ongoing":[],"art":"assets/card_powerups/PowerUp_1Up.webp","tags":[]},{"id":"blue_mushroom","name":"Blue Mushroom","type":"Power Ups","subcategory":"Negative","deck":"powerup","coinPower":-4,"quantity":3,"description":"Play on your Character Card, then on reveal stack on enemy Character Card","onReveal":[{"kind":"attack"}],"ongoing":[],"art":"assets/card_powerups/PowerUp_BlueMushroom.webp","tags":[]},{"id":"poison_mushroom","name":"Poison Mushroom","spreadsheetName":"Posion Mushroom","type":"Power Ups","subcategory":"Negative","deck":"powerup","coinPower":-5,"quantity":3,"description":"Play on your Character Card, then on reveal stack on enemy Character Card","onReveal":[{"kind":"attack"}],"ongoing":[],"art":"assets/card_powerups/PowerUp_PoisonMushroom.webp","tags":[]},{"id":"fire_flower","name":"Fire Flower","type":"Power Ups","subcategory":"Positive","deck":"powerup","coinPower":4,"quantity":1,"description":"Coin Power added to any character card","onReveal":[],"ongoing":[],"art":"assets/card_powerups/PowerUp_FireFlower.webp","tags":[]},{"id":"ice_flower","name":"Ice Flower","type":"Power Ups","subcategory":"Positive","deck":"powerup","coinPower":4,"quantity":1,"description":"Coin Power added to any character card","onReveal":[],"ongoing":[],"art":"assets/card_powerups/PowerUp_IceFlower.webp","tags":[]},{"id":"golden_flower","name":"Golden Flower","type":"Power Ups","subcategory":"Positive","deck":"powerup","coinPower":5,"quantity":1,"description":"Coin Power added to any character card","onReveal":[],"ongoing":[],"art":"assets/card_powerups/PowerUp_GoldFlower.webp","tags":[]},{"id":"star_power","name":"Star Power","type":"Power Ups","subcategory":"Positive","deck":"powerup","coinPower":6,"quantity":2,"description":"Coin Power added to any character card","onReveal":[],"ongoing":[],"art":"assets/card_powerups/PowerUp_StarPower.webp","tags":["star"]},{"id":"tanooki_leaf","name":"Tanooki Leaf","type":"Power Ups","subcategory":"Positive","deck":"powerup","coinPower":4,"quantity":1,"description":"Power added to any character card. On Going: Can move at the beginning of each round","onReveal":[],"ongoing":[{"kind":"movable"}],"art":"assets/card_powerups/PowerUp_TanookieLeaf.webp","tags":[]},{"id":"cat_suit","name":"Cat Suit","type":"Power Ups","subcategory":"Positive","deck":"powerup","coinPower":4,"quantity":1,"description":"Power added to any character. On Going: Can move at the beginning of each round","onReveal":[],"ongoing":[{"kind":"movable"}],"art":"assets/card_powerups/PowerUp_CatSuit.webp","tags":[]},{"id":"double_cherry","name":"Double Cherry","type":"Power Ups","subcategory":"Positive","deck":"powerup","coinPower":null,"multiplier":2,"quantity":1,"description":"On Reveal: x2 Coin Power","onReveal":[],"ongoing":[],"art":"assets/card_powerups/PowerUp_DoubleCherry.webp","tags":[]},{"id":"feather","name":"Feather","type":"Power Ups","subcategory":"Positive","deck":"powerup","coinPower":4,"quantity":1,"description":"Power added to any character. On Going: Can move at the beginning of each round","onReveal":[],"ongoing":[{"kind":"movable"}],"art":"assets/card_powerups/PowerUp_Feather.webp","tags":[]},{"id":"frog_suit","name":"Frog Suit","type":"Power Ups","subcategory":"Positive","deck":"powerup","coinPower":4,"quantity":1,"description":"Power added to any character card","onReveal":[],"ongoing":[],"art":"assets/card_powerups/PowerUp_FrogSuit.webp","tags":[]},{"id":"goomba_shoe","name":"Goomba Shoe","type":"Power Ups","subcategory":"Positive","deck":"powerup","coinPower":4,"quantity":1,"description":"Power added to any character card. On Going: Goombas get x2 Coin Power","onReveal":[],"ongoing":[{"kind":"doubleTag","tag":"goomba"}],"art":"assets/card_powerups/PowerUp_GoombaShoe.webp","tags":[]},{"id":"penguin_suit","name":"Penguin Suit","type":"Power Ups","subcategory":"Positive","deck":"powerup","coinPower":4,"quantity":1,"description":"Power added to any character card","onReveal":[],"ongoing":[],"art":"assets/card_powerups/PowerUp_PenguinSuit.webp","tags":[]},{"id":"mario_cap","name":"Mario Cap","type":"Power Ups","subcategory":"Positive","deck":"powerup","coinPower":4,"quantity":1,"description":"Draw 1 Power Up Card. Ongoing: Mario gets x2 Coin Power","onReveal":[{"kind":"drawPowerUp"}],"ongoing":[{"kind":"doubleNamed","target":"mario"}],"art":"assets/card_powerups/PowerUp_MarioCap.webp","tags":[]},{"id":"luigi_cap","name":"Luigi Cap","type":"Power Ups","subcategory":"Positive","deck":"powerup","coinPower":4,"quantity":1,"description":"Draw 1 Power Up Card. Ongoing: Luigi gets x2 Coin Power","onReveal":[{"kind":"drawPowerUp"}],"ongoing":[{"kind":"doubleNamed","target":"luigi"}],"art":"assets/card_powerups/PowerUp_LuigiCap.webp","tags":[]},{"id":"coin_x1","name":"Coin x1","type":"Coins","subcategory":"Positive","deck":"coin","coinPower":1,"quantity":4,"description":"On Reveal: Play and stack on top of card","onReveal":[],"ongoing":[],"art":"assets/card_coins/Coin_CoinX1.webp","tags":[]},{"id":"coin_x2","name":"Coin x2","type":"Coins","subcategory":"Positive","deck":"coin","coinPower":2,"quantity":4,"description":"On Reveal: Play and stack on top of card","onReveal":[],"ongoing":[],"art":"assets/card_coins/Coin_CoinX2.webp","tags":[]},{"id":"coin_x3","name":"Coin x3","type":"Coins","subcategory":"Positive","deck":"coin","coinPower":3,"quantity":4,"description":"On Reveal: Play and stack on top of card","onReveal":[],"ongoing":[],"art":"assets/card_coins/Coin_CoinX3.webp","tags":[]},{"id":"coin_x4","name":"Coin x4","type":"Coins","subcategory":"Positive","deck":"coin","coinPower":4,"quantity":3,"description":"On Reveal: Play and stack on top of card","onReveal":[],"ongoing":[],"art":"assets/card_coins/Coin_CoinX4.webp","tags":[]},{"id":"coin_x5","name":"Coin x5","type":"Coins","subcategory":"Positive","deck":"coin","coinPower":5,"quantity":3,"description":"On Reveal: Play and stack on top of card","onReveal":[],"ongoing":[],"art":"assets/card_coins/Coin_CoinX5.webp","tags":[]}]};
const LOCATIONS_JSON = {"version":1,"notes":"Location deck from the spreadsheet. Three different locations are drawn per match. Location_EndLevelFlag.jpg exists in art_source/cards/card_locations but is not in the spreadsheet, so it is not used.","back":"assets/card_locations/__Front_Location_Card.webp","locations":[{"id":"mushroom_kingdom","name":"Mushroom Kingdom","type":"Location","quantity":1,"description":"Toad, Toadette and Princess Peach +2 at this location","effect":{"kind":"bonus","amount":2,"ids":["toad","toadette","princess_peach"]},"art":"assets/card_locations/Location_MushroomKingdom.webp","theme":["#7ed957","#2f9e44"]},{"id":"yoshis_island","name":"Yoshi's Island","type":"Location","quantity":1,"description":"Yoshi gets +4 at this location","effect":{"kind":"bonus","amount":4,"ids":["yoshi"]},"art":"assets/card_locations/Location_YoshisIsland.webp","theme":["#ffe066","#f08c00"]},{"id":"warp_zone","name":"Warp Zone","type":"Location","quantity":1,"description":"Can move cards to and from this location at the start of each round","effect":{"kind":"mover"},"art":"assets/card_locations/Location_WarpZone.webp","theme":["#51cf66","#087f5b"]},{"id":"bowsers_castle","name":"Bowsers Castle","type":"Location","quantity":1,"description":"All enemy cards have +2","effect":{"kind":"bonus","amount":2,"subcategories":["Bad"]},"art":"assets/card_locations/Location_BowsersCastle.webp","theme":["#ff6b6b","#862e2e"]},{"id":"luigis_mansion","name":"Luigi's Mansion","type":"Location","quantity":1,"description":"All enemy cards and Luigi have +2","effect":{"kind":"bonus","amount":2,"subcategories":["Bad"],"ids":["luigi"]},"art":"assets/card_locations/Location_LuigisMansion.webp","theme":["#9775fa","#3b2a6b"]},{"id":"rainbow_road","name":"Rainbow Road","type":"Location","quantity":1,"description":"Can move cards to and from this location at the start of each round","effect":{"kind":"mover"},"art":"assets/card_locations/Location_RainbowRoad.webp","theme":["#f783ac","#5f3dc4"]},{"id":"star_road","name":"Star Road","type":"Location","quantity":1,"description":"x2 when drawing Coin Cards","effect":{"kind":"coinDraw","multiplier":2},"art":"assets/card_locations/Location_StarRoad.webp","theme":["#74c0fc","#1c3d8f"]},{"id":"toad_house","name":"Toad House","type":"Location","quantity":1,"description":"All good character +2 at this location","effect":{"kind":"bonus","amount":2,"subcategories":["Good"]},"art":"assets/card_locations/Location_ToadHouse.webp","theme":["#ff8787","#c92a2a"]},{"id":"airship","name":"Airship","type":"Location","quantity":1,"description":"All enemy cards have +2 at this location","effect":{"kind":"bonus","amount":2,"subcategories":["Bad"]},"art":"assets/card_locations/Location_Airship.webp","theme":["#ffa94d","#5c3a1a"]}]};

// ===== js/cardManager.js =====
/*
 * Card database helpers. Pure functions, no DOM: shared by the browser and the
 * Supabase Edge Function (see tools/build-edge.mjs).
 */

/** Builds the lookup tables from data/cards.json and data/locations.json. */
function buildCardDb(cardsJson, locationsJson) {
  const cards = {};
  for (const c of cardsJson.cards) cards[c.id] = c;
  const locations = {};
  for (const l of locationsJson.locations) locations[l.id] = l;
  return {
    cards,
    locations,
    cardList: cardsJson.cards,
    locationList: locationsJson.locations,
    backs: cardsJson.backs,
    locationBack: locationsJson.back,
  };
}

function isCharacterDef(def) {
  return !!def && def.type === "Character";
}
function isWeaponDef(def) {
  return !!def && def.subcategory === "Weapon";
}
function isPowerUpDef(def) {
  return !!def && def.type === "Power Ups";
}
function isCoinDef(def) {
  return !!def && def.type === "Coins";
}
function isNegativeDef(def) {
  return !!def && typeof def.coinPower === "number" && def.coinPower < 0;
}
function defHasTag(def, tag) {
  return !!def && Array.isArray(def.tags) && def.tags.includes(tag);
}
function isGoombaDef(def) {
  return defHasTag(def, "goomba");
}
function hasOngoing(def, kind) {
  return !!def && Array.isArray(def.ongoing) && def.ongoing.some((o) => o.kind === kind);
}
/** Wiggler and Nabbit: "Can't have Coin Power reduced". */
function isProtectedDef(def) {
  return hasOngoing(def, "protected");
}
function isMovableDef(def) {
  return hasOngoing(def, "movable");
}

/** Matches a hand card against a playFromHand filter ("shell", "hammer", "powerup", "any"). */
function matchesFilter(def, filter) {
  if (!def) return false;
  if (filter === "any") return true;
  if (filter === "powerup") return isPowerUpDef(def);
  return defHasTag(def, filter);
}

/** Short value label used on chips and badges: "+3", "-4", "x2". */
function powerLabel(def) {
  if (!def) return "?";
  if (def.multiplier) return "x" + def.multiplier;
  const v = def.coinPower || 0;
  return v > 0 ? "+" + v : String(v);
}

// ===== js/deckManager.js =====
/*
 * Deck building, shuffling and drawing. Pure functions shared with the server.
 * Every physical card gets a random uid, so a face-down card's uid reveals nothing
 * about which card it is.
 */

function shuffleInPlace(arr, rng) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const t = arr[i];
    arr[i] = arr[j];
    arr[j] = t;
  }
  return arr;
}

function createUidFactory(rng) {
  const used = new Set();
  return function nextUid() {
    let uid;
    do {
      uid = "c" + Math.floor(rng() * 2176782336).toString(36).padStart(6, "0");
    } while (used.has(uid));
    used.add(uid);
    return uid;
  };
}

/** Separate Character, Power-Up and Coin decks, built from the spreadsheet quantities. */
function buildDecks(db, rng) {
  const nextUid = createUidFactory(rng);
  const decks = { character: [], powerup: [], coin: [] };
  for (const def of db.cardList) {
    for (let i = 0; i < def.quantity; i++) decks[def.deck].push({ uid: nextUid(), id: def.id });
  }
  for (const key of Object.keys(decks)) shuffleInPlace(decks[key], rng);
  return decks;
}

/**
 * Draws the top card of a deck. An empty deck is rebuilt from its discard pile.
 * Returns { card, reshuffled } where card is null when both are empty.
 */
function drawFromDeck(state, deck, rng) {
  let reshuffled = false;
  if (!state.decks[deck].length && state.discard[deck].length) {
    state.decks[deck] = shuffleInPlace(state.discard[deck].splice(0), rng);
    reshuffled = true;
  }
  const card = state.decks[deck].pop() || null;
  return { card, reshuffled };
}

// ===== js/locationManager.js =====
/*
 * Location card effects. Pure functions shared with the server.
 *   bonus     +amount to matching character cards at that location
 *   mover     cards can move to and from it at the start of each round
 *   coinDraw  coin draws there are multiplied (Star Road: x2)
 */

function locationBonusFor(locDef, cardDef) {
  if (!locDef || !cardDef || cardDef.type !== "Character") return 0;
  const e = locDef.effect;
  if (!e || e.kind !== "bonus") return 0;
  const byId = Array.isArray(e.ids) && e.ids.includes(cardDef.id);
  const bySub = Array.isArray(e.subcategories) && e.subcategories.includes(cardDef.subcategory);
  return byId || bySub ? e.amount : 0;
}

function isMoverLocation(locDef) {
  return !!locDef && !!locDef.effect && locDef.effect.kind === "mover";
}

function coinDrawCount(locDef) {
  if (locDef && locDef.effect && locDef.effect.kind === "coinDraw") return locDef.effect.multiplier || 2;
  return 1;
}

// ===== js/gameRules.js =====
/*
 * Super Mario Shuffle rules engine.
 *
 * Pure and deterministic given an rng. No DOM, no network. The same file runs in
 * the browser (single player) and inside the Supabase Edge Function (multiplayer,
 * server-authoritative), so both modes follow identical rules.
 *
 *   const rules = createRules(db);
 *   let state = rules.newMatch({ names, rng });
 *   const res = rules.apply(state, player, action, rng);   // never mutates `state`
 *   if (res.ok) state = res.state; else show(res.error);
 *   const view = rules.viewFor(state, player);             // hidden info removed
 *
 * Actions (validated against the phase and the acting player):
 *   { type: "movePowerUp", uid, to }        ROUND_START  move a movable power-up
 *   { type: "moveCharacter", uid, loc }     ROUND_START  Warp Zone / Rainbow Road
 *   { type: "endMoves" }                    ROUND_START
 *   { type: "submit", plays: [{uid, loc, target}] }  CARD_SELECTION (face down)
 *   { type: "reveal", uid }                 REVEAL_PHASE, on your reveal turn
 *   { type: "choose", value }               ABILITY_RESOLUTION, answering a prompt
 *   { type: "forfeit" }                     any time before the match ends
 */

const RULES = Object.freeze({
  MAX_SLOTS: 4,
  ROUNDS: 6,
  START_HAND: 4,
  DRAW_PER_ROUND: 2,
  PLAYS_PER_ROUND: 2,
  COMBO_BONUS: 3,
  LOG_LIMIT: 300,
  VIEW_LOG: 120,
});

const PHASE = Object.freeze({
  MATCH_INITIALIZATION: "MATCH_INITIALIZATION",
  ROUND_START: "ROUND_START",
  CARD_SELECTION: "CARD_SELECTION",
  REVEAL_PHASE: "REVEAL_PHASE",
  ABILITY_RESOLUTION: "ABILITY_RESOLUTION",
  ROUND_END: "ROUND_END",
  MATCH_COMPLETE: "MATCH_COMPLETE",
});

/** Special combos. Recomputed from the board after every change, never stored as bonuses. */
const COMBOS = Object.freeze([
  { key: "superMarioBros", name: "SUPER MARIO BROTHERS", ids: ["mario", "luigi"] },
  { key: "bowsersConquest", name: "BOWSER'S CARD CONQUEST", ids: ["bowser", "bowser_jr"] },
]);

class RuleError extends Error {}
function fail(msg) {
  throw new RuleError(msg);
}
function clone(o) {
  return JSON.parse(JSON.stringify(o));
}

function createRules(db) {
  const card = (id) => db.cards[id];
  const locDefAt = (s, li) => db.locations[s.locations[li].id];
  const isFaceUp = (c) => !!c && !c.faceDown && !c.hidden;

  // ------------------------------------------------------------------ events
  function emit(s, ev) {
    ev.seq = ++s.seq;
    ev.round = s.round;
    s.log.push(ev);
    if (s.log.length > RULES.LOG_LIMIT) s.log.splice(0, s.log.length - RULES.LOG_LIMIT);
    return ev;
  }

  // ------------------------------------------------------------------ board queries (work on states and views)
  function activeLocs(s) {
    if (s.suddenDeath !== null && s.suddenDeath !== undefined) return [s.suddenDeath];
    const out = [];
    s.locations.forEach((l, i) => {
      if (!l.destroyed) out.push(i);
    });
    return out;
  }

  function findHost(s, uid) {
    for (let li = 0; li < s.lanes.length; li++) {
      for (let p = 0; p < 2; p++) {
        const side = s.lanes[li][p];
        for (let i = 0; i < side.length; i++) if (side[i].uid === uid) return { host: side[i], li, p, idx: i };
      }
    }
    return null;
  }

  /** Finds a card on the board: a host (character in a slot) or an item stacked on one. */
  function findOnBoard(s, uid) {
    for (let li = 0; li < s.lanes.length; li++) {
      for (let p = 0; p < 2; p++) {
        const side = s.lanes[li][p];
        for (let i = 0; i < side.length; i++) {
          const h = side[i];
          if (h.uid === uid) return { kind: "host", host: h, card: h, li, p, idx: i };
          for (let k = 0; k < h.stack.length; k++) {
            if (h.stack[k].uid === uid) return { kind: "item", host: h, card: h.stack[k], li, p, idx: i, itemIdx: k };
          }
        }
      }
    }
    return null;
  }

  function sideMultipliers(s, p) {
    const out = [];
    for (const li of activeLocs(s)) {
      for (const h of s.lanes[li][p]) {
        if (!isFaceUp(h)) continue;
        for (const it of h.stack) {
          if (!isFaceUp(it)) continue;
          const d = card(it.id);
          for (const o of d.ongoing || []) if (o.kind === "doubleNamed" || o.kind === "doubleTag") out.push(o);
        }
      }
    }
    return out;
  }

  /**
   * Coin Power of one character slot (host plus everything stacked on it).
   *   total = (base + stacked values) x multipliers   (multipliers never deepen a negative)
   *         + location bonuses
   * Face-down cards count for nothing until revealed. Wiggler and Nabbit ignore
   * negative stacked values. Base values are never modified.
   */
  function unitBreakdown(s, li, p, host, mults) {
    if (!isFaceUp(host)) return null;
    const d = card(host.id);
    const locDef = locDefAt(s, li);
    const prot = isProtectedDef(d);
    let sum = d.coinPower || 0;
    let mult = 1;
    let bonus = locationBonusFor(locDef, d);
    let ignored = 0;
    for (const it of host.stack) {
      if (!isFaceUp(it)) continue;
      const idf = card(it.id);
      if (idf.multiplier) {
        mult *= idf.multiplier;
        continue;
      }
      const v = idf.coinPower || 0;
      if (v < 0 && prot) {
        ignored += v;
        continue;
      }
      sum += v;
      if (isCharacterDef(idf)) bonus += locationBonusFor(locDef, idf);
    }
    for (const o of mults || sideMultipliers(s, p)) {
      if (o.kind === "doubleNamed" && host.id === o.target) mult *= 2;
      if (o.kind === "doubleTag" && defHasTag(d, o.tag)) mult *= 2;
    }
    const scaled = sum > 0 ? sum * mult : sum;
    return { total: scaled + bonus, sum, mult, bonus, ignored, protected: prot };
  }

  function computeCombos(s) {
    const out = [];
    for (const li of activeLocs(s)) {
      for (let p = 0; p < 2; p++) {
        const ids = new Set(s.lanes[li][p].filter(isFaceUp).map((h) => h.id));
        for (const c of COMBOS) if (c.ids.every((id) => ids.has(id))) out.push({ key: c.key, name: c.name, player: p, loc: li });
      }
    }
    return out;
  }

  /** Location totals and per-card Coin Power. Recomputed from scratch every time. */
  function computeTotals(s) {
    const combos = computeCombos(s);
    const units = {};
    const mults = [sideMultipliers(s, 0), sideMultipliers(s, 1)];
    const active = new Set(activeLocs(s));
    const locs = s.locations.map((l, li) => {
      if (!active.has(li)) return { li, destroyed: true, power: [0, 0], comboBonus: [0, 0] };
      const power = [0, 0];
      const comboBonus = [0, 0];
      for (let p = 0; p < 2; p++) {
        for (const h of s.lanes[li][p]) {
          const b = unitBreakdown(s, li, p, h, mults[p]);
          if (!b) continue;
          units[h.uid] = b;
          power[p] += b.total;
        }
        for (const c of combos) if (c.player === p && c.loc !== li) comboBonus[p] += RULES.COMBO_BONUS;
        power[p] += comboBonus[p];
      }
      return { li, destroyed: false, power, comboBonus };
    });
    return { locs, units, combos };
  }

  function computeResult(s, totals) {
    const t = totals || computeTotals(s);
    const counted = activeLocs(s);
    const wins = [0, 0];
    const combined = [0, 0];
    const perLoc = [];
    for (const li of counted) {
      const [a, b] = t.locs[li].power;
      combined[0] += a;
      combined[1] += b;
      const w = a > b ? 0 : b > a ? 1 : null;
      if (w !== null) wins[w]++;
      perLoc.push({ li, power: [a, b], winner: w });
    }
    let winner = null;
    let reason = "draw";
    if (wins[0] !== wins[1]) {
      winner = wins[0] > wins[1] ? 0 : 1;
      reason = s.suddenDeath !== null ? "suddenDeath" : "locations";
    } else if (combined[0] !== combined[1]) {
      winner = combined[0] > combined[1] ? 0 : 1;
      reason = "combined";
    }
    return { winner, reason, wins, combined, perLoc, suddenDeath: s.suddenDeath };
  }

  // ------------------------------------------------------------------ placement legality
  function legalPlacements(s, p, inst) {
    const d = card(inst.id);
    const out = [];
    if (!d) return out;
    const locs = activeLocs(s);
    if (isCharacterDef(d)) {
      for (const li of locs) if (s.lanes[li][p].length < RULES.MAX_SLOTS) out.push({ loc: li, target: null });
      if (isGoombaDef(d)) {
        for (const li of locs) {
          for (const h of s.lanes[li][p]) if (h.id && isGoombaDef(card(h.id))) out.push({ loc: li, target: h.uid });
        }
      }
    } else if (isPowerUpDef(d)) {
      for (const li of locs) {
        for (const h of s.lanes[li][p]) if (h.id && !isWeaponDef(card(h.id))) out.push({ loc: li, target: h.uid });
      }
    }
    return out;
  }

  function isLegal(s, p, inst, loc, target) {
    return legalPlacements(s, p, inst).some((pl) => pl.loc === loc && (pl.target || null) === (target || null));
  }

  function placeCard(s, p, inst, loc, target, faceDown) {
    const hand = s.players[p].hand;
    const i = hand.findIndex((c) => c.uid === inst.uid);
    if (i >= 0) hand.splice(i, 1);
    const placed = { uid: inst.uid, id: inst.id, owner: p, faceDown: !!faceDown };
    if (target) {
      const f = findHost(s, target);
      f.host.stack.push(placed);
    } else {
      placed.stack = [];
      s.lanes[loc][p].push(placed);
    }
    return placed;
  }

  function hasAnyLegalPlay(s, p) {
    return s.players[p].hand.some((c) => legalPlacements(s, p, c).length > 0);
  }

  /** Validates a face-down submission against a scratch copy of the board. */
  function validatePlays(s, p, plays) {
    if (!Array.isArray(plays)) fail("Invalid play list.");
    if (plays.length > RULES.PLAYS_PER_ROUND) fail("You can only play 2 cards per round.");
    const sim = { ...s, lanes: clone(s.lanes), players: clone(s.players) };
    const seen = new Set();
    const clean = [];
    for (const play of plays) {
      if (!play || typeof play.uid !== "string") fail("Invalid play.");
      if (seen.has(play.uid)) fail("The same card was played twice.");
      seen.add(play.uid);
      const inst = sim.players[p].hand.find((c) => c.uid === play.uid);
      if (!inst) fail("That card is not in your hand.");
      const loc = Number(play.loc);
      const target = play.target || null;
      if (!isLegal(sim, p, inst, loc, target)) fail(`${card(inst.id).name} can't be played there.`);
      placeCard(sim, p, inst, loc, target, true);
      clean.push({ uid: inst.uid, loc, target });
    }
    if (clean.length < RULES.PLAYS_PER_ROUND && hasAnyLegalPlay(sim, p)) fail("You must play 2 cards this round.");
    return clean;
  }

  // ------------------------------------------------------------------ discards and removal
  function discardInst(s, inst) {
    s.discard[card(inst.id).deck].push({ uid: inst.uid, id: inst.id });
  }
  function dropFromReveal(s, uid) {
    for (const pl of s.players) {
      const i = pl.toReveal.indexOf(uid);
      if (i >= 0) pl.toReveal.splice(i, 1);
    }
  }
  /** Removes a whole character slot (host and its stack) to the discard piles. */
  function removeHost(s, li, p, uid) {
    const side = s.lanes[li][p];
    const i = side.findIndex((h) => h.uid === uid);
    if (i < 0) return [];
    const [h] = side.splice(i, 1);
    const gone = [];
    for (const it of h.stack) {
      discardInst(s, it);
      dropFromReveal(s, it.uid);
      gone.push({ uid: it.uid, id: it.id });
    }
    discardInst(s, h);
    dropFromReveal(s, h.uid);
    gone.unshift({ uid: h.uid, id: h.id });
    return gone;
  }
  function removeItem(s, uid) {
    const f = findOnBoard(s, uid);
    if (!f || f.kind !== "item") return null;
    f.host.stack.splice(f.itemIdx, 1);
    return f;
  }

  // ------------------------------------------------------------------ targeting helpers
  /** Power-up or coin cards stacked on enemy characters, as allowed targets for steal/discard. */
  function enemyItems(s, p, locs, types) {
    const out = [];
    const enemy = 1 - p;
    for (const li of locs) {
      for (const h of s.lanes[li][enemy]) {
        if (!isFaceUp(h) || isProtectedDef(card(h.id))) continue;
        for (const it of h.stack) {
          if (!isFaceUp(it)) continue;
          const d = card(it.id);
          if (isCharacterDef(d) || isNegativeDef(d)) continue;
          if (!types.includes(d.deck)) continue;
          out.push({ uid: it.uid, cardId: it.id, loc: li, side: enemy, host: h.uid, hostId: h.id });
        }
      }
    }
    return out;
  }

  function attackTargets(s, p, li) {
    const out = [];
    for (const h of s.lanes[li][1 - p]) {
      if (isFaceUp(h) && isProtectedDef(card(h.id))) continue;
      out.push({ uid: h.uid, cardId: isFaceUp(h) ? h.id : null, loc: li, side: 1 - p, host: null });
    }
    return out;
  }

  function explodeTargets(s, side, li, isEnemy) {
    const out = [];
    for (const h of s.lanes[li][side]) {
      if (!isFaceUp(h)) continue;
      const prot = isProtectedDef(card(h.id));
      if (isEnemy && prot) continue;
      out.push({ uid: h.uid, cardId: h.id, loc: li, side, host: null });
      for (const it of h.stack) {
        if (isFaceUp(it)) out.push({ uid: it.uid, cardId: it.id, loc: li, side, host: h.uid, hostId: h.id });
      }
    }
    return out;
  }

  function playableFromHand(s, p, filter) {
    const out = [];
    for (const inst of s.players[p].hand) {
      if (!matchesFilter(card(inst.id), filter)) continue;
      const placements = legalPlacements(s, p, inst);
      if (placements.length) out.push({ uid: inst.uid, cardId: inst.id, placements });
    }
    return out;
  }

  // ------------------------------------------------------------------ reveal and abilities
  function stepsFor(inst, p, li) {
    const d = card(inst.id);
    return (d.onReveal || []).map((spec) => ({ ...spec, player: p, source: inst.uid, li, stage: 0 }));
  }

  function revealOnBoard(s, p, uid, via) {
    const f = findOnBoard(s, uid);
    f.card.faceDown = false;
    dropFromReveal(s, uid);
    emit(s, { type: "reveal", player: p, uid, cardId: f.card.id, loc: f.li, host: f.kind === "item" ? f.host.uid : null, via: via || null });
    return stepsFor(f.card, p, f.li);
  }

  function drawInto(s, p, deck, n, rng) {
    const got = [];
    for (let i = 0; i < n; i++) {
      const { card: c, reshuffled } = drawFromDeck(s, deck, rng);
      if (reshuffled) emit(s, { type: "reshuffle", deck });
      if (!c) break;
      got.push(c);
    }
    return got;
  }

  function pendingPick(s, step, prompt, options, extra) {
    return { player: step.player, kind: step.kind, mode: "pick", prompt, options, optional: false, source: step.source, loc: step.li, ...extra };
  }

  /** Ability step handlers: run() either finishes or returns a prompt; choose() applies an answer. */
  const STEPS = {
    powerUpDrawPlay: {
      run(s, step, rng) {
        if (step.stage === 0) {
          const got = drawInto(s, step.player, "powerup", 1, rng);
          s.players[step.player].hand.push(...got);
          emit(s, { type: "draw", player: step.player, deck: "powerup", count: got.length, cards: got.map((c) => c.id), uids: got.map((c) => c.uid), source: step.source });
          step.stage = 1;
        }
        const options = playableFromHand(s, step.player, "powerup");
        if (!options.length) return null;
        return { player: step.player, kind: step.kind, mode: "play", prompt: "Play a Power-Up card from your hand?", options, optional: true, source: step.source, loc: step.li };
      },
      choose(s, step, value) {
        return playChosen(s, step, value, "powerup");
      },
    },

    drawCoin: {
      run(s, step, rng) {
        const f = findHost(s, step.source);
        if (!f) return null;
        const n = coinDrawCount(locDefAt(s, f.li));
        const got = drawInto(s, step.player, "coin", n, rng);
        for (const c of got) f.host.stack.push({ uid: c.uid, id: c.id, owner: step.player, faceDown: false });
        emit(s, { type: "coins", player: step.player, host: f.host.uid, loc: f.li, cards: got.map((c) => c.id), uids: got.map((c) => c.uid), doubled: n > 1 });
        return null;
      },
    },

    drawPowerUp: {
      run(s, step, rng) {
        const got = drawInto(s, step.player, "powerup", 1, rng);
        s.players[step.player].hand.push(...got);
        emit(s, { type: "draw", player: step.player, deck: "powerup", count: got.length, cards: got.map((c) => c.id), uids: got.map((c) => c.uid), source: step.source });
        return null;
      },
    },

    steal: {
      run(s, step) {
        const f = findHost(s, step.source);
        if (!f) return null;
        const locs = step.scope === "any" ? activeLocs(s) : [f.li];
        const options = enemyItems(s, step.player, locs, step.types);
        if (!options.length) {
          emit(s, { type: "fizzle", player: step.player, source: step.source, reason: "Nothing to " + (step.verb || "steal").toLowerCase() });
          return null;
        }
        if (options.length === 1) {
          doSteal(s, step, options[0].uid);
          return null;
        }
        return pendingPick(s, step, `${step.verb || "Steal"} 1 card and stack it on ${card(f.host.id).name}`, options);
      },
      choose(s, step, value) {
        doSteal(s, step, value);
        return { done: true };
      },
    },

    discard: {
      run(s, step) {
        const options = enemyItems(s, step.player, [step.li], step.types);
        if (!options.length) {
          emit(s, { type: "fizzle", player: step.player, source: step.source, reason: "Nothing to discard" });
          return null;
        }
        if (options.length === 1) {
          doDiscardItem(s, step, options[0].uid);
          return null;
        }
        return pendingPick(s, step, `${step.shout || ""} Discard 1 enemy card`.trim(), options);
      },
      choose(s, step, value) {
        doDiscardItem(s, step, value);
        return { done: true };
      },
    },

    explode: {
      run(s, step) {
        if (step.stage === 0) {
          const options = explodeTargets(s, 1 - step.player, step.li, true);
          if (options.length) return pendingPick(s, step, "EXPLODE! Choose 1 enemy card to discard", options);
          step.stage = 1;
        }
        const own = explodeTargets(s, step.player, step.li, false);
        if (!own.length) return null;
        return pendingPick(s, step, "EXPLODE! Now choose 1 of your own cards to discard", own);
      },
      choose(s, step, value) {
        doExplode(s, step, value);
        if (step.stage === 0) {
          step.stage = 1;
          return { done: false };
        }
        return { done: true };
      },
    },

    attack: {
      run(s, step) {
        const f = findOnBoard(s, step.source);
        if (!f) return null;
        step.li = f.li;
        const options = attackTargets(s, step.player, f.li);
        if (!options.length) {
          detachSource(s, f);
          discardInst(s, f.card);
          emit(s, { type: "fizzle", player: step.player, source: step.source, cardId: f.card.id, loc: f.li, discarded: true, reason: "No enemy character to hit" });
          return null;
        }
        if (options.length === 1) {
          doAttack(s, step, options[0].uid);
          return null;
        }
        return pendingPick(s, step, `Stack ${card(f.card.id).name} on an enemy character`, options);
      },
      choose(s, step, value) {
        doAttack(s, step, value);
        return { done: true };
      },
    },

    playFromHand: {
      run(s, step) {
        const options = playableFromHand(s, step.player, step.filter);
        if (!options.length) {
          emit(s, { type: "fizzle", player: step.player, source: step.source, reason: step.filter === "any" ? "No card to play" : `No ${step.filter} card to play` });
          return null;
        }
        const what = step.filter === "any" ? "a card" : step.filter === "shell" ? "a Shell card" : step.filter === "hammer" ? "a Hammer card" : "a card";
        return {
          player: step.player,
          kind: step.kind,
          mode: "play",
          prompt: step.optional ? `Play ${what} from your hand?` : `Play and reveal ${what} from your hand`,
          options,
          optional: !!step.optional,
          source: step.source,
          loc: step.li,
        };
      },
      choose(s, step, value) {
        return playChosen(s, step, value, step.filter);
      },
    },
  };

  function playChosen(s, step, value, filter) {
    if (value === "skip") {
      if (!s.pending.optional) fail("You must play a card.");
      return { done: true };
    }
    if (!value || typeof value !== "object") fail("Choose a card and where to play it.");
    const opt = s.pending.options.find((o) => o.uid === value.uid);
    if (!opt) fail("That card can't be played now.");
    const loc = Number(value.loc);
    const target = value.target || null;
    if (!opt.placements.some((pl) => pl.loc === loc && (pl.target || null) === target)) fail("It can't be played there.");
    const inst = s.players[step.player].hand.find((c) => c.uid === opt.uid);
    if (!inst || !matchesFilter(card(inst.id), filter)) fail("That card can't be played now.");
    placeCard(s, step.player, inst, loc, target, true);
    emit(s, { type: "abilityPlay", player: step.player, source: step.source, uid: inst.uid, loc, target });
    const push = revealOnBoard(s, step.player, inst.uid, step.source);
    return { done: true, push };
  }

  function requireOption(s, value) {
    const opt = s.pending.options.find((o) => o.uid === value);
    if (!opt) fail("That card can't be chosen.");
    return opt;
  }

  function doSteal(s, step, uid) {
    const f = findHost(s, step.source);
    const from = findOnBoard(s, uid);
    removeItem(s, uid);
    from.card.faceDown = false;
    f.host.stack.push(from.card);
    emit(s, { type: "steal", player: step.player, source: step.source, uid, cardId: from.card.id, fromHost: from.host.uid, fromLoc: from.li, toHost: f.host.uid, toLoc: f.li, verb: step.verb || "Steal" });
  }

  function doDiscardItem(s, step, uid) {
    const f = removeItem(s, uid);
    discardInst(s, f.card);
    emit(s, { type: "discard", player: step.player, source: step.source, uid, cardId: f.card.id, host: f.host.uid, loc: f.li, shout: step.shout || null });
  }

  function doExplode(s, step, uid) {
    const f = findOnBoard(s, uid);
    if (f.kind === "host") {
      const gone = removeHost(s, f.li, f.p, uid);
      emit(s, { type: "discard", player: step.player, source: step.source, uid, cardId: f.card.id, loc: f.li, side: f.p, cards: gone, shout: step.shout || null });
    } else {
      removeItem(s, uid);
      discardInst(s, f.card);
      emit(s, { type: "discard", player: step.player, source: step.source, uid, cardId: f.card.id, host: f.host.uid, loc: f.li, side: f.p, shout: step.shout || null });
    }
  }

  function detachSource(s, f) {
    if (f.kind === "host") {
      s.lanes[f.li][f.p].splice(f.idx, 1);
      // Anything an opponent stacked on a face-down weapon falls off when it flies away.
      for (const it of f.card.stack || []) {
        discardInst(s, it);
        dropFromReveal(s, it.uid);
      }
    } else {
      f.host.stack.splice(f.itemIdx, 1);
    }
  }

  function doAttack(s, step, targetUid) {
    const f = findOnBoard(s, step.source);
    const t = findHost(s, targetUid);
    detachSource(s, f);
    const moved = { uid: f.card.uid, id: f.card.id, owner: step.player, faceDown: false };
    t.host.stack.push(moved);
    emit(s, { type: "attack", player: step.player, uid: moved.uid, cardId: moved.id, fromLoc: f.li, toHost: t.host.uid, toHostId: isFaceUp(t.host) ? t.host.id : null, loc: t.li });
  }

  // ------------------------------------------------------------------ combos and Super Star Showdown
  function updateCombos(s) {
    const next = computeCombos(s);
    const k = (c) => `${c.key}:${c.player}:${c.loc}`;
    const before = new Set((s.combos || []).map(k));
    const after = new Set(next.map(k));
    for (const c of next) if (!before.has(k(c))) emit(s, { type: "combo", combo: c.key, name: c.name, player: c.player, loc: c.loc });
    for (const c of s.combos || []) if (!after.has(k(c))) emit(s, { type: "comboEnd", combo: c.key, name: c.name, player: c.player, loc: c.loc });
    s.combos = next;
  }

  function sideHasStar(s, li, p) {
    return s.lanes[li][p].some((h) => isFaceUp(h) && h.stack.some((it) => isFaceUp(it) && defHasTag(card(it.id), "star")));
  }

  function checkShowdown(s) {
    if (s.suddenDeath !== null) return;
    for (const li of activeLocs(s)) {
      if (sideHasStar(s, li, 0) && sideHasStar(s, li, 1)) {
        const destroyed = [];
        const lost = [];
        s.suddenDeath = li;
        s.locations.forEach((l, lj) => {
          if (lj === li) return;
          l.destroyed = true;
          destroyed.push(lj);
          for (let p = 0; p < 2; p++) {
            for (const h of [...s.lanes[lj][p]]) lost.push(...removeHost(s, lj, p, h.uid));
          }
        });
        emit(s, { type: "showdown", loc: li, destroyed, lostCount: lost.length });
        return;
      }
    }
  }

  function afterChange(s) {
    checkShowdown(s);
    updateCombos(s);
  }

  // ------------------------------------------------------------------ queue processing
  /** Runs queued ability steps. Returns false when it stops to wait for a player's choice. */
  function processQueue(s, rng) {
    while (s.queue.length) {
      const step = s.queue[0];
      const handler = STEPS[step.kind];
      const pending = handler ? handler.run(s, step, rng) : null;
      if (pending) {
        s.pending = pending;
        s.phase = PHASE.ABILITY_RESOLUTION;
        return false;
      }
      s.queue.shift();
      afterChange(s);
    }
    s.pending = null;
    return true;
  }

  // ------------------------------------------------------------------ round flow
  function moveOptions(s, p) {
    const powerUps = [];
    const characters = [];
    const locs = activeLocs(s);
    const moved = new Set(s.players[p].moved || []);
    const hosts = [];
    for (const li of locs) for (const h of s.lanes[li][p]) if (isFaceUp(h)) hosts.push({ h, li });
    for (const { h, li } of hosts) {
      for (const it of h.stack) {
        if (!isFaceUp(it) || moved.has(it.uid) || !isMovableDef(card(it.id))) continue;
        const targets = hosts.filter((o) => o.h.uid !== h.uid && !isWeaponDef(card(o.h.id))).map((o) => o.h.uid);
        if (targets.length) powerUps.push({ uid: it.uid, cardId: it.id, from: h.uid, loc: li, targets });
      }
      if (!moved.has(h.uid)) {
        const fromMover = isMoverLocation(locDefAt(s, li));
        const targets = locs.filter((lj) => lj !== li && (fromMover || isMoverLocation(locDefAt(s, lj))) && s.lanes[lj][p].length < RULES.MAX_SLOTS);
        if (targets.length) characters.push({ uid: h.uid, cardId: h.id, from: li, targets });
      }
    }
    return { powerUps, characters, any: powerUps.length + characters.length > 0 };
  }

  function drawCharacters(s, p, n, rng) {
    const got = drawInto(s, p, "character", n, rng);
    s.players[p].hand.push(...got);
    emit(s, { type: "draw", player: p, deck: "character", count: got.length, cards: got.map((c) => c.id), uids: got.map((c) => c.uid) });
  }

  function startRound(s, rng) {
    s.round += 1;
    if (s.round > 1) s.firstPlayer = 1 - s.firstPlayer;
    emit(s, { type: "roundStart", firstPlayer: s.firstPlayer, suddenDeath: s.suddenDeath });
    for (let p = 0; p < 2; p++) {
      const pl = s.players[p];
      pl.plays = null;
      pl.toReveal = [];
      pl.moved = [];
      drawCharacters(s, p, RULES.DRAW_PER_ROUND, rng);
    }
    let anyMoves = false;
    for (let p = 0; p < 2; p++) {
      const has = s.round > 1 && moveOptions(s, p).any;
      s.players[p].moveDone = !has;
      anyMoves = anyMoves || has;
    }
    if (anyMoves) {
      s.phase = PHASE.ROUND_START;
      emit(s, { type: "movePhase" });
    } else beginSelection(s, rng);
  }

  function beginSelection(s, rng) {
    s.phase = PHASE.CARD_SELECTION;
    s.revealTurn = null;
    for (let p = 0; p < 2; p++) {
      if (!hasAnyLegalPlay(s, p)) {
        s.players[p].plays = [];
        emit(s, { type: "submitted", player: p, count: 0, auto: true });
      }
    }
    maybeBeginReveal(s, rng);
  }

  function maybeBeginReveal(s, rng) {
    if (s.players.some((pl) => pl.plays === null)) return;
    for (let p = 0; p < 2; p++) {
      const pl = s.players[p];
      const items = [];
      for (const play of pl.plays) {
        const inst = pl.hand.find((c) => c.uid === play.uid);
        placeCard(s, p, inst, play.loc, play.target, true);
        pl.toReveal.push(play.uid);
        items.push({ uid: play.uid, loc: play.loc, target: play.target, cardId: inst.id });
      }
      emit(s, { type: "placed", player: p, items });
    }
    s.phase = PHASE.REVEAL_PHASE;
    s.revealTurn = s.firstPlayer;
    s.lastRevealer = null;
    advanceReveal(s, rng, true);
  }

  function advanceReveal(s, rng, starting) {
    s.phase = PHASE.REVEAL_PHASE;
    const has = (p) => s.players[p].toReveal.length > 0;
    if (starting) {
      if (!has(s.firstPlayer)) s.revealTurn = has(1 - s.firstPlayer) ? 1 - s.firstPlayer : null;
    } else {
      const last = s.lastRevealer;
      s.revealTurn = has(1 - last) ? 1 - last : has(last) ? last : null;
    }
    if (s.revealTurn === null) endRound(s, rng);
  }

  function endRound(s, rng) {
    s.phase = PHASE.ROUND_END;
    s.revealTurn = null;
    const t = computeTotals(s);
    emit(s, { type: "roundEnd", totals: t.locs.map((l) => (l.destroyed ? null : l.power)) });
    if (s.round >= s.maxRounds) finish(s, t);
    else startRound(s, rng);
  }

  function finish(s, totals) {
    s.phase = PHASE.MATCH_COMPLETE;
    s.revealTurn = null;
    s.pending = null;
    s.queue = [];
    s.result = computeResult(s, totals);
    emit(s, { type: "matchEnd", result: s.result });
  }

  // ------------------------------------------------------------------ public API
  function newMatch({ names = ["Player 1", "Player 2"], rng = Math.random, firstPlayer = null, locationIds = null } = {}) {
    const decks = buildDecks(db, rng);
    const locIds = locationIds || shuffleInPlace(db.locationList.map((l) => l.id), rng).slice(0, 3);
    const s = {
      schema: 1,
      phase: PHASE.MATCH_INITIALIZATION,
      round: 0,
      maxRounds: RULES.ROUNDS,
      firstPlayer: firstPlayer === 0 || firstPlayer === 1 ? firstPlayer : rng() < 0.5 ? 0 : 1,
      revealTurn: null,
      lastRevealer: null,
      suddenDeath: null,
      locations: locIds.map((id) => ({ id, destroyed: false })),
      lanes: locIds.map(() => [[], []]),
      players: [0, 1].map((i) => ({ name: String(names[i] || `Player ${i + 1}`), hand: [], plays: null, toReveal: [], moveDone: true, moved: [] })),
      decks,
      discard: { character: [], powerup: [], coin: [] },
      pending: null,
      queue: [],
      combos: [],
      seq: 0,
      log: [],
      result: null,
    };
    emit(s, { type: "matchStart", locations: locIds, firstPlayer: s.firstPlayer });
    for (let p = 0; p < 2; p++) drawCharacters(s, p, RULES.START_HAND, rng);
    startRound(s, rng);
    return s;
  }

  function applyInPlace(s, p, action, rng) {
    if (p !== 0 && p !== 1) fail("Unknown player.");
    if (!action || typeof action.type !== "string") fail("Invalid action.");
    if (action.type === "forfeit") {
      if (s.phase === PHASE.MATCH_COMPLETE) fail("The match is already over.");
      const base = computeResult(s);
      s.phase = PHASE.MATCH_COMPLETE;
      s.pending = null;
      s.queue = [];
      s.revealTurn = null;
      s.result = { ...base, winner: 1 - p, reason: "forfeit", forfeitedBy: p };
      emit(s, { type: "matchEnd", result: s.result });
      return;
    }
    if (s.phase === PHASE.MATCH_COMPLETE) fail("The match is over.");
    const me = s.players[p];

    switch (action.type) {
      case "movePowerUp": {
        if (s.phase !== PHASE.ROUND_START) fail("You can only move cards at the start of a round.");
        if (me.moveDone) fail("You already finished moving.");
        const opt = moveOptions(s, p).powerUps.find((o) => o.uid === action.uid);
        if (!opt || !opt.targets.includes(action.to)) fail("That power-up can't move there.");
        const f = removeItem(s, action.uid);
        const to = findHost(s, action.to);
        to.host.stack.push(f.card);
        me.moved.push(action.uid);
        emit(s, { type: "move", player: p, uid: action.uid, cardId: f.card.id, fromHost: f.host.uid, toHost: action.to, fromLoc: f.li, toLoc: to.li });
        afterChange(s);
        if (!moveOptions(s, p).any) me.moveDone = true;
        break;
      }
      case "moveCharacter": {
        if (s.phase !== PHASE.ROUND_START) fail("You can only move cards at the start of a round.");
        if (me.moveDone) fail("You already finished moving.");
        const loc = Number(action.loc);
        const opt = moveOptions(s, p).characters.find((o) => o.uid === action.uid);
        if (!opt || !opt.targets.includes(loc)) fail("That character can't move there.");
        const f = findHost(s, action.uid);
        s.lanes[f.li][p].splice(f.idx, 1);
        s.lanes[loc][p].push(f.host);
        me.moved.push(action.uid);
        emit(s, { type: "move", player: p, uid: action.uid, cardId: f.host.id, fromLoc: f.li, toLoc: loc });
        afterChange(s);
        if (!moveOptions(s, p).any) me.moveDone = true;
        break;
      }
      case "endMoves": {
        if (s.phase !== PHASE.ROUND_START) fail("Not the move step.");
        me.moveDone = true;
        break;
      }
      case "submit": {
        if (s.phase !== PHASE.CARD_SELECTION) fail("You can't play cards right now.");
        if (me.plays !== null) fail("You already locked in your cards this round.");
        me.plays = validatePlays(s, p, action.plays);
        emit(s, { type: "submitted", player: p, count: me.plays.length });
        maybeBeginReveal(s, rng);
        return;
      }
      case "reveal": {
        if (s.phase !== PHASE.REVEAL_PHASE) fail("It's not time to reveal.");
        if (s.revealTurn !== p) fail("It's not your turn to reveal.");
        if (!me.toReveal.includes(action.uid)) fail("That card can't be revealed.");
        s.lastRevealer = p;
        const steps = revealOnBoard(s, p, action.uid, null);
        afterChange(s);
        s.queue.unshift(...steps);
        if (processQueue(s, rng)) advanceReveal(s, rng, false);
        return;
      }
      case "choose": {
        if (s.phase !== PHASE.ABILITY_RESOLUTION || !s.pending) fail("There's nothing to choose.");
        if (s.pending.player !== p) fail("It's not your choice.");
        const step = s.queue[0];
        const handler = STEPS[step.kind];
        if (s.pending.mode === "pick") requireOption(s, action.value);
        const res = handler.choose(s, step, action.value, rng);
        s.pending = null;
        if (res.done) s.queue.shift();
        if (res.push && res.push.length) s.queue.unshift(...res.push);
        afterChange(s);
        if (processQueue(s, rng)) advanceReveal(s, rng, false);
        return;
      }
      default:
        fail("Unknown action.");
    }

    if (s.phase === PHASE.ROUND_START && s.players.every((pl) => pl.moveDone)) beginSelection(s, rng);
  }

  /** Applies an action to a copy of the state. Never mutates the input. */
  function apply(state, p, action, rng = Math.random) {
    const s = clone(state);
    try {
      applyInPlace(s, p, action, rng);
      return { ok: true, state: s };
    } catch (err) {
      if (err instanceof RuleError) return { ok: false, error: err.message };
      throw err;
    }
  }

  // ------------------------------------------------------------------ redacted views
  function redactEvent(ev, viewer) {
    if (ev.player === viewer) return ev;
    if (ev.type === "draw") {
      const { cards, uids, ...rest } = ev;
      return rest;
    }
    if (ev.type === "placed") return { ...ev, items: ev.items.map(({ cardId, ...rest }) => rest) };
    return ev;
  }

  function redactCard(c, viewer, side) {
    const visible = !c.faceDown || c.owner === viewer || side === viewer;
    if (visible) {
      const out = { uid: c.uid, id: c.id, owner: c.owner, faceDown: !!c.faceDown };
      if (c.stack) out.stack = c.stack.map((it) => redactCard(it, viewer, side));
      return out;
    }
    const out = { uid: c.uid, owner: c.owner, faceDown: true, hidden: true, back: c.stack ? "character" : card(c.id).deck };
    if (c.stack) out.stack = c.stack.map((it) => redactCard(it, viewer, side));
    return out;
  }

  /** Everything one player may see. Opponent hand, face-down cards and deck order are removed. */
  function viewFor(s, viewer) {
    const totals = computeTotals(s);
    const pend = s.pending
      ? s.pending.player === viewer
        ? clone(s.pending)
        : { player: s.pending.player, kind: s.pending.kind, mode: "waiting", prompt: s.pending.prompt, source: s.pending.source, loc: s.pending.loc }
      : null;
    return {
      schema: s.schema,
      you: viewer,
      phase: s.phase,
      round: s.round,
      maxRounds: s.maxRounds,
      firstPlayer: s.firstPlayer,
      revealTurn: s.revealTurn,
      suddenDeath: s.suddenDeath,
      locations: clone(s.locations),
      lanes: s.lanes.map((lane) => lane.map((side, p) => side.map((h) => redactCard(h, viewer, p)))),
      players: s.players.map((pl, i) => ({
        name: pl.name,
        handCount: pl.hand.length,
        hand: i === viewer ? clone(pl.hand) : [],
        submitted: pl.plays !== null,
        playCount: pl.plays ? pl.plays.length : 0,
        plays: i === viewer && pl.plays ? clone(pl.plays) : null,
        moveDone: pl.moveDone,
        moved: i === viewer ? [...(pl.moved || [])] : [],
        toReveal: i === viewer ? [...pl.toReveal] : [],
        toRevealCount: pl.toReveal.length,
      })),
      decks: { character: s.decks.character.length, powerup: s.decks.powerup.length, coin: s.decks.coin.length },
      discard: { character: s.discard.character.map((c) => c.id), powerup: s.discard.powerup.map((c) => c.id), coin: s.discard.coin.map((c) => c.id) },
      pending: pend,
      combos: clone(s.combos || []),
      totals,
      result: s.result ? clone(s.result) : null,
      seq: s.seq,
      log: s.log.slice(-RULES.VIEW_LOG).map((e) => redactEvent(e, viewer)),
    };
  }

  return {
    db,
    card,
    newMatch,
    apply,
    viewFor,
    computeTotals,
    computeResult,
    computeCombos,
    unitBreakdown,
    legalPlacements,
    validatePlays,
    hasAnyLegalPlay,
    placeCard,
    moveOptions,
    activeLocs,
    findHost,
    findOnBoard,
    isFaceUp,
    // exposed for tests and the AI
    _internal: { enemyItems, attackTargets, explodeTargets, playableFromHand, applyInPlace },
  };
}

// ===== supabase/functions/super-mario-shuffle/server.js =====
/*
 * Server-authoritative multiplayer logic for Super Mario Shuffle.
 *
 * This file is plain JavaScript with no Supabase or Deno specifics. It talks to the
 * database through a small data-access object (dal), so the same code runs:
 *   - in the Supabase Edge Function (entry.js wires dal to supabase-js), and
 *   - in Node tests (tests/server.test.mjs wires dal to an in-memory fake).
 *
 * Every game action goes through rules.apply() on the full secret state, which only
 * the server holds. Each player receives a redacted view (rules.viewFor), written to
 * their own row in game_views. Row Level Security lets a player read only their row.
 */

const SERVER_LIMITS = Object.freeze({
  WAITING_MINUTES: 30,
  ACTIVE_MINUTES: 120,
  JOIN_WINDOW_MS: 10 * 60 * 1000,
  JOIN_MAX_FAILURES: 10,
  CREATE_WINDOW_MS: 10 * 60 * 1000,
  CREATE_MAX: 8,
  DISCONNECT_MS: 75 * 1000,
  COMMIT_RETRIES: 5,
  NAME_MAX: 16,
  PUBLIC_LIST_MAX: 20,
});

class HttpError extends Error {
  constructor(status, code, message) {
    super(message || code);
    this.status = status;
    this.code = code;
  }
}

const ERR = {
  invalid_code: [400, "Room codes are 4 digits."],
  room_not_found: [404, "No room uses that code."],
  game_gone: [404, "That game isn't available any more. Pick another one."],
  room_full: [409, "That room already has 2 players."],
  room_expired: [410, "That room has expired. Ask your friend to host a new game."],
  match_started: [409, "That match has already started."],
  too_many_attempts: [429, "Too many wrong codes. Wait a few minutes and try again."],
  too_many_rooms: [429, "You've hosted a lot of rooms recently. Wait a few minutes."],
  not_in_room: [403, "You're not a player in that room."],
  not_host: [403, "Only the host can start the match."],
  need_two_players: [409, "Waiting for Player 2 to join."],
  not_active: [409, "This match isn't in progress."],
  not_completed: [409, "The match isn't over yet."],
  opponent_connected: [409, "Your opponent is still connected."],
  room_closed: [410, "This room has closed."],
  bad_request: [400, "Bad request."],
  busy: [503, "The server is busy. Try again."],
};
function httpError(code, message) {
  const [status, text] = ERR[code] || [400, code];
  return new HttpError(status, code, message || text);
}

function cleanName(raw, fallback) {
  const tidy = String(raw || "")
    .replace(/\s+/g, " ")
    .replace(/[\p{Cc}\p{Cf}<>]/gu, "")
    .trim();
  const cut = Array.from(tidy).slice(0, SERVER_LIMITS.NAME_MAX).join("").trim();
  return cut || fallback;
}

/**
 * @param {object} opts
 * @param {object} opts.cardsJson, opts.locationsJson  game data
 * @param {object} opts.dal      data access (see entry.js for the Supabase version)
 * @param {() => number} opts.rng  cryptographic random in [0, 1)
 * @param {(code: string) => Promise<string>} opts.hashCode  keyed hash of a room code
 * @param {() => number} [opts.now]
 */
function createGameServer({ cardsJson, locationsJson, dal, rng, hashCode, now = () => Date.now() }) {
  const rules = createRules(buildCardDb(cardsJson, locationsJson));
  const iso = (ms) => new Date(ms).toISOString();

  function randomCode() {
    return String(Math.floor(rng() * 10000)).padStart(4, "0");
  }

  function playerIndex(room, uid) {
    if (room.host_player_id === uid) return 0;
    if (room.guest_player_id === uid) return 1;
    return -1;
  }

  /** What one player sees: lobby info plus the redacted match view. */
  function buildView(room, gs, idx) {
    const names = gs.names || [null, null];
    const match = gs.match || null;
    return {
      roomId: room.id,
      status: room.status,
      you: idx,
      isHost: idx === 0,
      isPublic: !!gs.isPublic,
      players: [0, 1].map((i) => ({ name: names[i], joined: i === 0 ? true : !!room.guest_player_id })),
      canStart: room.status === "waiting" && !!room.guest_player_id,
      rematch: gs.rematch || [false, false],
      endedBy: gs.endedBy || null,
      game: match ? rules.viewFor(match, idx) : null,
      matchNumber: gs.matchNumber || 0,
    };
  }

  function viewsFor(room, gs) {
    const out = [{ player_id: room.host_player_id, player_number: 1, view: buildView(room, gs, 0) }];
    if (room.guest_player_id) out.push({ player_id: room.guest_player_id, player_number: 2, view: buildView(room, gs, 1) });
    return out;
  }

  /**
   * Loads the room, lets `mutate` compute the next state, and commits it with an
   * optimistic version check. A concurrent write makes the commit fail, so we reload
   * and try again: two simultaneous actions can never overwrite each other.
   */
  async function transact(roomId, uid, mutate) {
    for (let attempt = 0; attempt < SERVER_LIMITS.COMMIT_RETRIES; attempt++) {
      const room = await dal.getRoom(roomId);
      if (!room) throw httpError("room_not_found");
      const idx = playerIndex(room, uid);
      if (idx < 0) throw httpError("not_in_room");
      const gs = JSON.parse(JSON.stringify(room.game_state || {}));
      const out = await mutate(room, gs, idx);
      if (!out || out.noop) return { room, view: buildView(room, gs, idx), you: idx, version: room.state_version };
      const next = { ...room, status: out.status || room.status, guest_player_id: out.guest !== undefined ? out.guest : room.guest_player_id };
      const match = gs.match;
      try {
        const version = await dal.commit({
          roomId,
          expectedVersion: room.state_version,
          status: next.status,
          round: match ? Math.min(match.round, 6) : 0,
          turn: match ? match.seq : 0,
          state: gs,
          views: viewsFor(next, gs),
          action: out.action ? { player_id: uid, ...out.action } : null,
          expiresMinutes: next.status === "waiting" ? SERVER_LIMITS.WAITING_MINUTES : SERVER_LIMITS.ACTIVE_MINUTES,
        });
        return { room: { ...next, state_version: version }, view: buildView(next, gs, idx), you: idx, version };
      } catch (err) {
        if (err && err.conflict) continue;
        if (err && err.duplicate) {
          const fresh = await dal.getRoom(roomId);
          return { room: fresh, view: buildView(fresh, fresh.game_state || {}, idx), you: idx, duplicate: true, version: fresh.state_version };
        }
        throw err;
      }
    }
    throw httpError("busy");
  }

  // ---------------------------------------------------------------- actions
  async function create(uid, body) {
    const since = iso(now() - SERVER_LIMITS.CREATE_WINDOW_MS);
    if ((await dal.countRoomsByHostSince(uid, since)) >= SERVER_LIMITS.CREATE_MAX) throw httpError("too_many_rooms");
    await dal.expireStaleRooms(iso(now()));
    await dal.cancelWaitingRoomsByHost(uid);
    const name = cleanName(body.name, "Player 1");
    // Public rooms are listed by host name for anyone to join; private rooms are found
    // only by code. Every room still gets a code, so a public host can share one too.
    const isPublic = body.visibility === "public";
    for (let attempt = 0; attempt < 25; attempt++) {
      const code = randomCode();
      const gs = { names: [name, null], rematch: [false, false], matchNumber: 0, isPublic };
      let room;
      try {
        room = await dal.insertRoom({
          room_code_hash: await hashCode(code),
          host_player_id: uid,
          is_public: isPublic,
          status: "waiting",
          current_round: 0,
          current_turn: 0,
          game_state: gs,
          state_version: 0,
          expires_at: iso(now() + SERVER_LIMITS.WAITING_MINUTES * 60000),
        });
      } catch (err) {
        if (err && err.duplicate) continue; // that code is in use by another open room
        throw err;
      }
      await dal.insertPlayer({ room_id: room.id, player_id: uid, player_number: 1, display_name: name });
      const res = await transact(room.id, uid, () => ({ action: { action_type: "create", round_number: 0, payload: {} } }));
      return { roomId: room.id, code, view: res.view, version: res.version };
    }
    throw httpError("busy");
  }

  async function join(uid, body, meta) {
    const code = String(body.code || "").trim();
    if (!/^\d{4}$/.test(code)) throw httpError("invalid_code");
    const since = iso(now() - SERVER_LIMITS.JOIN_WINDOW_MS);
    if ((await dal.countFailedJoinsSince(uid, meta.ipHash, since)) >= SERVER_LIMITS.JOIN_MAX_FAILURES) throw httpError("too_many_attempts");
    const room = await dal.findOpenRoomByHash(await hashCode(code));
    if (!room) {
      await dal.recordJoinAttempt({ player_id: uid, ip_hash: meta.ipHash, success: false });
      throw httpError("room_not_found");
    }
    return joinRoom(uid, room, body, meta);
  }

  /** Joins a public room picked from the list. Private rooms can't be joined this way. */
  async function joinPublic(uid, body, meta) {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.roomId)) throw httpError("game_gone");
    const room = await dal.getRoom(body.roomId);
    if (!room || !room.is_public || room.status === "cancelled" || room.status === "completed") throw httpError("game_gone");
    if (room.host_player_id !== uid && room.guest_player_id !== uid && room.status === "waiting" && room.guest_player_id) throw httpError("room_full", "Someone else just joined that game. Pick another one.");
    return joinRoom(uid, room, body, meta);
  }

  async function joinRoom(uid, room, body, meta) {
    // Rejoining your own room (same session) is a reconnect, not a new join.
    if (room.host_player_id === uid || room.guest_player_id === uid) {
      return { roomId: room.id, view: buildView(room, room.game_state || {}, playerIndex(room, uid)), rejoined: true, version: room.state_version };
    }
    if (room.status === "active") throw httpError("match_started");
    if (new Date(room.expires_at).getTime() < now()) throw httpError("room_expired");
    if (room.guest_player_id) throw httpError("room_full");
    const name = cleanName(body.name, "Player 2");
    if (!(await dal.claimGuest(room.id, uid))) throw httpError("room_full");
    try {
      await dal.insertPlayer({ room_id: room.id, player_id: uid, player_number: 2, display_name: name });
    } catch (err) {
      await dal.releaseGuest(room.id, uid);
      throw err && err.duplicate ? httpError("room_full") : err;
    }
    await dal.recordJoinAttempt({ player_id: uid, ip_hash: meta.ipHash, success: true });
    const res = await transact(room.id, uid, (r, gs) => {
      gs.names = [gs.names?.[0] || "Player 1", name];
      return { action: { action_type: "join", round_number: 0, payload: {} } };
    });
    return { roomId: room.id, view: res.view, version: res.version };
  }

  /** Public rooms waiting for a second player whose host is still online. */
  async function listPublic(uid) {
    const rows = await dal.listPublicRooms(iso(now()), iso(now() - SERVER_LIMITS.DISCONNECT_MS));
    return {
      rooms: rows
        .filter((r) => r.host_player_id !== uid)
        .slice(0, SERVER_LIMITS.PUBLIC_LIST_MAX)
        .map((r) => ({ roomId: r.id, hostName: (r.names && r.names[0]) || "Player 1" })),
    };
  }

  async function start(uid, body) {
    const res = await transact(body.roomId, uid, (room, gs, idx) => {
      if (idx !== 0) throw httpError("not_host");
      if (room.status !== "waiting") throw httpError("match_started");
      if (!room.guest_player_id) throw httpError("need_two_players");
      gs.match = rules.newMatch({ names: gs.names, rng });
      gs.matchNumber = (gs.matchNumber || 0) + 1;
      gs.rematch = [false, false];
      return { status: "active", action: { action_type: "start", round_number: 0, payload: {} } };
    });
    return { roomId: body.roomId, view: res.view, version: res.version };
  }

  async function act(uid, body) {
    const action = body.action;
    if (!action || typeof action !== "object" || typeof action.type !== "string") throw httpError("bad_request");
    const actionId = typeof body.actionId === "string" ? body.actionId.slice(0, 64) : null;
    // A retry of an action that already landed (lost response) succeeds without re-applying.
    if (actionId && (await dal.hasAction(body.roomId, uid, actionId))) {
      const out = await sync(uid, body);
      return { ...out, duplicate: true };
    }
    let ruleError = null;
    const res = await transact(body.roomId, uid, (room, gs, idx) => {
      if (room.status !== "active" || !gs.match) throw httpError("not_active");
      // Only the documented fields reach the engine: clients can't smuggle state in.
      const clean = sanitizeAction(action);
      const r = rules.apply(gs.match, idx, clean, rng);
      if (!r.ok) {
        ruleError = r.error;
        return { noop: true };
      }
      gs.match = r.state;
      const done = r.state.phase === PHASE.MATCH_COMPLETE;
      return {
        status: done ? "completed" : "active",
        action: { action_type: clean.type, round_number: Math.min(r.state.round, 6), payload: clean, client_action_id: actionId },
      };
    });
    if (ruleError) throw new HttpError(422, "illegal_action", ruleError);
    return { roomId: body.roomId, view: res.view, version: res.version, duplicate: !!res.duplicate };
  }

  function sanitizeAction(a) {
    const str = (v) => (typeof v === "string" ? v.slice(0, 40) : undefined);
    switch (a.type) {
      case "movePowerUp":
        return { type: a.type, uid: str(a.uid), to: str(a.to) };
      case "moveCharacter":
        return { type: a.type, uid: str(a.uid), loc: Number(a.loc) };
      case "endMoves":
      case "forfeit":
        return { type: a.type };
      case "submit":
        return {
          type: a.type,
          plays: Array.isArray(a.plays) ? a.plays.slice(0, 3).map((p) => ({ uid: str(p && p.uid), loc: Number(p && p.loc), target: str(p && p.target) || null })) : null,
        };
      case "reveal":
        return { type: a.type, uid: str(a.uid) };
      case "choose": {
        const v = a.value;
        if (v === "skip") return { type: a.type, value: "skip" };
        if (typeof v === "string") return { type: a.type, value: str(v) };
        if (v && typeof v === "object") return { type: a.type, value: { uid: str(v.uid), loc: Number(v.loc), target: str(v.target) || null } };
        return { type: a.type, value: null };
      }
      default:
        return { type: "unknown" };
    }
  }

  async function leave(uid, body) {
    const res = await transact(body.roomId, uid, (room, gs, idx) => {
      if (room.status === "waiting") {
        if (idx === 0) {
          gs.endedBy = "hostLeft";
          return { status: "cancelled", action: { action_type: "leave", round_number: 0, payload: {} } };
        }
        gs.names = [gs.names[0], null];
        return { guest: null, action: { action_type: "leave", round_number: 0, payload: {} }, guestLeft: true };
      }
      if (room.status === "active" && gs.match) {
        const r = rules.apply(gs.match, idx, { type: "forfeit" }, rng);
        if (r.ok) gs.match = r.state;
        gs.endedBy = idx === 0 ? "hostLeft" : "guestLeft";
        return { status: "completed", action: { action_type: "leave", round_number: Math.min(gs.match.round, 6), payload: {} } };
      }
      return { noop: true };
    });
    if (res.room && res.room.guest_player_id === null && res.you === 1) {
      await dal.releaseGuest(body.roomId, uid);
      await dal.deletePlayer(body.roomId, uid);
    }
    return { roomId: body.roomId, left: true };
  }

  async function rematch(uid, body) {
    const res = await transact(body.roomId, uid, (room, gs, idx) => {
      if (room.status !== "completed" || !gs.match) throw httpError("not_completed");
      if (gs.endedBy) throw httpError("room_closed", "Your opponent left. Host a new game to play again.");
      gs.rematch = gs.rematch || [false, false];
      gs.rematch[idx] = true;
      if (gs.rematch[0] && gs.rematch[1]) {
        gs.match = rules.newMatch({ names: gs.names, rng });
        gs.matchNumber = (gs.matchNumber || 0) + 1;
        gs.rematch = [false, false];
        return { status: "active", action: { action_type: "rematch", round_number: 0, payload: { started: true } } };
      }
      return { action: { action_type: "rematch", round_number: Math.min(gs.match.round, 6), payload: {} } };
    });
    return { roomId: body.roomId, view: res.view, version: res.version };
  }

  /** Claim the win when the opponent has been gone longer than the grace period. */
  async function claim(uid, body) {
    const players = await dal.getPlayers(body.roomId);
    const res = await transact(body.roomId, uid, (room, gs, idx) => {
      if (room.status !== "active" || !gs.match) throw httpError("not_active");
      const other = players.find((p) => p.player_number === (idx === 0 ? 2 : 1));
      const seen = other && other.last_seen ? new Date(other.last_seen).getTime() : 0;
      if (now() - seen < SERVER_LIMITS.DISCONNECT_MS) throw httpError("opponent_connected");
      const r = rules.apply(gs.match, 1 - idx, { type: "forfeit" }, rng);
      gs.match = r.state;
      gs.match.result.reason = "disconnect";
      gs.endedBy = idx === 0 ? "guestLeft" : "hostLeft";
      return { status: "completed", action: { action_type: "claim", round_number: Math.min(gs.match.round, 6), payload: {} } };
    });
    return { roomId: body.roomId, view: res.view, version: res.version };
  }

  async function sync(uid, body) {
    const room = await dal.getRoom(body.roomId);
    if (!room) throw httpError("room_not_found");
    const idx = playerIndex(room, uid);
    if (idx < 0) throw httpError("not_in_room");
    return { roomId: room.id, view: buildView(room, room.game_state || {}, idx), version: room.state_version };
  }

  /** Rooms this player can return to (used to reconnect after closing the tab). */
  async function resume(uid) {
    const rooms = await dal.listRoomsForPlayer(uid);
    return {
      rooms: rooms
        .filter((r) => r.status === "waiting" || r.status === "active")
        .map((r) => ({ roomId: r.id, status: r.status, you: playerIndex(r, uid), names: (r.game_state && r.game_state.names) || [] })),
    };
  }

  const HANDLERS = { create, join, joinPublic, listPublic, start, act, leave, rematch, claim, sync, resume };
  const NO_ROOM_ID = new Set(["create", "join", "listPublic", "resume"]);

  /** Entry point: returns { status, body }. Never throws. */
  async function handle(uid, body, meta = {}) {
    try {
      if (!uid) return { status: 401, body: { error: "auth_required", message: "Sign-in required." } };
      if (!body || typeof body !== "object") throw httpError("bad_request");
      const fn = Object.hasOwn(HANDLERS, body.op) ? HANDLERS[body.op] : null;
      if (!fn) throw httpError("bad_request", "Unknown operation.");
      if (!NO_ROOM_ID.has(body.op) && typeof body.roomId !== "string") throw httpError("bad_request");
      const out = await fn(uid, body, meta);
      return { status: 200, body: { ok: true, ...out } };
    } catch (err) {
      if (err instanceof HttpError) return { status: err.status, body: { error: err.code, message: err.message } };
      return { status: 500, body: { error: "server_error", message: "Something went wrong on the server." }, internal: err };
    }
  }

  return { handle, rules, buildView };
}

// ===== supabase/functions/super-mario-shuffle/entry.js =====
/*
 * Supabase Edge Function entry (Deno). Wires server.js to the database with the
 * service-role client, which only exists here on the server and never in the browser.
 *
 * Do not deploy this file directly: run `node tools/build-edge.mjs`, which bundles
 * the rules engine, server.js, this file and the card data into index.ts.
 */

const SUPABASE_URL = Deno.env.get("SUPABASE_URL");

function serviceKey() {
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;
  try {
    const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
    return keys.default || Object.values(keys)[0];
  } catch (e) {
    return undefined;
  }
}
const SERVICE_KEY = serviceKey();
const CODE_SECRET = Deno.env.get("SMS_ROOM_CODE_SECRET") || SERVICE_KEY || "super-mario-shuffle";

const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const enc = new TextEncoder();
let hmacKey = null;
async function hmacHex(text) {
  if (!hmacKey) hmacKey = await crypto.subtle.importKey("raw", enc.encode(CODE_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", hmacKey, enc.encode(text));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

function cryptoRandom() {
  const buf = new Uint32Array(2);
  crypto.getRandomValues(buf);
  // 53 random bits, like Math.random but unpredictable.
  return (buf[0] * 2 ** 21 + (buf[1] >>> 11)) / 2 ** 53;
}

/** Maps Postgres errors to the shapes server.js understands. */
function dbError(error) {
  const msg = String((error && (error.message || error.details)) || "");
  if (error && (error.code === "40001" || msg.includes("version_conflict"))) return { conflict: true };
  if (error && error.code === "23505") return { duplicate: true };
  const e = new Error("Database error: " + msg);
  e.cause = error;
  return e;
}
async function must(promise) {
  const { data, error, count } = await promise;
  if (error) throw dbError(error);
  return count !== undefined && count !== null && data === null ? count : data;
}

const dal = {
  async getRoom(id) {
    return await must(admin.from("game_rooms").select("*").eq("id", id).maybeSingle());
  },
  async findOpenRoomByHash(hash) {
    const rows = await must(admin.from("game_rooms").select("*").eq("room_code_hash", hash).in("status", ["waiting", "active"]).order("created_at", { ascending: false }).limit(1));
    return rows[0] || null;
  },
  async insertRoom(row) {
    return await must(admin.from("game_rooms").insert(row).select("*").single());
  },
  async claimGuest(roomId, uid) {
    const rows = await must(admin.from("game_rooms").update({ guest_player_id: uid, updated_at: new Date().toISOString() }).eq("id", roomId).eq("status", "waiting").is("guest_player_id", null).select("id"));
    return rows.length === 1;
  },
  async releaseGuest(roomId, uid) {
    await must(admin.from("game_rooms").update({ guest_player_id: null }).eq("id", roomId).eq("guest_player_id", uid).eq("status", "waiting").select("id"));
  },
  async insertPlayer(row) {
    await must(admin.from("game_players").insert({ ...row, connected: true, last_seen: new Date().toISOString() }));
  },
  async deletePlayer(roomId, uid) {
    await must(admin.from("game_players").delete().eq("room_id", roomId).eq("player_id", uid));
    await must(admin.from("game_views").delete().eq("room_id", roomId).eq("player_id", uid));
  },
  async hasAction(roomId, uid, actionId) {
    const { count, error } = await admin.from("game_actions").select("id", { count: "exact", head: true }).eq("room_id", roomId).eq("player_id", uid).eq("client_action_id", actionId);
    if (error) throw dbError(error);
    return (count || 0) > 0;
  },
  async getPlayers(roomId) {
    return await must(admin.from("game_players").select("player_id, player_number, display_name, connected, last_seen").eq("room_id", roomId));
  },
  async commit(c) {
    const { data, error } = await admin.rpc("sms_commit", {
      p_room: c.roomId,
      p_expected: c.expectedVersion,
      p_status: c.status,
      p_round: c.round,
      p_turn: c.turn,
      p_state: c.state,
      p_views: c.views,
      p_action: c.action,
      p_expires_minutes: c.expiresMinutes,
    });
    if (error) throw dbError(error);
    return data;
  },
  async countRoomsByHostSince(uid, sinceIso) {
    const { count, error } = await admin.from("game_rooms").select("id", { count: "exact", head: true }).eq("host_player_id", uid).gte("created_at", sinceIso);
    if (error) throw dbError(error);
    return count || 0;
  },
  async expireStaleRooms(nowIso) {
    await must(admin.from("game_rooms").update({ status: "cancelled" }).in("status", ["waiting", "active"]).lt("expires_at", nowIso).select("id"));
  },
  async cancelWaitingRoomsByHost(uid) {
    await must(admin.from("game_rooms").update({ status: "cancelled" }).eq("host_player_id", uid).eq("status", "waiting").select("id"));
  },
  async countFailedJoinsSince(uid, ipHash, sinceIso) {
    const { count, error } = await admin
      .from("game_join_attempts")
      .select("id", { count: "exact", head: true })
      .eq("success", false)
      .gte("created_at", sinceIso)
      .or(`player_id.eq.${uid},ip_hash.eq.${ipHash}`);
    if (error) throw dbError(error);
    return count || 0;
  },
  async recordJoinAttempt(row) {
    await must(admin.from("game_join_attempts").insert(row));
  },
  /** Public rooms still waiting for player 2, whose host sent a heartbeat since seenSinceIso. */
  async listPublicRooms(nowIso, seenSinceIso) {
    const rooms = await must(
      admin
        .from("game_rooms")
        .select("id, host_player_id, created_at, game_state->names")
        .eq("is_public", true)
        .eq("status", "waiting")
        .is("guest_player_id", null)
        .gt("expires_at", nowIso)
        .order("created_at", { ascending: false })
        .limit(40),
    );
    if (!rooms.length) return [];
    const hosts = await must(admin.from("game_players").select("room_id").eq("player_number", 1).in("room_id", rooms.map((r) => r.id)).gte("last_seen", seenSinceIso));
    const live = new Set(hosts.map((h) => h.room_id));
    return rooms.filter((r) => live.has(r.id));
  },
  async listRoomsForPlayer(uid) {
    const mine = await must(admin.from("game_players").select("room_id").eq("player_id", uid).order("created_at", { ascending: false }).limit(10));
    if (!mine.length) return [];
    return await must(admin.from("game_rooms").select("id, status, host_player_id, guest_player_id, game_state->names").in("id", mine.map((r) => r.room_id)).order("updated_at", { ascending: false }));
  },
};

const server = createGameServer({
  cardsJson: CARDS_JSON,
  locationsJson: LOCATIONS_JSON,
  dal,
  rng: cryptoRandom,
  hashCode: (code) => hmacHex("room:" + code),
});

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  // Allow whatever headers the browser asks for: newer supabase-js versions add their
  // own (x-supabase-client-*), and an unlisted header would fail the CORS check.
  if (req.method === "OPTIONS") {
    const asked = req.headers.get("Access-Control-Request-Headers");
    return new Response("ok", { headers: { ...CORS, "Access-Control-Allow-Headers": asked || CORS["Access-Control-Allow-Headers"], "Access-Control-Max-Age": "86400" } });
  }
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  let uid = null;
  if (token) {
    const { data, error } = await admin.auth.getUser(token);
    if (!error && data && data.user) uid = data.user.id;
  }
  let body;
  try {
    body = await req.json();
  } catch (e) {
    return json({ error: "bad_request", message: "Body must be JSON." }, 400);
  }
  const ip = (req.headers.get("x-forwarded-for") || req.headers.get("cf-connecting-ip") || "").split(",")[0].trim();
  const ipHash = (await hmacHex("ip:" + ip)).slice(0, 32);
  const res = await server.handle(uid, body, { ipHash });
  if (res.internal) console.error("super-mario-shuffle:", res.internal);
  return json(res.body, res.status);
});
