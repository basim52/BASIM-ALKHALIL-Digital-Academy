/**
 * 📖🗣️ «القراءة والتعبير» — Sara's reading-aloud and picture-description content (pure data, no browser APIs).
 * Shared by the client (src/components/SaraReadingExpression.tsx) and the server route /api/sara/describe-picture,
 * which only accepts these picture ids and uses sceneEn as the AI's context (the child's text never chooses the prompt).
 * Spoken audio is English only; every Arabic field here is on-screen text (titles, meanings, hints).
 */
export type ReadingLevel = 'easy' | 'medium';
export interface GlossWord { en: string; ar: string }
export interface ReadingStory { id: string; level: ReadingLevel; titleEn: string; titleAr: string; text: string; meaningAr: string; words: GlossWord[] }
export interface DescribePicture { id: string; titleEn: string; titleAr: string; src: string; altEn: string; sceneEn: string; hints: GlossWord[]; starterEn: string }

export const READING_STORIES: ReadingStory[] = [
  { id: 'cat-mishmish', level: 'easy', titleEn: 'My Cat Mishmish', titleAr: 'قطتي مشمش',
    text: 'I have a little cat. Her name is Mishmish. She is white and soft. Every morning she drinks milk. Then she sleeps in the sun. I love my cat, and she loves me too.',
    meaningAr: 'عندي قطة صغيرة اسمها مشمش. لونها أبيض وناعمة. كل صباح تشرب حليب، وبعدها تنام في الشمس. أحب قطتي وهي تحبني بعد.',
    words: [{ en: 'soft', ar: 'ناعم' }, { en: 'every morning', ar: 'كل صباح' }, { en: 'sleeps', ar: 'تنام' }] },
  { id: 'grandma-breakfast', level: 'easy', titleEn: 'Breakfast with Grandma', titleAr: 'فطور عند جدتي',
    text: 'On Friday we visit Grandma. She makes eggs, bread and sweet tea. My brother eats 2 eggs. I eat cheese and olives. Grandma smiles and says, "Eat well, my dear!"',
    meaningAr: 'يوم الجمعة نزور جدتي. تسوي بيض وخبز وشاهي حلو. أخوي ياكل بيضتين، وأنا آكل جبن وزيتون. جدتي تبتسم وتقول: «كُل بالعافية يا حبيبي!»',
    words: [{ en: 'visit', ar: 'نزور' }, { en: 'olives', ar: 'زيتون' }, { en: 'smiles', ar: 'تبتسم' }] },
  { id: 'red-ball', level: 'easy', titleEn: 'The Red Ball', titleAr: 'الكورة الحمراء',
    text: 'Omar has a red ball. He kicks it high in the yard. The ball goes over the wall! Omar knocks on the neighbor\'s door. The neighbor gives the ball back. Omar says, "Thank you very much!"',
    meaningAr: 'عمر عنده كورة حمراء. شاتها عالي في الحوش، وطارت فوق الجدار! دق عمر باب الجيران، ورجّع له الجار الكورة. قال عمر: «شكراً جزيلاً!»',
    words: [{ en: 'kicks', ar: 'يشوت / يركل' }, { en: 'wall', ar: 'جدار' }, { en: 'neighbor', ar: 'الجار' }] },
  { id: 'park-day', level: 'easy', titleEn: 'At the Park', titleAr: 'في الحديقة',
    text: 'It\'s a sunny day. Dad and I go to the park. I fly my kite, and it goes up, up, up. Mom sits under a tree with my sister. We eat dates and drink water. It\'s a happy day.',
    meaningAr: 'يوم مشمس. أنا وأبوي نروح الحديقة. أطيّر طيارتي الورقية وتطلع فوق فوق فوق. أمي جالسة تحت شجرة مع أختي. ناكل تمر ونشرب موية. يوم سعيد.',
    words: [{ en: 'sunny', ar: 'مشمس' }, { en: 'kite', ar: 'طيارة ورقية' }, { en: 'under', ar: 'تحت' }] },
  { id: 'lulu-kitchen', level: 'easy', titleEn: 'Lulu Helps in the Kitchen', titleAr: 'لولو تساعد في المطبخ',
    text: 'Lulu wants to help her mom. She washes the tomatoes and cuts the cucumbers with a small knife. Mom cooks rice and chicken. Lulu sets the table for 5 people. When Dad comes home, he says, "The food smells great!"',
    meaningAr: 'لولو تبي تساعد أمها. تغسل الطماط وتقطّع الخيار بسكين صغيرة. أمها تطبخ رز ودجاج. لولو ترتب السفرة لخمسة أشخاص. ولما يرجع أبوها يقول: «ريحة الأكل تجنن!»',
    words: [{ en: 'washes', ar: 'تغسل' }, { en: 'sets the table', ar: 'ترتب السفرة' }, { en: 'smells', ar: 'ريحته' }] },
  { id: 'rainy-day', level: 'medium', titleEn: 'A Rainy Day', titleAr: 'يوم ممطر',
    text: 'Rain is falling on the window. Sami can\'t play outside today. He feels a little sad. Then his sister has an idea. They build a tent with blankets in the living room. They read stories with a flashlight. Sami laughs and says, "Rainy days are fun!"',
    meaningAr: 'المطر ينزل على الشباك. سامي ما يقدر يلعب برا اليوم، وزعلان شوي. بعدها أخته جاتها فكرة: بنوا خيمة من البطانيات في الصالة، وقروا قصص على ضوء كشاف. ضحك سامي وقال: «الأيام الممطرة حلوة!»',
    words: [{ en: 'outside', ar: 'برا / خارج' }, { en: 'idea', ar: 'فكرة' }, { en: 'flashlight', ar: 'كشاف' }] },
  { id: 'school-trip', level: 'medium', titleEn: 'The School Trip', titleAr: 'رحلة المدرسة',
    text: 'Our class went on a trip to the science museum. We saw a big model of the moon and a robot that could talk. Our teacher asked us many questions. I answered three of them! On the bus home, we sang songs and shared snacks.',
    meaningAr: 'فصلنا راح رحلة لمتحف العلوم. شفنا مجسم كبير للقمر وروبوت يتكلم. المعلمة سألتنا أسئلة كثيرة وأنا جاوبت ثلاثة منها! وفي الباص وحنا راجعين غنينا وتشاركنا السناكات.',
    words: [{ en: 'museum', ar: 'متحف' }, { en: 'model', ar: 'مجسم' }, { en: 'shared', ar: 'تشاركنا' }] },
  { id: 'desert-camp', level: 'medium', titleEn: 'Camping in the Desert', titleAr: 'كشتة في البر',
    text: 'Last winter, my family went camping in the desert. Dad built a small fire, and Mom made hot tea. At night, the sky was full of stars. My little brother counted ten stars and then fell asleep. In the morning, we saw a camel walking near our tent.',
    meaningAr: 'الشتاء اللي فات طلعنا كشتة في البر. أبوي ولّع نار صغيرة وأمي سوت شاهي حار. في الليل كانت السما مليانة نجوم. أخوي الصغير عدّ عشر نجوم ونام. وفي الصباح شفنا جمل يمشي جنب خيمتنا.',
    words: [{ en: 'desert', ar: 'صحراء / بر' }, { en: 'full of', ar: 'مليان بـ' }, { en: 'fell asleep', ar: 'نام' }] },
  { id: 'lost-backpack', level: 'medium', titleEn: 'The Lost Backpack', titleAr: 'الشنطة الضايعة',
    text: 'Noura couldn\'t find her blue backpack. She looked under her bed and behind the door. She asked her brother, but he didn\'t know. Then she remembered: she left it at Grandpa\'s house! Grandpa called and said, "Don\'t worry, it\'s safe with me."',
    meaningAr: 'نورة ما لقت شنطتها الزرقاء. دوّرت تحت سريرها وورا الباب، وسألت أخوها بس ما يدري. بعدين تذكرت: نستها في بيت جدها! اتصل جدها وقال: «لا تشيلين هم، هي عندي بأمان.»',
    words: [{ en: 'behind', ar: 'ورا / خلف' }, { en: 'remembered', ar: 'تذكرت' }, { en: 'safe', ar: 'بأمان' }] },
  { id: 'first-cake', level: 'medium', titleEn: 'Hassan\'s First Cake', titleAr: 'أول كيكة لحسن',
    text: 'Hassan wanted to surprise his mother on her birthday. He mixed flour, eggs, sugar and milk in a big bowl. His father helped him with the oven. After 30 minutes, the cake was ready. Hassan wrote "I love you, Mom" with chocolate. His mother was very happy, and she hugged him.',
    meaningAr: 'حسن بغى يفاجئ أمه في يوم ميلادها. خلط طحين وبيض وسكر وحليب في صحن كبير، وأبوه ساعده في الفرن. بعد ٣٠ دقيقة صارت الكيكة جاهزة. كتب حسن «أحبك يا أمي» بالشوكولاتة. أمه فرحت مرة وضمّته.',
    words: [{ en: 'surprise', ar: 'يفاجئ' }, { en: 'flour', ar: 'طحين' }, { en: 'hugged', ar: 'ضمّته' }] },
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

export const storyById = (id: string) => READING_STORIES.find(s => s.id === id) || null;
export const pictureById = (id: string) => DESCRIBE_PICTURES.find(p => p.id === id) || null;
