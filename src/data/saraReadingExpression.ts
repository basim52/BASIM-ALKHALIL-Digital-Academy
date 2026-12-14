/**
 * 📖🗣️ «القراءة والتعبير» — Sara's reading-aloud and picture-description content (pure data, no browser APIs).
 * Shared by the client (src/components/SaraReadingExpression.tsx) and the server route /api/sara/describe-picture,
 * which only accepts these picture ids and uses sceneEn as the AI's context (the child's text never chooses the prompt).
 * Spoken audio is English only; every Arabic field here is on-screen text (titles, meanings, hints).
 */
export type ReadingLevel = 'easy' | 'medium';
export interface GlossWord { en: string; ar: string }
export interface ReadingStory { id: string; level: ReadingLevel; titleEn: string; titleAr: string; text: string; meaningAr: string; words: GlossWord[]; recapAr: string; teaserAr: string }
export interface DescribePicture { id: string; titleEn: string; titleAr: string; src: string; altEn: string; sceneEn: string; hints: GlossWord[]; starterEn: string }

export const READING_STORIES: ReadingStory[] = [
  { id: "adv-01-key", level: "easy", titleEn: "Mishmish Finds a Key", titleAr: "مشمش تلقى مفتاح",
    text: "Omar has a little white cat. Her name is Mishmish. One morning, she digs in the garden. She finds a small golden key! Omar shows the key to Mom and Dad. Dad says, \"Let's ask Grandpa on Friday!\"",
    meaningAr: "عمر عنده قطة بيضاء صغيرة اسمها مشمش. في صباح من الصباحات، حفرت في الحديقة ولقت مفتاح ذهبي صغير! عمر وراه المفتاح لأمه وأبوه. قال أبوه: «نسأل جدي يوم الجمعة!»",
    words: [{"en":"key","ar":"مفتاح"},{"en":"digs","ar":"تحفر"},{"en":"golden","ar":"ذهبي"}],
    recapAr: "بداية المغامرة: عمر وقطته مشمش في بيتهم.", teaserAr: "الجمعة عند الجد والجدة… وش يعرف جدو عن المفتاح؟" },
  { id: "adv-02-grandma", level: "easy", titleEn: "Friday at Grandma's", titleAr: "الجمعة عند جدتي",
    text: "On Friday, the family visits Grandma and Grandpa. Grandma makes eggs, bread and sweet tea. Omar eats 2 eggs, and Mariam eats cheese. Omar shows the golden key to Grandpa. Grandpa says, \"This key opens my old blue box!\" \"It is hidden near the big tree in the park,\" he says.",
    meaningAr: "يوم الجمعة تزور العائلة جدتي وجدي. جدتي تسوي بيض وخبز وشاهي حلو. عمر ياكل بيضتين ومريم تاكل جبن. عمر يوري جده المفتاح الذهبي. جده يقول: «هذا المفتاح يفتح صندوقي الأزرق القديم!» ويقول: «هو مخبّأ جنب الشجرة الكبيرة في الحديقة.»",
    words: [{"en":"opens","ar":"يفتح"},{"en":"hidden","ar":"مخبّأ"},{"en":"olives","ar":"زيتون"}],
    recapAr: "في الفصل اللي فات: مشمش لقت مفتاحاً ذهبياً في الحديقة.", teaserAr: "الحديقة والشجرة الكبيرة… يا ترى وين الصندوق؟" },
  { id: "adv-03-kite-box", level: "easy", titleEn: "The Kite and the Blue Box", titleAr: "الطيارة والصندوق الأزرق",
    text: "It's a sunny day at the park. Omar flies his red kite, and it goes up, up, up. Oh no, the kite is stuck in the big tree! Dad gets the kite back, and Omar sees an old blue box. He opens it with the key and finds half of a map! Mariam says, \"The other half is at Grandma's house!\"",
    meaningAr: "يوم مشمس في الحديقة. عمر يطيّر طيارته الحمراء وتطلع فوق فوق فوق. يا ساتر، الطيارة علقت في الشجرة الكبيرة! أبوه يجيب الطيارة، وعمر يشوف صندوق أزرق قديم. يفتحه بالمفتاح ويلقى نص خريطة! مريم تقول: «النص الثاني في بيت جدتي!»",
    words: [{"en":"kite","ar":"طيارة ورقية"},{"en":"stuck","ar":"علقت"},{"en":"half","ar":"نص / نصف"}],
    recapAr: "في الفصل اللي فات: جدو قال إن المفتاح يفتح صندوقه الأزرق المخبّأ في الحديقة.", teaserAr: "النص الثاني من الخريطة عند جدتي… في المطبخ!" },
  { id: "adv-04-other-half", level: "easy", titleEn: "The Other Half of the Map", titleAr: "النصف الثاني من الخريطة",
    text: "After the park, the family goes to Grandma's house. Mariam helps Grandma in the kitchen. She cuts the cucumbers and finds a small paper in the old rice tin. It is the other half of the map! Omar puts the two halves together. They show a tent under the stars.",
    meaningAr: "بعد الحديقة تروح العائلة لبيت جدتي. مريم تساعد جدتي في المطبخ. تقطّع الخيار وتلقى ورقة صغيرة في علبة الرز القديمة. هذا النص الثاني من الخريطة! عمر يجمع النصين مع بعض، وتبيّن لهم خيمة تحت النجوم.",
    words: [{"en":"tin","ar":"علبة معدنية"},{"en":"halves","ar":"نصفين"},{"en":"together","ar":"مع بعض"}],
    recapAr: "في الفصل اللي فات: عمر لقى نص الخريطة في الصندوق الأزرق.", teaserAr: "الخريطة كاملة الحين! وين تدلّهم؟" },
  { id: "adv-05-plan", level: "easy", titleEn: "The Plan", titleAr: "الخطة",
    text: "At dinner, everyone looks at the map. Grandpa says, \"I know this place, and it is in the desert.\" Dad says, \"We can go there on Saturday.\" Fahad packs his toy camel in his little blue bag. Omar smiles and says, \"Mishmish, we are going on an adventure!\"",
    meaningAr: "على العشاء الكل يطالع الخريطة. جدي يقول: «أنا أعرف هالمكان، وهو في الصحراء.» أبوه يقول: «نقدر نروح يوم السبت.» فهد يحط جمله اللعبة في شنطته الزرقاء الصغيرة. وعمر يبتسم ويقول: «مشمش، رايحين مغامرة!»",
    words: [{"en":"desert","ar":"صحراء / بر"},{"en":"packs","ar":"يحزم / يرتّب"},{"en":"adventure","ar":"مغامرة"}],
    recapAr: "في الفصل اللي فات: مريم لقت النص الثاني وصارت الخريطة كاملة.", teaserAr: "السبت قرّب… بس السما لها رأي ثاني!" },
  { id: "adv-06-rain-tent", level: "medium", titleEn: "The Rainy Day Tent", titleAr: "خيمة يوم المطر",
    text: "On the morning of the trip, rain is falling on the window. Dad says, \"We can't drive in this rain today.\" Omar feels a little sad, but Mariam has an idea. They build a tent with blankets in the living room. Inside the tent, they open the map and use a flashlight. Suddenly, tiny silver stars shine on the map! \"The treasure is under the brightest star,\" whispers Omar.",
    meaningAr: "صباح يوم الرحلة، المطر ينزل على الشباك. أبوه يقول: «ما نقدر نسوق في هالمطر اليوم.» عمر زعلان شوي، بس مريم جاتها فكرة. يبنون خيمة من البطانيات في الصالة. داخل الخيمة يفتحون الخريطة ويشغّلون الكشاف. فجأة تلمع نجوم فضية صغيرة على الخريطة! يهمس عمر: «الكنز تحت ألمع نجمة!»",
    words: [{"en":"flashlight","ar":"كشاف"},{"en":"suddenly","ar":"فجأة"},{"en":"brightest","ar":"الأكثر لمعاناً"}],
    recapAr: "في الفصل اللي فات: الخطة جاهزة، والرحلة للصحراء يوم السبت.", teaserAr: "المطر وقف! الطريق للصحراء ينتظرهم." },
  { id: "adv-07-road", level: "medium", titleEn: "The Road to the Desert", titleAr: "الطريق إلى الصحراء",
    text: "The next day, the sky is clear, and the family drives to the desert with Grandpa. In the car, they sing songs and share snacks. Mishmish sleeps in her basket, and Fahad counts the camels outside. After three hours, they see a tall rock behind a big sand hill. Dad stops the car, and the sun starts to go down. \"We will look for the treasure tomorrow,\" says Dad.",
    meaningAr: "تاني يوم السما صافية، والعائلة تسافر للصحراء مع جدي. في السيارة يغنون ويتشاركون السناكات. مشمش تنام في سلّتها وفهد يعدّ الجمال برا. بعد ثلاث ساعات يشوفون صخرة طويلة ورا تلة رمل كبيرة. أبوه يوقف السيارة والشمس تبدأ تغيب. يقول أبوه: «بندوّر على الكنز بكرة.»",
    words: [{"en":"clear","ar":"صافية"},{"en":"basket","ar":"سلّة"},{"en":"tall rock","ar":"صخرة طويلة"}],
    recapAr: "في الفصل اللي فات: النجوم الفضية على الخريطة تدل على الكنز.", teaserAr: "ليلة تحت النجوم… وش بيصير؟" },
  { id: "adv-08-brightest-star", level: "medium", titleEn: "Under the Brightest Star", titleAr: "تحت ألمع نجمة",
    text: "That evening, Dad builds a small fire, and Mom makes hot tea. The family sits on warm blankets and looks at the sky. At night, the sky is full of stars. Fahad counts ten stars and then falls asleep. Omar looks at the map and then at the sky. The brightest star is right above the tall rock! Then Mishmish jumps out of the tent and runs into the dark.",
    meaningAr: "في المغرب أبوه يولّع نار صغيرة وأمه تسوي شاهي حار. العائلة تجلس على بطانيات دافية وتطالع السما. في الليل السما مليانة نجوم. فهد يعدّ عشر نجوم وينام. عمر يطالع الخريطة وبعدين السما. ألمع نجمة فوق الصخرة الطويلة بالضبط! وفجأة مشمش تنط من الخيمة وتركض في الظلام.",
    words: [{"en":"fire","ar":"نار"},{"en":"above","ar":"فوق"},{"en":"dark","ar":"ظلام"}],
    recapAr: "في الفصل اللي فات: وصلوا الصحراء وشافوا الصخرة الطويلة عند الغروب.", teaserAr: "مشمش اختفت! وين راحت؟" },
  { id: "adv-09-lost-cat", level: "medium", titleEn: "Where Is Mishmish?", titleAr: "وين مشمش؟",
    text: "In the morning, Omar can't find Mishmish. He looks under the blankets and behind the car. Mariam checks the tent, but the cat is not there. Then Fahad remembers, \"She ran toward the tall rock!\" The family walks across the sand, and a friendly camel follows them. At the rock, Mishmish is sitting on a big stone, and something golden shines under her paw!",
    meaningAr: "في الصباح ما يلقى عمر مشمش. يدوّر تحت البطانيات وورا السيارة. مريم تفتّش الخيمة، بس القطة مو هناك. وبعدين يتذكر فهد: «ركضت ناحية الصخرة الطويلة!» العائلة تمشي على الرمل وجمل ودود يمشي وراهم. عند الصخرة مشمش جالسة على حجر كبير، وشي ذهبي يلمع تحت يدها!",
    words: [{"en":"behind","ar":"ورا / خلف"},{"en":"remembers","ar":"يتذكر"},{"en":"shines","ar":"يلمع"}],
    recapAr: "في الفصل اللي فات: ألمع نجمة فوق الصخرة، ومشمش هربت في الليل.", teaserAr: "وش اللي يلمع تحت يد مشمش؟" },
  { id: "adv-10-treasure", level: "medium", titleEn: "The Real Treasure", titleAr: "الكنز الحقيقي",
    text: "Dad and Omar dig in the sand under Mishmish's paw. They find an old golden chest with a compass inside. Grandpa smiles and says, \"I hid this treasure when I was a boy!\" \"The real treasure is our family,\" he says, and everyone hugs. Back at Grandma's house, a big cake waits on the table. Everyone eats cake, and Mishmish purrs happily.",
    meaningAr: "أبوه وعمر يحفرون في الرمل تحت يد مشمش. يلقون صندوق ذهبي قديم وفيه بوصلة. جدي يبتسم ويقول: «أنا خبّيت هالكنز وأنا ولد صغير!» ويقول: «الكنز الحقيقي هو عائلتنا»، والكل يتعانق. في بيت جدتي كيكة كبيرة تنتظر على السفرة. الكل ياكل الكيك ومشمش تخرخر بسعادة.",
    words: [{"en":"chest","ar":"صندوق كبير"},{"en":"compass","ar":"بوصلة"},{"en":"hugs","ar":"يتعانقون"}],
    recapAr: "في الفصل اللي فات: مشمش لقت شي ذهبي تحت الصخرة.", teaserAr: "تمت المغامرة! تقدر تعيد قراءة أي فصل." },
];

export const DESCRIBE_PICTURES: DescribePicture[] = [
  { id: 'park', titleEn: 'A picnic in the park', titleAr: 'نزهة في الحديقة', src: '/sara-reading/park.webp', altEn: 'A family picnic in a green park with a kite',
    sceneEn: 'A family picnic in a green park. The father and his son fly a colorful kite. The mother and a little girl sit on a blue picnic blanket with a basket, a teapot and cups. There is a big tree and a pond with ducks.',
    hints: [{ en: 'kite', ar: 'طيارة ورقية' }, { en: 'picnic', ar: 'نزهة / كشتة' }, { en: 'blanket', ar: 'بطانية' }, { en: 'ducks', ar: 'بط' }], starterEn: 'I can see a family in the park.' },
  { id: 'kitchen', titleEn: 'Baking cookies', titleAr: 'نخبز كوكيز', src: '/sara-reading/kitchen.webp', altEn: 'A family baking cookies in the kitchen',
    sceneEn: 'A home kitchen. The parents help their children bake cookies. A girl rolls dough with a rolling pin, a boy holds a tray of round cookies, there is flour on the table, an oven, and an orange cat watching.',
    hints: [{ en: 'bake', ar: 'يخبز' }, { en: 'dough', ar: 'عجينة' }, { en: 'tray', ar: 'صينية' }, { en: 'oven', ar: 'فرن' }], starterEn: 'The family is in the kitchen.' },
  { id: 'beach', titleEn: 'A day at the beach', titleAr: 'يوم على البحر', src: '/sara-reading/beach.webp', altEn: 'Children building a sandcastle on the beach',
    sceneEn: 'A sunny beach. A boy and a girl build a big sandcastle with a bucket and a spade. The father holds a red and white umbrella, the mother sits on a mat. Blue sea, seagulls in the sky and a small boat far away.',
    hints: [{ en: 'sandcastle', ar: 'قلعة رمل' }, { en: 'bucket', ar: 'سطل' }, { en: 'umbrella', ar: 'شمسية' }, { en: 'waves', ar: 'أمواج' }], starterEn: 'It is a sunny day at the beach.' },
  { id: 'classroom', titleEn: 'In the classroom', titleAr: 'في الفصل', src: '/sara-reading/classroom.webp', altEn: 'Children raising their hands in a classroom',
    sceneEn: 'A bright classroom. Children sit at desks and happily raise their hands. A kind female teacher stands next to a green board. There are books, colorful backpacks and a plant by the window.',
    hints: [{ en: 'raise their hands', ar: 'يرفعون أيديهم' }, { en: 'desk', ar: 'طاولة / ماصة' }, { en: 'board', ar: 'سبورة' }, { en: 'backpack', ar: 'شنطة' }], starterEn: 'The children are at school.' },
  { id: 'supermarket', titleEn: 'At the supermarket', titleAr: 'في السوبرماركت', src: '/sara-reading/supermarket.webp', altEn: 'A father and son choosing fruit at the supermarket',
    sceneEn: 'The fruit section of a supermarket. A father and his son push a shopping cart full of fruit. The boy picks red apples. There are bananas, oranges, grapes and other fruit on the shelves, and other shoppers behind them.',
    hints: [{ en: 'shopping cart', ar: 'عربة التسوق' }, { en: 'apples', ar: 'تفاح' }, { en: 'shelves', ar: 'رفوف' }, { en: 'choose', ar: 'يختار' }], starterEn: 'A father and his son are shopping.' },
  { id: 'rainy', titleEn: 'A rainy day at home', titleAr: 'يوم ممطر في البيت', src: '/sara-reading/rainy.webp', altEn: 'Children watching the rain from the window at home',
    sceneEn: 'A cozy living room on a rainy day. A girl and a boy look out of a big window at the rain. The parents sit on the sofa. A cat sleeps on a cushion, and two cups of hot chocolate are on a small table.',
    hints: [{ en: 'rain', ar: 'مطر' }, { en: 'window', ar: 'شباك' }, { en: 'sofa', ar: 'كنب' }, { en: 'cozy', ar: 'دافئ ومريح' }], starterEn: 'It is raining outside.' },
  { id: 'football', titleEn: 'Playing football', titleAr: 'نلعب كورة', src: '/sara-reading/football.webp', altEn: 'Children playing football in a yard',
    sceneEn: 'A green yard in the afternoon. Children play football: a boy kicks the ball toward a small goal and a girl jumps to stop it. The parents watch. There are palm trees, houses and a water bottle on the grass.',
    hints: [{ en: 'kick', ar: 'يشوت' }, { en: 'goal', ar: 'مرمى / قول' }, { en: 'goalkeeper', ar: 'حارس المرمى' }, { en: 'palm trees', ar: 'نخيل' }], starterEn: 'The children are playing football.' },
  { id: 'birthday', titleEn: 'A birthday party', titleAr: 'حفلة يوم ميلاد', src: '/sara-reading/birthday.webp', altEn: 'A family birthday party with a cake and balloons',
    sceneEn: 'A family birthday party at home. A little girl in a party hat looks at a big cake with candles. Her brother and parents smile. There are colorful balloons and wrapped gifts with ribbons on the table.',
    hints: [{ en: 'candles', ar: 'شموع' }, { en: 'balloons', ar: 'بالونات' }, { en: 'gifts', ar: 'هدايا' }, { en: 'celebrate', ar: 'يحتفلون' }], starterEn: 'It is a birthday party.' },
  { id: 'desert', titleEn: 'A night in the desert', titleAr: 'ليلة في البر', src: '/sara-reading/desert.webp', altEn: 'A family camping in the desert at night',
    sceneEn: 'A family camping in the desert at night. There is a tent on the sand, a small campfire and a lantern. The father pours tea, the mother and children sit around the fire. The sky has many stars and a crescent moon, and a camel rests in the distance.',
    hints: [{ en: 'tent', ar: 'خيمة' }, { en: 'campfire', ar: 'نار / شبّة' }, { en: 'stars', ar: 'نجوم' }, { en: 'camel', ar: 'جمل' }], starterEn: 'The family is camping in the desert.' },
  { id: 'library', titleEn: 'At the library', titleAr: 'في المكتبة', src: '/sara-reading/library.webp', altEn: 'Children reading books in a library',
    sceneEn: 'A quiet library. A girl reads a big picture book at a wooden table. A boy takes a book from a tall colorful bookshelf. There is a globe and a lamp on the table, and the parents are in the background.',
    hints: [{ en: 'bookshelf', ar: 'رف كتب' }, { en: 'reads', ar: 'تقرأ' }, { en: 'globe', ar: 'مجسم الكرة الأرضية' }, { en: 'quiet', ar: 'هادئ' }], starterEn: 'The children are in the library.' },
];

/** «عمر والمفتاح الذهبي» — the 10 reading stories are chapters 1–10 of ONE adventure with a fixed cast. */
export const ADVENTURE = {
  titleEn: 'Omar and the Golden Key', titleAr: 'عمر والمفتاح الذهبي',
  cast: [
    { name: 'Omar', ar: 'عمر', roleAr: 'بطل المغامرة، ولد عمره 9 سنوات' },
    { name: 'Mariam', ar: 'مريم', roleAr: 'أخته الكبيرة، 11 سنة' },
    { name: 'Fahad', ar: 'فهد', roleAr: 'أخوهم الصغير، 5 سنوات' },
    { name: 'Dad', ar: 'أبوهم', roleAr: 'السائق والمرح' },
    { name: 'Mom', ar: 'أمهم', roleAr: 'الحنونة' },
    { name: 'Grandma', ar: 'جدتي', roleAr: 'تسوي أحلى فطور' },
    { name: 'Grandpa', ar: 'جدي', roleAr: 'صاحب السر القديم' },
    { name: 'Mishmish', ar: 'مشمش', roleAr: 'القطة البيضاء' },
  ],
} as const;
export const chapterNumber = (id: string) => READING_STORIES.findIndex(s => s.id === id) + 1;

export const storyById = (id: string) => READING_STORIES.find(s => s.id === id) || null;
export const pictureById = (id: string) => DESCRIBE_PICTURES.find(p => p.id === id) || null;
