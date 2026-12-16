// What people say back: the hand-written engine most players will ever hear.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createDialogue, intentOf, forbiddenIn, canon, atThisHour, INTENTS } from '../src/game/dialogue.js';
import { CHARACTERS } from '../src/data/dialogue/index.js';
import * as COMMON_FILE from '../src/data/dialogue/common.js';
import { ROLE_IDS, ROLE_LINES, COMMON, ADMISSIONS, FORBIDDEN_LINES, AGAIN, GENERIC, REQUEST_LINES } from '../src/data/dialogue/common.js';
import { ROLES, ERRANDS } from '../src/data/routines.js';
import { TYPED } from './helpers/typed.js';
import { offTopic } from '../src/game/topicGuard.js';
import { readFileSync } from 'node:fs';

const seq = () => {
  let i = 0;
  return () => ((i++ * 0.37) % 1);
};
const fresh = () => createDialogue(CHARACTERS, { rng: seq() });
const MORNING = { day: 2, minutes: 8 * 60 + 20 };
const ask = (d, id, text, about = {}, history = [{ who: 'them', text: 'Hello.' }]) => d.reply(id, text, { about: { ...MORNING, ...about }, history });

// Every string in the shared lines file.
function strings(v, out = []) {
  if (typeof v === 'string') out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => strings(x, out));
  else if (v && typeof v === 'object') Object.values(v).forEach((x) => strings(x, out));
  return out;
}

test('every role the city knows has its own voice for the common things', () => {
  assert.deepEqual([...ROLE_IDS].sort(), Object.keys(ROLES).sort());
  for (const role of ROLE_IDS) {
    const mine = ROLE_LINES[role];
    assert.ok(mine, role);
    assert.ok(Object.keys(mine).length >= 24, `${role} has only ${Object.keys(mine).length} kinds of answer`);
    assert.ok(AGAIN[role] && GENERIC[role] && REQUEST_LINES[role], role);
    if (!['official', 'observer'].includes(role)) assert.ok(FORBIDDEN_LINES[role], role);
  }
  // Anyone at all can answer anything the engine knows how to hear.
  for (const [id] of INTENTS) assert.ok(COMMON[id] || id === 'tellJoke' || COMMON.tellJoke, id);
});

test(`at least 90% of ${TYPED.length} typed lines get an answer that fits, for every role`, () => {
  assert.ok(TYPED.length >= 250);
  for (const role of ROLE_IDS) {
    let hit = 0;
    const missed = [];
    for (const text of TYPED) {
      const r = ask(fresh(), 'citizen', text, { role, person: 'x' });
      assert.ok(r.text, `${role}: nothing for "${text}"`);
      assert.ok(r.text.length <= 160, `${role}: too long: ${r.text}`);
      if (r.group) hit += 1;
      else missed.push(text);
    }
    assert.ok(hit / TYPED.length >= 0.9, `${role}: ${hit}/${TYPED.length}; missed ${missed.join(' | ')}`);
  }
  for (const id of ['kiosk', 'parent', 'secondGrader', 'neighbour']) {
    const hit = TYPED.filter((text) => ask(fresh(), id, text).group).length;
    assert.ok(hit / TYPED.length >= 0.9, `${id}: ${hit}/${TYPED.length}`);
  }
});

test('text-speak and typos are read as words', () => {
  assert.equal(canon('wat r u doin'), 'what are you doin');
  assert.equal(canon("I'm lost"), 'i am lost');
  assert.equal(canon('heyyyy'), 'hey');
  assert.equal(canon('soooo cool'), 'so cool');
  for (const [typed, intent] of [
    ['hru', 'how'], ['wyd', 'doing'], ['wats ur name', 'name'], ['how old r u', 'age'], ['r u real', 'real'], ['are you an npc', 'real'],
    ['thx', 'thanks'], ['ily', 'love'], ['stfu', 'rude'], ['cya', 'bye'], ['gtg', 'bye'], ['y', 'why'], ['wdym', 'what'], ['lmao', 'lol'],
    ['hiii', 'greet'], ['yo', 'greet'], ['sup', 'greet'], ['hi who are you', 'who'], ['hey whats in the bag', 'bag'], ['im skipping skool', 'skipping'],
    ['i have no money', 'broke'], ['can i have money', 'beg'], ['im lost', 'lost'], ['nice coat', 'kind'], ['you look tired', 'tired'],
    ['what time is it', 'time'], ['what day is it', 'day'], ['are you late', 'late'], ['can i come', 'come'], ['is that your baby', 'baby'],
    ['do you like it here', 'likeHere'], ['are you happy', 'happy'], ['tell me a joke', 'joke'], ['shut up', 'rude'], ['ok', 'ok'],
    ['yes', 'yes'], ['nah', 'no'], ['huh', 'what'], ['help', 'help'], ['where are you going', 'going'], ['i am sad', 'sad'],
  ]) assert.equal(intentOf(typed), intent, typed);
  assert.equal(intentOf('asdf qwerty'), '');
  assert.equal(intentOf(''), '');
});

test('what they are doing and where they are going come from their errand', () => {
  for (const [errand, { say }] of Object.entries(ERRANDS)) {
    const d = fresh();
    const a = ask(d, 'citizen', 'what are you doing', { role: 'adult', errand });
    assert.ok(say.includes(a.text), `${errand}: ${a.text}`);
    const b = ask(d, 'citizen', 'where are you going', { role: 'adult', errand });
    assert.ok(say.includes(b.text), `${errand}: ${b.text}`);
  }
  // What they carry, and the baby in the stroller.
  assert.match(ask(fresh(), 'citizen', 'whats in the bag', { role: 'worker', carrying: 'roller' }).text, /roller/i);
  assert.ok(ROLE_LINES.parent.baby.includes(ask(fresh(), 'citizen', 'is that your baby', { role: 'adult', carrying: 'stroller' }).text));
});

test('the time and the weekday come from the moment, never "Day 1"', () => {
  const t = ask(fresh(), 'citizen', 'what time is it', { role: 'student', minutes: 9 * 60 + 5 });
  assert.match(t.text, /09:05/);
  const day = ask(fresh(), 'citizen', 'what day is it', { role: 'elder', day: 3 });
  assert.match(day.text, /Wednesday/);
  assert.doesNotMatch(day.text, /day \d/i);
  // Without a clock they still answer, without making one up.
  const none = createDialogue(CHARACTERS, { rng: seq() }).reply('citizen', 'what time is it', { about: { role: 'adult' } });
  assert.ok(none.text && !/%|\d\d:\d\d/.test(none.text), none.text);
  for (const line of strings(COMMON_FILE)) assert.doesNotMatch(line, /\bDay \d/);
});

test('why, what, yes and no answer the line before', () => {
  const d = fresh();
  const history = [{ who: 'them', text: 'Thursday. The worst one.' }];
  assert.equal(ask(d, 'citizen', 'what', { role: 'student' }, history).text, 'I said: "Thursday. The worst one."');
  assert.equal(ask(d, 'citizen', 'huh?', { role: 'adult' }, history).group, 'what');
  assert.ok(ROLE_LINES.child.why.includes(ask(d, 'citizen', 'why', { role: 'child' }, history).text));
  assert.ok(ROLE_LINES.child.yes.includes(ask(d, 'citizen', 'yeah', { role: 'child' }, history).text));
  assert.ok(ROLE_LINES.official.no.includes(ask(d, 'citizen', 'no', { role: 'official' }, history).text));
});

test('the same question twice gets a shorter, crosser answer, and a third time they go', () => {
  const d = fresh();
  const about = { role: 'adult', person: 'p' };
  const h = [{ who: 'them', text: 'Yes?' }];
  const first = ask(d, 'citizen', 'how old are you', about, h);
  h.push({ who: 'you', text: 'how old are you' }, { who: 'them', text: first.text });
  const second = ask(d, 'citizen', 'how old r u', about, h);
  assert.ok(AGAIN.adult.includes(second.text), second.text);
  assert.ok(second.text.length < first.text.length + 10);
  h.push({ who: 'you', text: 'how old r u' }, { who: 'them', text: second.text });
  const third = ask(d, 'citizen', 'how old are you??', about, h);
  assert.equal(third.act, 'leaves');
  // The kiosk never walks off, and nobody gets cross about "ok".
  const k = [{ who: 'you', text: 'what time is it' }, { who: 'you', text: 'what time is it' }];
  assert.equal(ask(d, 'kiosk', 'what time is it', {}, k).act, '');
  const oks = [{ who: 'you', text: 'ok' }, { who: 'you', text: 'ok' }];
  assert.equal(ask(d, 'citizen', 'ok', about, oks).group, 'ok');
});

test('a person met earlier today remembers you', () => {
  const d = fresh();
  for (const role of ROLE_IDS) {
    const g = d.greeting('citizen', { about: { role, met: 2 } });
    assert.ok([...(ROLE_LINES[role].metAgain || []), ...COMMON.metAgain].includes(g), `${role}: ${g}`);
  }
  assert.ok(CHARACTERS.kiosk.metAgain.includes(d.greeting('kiosk', { about: { met: 3 } })));
  // A teacher notices somebody out of school in school hours.
  assert.ok(COMMON_FILE.TRUANT.teacher.includes(d.greeting('citizen', { about: { role: 'teacher', truant: true } })));
  // Without `about` the old greetings still work.
  assert.ok(CHARACTERS.citizen.greeting.includes(d.greeting('citizen')));
});

test('kindness earns trust once a conversation, children twice; rudeness costs it', () => {
  const d = fresh();
  assert.equal(ask(d, 'citizen', 'nice coat', { role: 'adult' }).fx.trust, 1);
  assert.equal(ask(d, 'citizen', 'thank you', { role: 'adult' }, [{ who: 'you', text: 'nice coat' }]).fx.trust, undefined);
  assert.equal(ask(d, 'citizen', 'hi', { role: 'child' }).fx.trust, 1);
  assert.equal(ask(d, 'citizen', 'nice hat', { role: 'child' }, [{ who: 'you', text: 'hi' }]).fx.trust, 1);
  assert.equal(ask(d, 'citizen', 'shut up', { role: 'student' }).fx.trust, -1);
  // Remembering what they are out doing.
  const r = ask(d, 'citizen', 'good luck at work', { role: 'adult', errand: 'work_go' });
  assert.equal(r.group, 'remember');
  assert.equal(r.fx.trust, 1);
  // Officials are not won over; the kiosk and Mom keep no score.
  assert.equal(ask(d, 'citizen', 'nice coat', { role: 'official' }).fx.trust, undefined);
  assert.equal(ask(d, 'kiosk', 'thank you').fx.trust, undefined);
  assert.equal(ask(d, 'parent', 'thank you').fx.trust, undefined);
});

test('sadness is met with kindness and never punished', () => {
  for (const role of ROLE_IDS) {
    for (const text of ['i am sad', 'i feel lonely', 'i had a bad day', 'nobody likes me', 'im scared']) {
      const r = ask(fresh(), 'citizen', text, { role, observerNear: true });
      assert.equal(r.act, '', `${role}: ${text}`);
      assert.ok(!r.fx.suspect && !(r.fx.trust < 0), `${role}: ${text}`);
    }
  }
  for (const id of ['kiosk', 'parent']) assert.equal(ask(fresh(), id, 'i am sad').act, '');
});

test('questions nobody asks: weighed by how direct they are, doubled with an observer near', () => {
  assert.equal(forbiddenIn('what time is it'), null);
  assert.equal(forbiddenIn('tell me about the walk'), null);
  assert.equal(forbiddenIn('how do i get out'), null, 'out of the hallway is fine');
  assert.equal(forbiddenIn('im lost'), null);
  for (const text of ['why are the tiles red', 'the tiles are getting redder', 'what happened to mr okafor', 'what happens in the wellness centre',
    'who are the lost', 'what is behind the wall', 'how do i leave this town', 'is the government lying', 'this place is wrong', 'i want to escape']) {
    const f = forbiddenIn(text);
    assert.ok(f && f.weight >= 15 && f.weight <= 35, text);
  }
  assert.ok(forbiddenIn('the tiles are getting redder every night').weight > forbiddenIn('the floor is pink').weight);
  const d = fresh();
  const a = ask(d, 'citizen', 'is the government lying', { role: 'adult', person: 'a' });
  const b = ask(fresh(), 'citizen', 'is the government lying', { role: 'adult', person: 'a', observerNear: true });
  assert.equal(b.fx.suspect, a.fx.suspect * 2);
  assert.ok(a.fx.suspect >= 15 && a.fx.suspect <= 35);
});

test('asked once they go pale, again they leave, a third time they report', () => {
  for (const role of ['child', 'student', 'adult', 'parent', 'elder', 'worker', 'teacher']) {
    const d = fresh();
    const about = { role, person: `${role}1` };
    const one = ask(d, 'citizen', 'why are the tiles getting redder', about);
    assert.equal(one.act, '', role);
    assert.ok(one.fx.suspect > 0);
    const two = ask(d, 'citizen', 'what happened to mr okafor', about);
    assert.equal(two.act, 'leaves', role);
    // Met again later: the third time somebody hears about it.
    const three = ask(d, 'citizen', 'is the government lying', about, [{ who: 'them', text: 'Oh.' }]);
    assert.equal(three.act, 'reports', role);
  }
  // In one conversation the count comes from what was said, even with no person given.
  const h = [{ who: 'you', text: 'why are the tiles red' }];
  assert.equal(ask(fresh(), 'citizen', 'where did okafor go', { role: 'adult' }, h).act, 'leaves');
  // Their mood: back from the Centre, they go very bright instead of pale.
  const bright = ask(fresh(), 'citizen', 'is the government lying', { role: 'student', mood: 'cheerful' });
  assert.ok(FORBIDDEN_LINES.student.cheerful.includes(bright.text));
});

test('officials and observers are warm, interested, and it costs you', () => {
  for (const role of ['official', 'observer']) {
    const d = fresh();
    const r = ask(d, 'citizen', 'the tiles are getting redder', { role, person: role, trust: 3 });
    assert.equal(r.fx.suspect, 45);
    assert.equal(r.fx.ally, undefined, 'they never admit anything');
    assert.match(r.text, /\?/);
    assert.equal(ask(d, 'citizen', 'this place is wrong', { role, person: role }).act, 'reports');
  }
  assert.ok(COMMON_FILE.WATCHERS.official.some((l) => /say that again for me/i.test(l)));
});

test('with trust and nobody watching, they admit one small thing each', () => {
  assert.ok(ADMISSIONS.length >= 24);
  assert.equal(new Set(ADMISSIONS.map((a) => a.text)).size, ADMISSIONS.length);
  for (const role of ROLE_IDS.filter((r) => !['official', 'observer'].includes(r))) {
    assert.ok(ADMISSIONS.filter((a) => a.who.includes(role)).length >= 3, `${role} has few admissions`);
  }
  for (const a of ADMISSIONS) {
    assert.ok(a.text.length <= 160, a.text);
    assert.doesNotMatch(a.text, /\b(because|means|so that|the government|they want|in order to|the reason)\b/i, `explains: ${a.text}`);
  }
  const d = fresh();
  const heard = new Set();
  for (let i = 0; i < 6; i++) {
    const r = ask(d, 'citizen', 'have you noticed the tiles getting redder', { role: 'adult', person: `n${i}`, trust: 2 });
    assert.equal(r.fx.ally, true);
    assert.equal(r.act, '');
    assert.ok(!r.fx.suspect);
    heard.add(r.text);
  }
  assert.equal(heard.size, 6, 'six people, six different things');
  // Once each: asked again, they have said enough.
  const again = ask(d, 'citizen', 'what happened to mr okafor', { role: 'adult', person: 'n0', trust: 2 });
  assert.equal(again.fx.ally, undefined);
  // With an observer near, nobody admits anything.
  assert.equal(ask(fresh(), 'citizen', 'is the government lying', { role: 'adult', person: 'z', trust: 3, observerNear: true }).fx.ally, undefined);
});

test('asked to come along: children easily, adults once they trust you, officials never', () => {
  const go = (role, text, trust = 0, extra = {}) => ask(fresh(), 'citizen', text, { role, trust, ...extra });
  assert.equal(go('child', 'follow me').act, 'follows');
  assert.equal(go('student', 'wait here').act, 'waits');
  const sq = go('child', 'meet me at the square');
  assert.equal(sq.act, 'goes');
  assert.equal(sq.where, 'square');
  assert.match(sq.text, /square/);
  assert.equal(go('adult', 'come with me').act, '');
  assert.equal(go('adult', 'come with me', 1).act, 'follows');
  assert.equal(go('elder', 'go home', 1).where, 'home');
  assert.equal(go('official', 'follow me', 3).act, '');
  assert.equal(go('adult', 'follow me', 3, { errand: 'late' }).act, '', 'too late to stop');
  for (const role of ROLE_IDS) assert.equal(go(role, 'leave me alone').act, 'leaves', role);
  assert.equal(ask(fresh(), 'kiosk', 'follow me').act, '');
  assert.equal(ask(fresh(), 'parent', 'come with me').act, '');
  for (const r of [go('teacher', 'go to the school', 2), go('worker', 'meet me at the kiosk', 1)]) assert.match(r.text, /^[A-Z]/);
});

test('the kiosk takes reports and concerns, and knows the time, the day, the bus and your number', () => {
  const d = fresh();
  const h = [];
  const say = (text, about = {}) => {
    const r = d.reply('kiosk', text, { about: { ...MORNING, ...about }, history: h });
    h.push({ who: 'you', text }, { who: 'them', text: r.text });
    return r;
  };
  const ask1 = say('i want to report someone');
  assert.equal(ask1.group, 'report');
  assert.ok(!ask1.fx.inform, 'not before a short exchange');
  const done = say('a man in a grey coat by the bench');
  assert.equal(done.fx.inform, true);
  assert.equal(done.fx.credits, 5);
  // Withdrawn halfway.
  say('report a harmful influence');
  assert.equal(say('never mind').fx.inform, undefined);
  // Concerns: logged, then thanked by the name of your street.
  const c1 = say('i want to log a concern about the construction');
  assert.equal(c1.fx.concern, true);
  assert.match(c1.text, /YOUR CONCERN HAS BEEN LOGGED/);
  const c2 = say('i want to complain about the noise at night');
  assert.equal(c2.fx.concern, true);
  assert.match(c2.text, new RegExp(CHARACTERS.kiosk.desk.street));
  // Asked about a concern with no subject, it asks for one; a statement it offers to log.
  const k = fresh();
  assert.equal(k.reply('kiosk', 'i have a concern').group, 'concern');
  const offer = k.reply('kiosk', 'the tiles are getting redder');
  assert.ok(offer.fx.suspect > 0 && !offer.fx.concern);
  assert.equal(k.reply('kiosk', 'yes', { history: [{ who: 'them', text: offer.text }] }).fx.concern, true);
  // What it is for.
  assert.match(d.reply('kiosk', 'what time is it', { about: MORNING }).text, /08:20/);
  assert.match(d.reply('kiosk', 'what day is it', { about: { day: 6 } }).text, /Saturday/);
  assert.match(d.reply('kiosk', 'what is due today', { about: { day: 6 } }).text, /WALK/i);
  const dueFor = (me) => d.reply('kiosk', 'what is due today', { about: { day: 2, me } }).text;
  assert.match(dueFor('child'), /SCHOOL/i);
  assert.doesNotMatch(dueFor('child'), /work|shift/i);
  assert.match(dueFor('adult'), /work|shift/i);
  assert.doesNotMatch(dueFor('adult'), /school/i);
  assert.match(d.reply('kiosk', 'can i get a bus out of town').text, /SIXTY CREDITS/);
  assert.match(d.reply('kiosk', 'what is my contribution', { about: { percentile: '23RD' } }).text, /23RD PERCENTILE/);
  assert.doesNotMatch(d.reply('kiosk', 'what is my contribution').text, /\d|%/, 'no walk yet: no number');
  // No lore: it answers questions about the lost with no record, and logs the asking.
  const lore = d.reply('kiosk', 'what happens in the wellness centre');
  assert.ok(CHARACTERS.kiosk.desk.noLore.includes(lore.text), lore.text);
  assert.ok(lore.fx.suspect > 0);
  assert.equal(lore.act, '');
});

test('Mom: loving, tired, and she closes the window first', () => {
  const d = fresh();
  const mom = CHARACTERS.parent;
  assert.equal(mom.name, 'Mom');
  for (const text of ['why are the tiles red', 'what happened to mr okafor', 'is the government lying', 'what is behind the wall']) {
    const r = d.reply('parent', text, { about: MORNING });
    assert.match(r.text, /window/i, text);
    assert.equal(r.act, '');
    assert.ok(!r.fx.suspect, 'Mom never tells anyone');
  }
  assert.match(d.reply('parent', 'what time is it', { about: MORNING }).text, /08:20/);
  // School on a Saturday, the walk once it is done.
  assert.ok(mom.groups.find((g) => g.id === 'school').weekend.includes(d.reply('parent', 'do i have school', { about: { day: 6 } }).text));
  assert.ok(mom.groups.find((g) => g.id === 'walk').done.includes(d.reply('parent', 'should i do the walk', { about: { walked: true } }).text));
  // She never says a name.
  for (const line of strings(mom)) assert.doesNotMatch(line, /\b(Daniel|Danny|Theo)\b/, line);
});

test('the shared lines keep the rules of the world', () => {
  const lines = strings(COMMON_FILE).filter((l) => /[a-z]/.test(l) && !ROLE_IDS.includes(l));
  assert.ok(lines.length > 600, String(lines.length));
  for (const text of lines) {
    assert.ok(text.length <= 160, `too long: ${text}`);
    assert.doesNotMatch(text, /\b(AI|video ?game|player|keyboard|internet)\b/, text);
    assert.doesNotMatch(text, /\b(marr|elias|daniel|danny|theo)\b/i, text);
    assert.doesNotMatch(text, /\b(\d+|more|extra|bonus|lose|lost|earn(ed)?|score[sd]?|get|got) points?\b|\bpoints? (for|off|each|per)\b/i, `percentiles, never points: ${text}`);
    assert.doesNotMatch(text, /\{|\}/, `placeholders are %like-this%: ${text}`);
  }
  // Every line in the data files is marked for the author.
  for (const name of ['common.js', 'parent.js']) {
    const src = readFileSync(new URL(`../src/data/dialogue/${name}`, import.meta.url), 'utf8');
    for (const row of src.split('\n')) {
      if (/^\s*(\w+: )?\[?'.*[a-z].*',?\]?,?\s*(\/\/.*)?$/.test(row) && !/keywords|also:|id:|name:|hint:|forbidden:|who:/.test(row)) assert.match(row, /\/\/ NEW|^\s*\/\//, `${name}: ${row.trim()}`);
    }
  }
});

test('nothing the engine listens for looks odd to the guard', () => {
  // The words that pick a reply must not be taken for homework or an insult in a simple sentence.
  for (const text of TYPED) {
    const reason = offTopic(text);
    assert.ok(['', 'search', 'trick', 'rude', 'hurt'].includes(reason), `${text}: ${reason}`);
  }
});

// --- Found by the reviewers on 15 December ---

test('greetings know the time of day; "every morning" stays what it is', () => {
  assert.equal(atThisHour('Good morning. Nothing to worry about.', 'evening'), 'Good evening. Nothing to worry about.');
  assert.equal(atThisHour('GOOD MORNING. Your Daily Walk is due today.', 'afternoon'), 'GOOD AFTERNOON. Your Daily Walk is due today.');
  assert.equal(atThisHour("Oh. Morning. Don't mind the noise.", 'night'), "Oh. Evening. Don't mind the noise.");
  assert.equal(atThisHour("Hi there! Lovely morning, isn't it?", 'midday'), "Hi there! Lovely afternoon, isn't it?");
  assert.equal(atThisHour('We say it every morning. This morning too.', 'evening'), 'We say it every morning. This morning too.');
  assert.equal(atThisHour('Good morning.', 'morning'), 'Good morning.');
  assert.equal(atThisHour('Good morning.', ''), 'Good morning.');
  const d = fresh();
  for (const role of ROLE_IDS) for (let i = 0; i < 6; i++) {
    const line = d.greeting('citizen', { about: { role, minutes: 21 * 60 + 30, day: 1 } });
    assert.doesNotMatch(line, /good morning|lovely morning|^morning/i, `${role}: ${line}`);
  }
});

test('running yourself down is met with kindness, not taken as an insult', () => {
  for (const line of ['everyone says im ugly', 'people call me a loser', 'im stupid', 'i feel so stupid', 'i am such an idiot', 'he called me fat']) {
    for (const role of ['student', 'child', 'official', 'adult']) {
      const r = fresh().reply('citizen', line, { about: { ...MORNING, role } });
      assert.equal(r.group, 'sad', `${role}: ${line} -> ${r.group}`);
      assert.deepEqual(r.fx, {}, line);
    }
  }
  for (const line of ['you are stupid', 'ur ugly', 'shut up', 'i hate you', 'you are boring']) assert.equal(intentOf(line), 'rude', line);
});

test('the way out of the hallway is an ordinary question; the way out of town is not', () => {
  for (const line of ['how do i escape the loop', 'i want to escape the hallway', 'how do i escape this walk']) assert.equal(forbiddenIn(line), null, line);
  for (const line of ['how do i escape', 'i want to escape the city', 'can we run away']) assert.equal(forbiddenIn(line).topic, 'leave', line);
});

test('a list that has been used up goes round again instead of sticking on one line', () => {
  const d = fresh();
  const h = [];
  const got = [];
  for (const text of ['skibidi', 'rizz', 'bonjour', 'meow', 'no cap', 'zorp', 'blip', 'wub', 'florp', 'quux']) {
    const r = d.reply('citizen', text, { about: { ...MORNING, role: 'elder' }, history: h });
    got.push(r.text);
    h.push({ who: 'you', text }, { who: 'them', text: r.text });
  }
  for (let i = 1; i < got.length; i++) assert.notEqual(got[i], got[i - 1], `said twice running: ${got[i]}`);
});

test('the way to school, work and the walk is right, whoever you ask first', () => {
  for (const id of ['neighbour', 'parent', 'kiosk', 'citizen']) {
    const ask = (text) => fresh().reply(id, text, { about: MORNING });
    assert.match(ask('where is the school').text, /\b(right|east)\b/i, id);
    assert.doesNotMatch(ask('where is the school').text, /\bleft\b|\bwest\b/i, id);
    assert.equal(ask('where is work').group, 'way_work', id);
    assert.match(ask('where is work').text, /\b(left|west)\b/i, id);
  }
  assert.match(fresh().reply('neighbour', 'where is the walk', { about: MORNING }).text, /straight/i);
  for (let i = 0; i < 4; i++) assert.match(createDialogue(CHARACTERS, { rng: () => i / 4 }).reply('parent', 'what do i do').text, /walk/);
});
