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

