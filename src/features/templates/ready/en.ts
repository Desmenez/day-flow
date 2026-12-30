import { writeMiniApp } from '@/features/markdown/mini-app';

import type { ReadyText } from './ready-templates';
import {
  breathing,
  budget,
  cards,
  focus,
  intervals,
  log,
  meals,
  reading,
  servings,
  timers,
  topics,
  water,
} from './tools';

/** The ready-made templates in English. Keep them the same as the Thai ones in `th.ts`. */
export const ENGLISH = (): ReadyText[] => [
  {
    key: 'garlic-chicken',
    title: 'Grilled chicken with garlic',
    description: 'Juicy, high in protein, and ready in half an hour.',
    category: 'cooking',
    minutes: 30,
    tags: ['healthy', 'high-protein'],
    old: 'kzekf6vaiw',
    text: `Prep 10 min · Cook 15 min · 2 servings · Easy

### Nutrition

| Energy | Protein | Carbs | Fat |
|---|---|---|---|
| 355 kcal | 47 g | 4 g | 16 g |

For one serving.

### Ingredients

- [ ] 🍗 Chicken breast — 400 g — 440 kcal
- [ ] 🧄 Garlic — 4 cloves — 18 kcal
- [ ] 🫒 Olive oil — 2 tbsp — 240 kcal
- [ ] 🍶 Soy sauce — 1 tbsp — 10 kcal
- [ ] 🍋 Lemon — ½ — 5 kcal
- [ ] 🧂 Black pepper — ½ tsp

${writeMiniApp(
  servings('en', 'Cook for more people', 2, [
    ['Chicken breast', 400, 'g'],
    ['Garlic', 4, 'cloves'],
    ['Olive oil', 2, 'tbsp'],
    ['Soy sauce', 1, 'tbsp'],
    ['Lemon', 0.5, ''],
    ['Black pepper', 0.5, 'tsp'],
  ]),
)}

### Steps

- [ ] 🧄 **Make the marinade**
  Crush the garlic. Mix it with the oil, soy sauce, lemon juice and pepper.
- [ ] 🍗 **Coat the chicken**
  Leave it in the marinade for 10 minutes.
- [ ] 🔥 **Grill**
  Cook on medium heat for 6–7 minutes on each side.
- [ ] 🍽️ **Rest and slice**
  Wait 3 minutes before you cut it, so it stays juicy.

> The chicken is ready at **74 °C** in the thickest part.`,
  },
  {
    key: 'basil-chicken',
    title: 'Thai basil chicken with rice',
    description: 'Pad kaphrao with a fried egg, faster than ordering in.',
    category: 'cooking',
    minutes: 20,
    tags: ['thai', 'quick'],
    text: `Prep 10 min · Cook 10 min · 2 servings · Easy

### Nutrition

| Energy | Protein | Carbs | Fat |
|---|---|---|---|
| 575 kcal | 36 g | 49 g | 25 g |

For one serving, with rice and egg.

### Ingredients

- [ ] 🍗 Minced chicken — 300 g — 430 kcal
- [ ] 🍚 Cooked rice — 300 g — 390 kcal
- [ ] 🥚 Eggs — 2 — 140 kcal
- [ ] 🌿 Holy basil — 1 cup — 5 kcal
- [ ] 🧄 Garlic — 5 cloves — 22 kcal
- [ ] 🌶️ Chillies — 5 — 10 kcal
- [ ] 🌻 Oil — 1 tbsp — 120 kcal
- [ ] 🦪 Oyster sauce — 1 tbsp — 10 kcal
- [ ] 🐟 Fish sauce — 1 tbsp — 10 kcal
- [ ] 🍬 Sugar — 1 tsp — 16 kcal

${writeMiniApp(
  servings('en', 'Cook for more people', 2, [
    ['Minced chicken', 300, 'g'],
    ['Cooked rice', 300, 'g'],
    ['Eggs', 2, ''],
    ['Holy basil', 1, 'cup'],
    ['Garlic', 5, 'cloves'],
    ['Chillies', 5, ''],
    ['Oil', 1, 'tbsp'],
    ['Oyster sauce', 1, 'tbsp'],
    ['Fish sauce', 1, 'tbsp'],
    ['Sugar', 1, 'tsp'],
  ]),
)}

### Steps

- [ ] 🌶️ **Crush**
  Crush the garlic and chillies together.
- [ ] 🍳 **Fry the eggs**
  Fry them in hot oil until the edges are crisp, and take them out.
- [ ] 🔥 **Fry the chicken**
  Fry the garlic and chillies for 30 seconds. Add the chicken and fry until no pink is left.
- [ ] 🥄 **Season**
  Add both sauces and the sugar, and a splash of water if it is dry.
- [ ] 🌿 **Add the basil**
  Turn off the heat, stir in the basil, and serve with rice and egg.`,
  },
  {
    key: 'overnight-oats',
    title: 'Overnight oats with banana',
    description: 'Five minutes in the evening, and breakfast is ready.',
    category: 'meals',
    minutes: 5,
    tags: ['breakfast', 'no cooking'],
    text: `Prep 5 min · 1 serving · Easy

### Nutrition

| Energy | Protein | Carbs | Fat |
|---|---|---|---|
| 530 kcal | 19 g | 83 g | 16 g |

### Ingredients

- [ ] 🌾 Rolled oats — 50 g — 190 kcal
- [ ] 🥛 Milk — 150 ml — 95 kcal
- [ ] 🥣 Plain yogurt — 100 g — 60 kcal
- [ ] 🌱 Chia seeds — 1 tbsp — 58 kcal
- [ ] 🍌 Banana — 1 — 105 kcal
- [ ] 🍯 Honey — 1 tsp — 21 kcal

${writeMiniApp(
  servings('en', 'Make more jars', 1, [
    ['Rolled oats', 50, 'g'],
    ['Milk', 150, 'ml'],
    ['Plain yogurt', 100, 'g'],
    ['Chia seeds', 1, 'tbsp'],
    ['Banana', 1, ''],
    ['Honey', 1, 'tsp'],
  ]),
)}

### Steps

- [ ] 🥣 **Mix**
  Stir the oats, milk, yogurt, chia seeds and honey in a jar.
- [ ] ❄️ **Leave it in the fridge**
  At least 4 hours, or overnight.
- [ ] 🍌 **Add the banana**
  Slice it on top just before you eat.

> It keeps for up to 3 days in the fridge, without the banana.`,
  },
  {
    key: 'week-of-meals',
    title: 'Meal plan for the week',
    description: 'Decide once, shop once, and stop asking what to eat.',
    category: 'meals',
    minutes: 30,
    tags: ['weekly', 'planning'],
    text: `${writeMiniApp(meals('en', 'My week of meals'))}

### How to plan it

- [ ] 🧊 **Look at what you have**
  Start with what is in the fridge and must be eaten soon.
- [ ] 🗓️ **Fill in the busy days first**
  Choose something quick, or leftovers from the day before.
- [ ] 🥦 **Check for vegetables**
  Is there at least one each day?
- [ ] 🛒 **Write the shopping list**
  Only what is missing.`,
  },
  {
    key: 'full-body',
    title: 'Full-body workout',
    description: 'Three rounds at home, with a timer that counts for you.',
    category: 'exercise',
    minutes: 25,
    tags: ['strength', 'no equipment'],
    old: '1tmzrjqz8w8',
    text: `Total 25 min · 3 rounds · Medium

### Warm-up

- [ ] 🚶 Walk on the spot — 3 min
- [ ] 🔄 Arm and hip circles — 2 min

### Three rounds

${writeMiniApp(
  intervals(
    'en',
    'Workout timer',
    [
      ['Squats', 40],
      ['Rest', 20, 'rest'],
      ['Push-ups', 40],
      ['Rest', 20, 'rest'],
      ['Lunges', 40],
      ['Rest', 20, 'rest'],
      ['Plank', 40],
      ['Rest', 20, 'rest'],
      ['Glute bridges', 40],
      ['Rest', 20, 'rest'],
    ],
    { rounds: 3, canChange: true },
  ),
)}

- [ ] 1️⃣ First round — 5 exercises
- [ ] 2️⃣ Second round — 5 exercises
- [ ] 3️⃣ Third round — 5 exercises

### Good form

| Exercise | Remember | Easier |
|---|---|---|
| Squats | Knees follow the toes | Sit down on a chair |
| Push-ups | Body in one straight line | On your knees |
| Lunges | Long step, back straight | Hold on to a wall |
| Plank | Don't let the hips drop | On your knees |
| Glute bridges | Squeeze at the top | Smaller movement |

### Cool-down

- [ ] 🧘 Stretch legs, chest and back — 5 min

> Stop if anything hurts.`,
  },
  {
    key: 'first-run',
    title: 'Run and walk for beginners',
    description: 'Eight short runs with walking between them, and today’s weather.',
    category: 'exercise',
    minutes: 30,
    tags: ['cardio', 'outdoors'],
    text: `Total 30 min · 8 short runs · Easy

🌐 weather: Bangkok

Edit the line above to see the weather where you run.

### Before you go

- [ ] 👟 Running shoes
- [ ] 💧 A glass of water
- [ ] 🔑 Keys and phone

${writeMiniApp(
  intervals('en', 'Run and walk timer', [
    ['Walk to warm up', 300],
    ...Array.from({ length: 8 }, (_run, index): [string, number, 'rest'?][] => [
      [`Run ${index + 1}`, 60],
      ['Walk', 90, 'rest'],
    ]).flat(),
    ['Walk to cool down', 300],
  ]),
)}

- [ ] 🚶 Warm-up — 5 min
- [ ] 🏃 Run and walk — 20 min
- [ ] 🧘 Cool-down — 5 min

> Run slowly enough that you can still talk. Too easy? Walk for only 60 seconds next week.`,
  },
  {
    key: 'stretching',
    title: 'Ten-minute stretch',
    description: 'For a stiff neck and back after a day of sitting.',
    category: 'exercise',
    minutes: 10,
    tags: ['stretching', 'daily'],
    text: `Total 8 min · 12 stretches · Easy

${writeMiniApp(
  intervals('en', 'Stretch timer', [
    ['Neck to the left', 30],
    ['Neck to the right', 30],
    ['Shoulder circles', 40],
    ['Chest and arms open', 40],
    ['Left arm across', 30],
    ['Right arm across', 30],
    ['Cat and cow', 60],
    ['Child’s pose', 60],
    ['Left hip', 40],
    ['Right hip', 40],
    ['Back of the left leg', 40],
    ['Back of the right leg', 40],
  ]),
)}

- [ ] 🙆 Neck, shoulders and arms — 6 stretches
- [ ] 🧎 Back — 2 stretches
- [ ] 🦵 Hips and legs — 4 stretches
- [ ] 😌 Three slow breaths — 1 min

> Move slowly and breathe. A stretch may pull, but it must not hurt.`,
  },
  {
    key: 'water',
    title: 'Drink enough water',
    description: 'Tap once for each glass and see your week.',
    category: 'health',
    minutes: 5,
    tags: ['daily', 'habit'],
    text: `${writeMiniApp(water('en', 'My water', 8, 250))}

### Easy moments for a glass

- [ ] 🌅 After waking up — 1 glass
- [ ] 🍳 With breakfast — 1 glass
- [ ] ☕ In the morning — 1 glass
- [ ] 🍱 With lunch — 1 glass
- [ ] 💻 In the afternoon — 2 glasses
- [ ] 🏠 When you come home — 1 glass
- [ ] 🍲 With dinner — 1 glass

> How much you need depends on your body, the heat and how active you are. Change the goal to what suits you.`,
  },
  {
    key: 'breathing',
    title: 'Five minutes of calm',
    description: 'Breathe along with a circle that grows and shrinks.',
    category: 'health',
    minutes: 5,
    tags: ['calm', 'breathing'],
    text: `Total 5 min · Anywhere · Easy

${writeMiniApp(
  breathing('en', 'Breathe with me', [
    {
      name: 'Calm',
      steps: [
        ['Breathe in', 4, 'large'],
        ['Breathe out', 6, 'small'],
      ],
    },
    {
      name: 'Square',
      steps: [
        ['Breathe in', 4, 'large'],
        ['Hold', 4, 'large'],
        ['Breathe out', 4, 'small'],
        ['Hold', 4, 'small'],
      ],
    },
  ]),
)}

- [ ] 📵 Put the phone on silent
- [ ] 🪑 Sit with both feet on the floor
- [ ] 🌬️ Follow the circle — 5 min
- [ ] 💭 Notice how you feel now

> Breathe normally if you feel dizzy.`,
  },
  {
    key: 'sleep',
    title: 'Sleep well tonight',
    description: 'A quiet last hour, and a record of how long you sleep.',
    category: 'health',
    minutes: 45,
    tags: ['evening', 'sleep'],
    text: `### The last hour

- [ ] 💡 Dim the lights — 60 min before
- [ ] 📱 Put the phone away — 45 min before
- [ ] 🚿 Warm shower — 40 min before
- [ ] 📝 Write down tomorrow’s worries — 20 min before
- [ ] 📖 Read something light — 15 min before
- [ ] 🌙 Lights out — 0 min

${writeMiniApp(log('en', 'How long I slept', 'hours'))}

### Good to know

- Coffee and tea can keep you awake up to 8 hours later.
- A cool, dark room helps.
- The same time every day matters more than going to bed early.`,
  },
  {
    key: 'vocabulary',
    title: 'English vocabulary practice',
    description: 'Flashcards that keep the words you add.',
    category: 'study',
    minutes: 15,
    tags: ['language', 'daily'],
    old: '1yyftl3v84e',
    text: `Total 15 min · 5 new words · Easy

${writeMiniApp(
  cards('en', 'My flashcards', [
    ['reliable', 'someone or something you can trust'],
    ['to postpone', 'to move to a later time'],
    ['brief', 'short'],
    ['to improve', 'to become or make better'],
    ['curious', 'wanting to know more'],
    ['to afford', 'to have enough money for'],
    ['exhausted', 'very tired'],
    ['eventually', 'in the end, after some time'],
  ]),
)}

### Steps

- [ ] 🔁 **Go through the cards**
  Say the answer out loud before you turn the card over.
- [ ] ➕ **Add new words**
  Five that you read or heard today.
- [ ] ✍️ **Write sentences**
  One of your own for each new word.
- [ ] 🗣️ **Read them aloud**
  Twice each.`,
  },
  {
    key: 'exam',
    title: 'Prepare for an exam',
    description: 'See which topic needs you most, and start there.',
    category: 'study',
    minutes: 60,
    tags: ['exam', 'planning'],
    text: `${writeMiniApp(topics('en', 'My topics', ['Topic 1', 'Topic 2', 'Topic 3']))}

### Steps

- [ ] 🗂️ **List the topics**
  Add each one above, and remove the examples.
- [ ] 🎯 **Rate them honestly**
  Could you explain it to a friend without your notes?
- [ ] 📚 **Study the weakest one**
  25 minutes, then a 5-minute break.
- [ ] ❓ **Test yourself**
  Close the book and write down all you remember.
- [ ] 🔄 **Rate it again**
  And choose the topic for tomorrow.`,
  },
  {
    key: 'read-book',
    title: 'Read a little every day',
    description: 'Keep your page and see when you will finish the book.',
    category: 'reading',
    minutes: 25,
    tags: ['daily', 'books'],
    text: `${writeMiniApp(reading('en', 'My book', 15))}

### Today

- [ ] 🪑 Find a quiet place
- [ ] 📵 Phone out of reach
- [ ] 📖 Read — 20 min
- [ ] 🔖 Fill in the page above

### Worth remembering

Edit this plan and write one sentence or idea from today here.`,
  },
  {
    key: 'deep-work',
    title: 'Deep work',
    description: 'One important task, with focus time and breaks.',
    category: 'work',
    minutes: 120,
    tags: ['focus'],
    text: `Total 2 hours · 4 focus times · Medium

${writeMiniApp(focus('en', 'Focus timer', 4))}

### Before

- [ ] 🎯 Choose one task
- [ ] 🔕 Turn off notifications
- [ ] 💧 Water on the desk

### After

- [ ] ✅ Write down what is finished
- [ ] ➡️ Write down the very next step

> Something else comes to mind? Write it on paper and go on.`,
  },
  {
    key: 'meeting',
    title: 'A meeting that ends on time',
    description: 'A timer for each part, and a place for decisions.',
    category: 'work',
    minutes: 30,
    tags: ['meeting', 'team'],
    text: `Total 30 min · 4 parts · Easy

### Before

- [ ] 🎯 Write the goal in one sentence
- [ ] 📤 Send the topics to everyone

${writeMiniApp(
  timers('en', 'Time for each part', [
    ['Goal and news', 5],
    ['Main topic', 15],
    ['Decisions', 5],
    ['Who does what', 5],
  ]),
)}

### Decisions

| Decision | Who | Until |
|---|---|---|
|  |  |  |
|  |  |  |

### After

- [ ] 📝 Send the decisions to everyone
- [ ] 📅 Plan your own tasks`,
  },
  {
    key: 'morning',
    title: 'Morning routine',
    description: 'Today’s weather, and a timer so that you leave on time.',
    category: 'personal',
    minutes: 45,
    tags: ['daily'],
    old: '2143vxf3e1y',
    text: `🌐 weather: Bangkok

Edit the line above to see the weather where you live.

### This morning

- [ ] 💧 Drink a glass of water — 1 min
- [ ] 🛏️ Make the bed — 2 min
- [ ] 🚿 Shower and get dressed — 15 min
- [ ] 🍳 Breakfast — 15 min
- [ ] 🗓️ Look at today’s plan — 2 min
- [ ] 🎒 Pack your bag — 5 min

${writeMiniApp(
  timers('en', 'Morning timers', [
    ['Shower and get dressed', 15],
    ['Breakfast', 15],
    ['Pack your bag', 5],
  ]),
)}`,
  },
  {
    key: 'chiang-mai',
    title: 'Weekend in Chiang Mai',
    description: 'Weather, map, photos, budget and packing in one place.',
    category: 'personal',
    minutes: 480,
    tags: ['travel', 'weekend'],
    text: `2 days · By plane or train · Easy

🌐 weather: Chiang Mai

🌐 photos: Wat Phra That Doi Suthep

### Day 1

- [ ] 🛕 **Wat Phra Singh and the old town**
  Start early, before it gets hot.
- [ ] 🍜 **Khao soi for lunch**
  Curry noodles, the best-known dish of the north.
- [ ] 🛍️ **Sunday walking street**
  Only on Sundays, from late afternoon. On Saturdays, go to Wua Lai Road.

🌐 map: Wat Phra Singh, Chiang Mai

### Day 2

- [ ] ⛰️ **Doi Suthep**
  Go up in the morning for a clear view.
- [ ] ☕ **Coffee in Nimman**
  Many small cafés and shops.

${writeMiniApp(
  budget('en', 'Trip budget (baht)', 6000, [
    ['Travel', 2500],
    ['Hotel', 1500],
    ['Food', 1000],
    ['Getting around', 500],
  ]),
)}

### Pack

- [ ] 🪪 ID card and tickets
- [ ] 👕 Clothes — 2 days
- [ ] 🧥 Something warm for the evening
- [ ] 👖 Trousers that cover the knees, for temples
- [ ] 🔌 Charger`,
  },
  {
    key: 'tokyo',
    title: 'Trip to Tokyo',
    description: 'What to prepare, today’s exchange rate and a budget in yen.',
    category: 'personal',
    minutes: 480,
    tags: ['travel', 'abroad'],
    text: `4 days · Budget in yen · Medium

🌐 weather: Tokyo

🌐 currency: 1000 JPY to THB

### Before the trip

- [ ] 🛂 Passport — 6 months valid
- [ ] 📄 Check the entry rules — 1 month before
- [ ] 🛡️ Travel insurance — 2 weeks before
- [ ] 📶 SIM card or eSIM — 1 week before
- [ ] 💴 Some cash in yen — 3 days before

${writeMiniApp(
  budget('en', 'Budget for 4 days (yen)', 100000, [
    ['Hotel', 48000],
    ['Food', 24000],
    ['Trains', 6000],
    ['Tickets', 8000],
    ['Shopping', 10000],
  ]),
)}

### Places

- [ ] ⛩️ **Senso-ji in Asakusa**
  Quiet and beautiful before 9 in the morning.
- [ ] 🚦 **Shibuya crossing**
  Best in the evening, with all the lights.
- [ ] 🌳 **Meiji shrine and Harajuku**
  A forest in the city, and colourful streets next to it.

🌐 map: Senso-ji, Tokyo`,
  },
  {
    key: 'month-budget',
    title: 'Money for this month',
    description: 'See what is left after the fixed costs.',
    category: 'personal',
    minutes: 20,
    tags: ['money', 'monthly'],
    text: `${writeMiniApp(
      budget('en', 'This month', 25000, [
        ['Rent', 7000],
        ['Electricity, water, internet', 1800],
        ['Food', 6000],
        ['Travel', 2000],
        ['Savings', 2500],
      ]),
    )}

The numbers are only examples. Type your own.

### Steps

- [ ] 💰 **Fill in your income**
  At the top, after tax.
- [ ] 🏠 **Fill in the fixed costs**
  Rent, bills and debts first.
- [ ] 🐷 **Save first**
  Put the savings aside on the day you are paid.
- [ ] 🔍 **Look back**
  What cost more than you expected last month?`,
  },
  {
    key: 'cleaning',
    title: 'Clean the home in an hour',
    description: 'One timer for each room, so it doesn’t take all day.',
    category: 'household',
    minutes: 60,
    tags: ['weekly', 'cleaning'],
    text: `Total 60 min · 4 rooms · Easy

${writeMiniApp(
  timers('en', 'One timer for each room', [
    ['Kitchen', 20],
    ['Bathroom', 15],
    ['Bedroom', 10],
    ['Living room', 15],
  ]),
)}

### Kitchen

- [ ] 🍽️ Dishes
- [ ] 🧽 Worktop and stove
- [ ] 🧊 Throw away old food

### Bathroom

- [ ] 🚽 Toilet
- [ ] 🚿 Shower and sink
- [ ] 🪞 Mirror

### Bedroom

- [ ] 🛏️ Clean sheets
- [ ] 👕 Clothes in their place

### Living room

- [ ] 🛋️ Tidy up
- [ ] 🧹 Vacuum and mop

> Never mix bleach with other cleaners.`,
  },
  {
    key: 'shopping',
    title: 'Weekly shopping',
    description: 'A list with prices, so you know the total before you pay.',
    category: 'household',
    minutes: 60,
    tags: ['weekly', 'shopping'],
    text: `### Before you go

- [ ] 🧊 Check the fridge and the cupboards
- [ ] 🛍️ Take your own bags

${writeMiniApp(
  budget('en', 'Shopping list (baht)', 1000, [
    ['Rice', 180],
    ['Eggs', 120],
    ['Vegetables', 150],
    ['Fruit', 150],
    ['Meat or fish', 250],
    ['Milk', 90],
  ]),
)}

### At home

- [ ] ❄️ Put cold food away first
- [ ] 📦 Put what is older in front`,
  },
  {
    key: 'party',
    title: 'Party at home',
    description: 'Food and drinks for any number of guests.',
    category: 'family-friends',
    minutes: 240,
    tags: ['friends', 'planning'],
    text: `Party 4 hours · 8 people · Medium

${writeMiniApp(
  servings('en', 'How much to buy', 8, [
    ['Main dish', 2000, 'g'],
    ['Salad or vegetables', 1200, 'g'],
    ['Snacks', 600, 'g'],
    ['Drinks', 8, 'l'],
    ['Ice', 4, 'kg'],
    ['Dessert', 800, 'g'],
  ]),
)}

### Get ready

- [ ] 💌 Invite everyone — 2 weeks before
- [ ] 🥜 Ask about allergies — 1 week before
- [ ] 🛒 Buy food and drinks — 1 day before
- [ ] 🧹 Tidy up — 1 day before
- [ ] 🧊 Ice in the freezer — 1 day before

### On the day

- [ ] 🎵 Music — 1 hour before
- [ ] 🍲 Food on the table — 15 min before
- [ ] 📸 Take a photo together`,
  },
];
