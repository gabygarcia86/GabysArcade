/*
 * Deck building, shuffling and drawing. Pure functions shared with the server.
 * Every physical card gets a random uid, so a face-down card's uid reveals nothing
 * about which card it is.
 */

export function shuffleInPlace(arr, rng) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const t = arr[i];
    arr[i] = arr[j];
    arr[j] = t;
  }
  return arr;
}

export function createUidFactory(rng) {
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
export function buildDecks(db, rng) {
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
export function drawFromDeck(state, deck, rng) {
  let reshuffled = false;
  if (!state.decks[deck].length && state.discard[deck].length) {
    state.decks[deck] = shuffleInPlace(state.discard[deck].splice(0), rng);
    reshuffled = true;
  }
  const card = state.decks[deck].pop() || null;
  return { card, reshuffled };
}
