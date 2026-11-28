/** 🎭 مواقف من الحياة — real-life role-plays for «مجلس سارة». Sara plays the other person; the student answers by voice or text. */
export type MajlisLevel = 'A1' | 'A2' | 'B1';
export const MAJLIS_LEVELS: MajlisLevel[] = ['A1', 'A2', 'B1'];
export interface Phrase { en: string; ar: string }
export interface RolePlayLevel { opening: string; goalAr: string; goalEn: string; phrases: Phrase[] }
export interface RolePlay {
  id: string; emoji: string; titleAr: string; titleEn: string;
  /** Who Sara plays and what happens — sent to the existing conversation route as the scenario. */
  saraRole: string; studentRole: string;
  levels: Record<MajlisLevel, RolePlayLevel>;
}

export const ROLEPLAYS: RolePlay[] = [
  { id: 'restaurant', emoji: '🍽️', titleAr: 'في المطعم', titleEn: 'At a restaurant', saraRole: 'a friendly waiter at a family restaurant', studentRole: 'a customer ordering a meal and a drink, then asking for the bill',
    levels: {
      A1: { opening: 'Hello! Welcome. What would you like to eat?', goalAr: 'اطلب أكل وموية', goalEn: 'Order food and water', phrases: [{ en: 'I would like a burger, please.', ar: 'أبغى برجر لو سمحت.' }, { en: 'Water, please.', ar: 'موية لو سمحت.' }, { en: 'Thank you!', ar: 'شكرًا!' }] },
      A2: { opening: 'Good evening! Here is the menu. Are you ready to order?', goalAr: 'اطلب وجبة واسأل عن السعر', goalEn: 'Order a meal and ask the price', phrases: [{ en: 'Can I have the chicken with rice?', ar: 'ممكن الدجاج مع الرز؟' }, { en: 'How much is it?', ar: 'بكم هو؟' }, { en: 'Can I have the bill, please?', ar: 'ممكن الفاتورة لو سمحت؟' }] },
      B1: { opening: 'Good evening, and welcome! Today’s special is grilled fish with lemon sauce. What can I get for you?', goalAr: 'اسأل عن طبق، قل وش ما تحب، واطلب الحساب', goalEn: 'Ask about a dish, say what you don’t like, ask for the bill', phrases: [{ en: 'What does the special come with?', ar: 'وش يجي مع الطبق الخاص؟' }, { en: 'Could I have it without onions?', ar: 'ممكن بدون بصل؟' }, { en: 'Could we have the bill, please?', ar: 'ممكن الحساب لو سمحت؟' }] },
    } },
  { id: 'cafe', emoji: '☕', titleAr: 'في الكوفي', titleEn: 'At a café', saraRole: 'a cheerful barista at a café', studentRole: 'a customer ordering a drink and a snack',
    levels: {
      A1: { opening: 'Hi! What drink do you want?', goalAr: 'اطلب مشروب', goalEn: 'Order a drink', phrases: [{ en: 'A hot chocolate, please.', ar: 'هوت شوكلت لو سمحت.' }, { en: 'Small, please.', ar: 'صغير لو سمحت.' }, { en: 'Here you are.', ar: 'تفضل.' }] },
      A2: { opening: 'Hi there! What can I get you today?', goalAr: 'اطلب مشروب وحجمه وشي تاكله', goalEn: 'Order a drink, its size and a snack', phrases: [{ en: 'Can I get a large iced tea?', ar: 'ممكن آيس تي كبير؟' }, { en: 'Do you have any cookies?', ar: 'عندكم كوكيز؟' }, { en: 'To take away, please.', ar: 'سفري لو سمحت.' }] },
      B1: { opening: 'Hello! We have a new strawberry smoothie today. Would you like to try it, or something else?', goalAr: 'اسأل عن مشروب جديد، واطلب بطريقتك', goalEn: 'Ask about a new drink and order it your way', phrases: [{ en: 'Is it very sweet?', ar: 'هل هو حالي مرة؟' }, { en: 'Could you make it with less sugar?', ar: 'ممكن تخليه سكر أقل؟' }, { en: 'I’ll have it here, thanks.', ar: 'بشربه هنا، شكرًا.' }] },
    } },
  { id: 'airport', emoji: '✈️', titleAr: 'في المطار', titleEn: 'At the airport', saraRole: 'an airline check-in officer', studentRole: 'a traveller checking in for a flight',
    levels: {
      A1: { opening: 'Hello! Your passport, please.', goalAr: 'أعط الجواز وقل وين رايح', goalEn: 'Give your passport and say where you are going', phrases: [{ en: 'Here is my passport.', ar: 'هذا جوازي.' }, { en: 'I am going to London.', ar: 'أنا رايح لندن.' }, { en: 'One bag.', ar: 'شنطة وحدة.' }] },
      A2: { opening: 'Good morning! Where are you flying to today?', goalAr: 'قل وجهتك، عدد الشنط، واطلب مقعد', goalEn: 'Say where you fly, how many bags, ask for a seat', phrases: [{ en: 'I’m flying to Dubai.', ar: 'أنا مسافر دبي.' }, { en: 'I have two bags.', ar: 'عندي شنطتين.' }, { en: 'Can I have a window seat?', ar: 'ممكن مقعد جنب الشباك؟' }] },
      B1: { opening: 'Good afternoon. I’m afraid your flight is delayed by two hours. How can I help you?', goalAr: 'اسأل عن التأخير ووش تقدر تسوي', goalEn: 'Ask about the delay and what you can do', phrases: [{ en: 'Why is the flight delayed?', ar: 'ليش الرحلة متأخرة؟' }, { en: 'Is there a later connection I can catch?', ar: 'فيه رحلة ربط بعدها ألحقها؟' }, { en: 'Where can I wait?', ar: 'وين أقدر أنتظر؟' }] },
    } },
  { id: 'market', emoji: '🛒', titleAr: 'في السوق', titleEn: 'At the market', saraRole: 'a friendly fruit and vegetable seller', studentRole: 'a shopper buying fruit and vegetables',
    levels: {
      A1: { opening: 'Hello! What do you want to buy?', goalAr: 'اشتر فواكه', goalEn: 'Buy some fruit', phrases: [{ en: 'I want apples.', ar: 'أبغى تفاح.' }, { en: 'Two bananas, please.', ar: 'موزتين لو سمحت.' }, { en: 'How much?', ar: 'بكم؟' }] },
      A2: { opening: 'Good morning! The tomatoes are very fresh today. What do you need?', goalAr: 'اشتر خضار وقل الكمية', goalEn: 'Buy vegetables and say how much', phrases: [{ en: 'I need one kilo of tomatoes.', ar: 'أحتاج كيلو طماطم.' }, { en: 'Are the oranges sweet?', ar: 'البرتقال حالي؟' }, { en: 'That’s all, thank you.', ar: 'بس كذا، شكرًا.' }] },
      B1: { opening: 'Welcome! Everything is fresh from the farm this morning. Are you shopping for something special?', goalAr: 'قل وش تطبخ واطلب نصيحة وخصم', goalEn: 'Say what you’re cooking, ask for advice and a discount', phrases: [{ en: 'I’m making a salad for my family.', ar: 'بسوي سلطة لأهلي.' }, { en: 'Which ones would you recommend?', ar: 'وش تنصحني فيه؟' }, { en: 'Can you give me a better price?', ar: 'تقدر تعطيني سعر أحسن؟' }] },
    } },
  { id: 'doctor', emoji: '🩺', titleAr: 'عند الدكتور', titleEn: 'At the doctor', saraRole: 'a kind doctor in a clinic', studentRole: 'a patient who feels ill',
    levels: {
      A1: { opening: 'Hello. What is wrong?', goalAr: 'قل وش يوجعك', goalEn: 'Say what hurts', phrases: [{ en: 'My head hurts.', ar: 'راسي يوجعني.' }, { en: 'I am tired.', ar: 'أنا تعبان.' }, { en: 'I have a cold.', ar: 'عندي زكام.' }] },
      A2: { opening: 'Good morning. Please sit down. How are you feeling?', goalAr: 'اوصف تعبك ومن متى', goalEn: 'Describe how you feel and since when', phrases: [{ en: 'I have a sore throat.', ar: 'حلقي يوجعني.' }, { en: 'It started two days ago.', ar: 'بدأ قبل يومين.' }, { en: 'Should I take medicine?', ar: 'لازم آخذ دوا؟' }] },
      B1: { opening: 'Hello, come in. I see you’ve had a cough for a week. Can you tell me more about it?', goalAr: 'اشرح الأعراض واسأل عن العلاج', goalEn: 'Explain your symptoms and ask about treatment', phrases: [{ en: 'It gets worse at night.', ar: 'يزيد بالليل.' }, { en: 'I’ve also had a slight fever.', ar: 'وجاتني حرارة خفيفة بعد.' }, { en: 'How often should I take it?', ar: 'كم مرة آخذه؟' }] },
    } },
  { id: 'pharmacy', emoji: '💊', titleAr: 'في الصيدلية', titleEn: 'At the pharmacy', saraRole: 'a helpful pharmacist', studentRole: 'a customer who needs medicine',
    levels: {
      A1: { opening: 'Hello! Can I help you?', goalAr: 'اطلب دوا', goalEn: 'Ask for medicine', phrases: [{ en: 'I need medicine.', ar: 'أحتاج دوا.' }, { en: 'For my stomach.', ar: 'لبطني.' }, { en: 'Thank you very much.', ar: 'شكرًا جزيلًا.' }] },
      A2: { opening: 'Good afternoon! What do you need today?', goalAr: 'اشرح المشكلة واسأل كيف تستخدمه', goalEn: 'Explain the problem and ask how to use it', phrases: [{ en: 'Do you have something for a headache?', ar: 'عندك شي للصداع؟' }, { en: 'How many times a day?', ar: 'كم مرة باليوم؟' }, { en: 'Is it OK for children?', ar: 'مناسب للأطفال؟' }] },
      B1: { opening: 'Hi there. You have a prescription from your doctor? Let me have a look. Do you have any allergies?', goalAr: 'جاوب عن الحساسية واسأل عن الأعراض الجانبية', goalEn: 'Answer about allergies and ask about side effects', phrases: [{ en: 'I’m allergic to penicillin.', ar: 'عندي حساسية من البنسلين.' }, { en: 'Does it have any side effects?', ar: 'له أعراض جانبية؟' }, { en: 'Should I take it before or after meals?', ar: 'آخذه قبل الأكل ولا بعده؟' }] },
    } },
  { id: 'school', emoji: '🏫', titleAr: 'أول يوم بالمدرسة', titleEn: 'First day at school', saraRole: 'a friendly new classmate on the first day of school', studentRole: 'a new student meeting a classmate',
    levels: {
      A1: { opening: 'Hi! I am Sara. What is your name?', goalAr: 'عرّف بنفسك', goalEn: 'Introduce yourself', phrases: [{ en: 'My name is Omar.', ar: 'اسمي عمر.' }, { en: 'I am ten years old.', ar: 'عمري عشر سنين.' }, { en: 'Nice to meet you!', ar: 'تشرفت فيك!' }] },
      A2: { opening: 'Hi! Are you new here? Which class are you in?', goalAr: 'قل فصلك ومادتك المفضلة', goalEn: 'Say your class and favourite subject', phrases: [{ en: 'I’m in class five.', ar: 'أنا في خامس.' }, { en: 'My favourite subject is science.', ar: 'مادتي المفضلة العلوم.' }, { en: 'Where is the library?', ar: 'وين المكتبة؟' }] },
      B1: { opening: 'Hey, you must be the new student! How do you like the school so far?', goalAr: 'قل انطباعك واسأل عن الأنشطة', goalEn: 'Give your impression and ask about activities', phrases: [{ en: 'It’s bigger than my old school.', ar: 'أكبر من مدرستي القديمة.' }, { en: 'Are there any clubs I can join?', ar: 'فيه أندية أقدر أشترك فيها؟' }, { en: 'Could you show me around?', ar: 'تقدر توريني المكان؟' }] },
    } },
  { id: 'hotel', emoji: '🏨', titleAr: 'في الفندق', titleEn: 'At a hotel', saraRole: 'a hotel receptionist', studentRole: 'a guest checking in',
    levels: {
      A1: { opening: 'Welcome! Do you have a room?', goalAr: 'قل إن عندك حجز', goalEn: 'Say you have a booking', phrases: [{ en: 'Yes, I have a room.', ar: 'إيه، عندي غرفة.' }, { en: 'My name is Ali Hassan.', ar: 'اسمي علي حسن.' }, { en: 'Two nights.', ar: 'ليلتين.' }] },
      A2: { opening: 'Good evening, welcome to the hotel! Do you have a reservation?', goalAr: 'سجّل دخولك واسأل عن الفطور', goalEn: 'Check in and ask about breakfast', phrases: [{ en: 'I have a reservation for three nights.', ar: 'عندي حجز ثلاث ليالي.' }, { en: 'What time is breakfast?', ar: 'متى الفطور؟' }, { en: 'Is there Wi‑Fi in the room?', ar: 'فيه واي فاي بالغرفة؟' }] },
      B1: { opening: 'Good evening. I’m very sorry, but the room you booked isn’t ready yet. How would you like us to help?', goalAr: 'تعامل مع المشكلة بأدب واطلب حل', goalEn: 'Handle the problem politely and ask for a solution', phrases: [{ en: 'How long will it take?', ar: 'كم بياخذ وقت؟' }, { en: 'Could I leave my bags here meanwhile?', ar: 'أقدر أخلي شنطي هنا لين ذاك الوقت؟' }, { en: 'Would it be possible to upgrade the room?', ar: 'ممكن ترقون الغرفة؟' }] },
    } },
  { id: 'directions', emoji: '🗺️', titleAr: 'تسأل عن مكان', titleEn: 'Asking for directions', saraRole: 'a helpful person in the street', studentRole: 'someone who is lost and asks the way',
    levels: {
      A1: { opening: 'Hello! Are you lost?', goalAr: 'اسأل وين المكان', goalEn: 'Ask where a place is', phrases: [{ en: 'Where is the park?', ar: 'وين الحديقة؟' }, { en: 'Is it near?', ar: 'قريبة؟' }, { en: 'Left or right?', ar: 'يسار ولا يمين؟' }] },
      A2: { opening: 'Hi! You look lost. Where do you want to go?', goalAr: 'اسأل عن الطريق وكم يبعد', goalEn: 'Ask the way and how far it is', phrases: [{ en: 'How do I get to the museum?', ar: 'كيف أروح للمتحف؟' }, { en: 'Is it far from here?', ar: 'بعيد من هنا؟' }, { en: 'Can I walk there?', ar: 'أقدر أروح مشي؟' }] },
      B1: { opening: 'Excuse me, you seem to be looking for something. Can I help you find your way?', goalAr: 'اسأل وتأكد إنك فهمت الطريق', goalEn: 'Ask the way and check you understood', phrases: [{ en: 'I’m trying to find the central station.', ar: 'أدور المحطة الرئيسية.' }, { en: 'So I turn left after the bridge?', ar: 'يعني ألف يسار بعد الجسر؟' }, { en: 'Is there a bus that goes there?', ar: 'فيه باص يروح هناك؟' }] },
    } },
  { id: 'clothes', emoji: '👕', titleAr: 'محل الملابس', titleEn: 'At a clothes shop', saraRole: 'a shop assistant in a clothes shop', studentRole: 'a customer looking for clothes',
    levels: {
      A1: { opening: 'Hi! What are you looking for?', goalAr: 'قل وش تبغى ولونه', goalEn: 'Say what you want and its colour', phrases: [{ en: 'I want a T-shirt.', ar: 'أبغى تيشيرت.' }, { en: 'A blue one, please.', ar: 'أزرق لو سمحت.' }, { en: 'It is nice!', ar: 'حلو!' }] },
      A2: { opening: 'Hello! Can I help you find something?', goalAr: 'اسأل عن مقاس وجرّب', goalEn: 'Ask for a size and try it on', phrases: [{ en: 'Do you have this in medium?', ar: 'عندكم هذا مقاس وسط؟' }, { en: 'Can I try it on?', ar: 'أقدر أجربه؟' }, { en: 'It’s too small.', ar: 'صغير مرة.' }] },
      B1: { opening: 'Hi! Those jackets are thirty percent off today. Are you looking for anything in particular?', goalAr: 'قارن بين خيارين واسأل عن الإرجاع', goalEn: 'Compare two options and ask about returns', phrases: [{ en: 'Which one is warmer?', ar: 'أيهم أدفى؟' }, { en: 'Can I return it if it doesn’t fit?', ar: 'أقدر أرجعه إذا ما ضبط؟' }, { en: 'I’ll think about it, thanks.', ar: 'بفكر فيها، شكرًا.' }] },
    } },
  { id: 'taxi', emoji: '🚕', titleAr: 'في التاكسي', titleEn: 'In a taxi', saraRole: 'a polite taxi driver', studentRole: 'a passenger going somewhere',
    levels: {
      A1: { opening: 'Hello! Where to?', goalAr: 'قل وين تبغى تروح', goalEn: 'Say where you want to go', phrases: [{ en: 'To the mall, please.', ar: 'للمول لو سمحت.' }, { en: 'Stop here, please.', ar: 'وقف هنا لو سمحت.' }, { en: 'How much is it?', ar: 'بكم؟' }] },
      A2: { opening: 'Good morning! Where would you like to go?', goalAr: 'قل العنوان واسأل كم يطول المشوار', goalEn: 'Give the address and ask how long it takes', phrases: [{ en: 'Please take me to King Fahd Street.', ar: 'وديني شارع الملك فهد لو سمحت.' }, { en: 'How long will it take?', ar: 'كم ياخذ وقت؟' }, { en: 'Can you drive a bit slower?', ar: 'ممكن تمشي أبطأ شوي؟' }] },
      B1: { opening: 'Hello! There’s heavy traffic on the main road right now. Do you want me to take a different way?', goalAr: 'قرر الطريق وقل إنك مستعجل', goalEn: 'Decide on the route and say you are in a hurry', phrases: [{ en: 'Yes, whichever way is faster.', ar: 'إيه، أي طريق أسرع.' }, { en: 'I have an appointment at ten.', ar: 'عندي موعد الساعة عشر.' }, { en: 'Could you drop me at the entrance?', ar: 'ممكن تنزلني عند المدخل؟' }] },
    } },
  { id: 'party', emoji: '🎂', titleAr: 'عزيمة عند صديقك', titleEn: 'At a friend’s party', saraRole: 'the mother of a friend who invited the student to a birthday party', studentRole: 'a polite guest at a birthday party',
    levels: {
      A1: { opening: 'Hello! Welcome to the party! How are you?', goalAr: 'سلّم وهنّي صاحبك', goalEn: 'Say hello and congratulate your friend', phrases: [{ en: 'I am fine, thank you.', ar: 'أنا بخير، شكرًا.' }, { en: 'Happy birthday!', ar: 'عيد ميلاد سعيد!' }, { en: 'This is for you.', ar: 'هذي لك.' }] },
      A2: { opening: 'Oh, hello! Come in, come in. Would you like some juice or cake?', goalAr: 'رد على الضيافة بأدب', goalEn: 'Reply politely to the offer', phrases: [{ en: 'Yes, please. I’d love some cake.', ar: 'إيه لو سمحتي، أحب كيك.' }, { en: 'No, thank you. I’m full.', ar: 'لا شكرًا، شبعان.' }, { en: 'Your house is beautiful.', ar: 'بيتكم حلو.' }] },
      B1: { opening: 'You made it! Thank you for coming. Did you find the house easily?', goalAr: 'سولف بأدب واشكرهم وأنت طالع', goalEn: 'Make small talk and thank them when leaving', phrases: [{ en: 'Yes, my dad dropped me off.', ar: 'إيه، أبوي وصلني.' }, { en: 'Thank you so much for inviting me.', ar: 'شكرًا مرة على العزيمة.' }, { en: 'I had a wonderful time.', ar: 'استانست مرة.' }] },
    } },
];

/** The scenario text for the existing conversation route (/api/sara/call-turn). */
export function rolePlayScenario(rp: RolePlay, level: MajlisLevel): string {
  const lv = rp.levels[level];
  return `Real-life role-play "${rp.titleEn}". You play ${rp.saraRole}; the student is ${rp.studentRole}. Stay in this role and this place the whole time. Student goal: ${lv.goalEn}. Keep every reply to ONE short sentence plus one question, at CEFR ${level}${level === 'A1' ? ' (very simple words, present tense only)' : ''}. If the student makes a mistake, kindly repeat the correct form inside your reply, then continue the scene.`;
}
