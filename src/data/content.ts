import wordsText from "./words.txt?raw";
export const worlds = [
  ["First Contact", "✦", "The first sparks of a signal"],
  ["Signal Forest", "♣", "Find the rhythm among the trees"],
  ["Coastal Station", "≈", "Messages across the waves"],
  ["Mountain Relay", "▲", "Carry the signal higher"],
  ["Midnight Harbor", "☾", "Navigate after dark"],
  ["Arctic Outpost", "❄", "Numbers in the cold"],
  ["Desert Frequency", "◇", "A signal through the dunes"],
  ["Storm Sector", "ϟ", "Stay steady in the storm"],
  ["Orbital Station", "◉", "Reach beyond the horizon"],
  ["Deep Space", "✧", "Messages across the void"],
  ["The Unknown", "?", "Unexpected signals await"],
  ["Final Frequency", "♛", "Become a master operator"],
].map(([name, symbol, description], i) => ({
  id: i + 1,
  name,
  symbol,
  description,
}));
export const seedSentences = [
  "THE CAT STOLE MY BLANKET",
  "I FORGOT WHAT I WAS SAYING",
  "SEND MORE PIZZA IMMEDIATELY",
  "THE SIGNAL IS GETTING STRONGER",
  "MY FINGERS ARE FASTER THAN MY BRAIN",
  "KODI IS SLEEPING ON MY BED",
  "THE MOON LOOKS BEAUTIFUL TONIGHT",
  "I CAN TRANSMIT MORSE CODE",
  "THE CAT HAS TAKEN OVER THE WORLD",
  "THE RADIO OPERATOR HEARD A FAINT SIGNAL",
  "A BRAVE FOX CROSSED THE FOREST",
  "WE FOUND A MESSAGE IN THE STATIC",
  "THE STARS ARE BRIGHT ABOVE THE STATION",
  "PLEASE SEND THE WEATHER REPORT",
  "MY COFFEE IS COLD BUT THE RADIO IS WARM",
  "THE ROBOT LEARNED TO PLAY CHESS",
  "A QUIET NIGHT IS PERFECT FOR RADIO",
  "THE SHIP WILL ARRIVE BEFORE SUNRISE",
  "WE ARE READY FOR THE NEXT MISSION",
  "THE LITTLE OWL WATCHED THE MOON",
];
const subjects = [
  "THE CAT",
  "THE DOG",
  "A FOX",
  "THE PILOT",
  "MY FRIEND",
  "THE ROBOT",
  "OUR TEAM",
  "THE OPERATOR",
  "THE CAPTAIN",
  "A SMALL BIRD",
  "THE EXPLORER",
  "THE SIGNAL",
  "THE STATION",
  "A QUIET VOICE",
  "THE OLD RADIO",
  "THE NEW GAME",
  "THE MOON",
  "THE STARSHIP",
  "THE WEATHER",
  "THE CREW",
  "THE MOUNTAIN",
  "THE OCEAN",
  "A LITTLE MOUSE",
  "THE HIKER",
  "THE ENGINEER",
];
const verbs = [
  "FOUND",
  "HEARD",
  "SENT",
  "SAW",
  "CHANGED",
  "CARRIED",
  "FOLLOWED",
  "LOST",
  "MADE",
  "BROUGHT",
  "WATCHED",
  "FIXED",
  "OPENED",
  "CLOSED",
  "REMEMBERED",
  "DREAMED OF",
  "WAITED FOR",
  "LAUGHED AT",
  "DISCOVERED",
  "PAINTED",
];
const objects = [
  "A SECRET MESSAGE",
  "THE LAST SIGNAL",
  "A BLUE STAR",
  "THE QUIET FOREST",
  "AN OLD MAP",
  "A NEW FRIEND",
  "THE MORNING SUN",
  "A WARM BLANKET",
  "THE DISTANT SHIP",
  "SOME FRESH PIZZA",
  "THE NEXT LEVEL",
  "THE HIDDEN PATH",
  "A LOST TRANSMISSION",
  "THE RADIO TOWER",
  "A FUNNY STORY",
  "THE PERFECT FREQUENCY",
  "THE SILVER MOON",
  "A MYSTERIOUS BOX",
  "THE LITTLE ROBOT",
  "A BETTER WAY",
];
export const sentences = [
  ...seedSentences,
  ...Array.from(
    { length: 500 },
    (_, i) =>
      `${subjects[i % subjects.length]} ${verbs[Math.floor(i / subjects.length) % verbs.length]} ${objects[Math.floor(i / 7) % objects.length]}`,
  ),
];
export const words = wordsText.trim().split(/\s+/);
export function pickSentence(length = "Medium", used: string[] = []) {
  const source =
    length === "Very short"
      ? sentences.filter((s) => s.length < 28)
      : length === "Short"
        ? sentences.filter((s) => s.length < 42)
        : length === "Long"
          ? sentences.filter((s) => s.length > 54)
          : sentences;
  const pool = source.filter((s) => !used.includes(s));
  const first =
    (pool.length ? pool : source)[
      Math.floor(Math.random() * (pool.length || source.length))
    ] || seedSentences[0];
  return length === "Paragraph"
    ? `${first}. ${sentences[Math.floor(Math.random() * sentences.length)]}. ${sentences[Math.floor(Math.random() * sentences.length)]}.`
    : first;
}
export const campaignTarget = (world: number, level: number) => {
  const n = (world - 1) * 25 + level;
  if (level % 5 === 0 && level < 25) {
    if (world === 1) return ["E T A N", "SOS", "HELLO", "RADIO"][level / 5 - 1];
    if (world === 6)
      return ["123 456", "59 73", "CQ 2025", "TEST 123 73"][level / 5 - 1];
    return `${sentences[(n * 17) % sentences.length]} ${sentences[(n * 19 + 3) % sentences.length]}`;
  }
  if (world === 1)
    return [
      "E",
      "T",
      "A",
      "N",
      "I",
      "M",
      "S",
      "O",
      "R",
      "K",
      "H",
      "D",
      "L",
      "U",
      "W",
      "E T",
      "A N",
      "SOS",
      "TEN",
      "SENT",
      "SIGNAL",
      "RADIO",
      "MORSE",
      "HELLO",
      "FIRST CONTACT",
    ][level - 1];
  if (world === 6)
    return ["123", "2025", "59", "73", "CQ CQ", "QTH?", "TEST 123"][level % 7];
  return sentences[(n * 17) % sentences.length];
};
export const bossPhaseTarget = (world: number, phase: number) =>
  phase === 1
    ? campaignTarget(world, 10)
    : phase === 2
      ? campaignTarget(world, 20)
      : `${campaignTarget(world, 25)} ${campaignTarget(world, 21)}`;
