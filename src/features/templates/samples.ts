import type { TemplateInput } from '@/db/repositories/template-repository';
import type { Language } from '@/i18n/translate';

import { applyPaste, EMPTY_DRAFT, validateDraft } from './template-draft';

const SAMPLES: Record<Language, string[]> = {
  en: [
    `---
title: Grilled chicken with garlic
category: cooking
duration: 30
tags:
  - healthy
  - high-protein
---

## Nutrition

| Nutrient | Amount |
|---|---:|
| Calories | 350 kcal |
| Protein | 45 g |

## Ingredients

- [ ] 200 g chicken breast
- [ ] 3 cloves of garlic
- [ ] Black pepper
- [ ] 1 tbsp olive oil

## Instructions

- [ ] Crush the garlic and mix it with the oil and pepper.
- [ ] Coat the chicken and leave it for 10 minutes.
- [ ] Heat the pan on medium.
- [ ] Cook for 6–7 minutes on each side.
- [ ] Rest for 3 minutes, then slice.

> The chicken is ready at **74 °C** in the thickest part, or when the juices run clear.
`,
    `---
title: Full-body workout
category: exercise
duration: 40
tags:
  - strength
  - no equipment
---

## Warm-up

- [ ] 5 minutes of brisk walking or marching on the spot

## Three rounds, 60 seconds of rest between them

- [ ] 12 squats
- [ ] 10 push-ups, on your knees if needed
- [ ] 12 lunges on each leg
- [ ] 30-second plank

## Cool-down

- [ ] Stretch your legs, chest and back

Stop if anything hurts.
`,
    `---
title: Morning routine
category: personal
duration: 25
tags:
  - daily
---

- [ ] Drink a glass of water
- [ ] Open the curtains
- [ ] Make the bed
- [ ] Shower and get dressed
- [ ] Choose the **one thing** that matters most today
`,
    `---
title: English vocabulary practice
category: study
duration: 20
tags:
  - english
---

## Steps

1. Pick five new words.
2. Write one sentence with each.
3. Say each sentence aloud twice.

## Today

- [ ] Review yesterday's words
- [ ] Learn five new words
- [ ] Test yourself without looking
`,
  ],
  th: [
    `---
title: ไก่ย่างกระเทียม
category: cooking
duration: 30
tags:
  - สุขภาพ
  - โปรตีนสูง
---

## โภชนาการ

| สารอาหาร | ปริมาณ |
|---|---:|
| พลังงาน | 350 กิโลแคลอรี |
| โปรตีน | 45 กรัม |

## ส่วนผสม

- [ ] อกไก่ 200 กรัม
- [ ] กระเทียม 3 กลีบ
- [ ] พริกไทยดำ
- [ ] น้ำมันมะกอก 1 ช้อนโต๊ะ

## วิธีทำ

- [ ] ทุบกระเทียม แล้วผสมกับน้ำมันและพริกไทย
- [ ] คลุกไก่ให้ทั่ว พักไว้ 10 นาที
- [ ] ตั้งกระทะไฟกลาง
- [ ] ย่างด้านละ 6–7 นาที
- [ ] พักไก่ 3 นาที แล้วหั่น

> ไก่สุกเมื่ออุณหภูมิส่วนที่หนาที่สุดถึง **74 °C** หรือน้ำที่ออกมาใส
`,
    `---
title: ออกกำลังกายทั้งตัว
category: exercise
duration: 40
tags:
  - กล้ามเนื้อ
  - ไม่ใช้อุปกรณ์
---

## วอร์มอัป

- [ ] เดินเร็วหรือย่ำเท้าอยู่กับที่ 5 นาที

## ทำ 3 รอบ พักระหว่างรอบ 60 วินาที

- [ ] สควอต 12 ครั้ง
- [ ] วิดพื้น 10 ครั้ง วางเข่าได้ถ้าจำเป็น
- [ ] ลันจ์ ข้างละ 12 ครั้ง
- [ ] แพลงก์ 30 วินาที

## คูลดาวน์

- [ ] ยืดขา อก และหลัง

ถ้าเจ็บให้หยุดทันที
`,
    `---
title: กิจวัตรตอนเช้า
category: personal
duration: 25
tags:
  - ทุกวัน
---

- [ ] ดื่มน้ำ 1 แก้ว
- [ ] เปิดม่าน
- [ ] เก็บที่นอน
- [ ] อาบน้ำแต่งตัว
- [ ] เลือก **เรื่องสำคัญที่สุด** ของวันนี้ 1 เรื่อง
`,
    `---
title: ฝึกคำศัพท์ภาษาอังกฤษ
category: study
duration: 20
tags:
  - ภาษาอังกฤษ
---

## ขั้นตอน

1. เลือกคำใหม่ 5 คำ
2. แต่งประโยคคำละ 1 ประโยค
3. อ่านออกเสียงประโยคละ 2 รอบ

## วันนี้

- [ ] ทบทวนคำของเมื่อวาน
- [ ] เรียนคำใหม่ 5 คำ
- [ ] ทดสอบตัวเองโดยไม่ดูเฉลย
`,
  ],
};

/** Example templates, built the same way as text pasted by the user. */
export function getSamples(language: Language): TemplateInput[] {
  return SAMPLES[language].map((markdown) => {
    const result = validateDraft(applyPaste(EMPTY_DRAFT, markdown, (id) => id).draft);
    if (!result.ok) throw new Error('A sample template is invalid');
    return result.input;
  });
}
