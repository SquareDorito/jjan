const CREW_PLURAL_PHRASES = [
  (n: number) => `${n} friends are imbibing right now 🍻`,
  (n: number) => `${n} friends are cracking open cold ones 🧊`,
  (n: number) => `${n} friends are raising a glass — Jjan! 🥂`,
  (n: number) => `${n} friends are pouring up 🥃`,
  (n: number) => `${n} friends are getting into the spirit ✨`,
  (n: number) => `${n} friends are kicking off happy hour 🍹`,
  (n: number) => `${n} friends are wetting their whistles 🍺`,
  (n: number) => `${n} friends are clinking glasses right now 🍷`,
  (n: number) => `${n} friends are already on their round 🍸`,
  (n: number) => `${n} friends are sipping & thriving 🍻`,
];

const CREW_SINGULAR_PHRASES = [
  () => `1 friend is imbibing right now 🍻`,
  () => `1 friend is cracking open a cold one 🧊`,
  () => `1 friend is raising a glass — Jjan! 🥂`,
  () => `1 friend is pouring up — don't leave 'em hanging 🥃`,
  () => `1 friend just kicked off happy hour 🍹`,
  () => `1 friend is wetting their whistle 🍺`,
  () => `1 friend is sipping solo — join the round 🍸`,
  () => `1 friend is getting into the spirit ✨`,
];

const STARRED_PHRASES = [
  (name: string, drink: string, loc: string) =>
    `${name} is cracking open a ${drink}${loc} 🧊`,
  (name: string, drink: string, loc: string) =>
    `${name} is imbibing a ${drink}${loc} 🍻`,
  (name: string, drink: string, loc: string) =>
    `${name} just poured a ${drink}${loc} — Jjan! 🥂`,
  (name: string, drink: string, loc: string) =>
    `${name} is sipping on a ${drink}${loc} ✨`,
  (name: string, drink: string, loc: string) =>
    `${name} kicked off a round with ${drink}${loc} 🍸`,
];

function pickRandom<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

export function formatCrewDrinkingPhrase(friendCount: number): string {
  const count = Math.max(1, friendCount);
  if (count === 1) {
    return pickRandom(CREW_SINGULAR_PHRASES)();
  }
  return pickRandom(CREW_PLURAL_PHRASES)(count);
}

export function formatStarredFriendPhrase(
  name: string,
  drinkName: string,
  locationName?: string | null
): string {
  const loc = locationName ? ` at ${locationName}` : '';
  return pickRandom(STARRED_PHRASES)(name, drinkName, loc);
}
