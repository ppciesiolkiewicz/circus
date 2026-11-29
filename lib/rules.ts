// Game rules shared by server and phones. No server code here.

export type ClassId = "acrobat" | "clown" | "tamer" | "illusionist";

export const CLASSES: Record<ClassId, { name: string; color: string; symbol: string }> = {
  acrobat: { name: "Acrobat", color: "#e0433a", symbol: "★" },
  clown: { name: "Clown", color: "#f2c230", symbol: "●" },
  tamer: { name: "Tamer", color: "#3b7be0", symbol: "▲" },
  illusionist: { name: "Illusionist", color: "#3fae6a", symbol: "◆" },
};
export const CLASS_IDS = Object.keys(CLASSES) as ClassId[];

export const QUIZ: { q: string; answers: { text: string; cls: ClassId }[] }[] = [
  {
    q: "The music starts. You…",
    answers: [
      { text: "Are first on the dance floor", cls: "acrobat" },
      { text: "Do a silly dance to make friends laugh", cls: "clown" },
      { text: "Get the whole group moving", cls: "tamer" },
      { text: "Watch, and notice everything", cls: "illusionist" },
    ],
  },
  {
    q: "Pick a superpower",
    answers: [
      { text: "Never get tired", cls: "acrobat" },
      { text: "Make anyone laugh", cls: "clown" },
      { text: "Talk to animals", cls: "tamer" },
      { text: "Read minds", cls: "illusionist" },
    ],
  },
  {
    q: "On a free Sunday you…",
    answers: [
      { text: "Climb, swim or run something", cls: "acrobat" },
      { text: "Host a messy brunch", cls: "clown" },
      { text: "Walk a dog that isn't yours", cls: "tamer" },
      { text: "Get lost in a book or a puzzle", cls: "illusionist" },
    ],
  },
];

export type QuestId = "truce" | "talent" | "fact";
export const QUESTS: Record<QuestId, { title: string; text: string; points: number }> = {
  truce: {
    title: "Rival truce",
    text: "Take one selfie with your whole team and your whole enemy team. Both teams score.",
    points: 3,
  },
  talent: {
    title: "Borrowed talent",
    text: "This station needs {cls} from another team. Find one and type their code.",
    points: 2,
  },
  fact: {
    title: "Trade a fact",
    text: "Find someone from another team. Learn one thing about them, type their code and one word about them.",
    points: 2,
  },
};
export const QUEST_IDS = Object.keys(QUESTS) as QuestId[];
export const FLAG_POINTS = 2;
export const RIVAL_BONUS = 3;


// ---------- items ----------
// Each player picks one item after the quiz, first come first served. There
// are fewer items than players on purpose: when they're gone, people go on
// without one (or grab one someone else swapped away). Each
// item waits at one pickup spot; spreading items over several spots keeps
// queues short. A team is complete only with every class AND every kind in
// TEAM_NEEDS (no team without a pack of chips).
// Edit freely: add items, change `stock` (how many there are), `at` or `kind`.

export type PickupId = "bar" | "craft" | "fire" | "door";
export const PICKUPS: Record<PickupId, { name: string; where: string }> = {
  bar: { name: "The bar", where: "Ask the bar staff." },
  craft: { name: "The craft table", where: "Next to the flag paper and pens." },
  fire: { name: "The fire circle", where: "The box by the safety bucket." },
  door: { name: "The entrance", where: "The table where you came in." },
};
export const PICKUP_IDS = Object.keys(PICKUPS) as PickupId[];

export type ItemKind = "chips" | "snack" | "sweet" | "drink" | "thing";
export type Item = { id: string; name: string; emoji: string; stock: number; at: PickupId; kind: ItemKind };

/** What every team must hold besides its four classes. */
export const TEAM_NEEDS: { kind: ItemKind; label: string }[] = [
  { kind: "chips", label: "a pack of chips" },
];
export const ITEMS: Item[] = [
  { id: "pen", name: "Pen", emoji: "🖊️", stock: 20, at: "craft", kind: "thing" },
  { id: "pick", name: "Guitar pick", emoji: "🎸", stock: 20, at: "fire", kind: "thing" },
  { id: "water", name: "Bottle of water", emoji: "💧", stock: 30, at: "bar", kind: "drink" },
  { id: "onion-chips", name: "Onion chips", emoji: "🧅", stock: 8, at: "door", kind: "chips" },
  { id: "salted-chips", name: "Salted chips", emoji: "🥔", stock: 8, at: "bar", kind: "chips" },
  { id: "spicy-chips", name: "Spicy chips", emoji: "🌶️", stock: 8, at: "fire", kind: "chips" },
  { id: "seaweed-chips", name: "Seaweed chips", emoji: "🟩", stock: 8, at: "craft", kind: "chips" },
  { id: "prawn-crackers", name: "Prawn crackers", emoji: "🦐", stock: 8, at: "door", kind: "snack" },
  { id: "banana-chips", name: "Banana chips", emoji: "🍌", stock: 8, at: "bar", kind: "chips" },
  { id: "dried-mango", name: "Dried mango", emoji: "🥭", stock: 8, at: "fire", kind: "snack" },
  { id: "cashews", name: "Cashew nuts", emoji: "🥜", stock: 8, at: "craft", kind: "snack" },
  { id: "coconut-rolls", name: "Coconut rolls", emoji: "🥥", stock: 8, at: "door", kind: "snack" },
  { id: "chocolate", name: "Chocolate bar", emoji: "🍫", stock: 8, at: "bar", kind: "sweet" },
  { id: "lollipop", name: "Lollipop", emoji: "🍭", stock: 15, at: "fire", kind: "sweet" },
  { id: "chewing-gum", name: "Chewing gum", emoji: "🫧", stock: 15, at: "craft", kind: "sweet" },
  { id: "mints", name: "Mints", emoji: "🍬", stock: 15, at: "door", kind: "sweet" },
];
export const ITEM_BY_ID: Record<string, Item> = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
