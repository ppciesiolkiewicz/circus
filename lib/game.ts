// The whole game lives in this server's memory. PROTOTYPE ONLY: a restart
// wipes it, and on Vercel each function instance would have its own copy.
// A real build swaps this for a database.

import { CLASSES, CLASS_IDS, QUESTS, QUIZ, FLAG_POINTS, RIVAL_BONUS, DEFAULT_ITEMS, ITEM_KINDS, MAX_ITEMS, PICKUPS, TEAM_NEEDS, type ClassId, type Item, type QuestId } from "./rules";
export * from "./rules";

export type Phase = "open" | "finale";

export type Player = {
  id: string;
  name: string;
  code: string;
  cls: ClassId | null;
  reason: string | null;
  teamId: string | null;
  bot: boolean;
  /** Picked item id (Game.items). Missing in games saved before items existed. */
  item?: string | null;
  /** Ringmaster ticked it as handed over. */
  itemGiven?: boolean;
  /** Went on without an item (none left, or none wanted). */
  noItem?: boolean;
};

export type Team = {
  id: string;
  memberIds: string[];
  complete: boolean;
  nameOptions: string[];
  name: string | null;
  flagPhotoId: string | null;
  flagOrder: number | null;
  enemyId: string | null;
  score: number;
  done: Partial<Record<QuestId, true>>;
};

export type Photo = { id: string; dataUrl: string; teamIds: string[]; kind: "flag" | "truce"; hidden: boolean; at: number };
export type FeedItem = { at: number; text: string };

export type Game = {
  phase: Phase;
  players: Record<string, Player>;
  teams: Record<string, Team>;
  photos: Record<string, Photo>;
  feed: FeedItem[];
  message: string | null;
  flagCount: number;
  formingEndsAt: number | null;
  /** The items players pick from, set at /admin/items. Missing in games saved before: DEFAULT_ITEMS. */
  items?: Item[];
};

const g = globalThis as unknown as { __circusGame?: Game };
export function freshGame(items: Item[] = DEFAULT_ITEMS): Game {
  return { phase: "open", players: {}, teams: {}, photos: {}, feed: [], message: null, flagCount: 0, formingEndsAt: null, items: items.map((i) => ({ ...i })) };
}
// The engine works on one Game in memory. lib/store.ts loads it from the
// database and hands it over with setGame() before each request.
export function game(): Game {
  if (!g.__circusGame) g.__circusGame = freshGame();
  return g.__circusGame;
}
export function setGame(state: Game) {
  g.__circusGame = state;
}
/** A new game. The item list stays as the ringmaster set it. */
export function resetGame() {
  g.__circusGame = freshGame(items());
}

export class GameError extends Error {}
const fail = (msg: string): never => {
  throw new GameError(msg);
};

/** "an Acrobat", "a Clown" */
const an = (c: ClassId) => (/^[AEIOU]/.test(CLASSES[c].name) ? "an " : "a ") + CLASSES[c].name;
const rid = () => Math.random().toString(36).slice(2, 10);
const CODE_CHARS = "ACDEFHJKLMNPRTUVWXY3479";
function newCode(): string {
  const used = new Set(Object.values(game().players).map((p) => p.code));
  for (;;) {
    let c = "";
    for (let i = 0; i < 3; i++) c += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    if (!used.has(c)) return c;
  }
}
function feed(text: string) {
  const G = game();
  G.feed.unshift({ at: Date.now(), text });
  G.feed.length = Math.min(G.feed.length, 40);
}

// ---------- players ----------

export function join(name: string, bot = false): Player {
  const clean = name.trim().slice(0, 24);
  if (!clean) fail("Type your name first.");
  const p: Player = { id: rid(), name: clean, code: newCode(), cls: null, reason: null, teamId: null, bot };
  game().players[p.id] = p;
  return p;
}

function player(id: string): Player {
  return game().players[id] ?? fail("We lost you. Reload the page to join again.");
}

function classCounts(): Record<ClassId, number> {
  const c = { acrobat: 0, clown: 0, tamer: 0, illusionist: 0 };
  for (const p of Object.values(game().players)) if (p.cls) c[p.cls]++;
  return c;
}

/** Highest-scoring class that keeps classes within 2 of each other. */
export function answerQuiz(playerId: string, answers: number[]) {
  const p = player(playerId);
  if (p.cls) return p;
  if (answers.length !== QUIZ.length) fail("Answer every question.");
  const score: Record<ClassId, number> = { acrobat: 0, clown: 0, tamer: 0, illusionist: 0 };
  const pickedFor: Partial<Record<ClassId, string>> = {};
  answers.forEach((a, i) => {
    const ans = QUIZ[i].answers[a] ?? fail("Unknown answer.");
    score[ans.cls]++;
    pickedFor[ans.cls] ??= ans.text;
  });
  const counts = classCounts();
  const min = Math.min(...Object.values(counts));
  const ranked = [...CLASS_IDS].sort((a, b) => score[b] - score[a] || Math.random() - 0.5);
  const cls = ranked.find((c) => counts[c] <= min + 1) ?? ranked[0];
  p.cls = cls;
  const because = pickedFor[cls];
  p.reason = because
    ? `You said “${because}”. That is ${an(cls)} answer.`
    : `The ring needs ${an(cls)}, and you have the look.`;
  return p;
}

// ---------- items ----------

export function items(): Item[] {
  return game().items ?? DEFAULT_ITEMS;
}
function itemById(id: string | null | undefined): Item | undefined {
  return id ? items().find((i) => i.id === id) : undefined;
}

function taken(itemId: string): number {
  return Object.values(game().players).filter((p) => p.item === itemId).length;
}

/** Pick an item, or swap it for another while it hasn't been handed over. */
export function pickItem(playerId: string, itemId: string) {
  const p = player(playerId);
  if (!p.cls) fail("Finish the questions first.");
  const it = itemById(itemId) ?? fail("We don't have that item.");
  if (p.item === itemId) return p;
  if (p.itemGiven) fail("You already have your item.");
  if (taken(itemId) >= it.stock) fail(`No ${it.name.toLowerCase()} left. Pick something else.`);
  p.item = itemId;
  p.noItem = false;
  const t = p.teamId ? game().teams[p.teamId] : null;
  if (t) checkComplete(t); // a swap can finish a team that had every colour
  return p;
}

/** Kinds in TEAM_NEEDS that no member holds yet. */
export function missingNeeds(memberIds: string[]) {
  const kinds = new Set(memberIds.map((id) => itemById(game().players[id]?.item)?.kind).filter(Boolean));
  return TEAM_NEEDS.filter((n) => !kinds.has(n.kind));
}

/** Go on without an item; gives back the one held, if it isn't handed over yet. */
export function skipItem(playerId: string) {
  const p = player(playerId);
  if (!p.cls) fail("Finish the questions first.");
  if (p.itemGiven) fail("You already have your item.");
  p.item = null;
  p.noItem = true;
}

/** Done choosing: holds an item or went on without one. */
const choseItem = (p: Player) => !!p.item || !!p.noItem;

/** The player took their item (closed event: no code check at the pickup spot). */
export function gotItem(playerId: string) {
  const p = player(playerId);
  if (!p.item) fail("Pick an item first.");
  p.itemGiven = true;
}

/** Ringmaster: tick an item as handed over, or untick it. */
export function toggleGiven(playerId: string) {
  const p = player(playerId);
  if (!p.item) fail(`${p.name} hasn't picked an item.`);
  p.itemGiven = !p.itemGiven;
}

function itemsView() {
  return items().map((i) => {
    const n = taken(i.id);
    return { id: i.id, name: i.name, emoji: i.emoji, at: i.at, kind: i.kind, stock: i.stock, taken: n, left: Math.max(0, i.stock - n) };
  });
}

const slug = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30) || "item";

/** Ringmaster: replace the item list. An item someone holds can't be removed. */
export function setItems(input: unknown) {
  if (!Array.isArray(input)) fail("Send a list of items.");
  const list = input as Partial<Item>[];
  if (list.length > MAX_ITEMS) fail(`At most ${MAX_ITEMS} items.`);
  const out: Item[] = [];
  const ids = new Set<string>();
  for (const raw of list) {
    const name = String(raw.name ?? "").trim().slice(0, 30);
    if (!name) fail("Every item needs a name.");
    const emoji = [...String(raw.emoji ?? "").trim()].slice(0, 4).join("") || "🎁";
    const stock = Math.floor(Number(raw.stock));
    if (!(stock >= 0 && stock <= 99)) fail(`${name}: how many should be 0 to 99.`);
    const at = raw.at && raw.at in PICKUPS ? raw.at : fail(`${name}: pick where it waits.`);
    const kind = raw.kind && raw.kind in ITEM_KINDS ? raw.kind : fail(`${name}: pick what kind it is.`);
    let id = raw.id && itemById(raw.id) ? raw.id : slug(name);
    if (ids.has(id) && raw.id) fail(`${name} is in the list twice.`);
    for (let n = 2; ids.has(id); n++) id = `${slug(name)}-${n}`;
    ids.add(id);
    out.push({ id, name, emoji, stock, at, kind });
  }
  for (const i of items()) {
    if (ids.has(i.id)) continue;
    const n = taken(i.id);
    if (n) fail(`${n === 1 ? "Someone holds" : `${n} players hold`} ${i.name}, so it can't go. Lower how many to 0 instead.`);
  }
  game().items = out;
}

// ---------- teams ----------

const NAME_A = ["Flying", "Flaming", "Midnight", "Velvet", "Thunder", "Golden", "Wobbly", "Glitter", "Howling", "Secret"];
const NAME_B = ["Lions", "Jugglers", "Cannonballs", "Unicorns", "Trapezes", "Sea Lions", "Tigers", "Peanuts", "Stilts", "Comets"];
function nameOptions(): string[] {
  const used = new Set(Object.values(game().teams).map((t) => t.name));
  const out = new Set<string>();
  while (out.size < 3) {
    const n = `The ${NAME_A[Math.floor(Math.random() * NAME_A.length)]} ${NAME_B[Math.floor(Math.random() * NAME_B.length)]}`;
    if (!used.has(n)) out.add(n);
  }
  return [...out];
}

function newTeam(memberIds: string[]): Team {
  const t: Team = {
    id: rid(), memberIds: [], complete: false, nameOptions: [], name: null,
    flagPhotoId: null, flagOrder: null, enemyId: null, score: 0, done: {},
  };
  game().teams[t.id] = t;
  for (const id of memberIds) addTo(t, id);
  return t;
}
function addTo(t: Team, playerId: string) {
  t.memberIds.push(playerId);
  player(playerId).teamId = t.id;
}
/** Every class and every TEAM_NEEDS item: the team is done forming. */
function checkComplete(t: Team) {
  if (!t.complete && t.memberIds.length >= CLASS_IDS.length && !missingNeeds(t.memberIds).length) markComplete(t);
}
function markComplete(t: Team) {
  if (t.complete) return;
  t.complete = true;
  t.nameOptions = nameOptions();
  feed(`A new team has formed: ${t.memberIds.map((id) => player(id).name).join(", ")}`);
}
function classesOf(ids: string[]) {
  return ids.map((id) => player(id).cls!);
}

/** Player `meId` types the code of player `code`. Joins or merges them. */
export function link(meId: string, code: string) {
  const G = game();
  const me = player(meId);
  if (!me.cls) fail("Finish the questions first.");
  if (!choseItem(me)) fail("Pick your item first.");
  const other = Object.values(G.players).find((p) => p.code === code.trim().toUpperCase());
  if (!other) fail(`No one has the code “${code.toUpperCase()}”. Check it and try again.`);
  if (other!.id === me.id) fail("That's your own code. Type someone else's.");
  if (!other!.cls || !choseItem(other!)) fail(`${other!.name} hasn't finished their questions yet.`);
  const ta = me.teamId ? G.teams[me.teamId] : null;
  const tb = other!.teamId ? G.teams[other!.teamId] : null;
  if (ta && ta === tb) fail(`${other!.name} is already in your team.`);
  if (ta?.complete) fail("Your team is already complete.");
  if (tb?.complete) fail(`${other!.name}'s team is already complete.`);
  const a = ta ? ta.memberIds : [me.id];
  const b = tb ? tb.memberIds : [other!.id];
  const ca = classesOf(a), cb = classesOf(b);
  const clash = ca.find((c) => cb.includes(c));
  if (clash) fail(`Both groups already have ${an(clash)}. Find a different colour.`);
  let t: Team;
  if (ta && tb) {
    for (const id of tb.memberIds) addTo(ta, id);
    delete G.teams[tb.id];
    t = ta;
  } else if (ta) { addTo(ta, other!.id); t = ta; }
  else if (tb) { addTo(tb, me.id); t = tb; }
  else t = newTeam([me.id, other!.id]);
  checkComplete(t);
  return t;
}

/** Host: close formation. Fill gaps with loose players, merge halves, place leftovers. */
export function fillTeams() {
  const G = game();
  const loose = () => Object.values(G.players).filter((p) => p.cls && !p.teamId);
  const open = () => Object.values(G.teams).filter((t) => !t.complete);
  // 1. fill each open team's missing classes from loose players
  for (const t of open()) {
    for (const c of CLASS_IDS) {
      if (classesOf(t.memberIds).includes(c)) continue;
      const p = loose().find((x) => x.cls === c);
      if (p) addTo(t, p.id);
    }
    if (t.memberIds.length >= CLASS_IDS.length) markComplete(t);
  }
  // 2. loose players form new teams of distinct classes
  for (;;) {
    const pool = loose();
    const pick: string[] = [];
    for (const c of CLASS_IDS) { const p = pool.find((x) => x.cls === c); if (p) pick.push(p.id); }
    if (pick.length < 3) break;
    markComplete(newTeam(pick));
  }
  // 3. open teams of 3 count as complete
  for (const t of open()) if (t.memberIds.length >= 3) markComplete(t);
  // 4. everyone left joins the smallest complete team (wildcards)
  const leftovers = [...loose().map((p) => p.id), ...open().flatMap((t) => { delete G.teams[t.id]; return t.memberIds; })];
  for (const id of leftovers) player(id).teamId = null;
  for (const id of leftovers) {
    const done = Object.values(G.teams).filter((t) => t.complete).sort((a, b) => a.memberIds.length - b.memberIds.length || Number(!!a.flagPhotoId) - Number(!!b.flagPhotoId));
    if (done[0]) addTo(done[0], id);
    else markComplete(newTeam([id]));
  }
  feed("The ringmaster closed the teams.");
}

export function pickName(playerId: string, name: string) {
  const t = myTeam(playerId);
  if (t.name) return t;
  if (!t.nameOptions.includes(name)) fail("Pick one of the three names.");
  t.name = name;
  return t;
}

function myTeam(playerId: string): Team {
  const p = player(playerId);
  const t = p.teamId ? game().teams[p.teamId] : null;
  if (!t || !t.complete) fail("Your team isn't complete yet.");
  return t!;
}

function addPhoto(dataUrl: string, teamIds: string[], kind: Photo["kind"]): Photo {
  if (!dataUrl.startsWith("data:image/")) fail("That isn't a photo.");
  if (dataUrl.length > 1_500_000) fail("That photo is too big. Try again.");
  const ph: Photo = { id: rid(), dataUrl, teamIds, kind, hidden: false, at: Date.now() };
  game().photos[ph.id] = ph;
  return ph;
}

/** Flag upload. Teams are paired as enemies in upload order. */
export function uploadFlag(playerId: string, dataUrl: string) {
  const G = game();
  const t = myTeam(playerId);
  if (!t.name) fail("Pick your team name first.");
  if (t.flagPhotoId) return t;
  t.flagPhotoId = addPhoto(dataUrl, [t.id], "flag").id;
  t.flagOrder = ++G.flagCount;
  t.score += FLAG_POINTS;
  feed(`${t.name} raised their flag.`);
  const waiting = Object.values(G.teams).find((x) => x.id !== t.id && x.flagPhotoId && !x.enemyId);
  if (waiting) {
    t.enemyId = waiting.id;
    waiting.enemyId = t.id;
    feed(`${t.name} and ${waiting.name} are now enemies.`);
  }
  return t;
}

export function doQuest(playerId: string, q: QuestId, input: { code?: string; word?: string; dataUrl?: string }) {
  const G = game();
  const t = myTeam(playerId);
  if (!t.flagPhotoId) fail("Make your flag first.");
  if (!QUESTS[q]) fail("Unknown station.");
  if (t.done[q]) fail("Your team has already done this station.");
  const otherByCode = () => {
    const o = Object.values(G.players).find((p) => p.code === (input.code ?? "").trim().toUpperCase());
    if (!o) fail("No one has that code. Check it and try again.");
    if (o!.teamId === t.id) fail("That person is in your own team. Find someone from another team.");
    return o!;
  };
  if (q === "truce") {
    if (!t.enemyId) fail("You don't have an enemy team yet. Come back when you do.");
    const e = G.teams[t.enemyId!];
    addPhoto(input.dataUrl ?? "", [t.id, e.id], "truce");
    t.done.truce = true;
    t.score += QUESTS.truce.points;
    if (!e.done.truce) { e.done.truce = true; e.score += QUESTS.truce.points; }
    feed(`${t.name} and ${e.name} made a truce.`);
  } else if (q === "talent") {
    const need = talentClass(t);
    const o = otherByCode();
    if (o.cls !== need) fail(`${o.name} is ${an(o.cls!)}. This station needs ${an(need)}.`);
    t.done.talent = true;
    t.score += QUESTS.talent.points;
    feed(`${o.name} lent their ${CLASSES[need].name} skills to ${t.name}.`);
  } else if (q === "fact") {
    const o = otherByCode();
    const word = (input.word ?? "").trim().split(/\s+/)[0]?.slice(0, 20);
    if (!word) fail("Type one word about them.");
    t.done.fact = true;
    t.score += QUESTS.fact.points;
    feed(`${t.name} met ${o.name}: “${word}”.`);
  }
  return t;
}

/** Each team's Borrowed talent station asks for a different class. */
export function talentClass(t: Team): ClassId {
  const n = [...t.id].reduce((s, ch) => s + ch.charCodeAt(0), 0);
  return CLASS_IDS[n % CLASS_IDS.length];
}

// ---------- host ----------

export function finale() {
  const G = game();
  if (G.phase === "finale") return;
  // Decide every rivalry on the scores before any bonus is added.
  const winners = Object.values(G.teams).filter((t) => {
    const e = t.enemyId ? G.teams[t.enemyId] : null;
    return e && t.score > e.score;
  });
  for (const t of winners) t.score += RIVAL_BONUS;
  G.phase = "finale";
  feed("The show is over. Everyone to the main screen.");
}

export function setMessage(text: string | null) {
  game().message = text?.trim() ? text.trim().slice(0, 140) : null;
}
export function hidePhoto(id: string) {
  const ph = game().photos[id];
  if (ph) ph.hidden = !ph.hidden;
}
export function removePlayer(id: string) {
  const G = game();
  const p = G.players[id];
  if (!p) return;
  const t = p.teamId ? G.teams[p.teamId] : null;
  if (t) {
    t.memberIds = t.memberIds.filter((m) => m !== id);
    if (!t.memberIds.length) delete G.teams[t.id];
  }
  delete G.players[id];
}

// ---------- test bots (prototype only) ----------

const BOT_NAMES = ["Ana", "Ben", "Chai", "Dara", "Eli", "Fon", "Gus", "Hana", "Ivo", "Jun", "Kai", "Lea", "Mo", "Noi", "Oli", "Pim", "Rae", "Sam", "Tao", "Uma"];
export function addBots(n: number) {
  for (let i = 0; i < n; i++) {
    const p = join(`${BOT_NAMES[Math.floor(Math.random() * BOT_NAMES.length)]} (bot)`, true);
    answerQuiz(p.id, QUIZ.map(() => Math.floor(Math.random() * 4)));
    const free = items().filter((i) => taken(i.id) < i.stock);
    if (free.length) p.item = free[Math.floor(Math.random() * free.length)].id;
  }
}
const BOT_FLAG = (color: string) =>
  "data:image/svg+xml;base64," +
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80"><rect width="120" height="80" fill="${color}"/><path d="M0 80 L60 10 L120 80Z" fill="#fff8" /></svg>`).toString("base64");

/** Bots team up among themselves, name their team and raise a flag. */
export function botsPlay() {
  const G = game();
  const bots = () => Object.values(G.players).filter((p) => p.bot && !p.teamId && p.cls);
  for (;;) {
    const pool = bots();
    const pick: string[] = [];
    for (const c of CLASS_IDS) { const p = pool.find((x) => x.cls === c); if (p) pick.push(p.id); }
    if (pick.length < CLASS_IDS.length) break;
    markComplete(newTeam(pick));
  }
  for (const t of Object.values(G.teams)) {
    if (!t.complete || !t.memberIds.every((id) => G.players[id]?.bot)) continue;
    if (!t.name) t.name = t.nameOptions[0];
    if (!t.flagPhotoId) {
      const colors = ["#e0433a", "#3b7be0", "#3fae6a", "#f2c230", "#a14fd6"];
      uploadFlag(t.memberIds[0], BOT_FLAG(colors[Math.floor(Math.random() * colors.length)]));
    }
  }
}

// ---------- views sent to browsers ----------

const publicPlayer = (p: Player) => {
  const it = itemById(p.item);
  return { id: p.id, name: p.name, cls: p.cls, item: p.item ?? null, itemEmoji: it?.emoji ?? null, itemName: it?.name ?? null };
};

function teamView(t: Team) {
  const G = game();
  return {
    id: t.id,
    name: t.name ?? `${G.players[t.memberIds[0]]?.name ?? "A"}'s team`,
    complete: t.complete,
    members: t.memberIds.map((id) => publicPlayer(G.players[id])),
    flagPhotoId: t.flagPhotoId,
    score: t.score,
    enemyId: t.enemyId,
  };
}

export function playerView(playerId: string | null) {
  const G = game();
  const me = playerId ? G.players[playerId] ?? null : null;
  const t = me?.teamId ? G.teams[me.teamId] : null;
  const e = t?.enemyId ? G.teams[t.enemyId] : null;
  return {
    phase: G.phase,
    message: G.message,
    formingEndsAt: G.formingEndsAt,
    me: me && { id: me.id, name: me.name, code: me.code, cls: me.cls, reason: me.reason, item: me.item ?? null, itemGiven: !!me.itemGiven, noItem: !!me.noItem },
    /** TEAM_NEEDS my team (or just me, before I have one) still lacks. */
    needs: me ? missingNeeds(t ? t.memberIds : [me.id]).map((n) => n.label) : [],
    items: itemsView(),
    team: t && {
      ...teamView(t),
      named: !!t.name,
      nameOptions: t.nameOptions,
      done: t.done,
      talentClass: talentClass(t),
    },
    enemy: e && teamView(e),
    ranking: G.phase === "finale" ? ranking() : null,
  };
}

function ranking() {
  return Object.values(game().teams)
    .filter((t) => t.complete)
    .sort((a, b) => b.score - a.score)
    .map(teamView);
}

export function screenView() {
  const G = game();
  const counts = classCounts();
  return {
    phase: G.phase,
    message: G.message,
    formingEndsAt: G.formingEndsAt,
    counts,
    players: Object.keys(G.players).length,
    loose: Object.values(G.players).filter((p) => !p.teamId).length,
    teams: ranking(),
    photos: Object.values(G.photos).filter((p) => !p.hidden).sort((a, b) => b.at - a.at)
      .map((p) => ({ id: p.id, kind: p.kind, teamIds: p.teamIds })),
    feed: G.feed.slice(0, 12),
  };
}

export function hostView() {
  const G = game();
  return {
    ...screenView(),
    allPhotos: Object.values(G.photos).sort((a, b) => b.at - a.at).map((p) => ({ id: p.id, kind: p.kind, hidden: p.hidden })),
    items: itemsView(),
    pickups: Object.keys(PICKUPS),
    roster: Object.values(G.players).map((p) => ({
      id: p.id, name: p.name, code: p.code, cls: p.cls, bot: p.bot, item: p.item ?? null, itemGiven: !!p.itemGiven,
      team: p.teamId ? G.teams[p.teamId]?.name ?? (G.teams[p.teamId]?.complete ? "(no name yet)" : "(forming)") : null,
    })),
  };
}
