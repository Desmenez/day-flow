import { toString } from 'mdast-util-to-string';

import { readDoc } from '@/features/markdown/blocks/read-blocks';
import { writeDoc } from '@/features/markdown/blocks/write-blocks';
import { parseMarkdown } from '@/features/markdown/parse-markdown';
import { isTaskList, readFacts, readNutrition, taskListKind } from '@/features/markdown/plan-parts';
import { applyPaste, EMPTY_DRAFT } from '@/features/templates/template-draft';

import { readAnswer } from './read-answer';
import { readRepeat } from './read-values';
import { toRow, type ScheduleRow } from './schedule-rows';

/** Answers that Claude Haiku and Sonnet really gave to Dayflow's prompts on 2026-12-29. */
const haikuEn = `\`\`\`
dayflow: schedule 1
timezone: Asia/Bangkok

## Morning run
date: 2026-12-30 Wed
start: 06:30
end: 07:15
category: exercise
reminder: 10
- [ ] Warm up
- [ ] Run

## Clean the house
date: 2027-01-02 Sat
start: 10:00
end: 11:00
category: household
reminder: 10
repeat: weekly sat

## Cook green curry
date: 2026-12-30 Wed
start: 19:30
end: 20:30
category: cooking
reminder: 10
template: Green curry

## Study Japanese
date: 2026-12-30 Wed
start: 20:30
end: 21:30
category: study
reminder: 10
repeat: weekly mon,wed,fri
until: 2027-01-31

## Call the dentist
date: 2027-01-05 Tue
start: 10:00
end: 10:30
category: health
reminder: 1440

end of schedule
\`\`\``;

const sonnetEn = `\`\`\`
dayflow: schedule 1
timezone: Asia/Bangkok

## Morning run
date: 2026-12-30 Wed
start: 06:30
end: 07:15
category: exercise
reminder: 10
- [ ] Warm up
- [ ] Run

## Cook green curry
date: 2026-12-30 Wed
start: 19:00
end: 20:00
category: cooking
reminder: 10
template: Green curry

## Study Japanese
date: 2026-12-30 Wed
start: 20:00
end: 21:00
category: study
reminder: 10
repeat: weekly mon,wed,fri
until: 2027-01-31

## Clean the house
date: 2027-01-02 Sat
start: 10:00
end: 11:00
category: household
reminder: 10
repeat: weekly sat

## Call the dentist
date: 2027-01-05 Tue
start: 10:00
end: 10:15
category: health
reminder: 1440

end of schedule
\`\`\``;

const haikuTh = `\`\`\`
dayflow: schedule 1
timezone: Asia/Bangkok

## ทำกับข้าว
date: 2026-12-30 Wed
start: 18:00
end: 19:00
category: cooking
reminder: 30

## ทำความสะอาดบ้าน
date: 2027-01-02 Sat
start: 10:00
end: 11:00
category: household
reminder: 10
repeat: weekly sat

## ดูหนังกับเพื่อน
date: 2027-01-01 Fri
start: 20:30
end: 00:30
category: personal
reminder: 10

## จ่ายค่าไฟ
date: 2027-01-05 Tue
start: 12:00
end: 12:30
category: household
reminder: 10
repeat: monthly

end of schedule
\`\`\``;

const sonnetTh = `\`\`\`
dayflow: schedule 1
timezone: Asia/Bangkok

## ทำกับข้าว
date: 2026-12-30 Wed
start: 18:00
end: 19:00
category: cooking
reminder: 30

## ทำความสะอาดบ้าน
date: 2027-01-02 Sat
start: 10:00
end: 11:00
category: household
reminder: 10
repeat: weekly sat

## จ่ายค่าไฟ
date: 2027-01-05 Tue
start: 12:00
end: 12:15
category: household
reminder: 10
repeat: monthly

## ดูหนังกับเพื่อน
date: 2027-01-08 Fri
start: 20:30
end: 00:30
category: personal
reminder: 10

end of schedule
\`\`\``;

const haikuRecipe = `\`\`\`markdown
---
title: ผัดกะเพราไก่
category: cooking
duration: 25
tags:
  - อาหารไทย
  - อาหารจานเดียว
---

## Nutrition
| Item | Per serving (approx.) |
| --- | --- |
| Energy | 480 kcal |
| Protein | 32 g |
| Fat | 24 g |
| Carbohydrate | 38 g |

## Ingredients
- [ ] ไก่สับ 250 กรัม
- [ ] กระเทียม 5 กลีบ สับละเอียด
- [ ] พริกขี้หนู 5-10 เม็ด หั่นหยาบ
- [ ] ใบกะเพรา 1 กำ ล้างและสะบัดให้แห้ง
- [ ] น้ำมันพืช 2 ช้อนโต๊ะ
- [ ] ซีอิ๊วขาว 1 ช้อนโต๊ะ
- [ ] ซีอิ๊วดำหวาน 1 ช้อนชา
- [ ] น้ำปลา 1 ช้อนโต๊ะ
- [ ] น้ำตาลปี๊บ 1 ช้อนชา
- [ ] ข้าวสวย 2 ถ้วย
- [ ] ไข่ไก่ 2 ฟอง สำหรับทำไข่ดาว

## Instructions
- [ ] ตั้งกระทะใส่น้ำมัน ใส่กระเทียมและพริกผัดด้วยไฟกลางจนหอม
- [ ] ใส่ไก่สับ ผัดจนสุกทั่ว
- [ ] ปรุงด้วยซีอิ๊วขาว ซีอิ๊วดำหวาน น้ำปลา และน้ำตาลปี๊บ ผัดให้เข้ากัน
- [ ] ใส่ใบกะเพรา ผัดเร็วๆ จนใบเริ่มเหี่ยว แล้วปิดไฟ
- [ ] ทอดไข่ดาวอีกกระทะ
- [ ] ตักผัดกะเพราใส่จาน เสิร์ฟกับข้าวสวยและไข่ดาว
\`\`\``;

const sonnetRecipe = `\`\`\`markdown
---
title: ผัดกะเพราไก่
category: cooking
duration: 20
tags:
  - อาหารไทย
  - ไก่
  - จานด่วน
---

## Nutrition
| สารอาหาร (ต่อ 1 คน โดยประมาณ) | ปริมาณ |
| --- | --- |
| พลังงาน | 320 กิโลแคลอรี |
| โปรตีน | 30 กรัม |
| คาร์โบไฮเดรต | 9 กรัม |
| ไขมัน | 18 กรัม |
| โซเดียม | 1,100 มิลลิกรัม |

## Ingredients
- [ ] เนื้อไก่สับ 300 กรัม
- [ ] ใบกะเพรา 1 ถ้วย
- [ ] กระเทียม 6 กลีบ
- [ ] พริกขี้หนู 6 เม็ด (ปรับตามชอบ)
- [ ] น้ำมันพืช 1.5 ช้อนโต๊ะ
- [ ] ซอสหอยนางรม 1 ช้อนโต๊ะ
- [ ] ซีอิ๊วขาว 2 ช้อนชา
- [ ] น้ำปลา 1 ช้อนชา
- [ ] ซีอิ๊วดำ 1/2 ช้อนชา
- [ ] น้ำตาลทราย 1 ช้อนชา
- [ ] น้ำเปล่าหรือน้ำซุป 3 ช้อนโต๊ะ

## Instructions
- [ ] ล้างใบกะเพราแล้วเด็ดเป็นใบ พักให้สะเด็ดน้ำ
- [ ] โขลกกระเทียมกับพริกขี้หนูพอหยาบ
- [ ] ผสมซอสหอยนางรม ซีอิ๊วขาว น้ำปลา ซีอิ๊วดำ และน้ำตาลไว้ในถ้วย
- [ ] ตั้งกระทะด้วยไฟกลางค่อนแรง ใส่น้ำมัน แล้วผัดกระเทียมกับพริกจนหอม
- [ ] ใส่ไก่สับ เร่งไฟแรง ผัดจนไก่เกือบสุก
- [ ] ใส่ซอสที่ผสมไว้และน้ำเปล่า ผัดให้เข้ากันจนไก่สุกทั่ว
- [ ] ใส่ใบกะเพรา ผัดเร็ว ๆ พอสลด แล้วปิดไฟ
- [ ] ตักราดข้าวสวยร้อน ๆ เสิร์ฟพร้อมไข่ดาวตามชอบ
\`\`\``;

/** Claude Sonnet's answer to the prompt that also asks for descriptions, nutrition and steps. */
const sonnetFull = `\`\`\`
dayflow: schedule 1
timezone: Asia/Bangkok

## Full-body home workout
date: 2026-12-30 Wed
start: 18:00
end: 18:40
category: exercise
reminder: 10

A 40-minute bodyweight session with no equipment: warm-up, three rounds of an 8-exercise circuit, and a cool-down.

### 🧺 What to prepare
- [ ] 💧 Water — 1 bottle (500–750 ml)
- [ ] ⏱️ Phone timer — set to 40 s work, 20 s rest
- [ ] 🧘 Mat or towel — 1, optional
- [ ] 👟 Workout clothes and trainers — 1 set

### 🏋️ Circuit exercises
- [ ] 🦵 Bodyweight squats — 40 s
- [ ] 💪 Push-ups (on knees if needed) — 40 s
- [ ] 🚶 Alternating reverse lunges — 40 s
- [ ] 🍑 Glute bridges — 40 s
- [ ] 🦸 Superman holds — 40 s
- [ ] 🪑 Pike push-ups — 40 s
- [ ] 🧗 Mountain climbers — 40 s
- [ ] 🧱 Forearm plank — 40 s

### 📝 Steps
- [ ] 🔥 **Warm up**
  For 7 minutes: 2 minutes marching or light jogging on the spot, 1 minute arm circles, 1 minute hip circles, 1 minute leg swings, then 2 minutes of slow squats and easy lunges.
- [ ] 1️⃣ **Circuit round one**
  Do all 8 exercises in the order above, 40 seconds work and 20 seconds rest. This takes 8 minutes. Go at a steady pace and learn the movements. Then rest 1 minute.
- [ ] 2️⃣ **Circuit round two**
  Repeat all 8 exercises and try to match or beat your reps from round one. Then rest 1 minute and drink some water.
- [ ] 3️⃣ **Circuit round three**
  Repeat all 8 exercises one last time. Slow down if needed, but keep good form.
- [ ] 🧘 **Cool down**
  For 7 minutes, breathe slowly and stretch the quads, hamstrings, hips, chest, shoulders and lower back, holding each stretch for about 30 seconds on each side.

### 💡 Tips
- Keep your back straight and your core tight in squats, lunges, push-ups and planks.
- For an easier session, work 30 seconds and rest 30 seconds.
- Stop if you feel sharp pain, chest pain or dizziness.

## Cook Thai green curry for two
date: 2026-12-31 Thu
start: 18:00
end: 19:00
category: cooking
reminder: 10

Creamy green curry with chicken and Thai eggplant, served with jasmine rice.

Prep 15 min · 2 servings · Easy

### Nutrition
| Energy | Protein | Carbs | Fat |
| --- | --- | --- | --- |
| 920 kcal | 41 g | 83 g | 48 g |

### 🧺 What to prepare
- [ ] 🍗 Boneless skinless chicken thigh — 300 g — 360 kcal
- [ ] 🥥 Coconut milk — 400 ml — 760 kcal
- [ ] 🟢 Green curry paste — 50 g — 60 kcal
- [ ] 🍆 Thai eggplant — 150 g — 40 kcal
- [ ] 🌿 Thai basil leaves — 1 cup — 5 kcal
- [ ] 🍃 Kaffir lime leaves — 4 leaves — 0 kcal
- [ ] 🌶️ Red chilli — 1 large — 10 kcal
- [ ] 🐟 Fish sauce — 1½ tbsp — 15 kcal
- [ ] 🍯 Palm sugar — 1 tbsp — 50 kcal
- [ ] 🥣 Chicken stock — 100 ml — 5 kcal
- [ ] 🍚 Jasmine rice, uncooked — 150 g — 540 kcal
- [ ] 💧 Water for the rice — 225 ml — 0 kcal

### 📝 Steps
- [ ] 🍚 **Start the rice**
  Rinse 150 g rice until the water is mostly clear. Add 225 ml water, bring to a boil, cover and simmer on low for 15 minutes. Turn off the heat and leave it covered for 10 minutes.
- [ ] 🔪 **Cut the ingredients**
  Slice the chicken into bite-size strips, quarter the eggplants, slice the chilli and tear the lime leaves. Keep the raw chicken apart from the vegetables, and wash the board, knife and your hands afterwards. Cut the eggplants last or keep them in salted water so they don't brown.
- [ ] 🥥 **Fry the curry paste**
  Heat 120 ml of the thick coconut milk in a pot over medium heat for 2–3 minutes. Add the 50 g curry paste and stir for 2–3 minutes until fragrant and the oil starts to separate.
- [ ] 🍗 **Cook the chicken**
  Add the chicken and stir for 3–4 minutes until the outside is no longer pink.
- [ ] 🍲 **Simmer the curry**
  Add the rest of the coconut milk, 100 ml stock and the lime leaves. Bring to a gentle simmer. Add the eggplant and cook for 8–10 minutes, until it is tender and the chicken is cooked through.
- [ ] 🧂 **Season to taste**
  Add 1 tbsp fish sauce and 1 tbsp palm sugar, stir and taste. Add the remaining ½ tbsp fish sauce if it needs more salt.
- [ ] 🌿 **Finish and serve**
  Turn off the heat, stir in the basil and chilli, and serve in two bowls with the rice.

### 💡 Tips
- Keep the curry at a gentle simmer so the coconut milk stays smooth.
- Curry pastes vary in heat, so start with 35 g if you prefer it mild.
- Buy the ingredients before Thursday, as shops may be busy on New Year's Eve.

end of schedule
\`\`\``;

const now = new Date('2026-12-29T04:30:00Z');
const timeZone = 'Asia/Bangkok';
const templates = [
  { id: 'curry', title: 'Green curry', categoryId: 'cooking', durationMinutes: 45 },
];

function rowsOf(pasted: string) {
  const answer = readAnswer(pasted);
  if (answer.problem) throw new Error(answer.problem);
  expect(answer).toMatchObject({ timeZone, isCutOff: false, leftOut: 0 });
  return answer.activities.map((activity, index) =>
    toRow(activity, String(index), {
      now,
      timeZone,
      answerZone: timeZone,
      findCategoryId: (name) => name,
      templates,
      untitled: 'New',
      wantsPictures: true,
      wantsMiniApps: true,
      wantsOnline: true,
    }),
  );
}

it.each([haikuEn, sonnetEn, sonnetFull])('is the same after opening it in the editor', (pasted) => {
  for (const { content } of rowsOf(pasted)) {
    if (content.kind === 'template') continue;
    const doc = readDoc(content.markdown, content.title);
    expect(writeDoc(doc)).toBe(content.markdown);
    expect(doc.blocks.map(({ kind }) => kind)).not.toContain('kept');
  }
});

/** Title, start, end, reminder, the rule or template, and the last date. */
const summary = (pasted: string) =>
  rowsOf(pasted).map(({ content, choice: { plan, reminder, repeat }, notes, isChosen }) => {
    expect(notes).toEqual([]);
    expect(isChosen).toBe(true);
    return [
      content.title,
      plan.start,
      plan.end.slice(11),
      reminder,
      content.kind === 'template' ? 'template' : (repeat?.pattern ?? null),
      repeat?.endDate ?? null,
    ];
  });
const SATURDAYS = readRepeat('weekly sat', '2027-01-02');
const STUDY_DAYS = readRepeat('weekly mon,wed,fri', '2026-12-30');
const MONTHLY = readRepeat('monthly', '2027-01-05');

it('reads real English answers', () => {
  const run = ['Morning run', '2026-12-30T06:30', '07:15', 10, null, null];
  const clean = ['Clean the house', '2027-01-02T10:00', '11:00', 10, SATURDAYS, null];
  expect(summary(haikuEn)).toEqual([
    run,
    clean,
    ['Green curry', '2026-12-30T19:30', '20:30', 10, 'template', null],
    ['Study Japanese', '2026-12-30T20:30', '21:30', 10, STUDY_DAYS, '2027-01-31'],
    ['Call the dentist', '2027-01-05T10:00', '10:30', 1440, null, null],
  ]);
  expect(summary(sonnetEn)).toEqual([
    run,
    ['Green curry', '2026-12-30T19:00', '20:00', 10, 'template', null],
    ['Study Japanese', '2026-12-30T20:00', '21:00', 10, STUDY_DAYS, '2027-01-31'],
    clean,
    ['Call the dentist', '2027-01-05T10:00', '10:15', 1440, null, null],
  ]);
});

it('reads real Thai answers', () => {
  const cook = ['ทำกับข้าว', '2026-12-30T18:00', '19:00', 30, null, null];
  const clean = ['ทำความสะอาดบ้าน', '2027-01-02T10:00', '11:00', 10, SATURDAYS, null];
  // They understood "next Friday" differently, which is why the user checks every date.
  expect(summary(haikuTh)).toEqual([
    cook,
    clean,
    ['ดูหนังกับเพื่อน', '2027-01-01T20:30', '00:30', 10, null, null],
    ['จ่ายค่าไฟ', '2027-01-05T12:00', '12:30', 10, MONTHLY, null],
  ]);
  expect(summary(sonnetTh)).toEqual([
    cook,
    clean,
    ['จ่ายค่าไฟ', '2027-01-05T12:00', '12:15', 10, MONTHLY, null],
    ['ดูหนังกับเพื่อน', '2027-01-08T20:30', '00:30', 10, null, null],
  ]);
});

it.each([haikuRecipe, sonnetRecipe])('reads real recipes', (pasted) => {
  for (const text of [pasted, `Here is your recipe:\n\n${pasted}\n\nEnjoy!`]) {
    const { draft } = applyPaste(EMPTY_DRAFT, text, (name) => name);
    expect(draft).toMatchObject({ title: 'ผัดกะเพราไก่', categoryId: 'cooking' });
    expect(Number(draft.duration)).toBeGreaterThan(0);
    expect(draft.markdown).not.toContain('```');
  }
});

it('finds every part of a full answer', () => {
  const partsOf = (row?: ScheduleRow) => {
    if (row?.content.kind !== 'own') throw new Error('No text');
    const nodes = parseMarkdown(row.content.markdown).children;
    return nodes.flatMap((node, index) => {
      if (node.type === 'paragraph') return readFacts(node) ? 'facts' : 'text';
      if (node.type === 'table') return readNutrition(node) ? 'nutrition' : 'table';
      if (node.type !== 'list') return [];
      const above = nodes[index - 1];
      return isTaskList(node) ? taskListKind(node, above && toString(above)) : 'bullets';
    });
  };
  const [workout, curry] = rowsOf(sonnetFull);
  expect([workout?.notes, curry?.notes]).toEqual([[], []]);
  expect(partsOf(workout)).toEqual(['text', 'items', 'items', 'steps', 'bullets']);
  expect(partsOf(curry)).toEqual(['text', 'facts', 'nutrition', 'items', 'steps', 'bullets']);
});
