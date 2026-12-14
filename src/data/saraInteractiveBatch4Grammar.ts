/** القواعد الحيّة — lessons 16–25 (batch 4: A1 → A2). */
import { lesson, lb, tm } from './saraInteractiveBuild';

export const GRAMMAR_B4 = [
  lesson('g16-imperatives', '07-wash-hands', '🧼', 'صيغة الأمر', 'Imperatives', 'Wash… · Don’t…',
    'الأمر في الإنجليزي يبدأ بالفعل مباشرة بدون فاعل، والنهي يبدأ بـ Don’t + الفعل.', 'An imperative starts with the base verb (no subject). For “don’t”, use Don’t + base verb.',
    'Wash your hands before you eat.', [
    lb('قبل الأكل، الأم تطلب منكِ تغسلين يديكِ. الأمر يبدأ بالفعل مباشرة بدون أي إضافة.', 'Before eating, Mum tells you to wash your hands. An order starts directly with the verb.', '', 'your hands, please.', ['Wash', 'Washing', 'Washes'], 'Wash', 'الأمر يبدأ بالفعل الأصلي: Wash.', 'An order starts with the base verb: Wash.', 'اغسلي يديكِ، من فضلكِ.', ['Wash your hands', 'اغسلي يديكِ']),
    tm('الأم تنبهكِ ألا تلمسي الأكل قبل غسل يديكِ. النهي في الإنجليزي يكون Don’t + الفعل الأصلي.', 'Mum warns you not to touch the food before washing your hands. A negative order is Don’t + base verb.', "Don't touch the food yet.", 1, 'touching', ['touch', 'touches', 'touching'], 'بعد Don’t يجي الفعل الأصلي: Don’t touch.', 'After Don’t comes the base verb: Don’t touch.', 'لا تلمسي الأكل بعد.', ["Don't touch", 'لا تلمسي']),
    lb('بعد غسل اليدين، الأم تطلب منكِ تنشفينها بالمنشفة. اختاري فعل الأمر الصحيح.', 'After washing, Mum asks you to dry your hands with the towel. Choose the correct order verb.', '', 'your hands with the towel.', ['Dry', 'Dries', 'Dried'], 'Dry', 'فعل الأمر بدون s وبدون ed: Dry.', 'No -s and no -ed in an order: Dry.', 'نشّفي يديكِ بالمنشفة.', ['Dry your hands', 'نشّفي يديكِ']),
  ]),
  lesson('g17-object-pronouns', '01-wait', '🏃‍♀️', 'ضمائر المفعول', 'Object pronouns', 'me / him / her / us / them',
    'بعد الفعل أو حرف الجر نستخدم ضمير المفعول: me, you, him, her, it, us, them.', 'After a verb or a preposition use an object pronoun: me, you, him, her, it, us, them.',
    'Wait for me!', [
    tm('في الحديقة، تركضين وراء أختكِ وتصرخين: انتظريني! بعد for نستخدم ضمير المفعول.', 'At the park you run after your sister and shout: wait for me! After for we use an object pronoun.', 'Wait for me!', 2, 'I', ['me', 'my', 'mine'], 'بعد for نقول me وليس I.', 'After for say me, not I.', 'انتظريني!', ['Wait for me', 'انتظريني']),
    lb('أخوكِ الصغير يمشي ببطء خلفكم، فتطلبين من أختكِ تنتظره هو (أخوكِ = he).', 'Your little brother is walking slowly behind you, so you ask your sister to wait for him (brother = he).', 'Please wait for', '. He is slow.', ['him', 'he', 'his'], 'him', 'he يصير him بعد حرف الجر.', 'he becomes him after a preposition.', 'من فضلكِ انتظريه، إنه بطيء.', ['wait for him', 'انتظريه']),
    lb('صديقاتكِ وصلن الحديقة ويلوّحن لكم، فتقولين لأختكِ: شوفيهن! (صديقاتي = they).', 'Your friends arrive at the park and wave, so you tell your sister: look at them! (friends = they).', 'Look at', '! They are waving.', ['them', 'they', 'their'], 'them', 'they تصير them بعد at.', 'they becomes them after at.', 'انظري إليهن! إنهن يلوّحن.', ['Look at them', 'انظري إليهم']),
  ]),
  lesson('g18-demonstratives', '03-cup', '🥤', 'هذا وذلك وهؤلاء', 'This / that / these / those', 'this · that · these · those',
    'this للقريب المفرد، these للقريب الجمع، that للبعيد المفرد، those للبعيد الجمع.', 'this = near, one · these = near, many · that = far, one · those = far, many.',
    'Can I have this cup, please?', [
    lb('على السفرة، الكأس قريب منكِ وتبينه هو بالذات. اختاري كلمة الإشارة للقريب المفرد.', 'At the table the cup is right next to you and you want that one. Choose the word for one thing near you.', 'Can I have', 'cup, please?', ['this', 'these', 'those'], 'this', 'شيء واحد قريب = this.', 'One thing near you = this.', 'هل يمكنني أخذ هذا الكأس، من فضلكِ؟', ['this cup', 'هذا الكأس']),
    tm('تأشرين على صحون بعيدة في آخر الطاولة وتسألين أمكِ عنها. الصحون جمع وبعيدة.', 'You point at some plates far away at the end of the table and ask Mum about them. They are many and far.', 'Are those plates clean?', 1, 'that', ['those', 'this', 'that'], 'جمع بعيد = those.', 'Many and far = those.', 'هل تلك الصحون نظيفة؟', ['those plates', 'تلك الصحون']),
    lb('معكِ ملاعق كثيرة في يدكِ قريبة منكِ وتعطينها أمكِ. اختاري كلمة الإشارة للقريب الجمع.', 'You hold several spoons in your hand and give them to Mum. Choose the word for many things near you.', '', 'spoons are for you, Mom.', ['These', 'This', 'That'], 'These', 'أشياء كثيرة قريبة = These.', 'Many things near you = These.', 'هذه الملاعق لكِ يا أمي.', ['These spoons', 'هذه الملاعق']),
  ]),
  lesson('g19-can-ability', '08-help-me', '💪', 'القدرة بـ can و can’t', 'Ability: can / can’t', 'can / can’t + verb',
    'can = يقدر، can’t = ما يقدر، وبعدها يجي الفعل الأصلي دائماً بدون to وبدون s.', 'can / can’t + base verb (no to, no -s): I can’t reach it.',
    "I can't reach the shelf.", [
    tm('في غرفتكِ، العلبة فوق الرف وأنتِ ما تطولينها، فتطلبين المساعدة. بعد can’t يجي الفعل الأصلي.', 'In your room the box is on a high shelf and you cannot reach it, so you ask for help. After can’t comes the base verb.', "I can't reach the shelf.", 2, 'reaching', ['reach', 'reaches', 'to reach'], 'بعد can’t الفعل الأصلي: can’t reach.', 'After can’t use the base verb: can’t reach.', 'لا أستطيع الوصول إلى الرف.', ["can't reach", 'لا أستطيع الوصول']),
    lb('أختكِ طويلة وتقدر توصل للرف بسهولة، فتقولين لأمكِ إنها تقدر تساعدكِ.', 'Your sister is tall and can reach the shelf easily, so you tell Mum she can help you.', 'My sister', 'help me.', ['can', 'cans', 'can to'], 'can', 'can ما تتغير مع she: She can.', 'can never changes with she: she can.', 'أختي تستطيع مساعدتي.', ['My sister can help', 'أختي تستطيع المساعدة']),
    tm('تسألين أختكِ إذا تقدر تشيل الصندوق الثقيل عنكِ. السؤال يبدأ بـ Can ثم الفاعل ثم الفعل الأصلي.', 'You ask your sister if she can carry the heavy box for you. The question is Can + subject + base verb.', 'Can you carry this box?', 2, 'carries', ['carry', 'carrying', 'carries'], 'بعد Can you الفعل الأصلي: carry.', 'After Can you use the base verb: carry.', 'هل تستطيعين حمل هذا الصندوق؟', ['Can you carry', 'هل تستطيعين حمل']),
  ]),
  lesson('g20-there-is-are', '21-help-kitchen', '🥕', 'يوجد: There is و There are', 'There is / There are', 'there is · there are',
    'There is للمفرد (يوجد واحد)، There are للجمع (يوجد أكثر من واحد).', 'There is + one thing · There are + many things.',
    'There are tomatoes in the fridge.', [
    lb('تساعدين أمكِ في المطبخ وتفتحين الثلاجة فتلاقين طماطم كثيرة. الطماطم جمع.', 'You help Mum in the kitchen, open the fridge and find lots of tomatoes. Tomatoes are plural.', 'There', 'tomatoes in the fridge.', ['are', 'is', 'am'], 'are', 'جمع = There are.', 'Plural = There are.', 'يوجد طماطم في الثلاجة.', ['There are tomatoes', 'يوجد طماطم']),
    tm('تشوفين خيارة واحدة فقط على الطاولة وتخبرين أمكِ. الخيارة مفرد.', 'You see only one cucumber on the table and tell Mum. One cucumber is singular.', 'There is a cucumber on the table.', 1, 'are', ['is', 'are', 'be'], 'شيء واحد = There is.', 'One thing = There is.', 'توجد خيارة على الطاولة.', ['There is a cucumber', 'توجد خيارة']),
    lb('أمكِ تسأل هل في جزر في السلة؟ السؤال بالجمع يبدأ بـ Are there.', 'Mum asks whether there are any carrots in the basket. A plural question starts with Are there.', '', 'there any carrots in the basket?', ['Are', 'Is', 'Do'], 'Are', 'سؤال الجمع: Are there…?', 'Plural question: Are there…?', 'هل يوجد جزر في السلة؟', ['Are there any carrots', 'هل يوجد جزر']),
  ]),
  lesson('g21-frequency-adverbs', '09-good-night', '🌙', 'ظروف التكرار', 'Adverbs of frequency', 'always · usually · never',
    'always (دائماً) و usually (عادةً) و never (أبداً) تجي قبل الفعل العادي، وبعد فعل be.', 'always / usually / never go before a normal verb but after be: I always read · I am never late.',
    'I always read a story before bed.', [
    lb('وقت النوم، تحكين لأمكِ عن عادتكِ اليومية: دائماً تقرين قصة قبل النوم. اختاري الظرف الذي معناه «دائماً».', 'At bedtime you tell Mum about your daily habit: you always read a story. Choose the adverb that means “every time”.', 'I', 'read a story before bed.', ['always', 'ever', 'yesterday'], 'always', 'always = دائماً، ويجي قبل الفعل read.', 'always = every time, and it goes before the verb read.', 'أنا دائماً أقرأ قصة قبل النوم.', ['I always read', 'أنا دائماً أقرأ']),
    lb('أبوكِ عادةً يقول لكِ تصبحين على خير كل ليلة. اختاري الظرف الذي معناه «عادةً».', 'Dad usually says good night to you every evening. Choose the adverb that means “usually”.', 'Dad', 'says good night to me.', ['usually', 'never', 'yesterday'], 'usually', 'usually = عادةً، ويجي قبل الفعل says.', 'usually = most of the time, before the verb says.', 'أبي عادةً يقول لي تصبحين على خير.', ['usually says', 'عادةً يقول']),
    tm('تطمّنين أمكِ إنكِ أبداً ما تتأخرين عن النوم. في الجملة كلمة خطأ: «ever» لا تعطي معنى النفي هنا.', 'You reassure Mum that you are never late for bed. One word is wrong: “ever” does not make the sentence negative.', 'I am never late for bed.', 2, 'ever', ['never', 'ever', 'always'], 'للنفي «أبداً» نقول never: I am never late.', 'For “not at any time” say never: I am never late.', 'أنا لا أتأخر عن النوم أبداً.', ['I am never late', 'لا أتأخر أبداً']),
  ]),
  lesson('g22-possessive-adjectives', '02-hold-hand', '🤝', 'صفات الملكية', 'Possessive adjectives', 'my · your · his · her · our',
    'my (ـي) your (ـكِ) his (ـه) her (ـها) our (ـنا) their (ـهم)، وتجي قبل الاسم مباشرة.', 'my · your · his · her · our · their come right before a noun: Hold my hand.',
    'Hold my hand.', [
    tm('عند الشارع، الأم تقول لكِ: امسكي يدي. «يدي» = يد الأم، فتكون my hand.', 'At the street Mum says: hold my hand. The hand belongs to Mum, so it is my hand.', 'Hold my hand.', 1, 'me', ['my', 'me', 'mine'], 'قبل الاسم نستخدم my وليس me.', 'Before a noun use my, not me.', 'امسكي يدي.', ['Hold my hand', 'امسكي يدي']),
    lb('أخوكِ معكم، والأم تطلب منكِ تمسكين يده هو (أخوكِ = he).', 'Your brother is with you, and Mum asks you to hold his hand (brother = he).', 'Please hold', 'hand too.', ['his', 'her', 'him'], 'his', 'ملكية he = his: his hand.', 'he → his: his hand (his + noun).', 'من فضلكِ امسكي يده أيضاً.', ['hold his hand', 'امسكي يده']),
    lb('بعد ما عبرتم الشارع، توصلون للسيارة وتقولين: هذي سيارتنا (نحن = we).', 'After crossing, you reach the car and say: this is our car (we).', 'This is', 'car.', ['our', 'us', 'we'], 'our', 'ملكية we = our: our car.', 'we → our: our car (our + noun).', 'هذه سيارتنا.', ['our car', 'سيارتنا']),
  ]),
  lesson('g23-wh-questions', '36-salam-grandma', '❓', 'أدوات الاستفهام', 'Wh- questions', 'how · where · when · what',
    'How = كيف، Where = أين، When = متى، What = ماذا، Who = من.', 'How = in what way · Where = place · When = time · What = thing · Who = person.',
    'How are you, Grandma?', [
    lb('تزورين جدتكِ وتسلّمين عليها، ثم تسألينها عن حالها. اختاري أداة السؤال عن الحال.', 'You visit Grandma, greet her, then ask how she is. Choose the question word for asking about someone’s state.', '', 'are you, Grandma?', ['How', 'Where', 'Who'], 'How', 'عن الحال نسأل بـ How.', 'To ask about someone’s state use How.', 'كيف حالكِ يا جدتي؟', ['How are you', 'كيف حالكِ']),
    tm('تبين تعرفين وين جدكِ الآن، فتسألين جدتكِ عن مكانه. السؤال عن المكان يبدأ بـ Where.', 'You want to know where Grandpa is now, so you ask Grandma about the place. A place question starts with Where.', 'Where is Grandpa?', 0, 'When', ['Where', 'When', 'What'], 'المكان = Where، أما When للوقت.', 'Place = Where; When is for time.', 'أين جدي؟', ['Where is', 'أين']),
    lb('تسألين جدتكِ متى بيجي عمّكِ للزيارة. السؤال عن الوقت يبدأ بـ When.', 'You ask Grandma when your uncle is coming to visit. A time question starts with When.', '', 'is my uncle coming?', ['When', 'Who', 'How'], 'When', 'السؤال عن الوقت يبدأ بـ When.', 'A question about time starts with When.', 'متى سيأتي عمي؟', ['When is', 'متى']),
  ]),
  lesson('g24-adjective-adverb', '04-come-here', '🐢', 'الصفة والحال', 'Adjectives vs adverbs', 'quick → quickly',
    'الصفة تصف الاسم (a quick girl)، والحال يصف الفعل وغالباً ينتهي بـ ly (come quickly).', 'An adjective describes a noun (a quiet room); an adverb describes a verb and often ends in -ly (come quietly).',
    'Come here quickly, please.', [
    tm('في المجلس، الأم تناديكِ وتبيكِ تجين بسرعة. «بسرعة» تصف الفعل come، فنحتاج حال بـ ly.', 'In the living room Mum calls you and wants you to come fast. “Fast” describes the verb come, so we need an -ly adverb.', 'Come here quickly, please.', 2, 'quick', ['quickly', 'quick', 'quicker'], 'لوصف الفعل نضيف ly: quickly.', 'To describe a verb add -ly: quickly.', 'تعالي هنا بسرعة، من فضلكِ.', ['Come here quickly', 'تعالي بسرعة']),
    lb('أخوكِ نايم، فالأم تطلب منكِ تمشين بهدوء. اختاري الحال الذي يصف المشي.', 'Your brother is asleep, so Mum asks you to walk quietly. Choose the adverb that describes walking.', 'Please walk', '. Your brother is sleeping.', ['quietly', 'quiet', 'quietness'], 'quietly', 'يصف الفعل walk، فنقول quietly.', 'It describes the verb walk, so quietly.', 'امشي بهدوء من فضلكِ، أخوكِ نائم.', ['walk quietly', 'امشي بهدوء']),
    lb('تشوفين المجلس مرتّب وساكت، وتقولين إن الغرفة هادئة. هنا الكلمة تصف الاسم room.', 'You see the living room is tidy and silent and say it is a quiet room. Here the word describes the noun room.', 'It is a', 'room.', ['quiet', 'quietly', 'quieter'], 'quiet', 'قبل الاسم نستخدم الصفة: a quiet room.', 'Before a noun use the adjective: a quiet room.', 'إنها غرفة هادئة.', ['a quiet room', 'غرفة هادئة']),
  ]),
  lesson('g25-some-any', '40-be-patient', '🍽️', 'some و any', 'Some / any', 'some · any',
    'some في الجملة المثبتة والعرض، و any في النفي والسؤال العادي.', 'some in positive sentences and offers; any in negatives and most questions.',
    'Can I have some bread?', [
    lb('أنتِ جائعة قبل العشاء، فتطلبين من أمكِ شوية خبز. الطلب يكون بـ some.', 'You are hungry before dinner, so you ask Mum for a little bread. Requests use some.', 'Can I have', 'bread, please?', ['some', 'any', 'a'], 'some', 'في الطلب والعرض نستخدم some.', 'In requests and offers use some.', 'هل يمكنني أخذ بعض الخبز، من فضلكِ؟', ['some bread', 'بعض الخبز']),
    tm('تفتحين الثلاجة وما تلاقين حليب نهائياً. الجملة منفية، فنستخدم any.', 'You open the fridge and find no milk at all. The sentence is negative, so we use any.', "There isn't any milk.", 2, 'some', ['any', 'some', 'many'], 'مع النفي نقول any: isn’t any.', 'In negatives say any: isn’t any.', 'لا يوجد أي حليب.', ["isn't any milk", 'لا يوجد أي حليب']),
    lb('الأم تسأل إذا باقي أي عصير للعشاء. السؤال العادي يكون بـ any.', 'Mum asks whether there is any juice left for dinner. A normal question uses any.', 'Is there', 'juice left?', ['any', 'some', 'much of'], 'any', 'في السؤال نستخدم any.', 'In questions use any.', 'هل بقي أي عصير؟', ['any juice', 'أي عصير']),
  ]),
];
