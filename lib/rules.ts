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
// without one (or grab one someone else swaps away). Each item waits at one
// pickup spot; spreading items over several spots keeps queues short. A team
// is complete only with every class AND every kind in TEAM_NEEDS (no team
// without a pack of chips).
// The ringmaster edits the list at /admin/items; it is saved with the game.
// DEFAULT_ITEMS is what a new game starts with: 24 different things, one each.

export type PickupId = "bar" | "craft" | "fire" | "door";
export const PICKUPS: Record<PickupId, { name: string; where: string }> = {
  bar: { name: "The bar", where: "Ask the bar staff." },
  craft: { name: "The craft table", where: "Next to the flag paper and pens." },
  fire: { name: "The fire circle", where: "The box by the safety bucket." },
  door: { name: "The entrance", where: "The table where you came in." },
};
export const PICKUP_IDS = Object.keys(PICKUPS) as PickupId[];

export type ItemKind = "chips" | "snack" | "sweet" | "drink" | "thing";
export const ITEM_KINDS: Record<ItemKind, string> = {
  chips: "Chips",
  snack: "Snack",
  sweet: "Sweet",
  drink: "Drink",
  thing: "Thing",
};
export type Item = { id: string; name: string; emoji: string; stock: number; at: PickupId; kind: ItemKind };

/** What every team must hold besides its four classes. */
export const TEAM_NEEDS: { kind: ItemKind; label: string }[] = [
  { kind: "chips", label: "a pack of chips" },
];
export const MAX_ITEMS = 60;
export const DEFAULT_ITEMS: Item[] = [
  { id: "salted-chips", name: "Salted chips", emoji: "🥔", stock: 1, at: "bar", kind: "chips" },
  { id: "onion-chips", name: "Onion chips", emoji: "🧅", stock: 1, at: "door", kind: "chips" },
  { id: "spicy-chips", name: "Spicy chips", emoji: "🌶️", stock: 1, at: "fire", kind: "chips" },
  { id: "seaweed-chips", name: "Seaweed chips", emoji: "🟩", stock: 1, at: "craft", kind: "chips" },
  { id: "banana-chips", name: "Banana chips", emoji: "🍌", stock: 1, at: "bar", kind: "chips" },
  { id: "bbq-chips", name: "BBQ chips", emoji: "🍖", stock: 1, at: "door", kind: "chips" },
  { id: "prawn-crackers", name: "Prawn crackers", emoji: "🦐", stock: 1, at: "fire", kind: "snack" },
  { id: "dried-mango", name: "Dried mango", emoji: "🥭", stock: 1, at: "craft", kind: "snack" },
  { id: "cashews", name: "Cashew nuts", emoji: "🥜", stock: 1, at: "bar", kind: "snack" },
  { id: "coconut-rolls", name: "Coconut rolls", emoji: "🥥", stock: 1, at: "door", kind: "snack" },
  { id: "popcorn", name: "Popcorn", emoji: "🍿", stock: 1, at: "fire", kind: "snack" },
  { id: "rice-crackers", name: "Rice crackers", emoji: "🍘", stock: 1, at: "craft", kind: "snack" },
  { id: "chocolate", name: "Chocolate bar", emoji: "🍫", stock: 1, at: "bar", kind: "sweet" },
  { id: "lollipop", name: "Lollipop", emoji: "🍭", stock: 1, at: "door", kind: "sweet" },
  { id: "chewing-gum", name: "Chewing gum", emoji: "🫧", stock: 1, at: "fire", kind: "sweet" },
  { id: "mints", name: "Mints", emoji: "🍬", stock: 1, at: "craft", kind: "sweet" },
  { id: "gummy-bears", name: "Gummy bears", emoji: "🧸", stock: 1, at: "bar", kind: "sweet" },
  { id: "marshmallows", name: "Marshmallows", emoji: "☁️", stock: 1, at: "door", kind: "sweet" },
  { id: "water", name: "Bottle of water", emoji: "💧", stock: 1, at: "bar", kind: "drink" },
  { id: "coconut-water", name: "Coconut water", emoji: "🧃", stock: 1, at: "fire", kind: "drink" },
  { id: "thai-tea", name: "Thai iced tea", emoji: "🧋", stock: 1, at: "craft", kind: "drink" },
  { id: "pen", name: "Pen", emoji: "🖊️", stock: 1, at: "craft", kind: "thing" },
  { id: "pick", name: "Guitar pick", emoji: "🎸", stock: 1, at: "fire", kind: "thing" },
  { id: "glow-stick", name: "Glow stick", emoji: "✨", stock: 1, at: "door", kind: "thing" },
];
