// Common requests a shop of each kind turns away, with the words customers use for them in English, Arabic,
// Franco-Arabic (Arabic in Latin letters, as typed in Egypt), French and Spanish. Hand-written, no AI.
// A new shop can start with these as items, so words in other scripts group from the first day, with or
// without AI grouping. Generic names only: no brand names. No prices: the owner sets those.

export type StarterKind = "cafe" | "pharmacy" | "grocery" | "bakery";

export type StarterItem = {
  /** English name, the item's name_en. */
  en: string;
  /** Arabic name, the item's name_ar. */
  ar: string;
  /** Other ways customers ask for it; saved as the item's known_words. */
  words: readonly string[];
};

const OAT_MILK: StarterItem = {
  en: "Oat milk",
  ar: "حليب الشوفان",
  words: ["oat milk", "oatmilk", "حليب شوفان", "لبن شوفان", "halib shofan", "laban shofan", "lait d'avoine", "leche de avena"],
};

const ALMOND_MILK: StarterItem = {
  en: "Almond milk",
  ar: "حليب اللوز",
  words: ["almond milk", "حليب لوز", "لبن لوز", "laban loz", "halib loz", "lait d'amande", "leche de almendra"],
};

const LACTOSE_FREE_MILK: StarterItem = {
  en: "Lactose-free milk",
  ar: "حليب خالي من اللاكتوز",
  words: ["lactose free milk", "lactose free", "حليب بدون لاكتوز", "لبن من غير لاكتوز", "laban men gher lactose", "lait sans lactose", "leche sin lactosa"],
};

const COCONUT_WATER: StarterItem = {
  en: "Coconut water",
  ar: "ماء جوز الهند",
  words: ["coconut water", "مية جوز هند", "مياه جوز الهند", "maya goz hend", "eau de coco", "agua de coco"],
};

const GLUTEN_FREE_CAKE: StarterItem = {
  en: "Gluten-free cake",
  ar: "كيك خالي من الجلوتين",
  words: ["gluten free cake", "كيك بدون جلوتين", "كيكة من غير جلوتين", "keka gluten free", "gâteau sans gluten", "pastel sin gluten", "celiac cake"],
};

const GLUTEN_FREE_BREAD: StarterItem = {
  en: "Gluten-free bread",
  ar: "خبز خالي من الجلوتين",
  words: ["gluten free bread", "عيش بدون جلوتين", "خبز بدون جلوتين", "3eish gluten free", "pain sans gluten", "pan sin gluten"],
};

const ALMOND_CROISSANT: StarterItem = {
  en: "Almond croissant",
  ar: "كرواسون باللوز",
  words: ["almond croissant", "كرواسون لوز", "كرواسان باللوز", "krwason loz", "croissant amande", "croissant aux amandes", "croissant de almendra"],
};

const PHONE_CHARGER: StarterItem = {
  en: "Phone charger",
  ar: "شاحن موبايل",
  words: ["charger", "phone charger", "charging cable", "شاحن", "وصلة شاحن", "sha7en", "chargeur", "cargador"],
};

const CAFE: readonly StarterItem[] = [
  OAT_MILK,
  ALMOND_MILK,
  {
    en: "Soy milk",
    ar: "حليب الصويا",
    words: ["soy milk", "soya milk", "حليب صويا", "لبن صويا", "laban soya", "lait de soja", "leche de soja"],
  },
  LACTOSE_FREE_MILK,
  {
    en: "Decaf coffee",
    ar: "قهوة منزوعة الكافيين",
    words: ["decaf", "decaf coffee", "ديكاف", "قهوة بدون كافيين", "ahwa men gher caffeine", "café décaféiné", "déca", "descafeinado"],
  },
  {
    en: "Cold brew",
    ar: "كولد برو",
    words: ["cold brew", "coldbrew", "كولد برو", "قهوة مخمرة على البارد", "cold brew coffee", "café infusé à froid", "café de infusión en frío"],
  },
  {
    en: "Iced latte",
    ar: "لاتيه مثلج",
    words: ["iced latte", "ice latte", "لاتيه ساقع", "ايس لاتيه", "latte sa2e3", "latte glacé", "latte helado"],
  },
  {
    en: "Matcha latte",
    ar: "ماتشا لاتيه",
    words: ["matcha", "matcha latte", "ماتشا", "ماتشا لاتيه", "matsha", "thé matcha", "té matcha"],
  },
  {
    en: "Chai latte",
    ar: "شاي لاتيه",
    words: ["chai", "chai latte", "تشاي لاتيه", "شاي بالحليب والتوابل", "shai latte", "latte au chaï", "té chai"],
  },
  {
    en: "Turkish coffee",
    ar: "قهوة تركي",
    words: ["turkish coffee", "قهوة تركي", "قهوة تركية", "ahwa torky", "café turc", "café turco"],
  },
  {
    en: "Flat white",
    ar: "فلات وايت",
    words: ["flat white", "flatwhite", "فلات وايت", "flat white coffee", "flat wait", "café flat white"],
  },
  {
    en: "Hot chocolate",
    ar: "شوكولاتة ساخنة",
    words: ["hot chocolate", "hot choco", "شوكولاتة ساخنة", "هوت شوكليت", "hot chocolata", "chocolat chaud", "chocolate caliente"],
  },
  {
    en: "Fresh orange juice",
    ar: "عصير برتقال فريش",
    words: ["orange juice", "fresh orange", "عصير برتقال", "برتقال فريش", "3asir borto2an", "jus d'orange", "zumo de naranja", "jugo de naranja"],
  },
  {
    en: "Lemon mint juice",
    ar: "ليمون بالنعناع",
    words: ["lemon mint", "mint lemonade", "ليمون نعناع", "لمون بالنعناع", "lamoun bel ne3na3", "citronnade à la menthe", "limonada con menta"],
  },
  {
    en: "Iced tea",
    ar: "شاي مثلج",
    words: ["iced tea", "ice tea", "شاي ساقع", "ايس تي", "shai sa2e3", "thé glacé", "té helado"],
  },
  {
    en: "Herbal tea",
    ar: "شاي أعشاب",
    words: ["herbal tea", "herb tea", "شاي اعشاب", "اعشاب", "a3shab", "tisane", "infusion", "infusión"],
  },
  {
    en: "Green tea",
    ar: "شاي أخضر",
    words: ["green tea", "شاي اخضر", "shai akhdar", "thé vert", "té verde"],
  },
  COCONUT_WATER,
  {
    en: "Sugar-free syrup",
    ar: "سيروب بدون سكر",
    words: ["sugar free syrup", "diet syrup", "سيروب دايت", "سيروب من غير سكر", "syrup diet", "sirop sans sucre", "sirope sin azúcar"],
  },
  GLUTEN_FREE_CAKE,
  {
    en: "Vegan snack",
    ar: "سناك نباتي",
    words: ["vegan", "vegan snack", "vegan option", "نباتي", "اكل نباتي", "nabaty", "végétalien", "vegano"],
  },
  ALMOND_CROISSANT,
  {
    en: "Avocado toast",
    ar: "توست أفوكادو",
    words: ["avocado toast", "avocado", "توست افوكادو", "افوكادو", "toast avocado", "toast à l'avocat", "tostada de aguacate"],
  },
  {
    en: "Sparkling water",
    ar: "مياه فوارة",
    words: ["sparkling water", "soda water", "مية فوار", "مياه فوارة", "maya fawara", "eau gazeuse", "agua con gas"],
  },
  PHONE_CHARGER,
];

const PHARMACY: readonly StarterItem[] = [
  {
    en: "Paracetamol",
    ar: "باراسيتامول",
    words: ["paracetamol", "acetaminophen", "paracetamol 500", "باراسيتامول", "براسيتامول", "barasetamol", "paracétamol"],
  },
  {
    en: "Children's paracetamol syrup",
    ar: "شراب باراسيتامول للأطفال",
    words: ["kids paracetamol", "paracetamol syrup", "children's paracetamol", "خافض حرارة اطفال", "شراب حرارة للاطفال", "dawa sokhoneya lel atfal", "sirop paracétamol enfant", "jarabe de paracetamol"],
  },
  {
    en: "Ibuprofen",
    ar: "إيبوبروفين",
    words: ["ibuprofen", "ibuprofin", "ايبوبروفين", "مسكن ايبوبروفين", "ibuprofène", "ibuprofeno"],
  },
  {
    en: "Antacid",
    ar: "مضاد للحموضة",
    words: ["antacid", "heartburn tablets", "دوا حموضة", "حموضة", "dawa 7omoda", "antiacide", "antiácido"],
  },
  {
    en: "Oral rehydration salts",
    ar: "محلول معالجة الجفاف",
    words: ["ors", "rehydration salts", "oral rehydration", "محلول جفاف", "ma7lool gafaf", "sels de réhydratation", "suero oral", "sales de rehidratación"],
  },
  {
    en: "Cough syrup",
    ar: "شراب كحة",
    words: ["cough syrup", "cough medicine", "شراب كحة", "دوا كحة", "dawa ko7a", "sirop pour la toux", "jarabe para la tos"],
  },
  {
    en: "Throat lozenges",
    ar: "أقراص استحلاب للحلق",
    words: ["throat lozenges", "lozenges", "throat sweets", "اقراص استحلاب", "اقراص للزور", "a2ras zor", "pastilles pour la gorge", "pastillas para la garganta"],
  },
  {
    en: "Antihistamine",
    ar: "مضاد للحساسية",
    words: ["antihistamine", "allergy tablets", "cetirizine", "loratadine", "دوا حساسية", "dawa 7asasya", "antihistaminique", "antihistamínico"],
  },
  {
    en: "Saline nasal spray",
    ar: "بخاخ أنف ملحي",
    words: ["nasal spray", "saline spray", "بخاخ انف", "بخاخ مناخير", "bakhakh manakher", "spray nasal", "pulverizador nasal"],
  },
  {
    en: "Eye drops",
    ar: "قطرة عين",
    words: ["eye drops", "eyedrops", "قطرة عين", "قطرة للعين", "2atret 3een", "collyre", "gouttes pour les yeux", "gotas para los ojos"],
  },
  {
    en: "Sunscreen",
    ar: "واقي شمس",
    words: ["sunscreen", "sun cream", "sunblock", "spf 50", "واقي شمس", "صن بلوك", "wa2y shams", "crème solaire", "protector solar"],
  },
  {
    en: "Mosquito repellent",
    ar: "طارد للناموس",
    words: ["mosquito repellent", "insect repellent", "طارد ناموس", "طارد حشرات", "tared namoos", "anti moustique", "repelente de mosquitos"],
  },
  {
    en: "Adhesive bandages",
    ar: "لاصق جروح",
    words: ["plasters", "plaster", "adhesive bandages", "لزق جروح", "بلاستر", "laz2 gro7", "pansements", "apósitos"],
  },
  {
    en: "Antiseptic",
    ar: "مطهر للجروح",
    words: ["antiseptic", "iodine", "povidone iodine", "مطهر", "صبغة يود", "mota7er", "antiseptique", "antiséptico"],
  },
  {
    en: "Hand sanitiser",
    ar: "معقم أيدي",
    words: ["hand sanitiser", "hand sanitizer", "sanitizer", "معقم", "جل معقم", "mo3a2em", "gel hydroalcoolique", "gel desinfectante"],
  },
  {
    en: "Face masks",
    ar: "كمامات",
    words: ["face mask", "face masks", "masks", "كمامة", "كمامات", "kamama", "masque", "mascarilla"],
  },
  {
    en: "Vitamin C",
    ar: "فيتامين سي",
    words: ["vitamin c", "vit c", "فيتامين سي", "فيتامين ج", "vitamin si", "vitamine c", "vitamina c"],
  },
  {
    en: "Vitamin D",
    ar: "فيتامين د",
    words: ["vitamin d", "vitamin d3", "vit d", "فيتامين د", "فيتامين دال", "vitamine d", "vitamina d"],
  },
  {
    en: "Pregnancy test",
    ar: "اختبار حمل",
    words: ["pregnancy test", "اختبار حمل", "تست حمل", "test 7aml", "test de grossesse", "prueba de embarazo"],
  },
  {
    en: "Baby diapers",
    ar: "حفاضات أطفال",
    words: ["diapers", "nappies", "baby diapers", "حفاضات", "حفاضات اطفال", "7afadat", "couches", "pañales"],
  },
  {
    en: "Baby formula",
    ar: "حليب أطفال",
    words: ["baby formula", "infant formula", "baby milk", "حليب اطفال", "لبن اطفال", "laban atfal", "lait infantile", "leche de fórmula"],
  },
  {
    en: "Digital thermometer",
    ar: "ترمومتر ديجيتال",
    words: ["thermometer", "digital thermometer", "ترمومتر", "ميزان حرارة", "termometr", "thermomètre", "termómetro"],
  },
  {
    en: "Muscle pain gel",
    ar: "جل لآلام العضلات",
    words: ["muscle pain gel", "pain relief gel", "muscle rub", "جل للعضلات", "مرهم للعضلات", "gel 3adalat", "gel anti douleur", "gel para el dolor muscular"],
  },
  {
    en: "Lip balm",
    ar: "مرطب شفايف",
    words: ["lip balm", "lip care", "مرطب شفايف", "مرطب شفاه", "moratteb shafayef", "baume à lèvres", "bálsamo labial"],
  },
  {
    en: "Blood pressure monitor",
    ar: "جهاز قياس الضغط",
    words: ["blood pressure monitor", "bp machine", "جهاز ضغط", "جهاز قياس ضغط", "gehaz da8t", "tensiomètre", "tensiómetro"],
  },
  {
    en: "Glucose test strips",
    ar: "شرائط قياس السكر",
    words: ["glucose strips", "test strips", "sugar strips", "شرايط سكر", "شرائط السكر", "sharayet sokkar", "bandelettes glycémie", "tiras de glucosa"],
  },
];

const GROCERY: readonly StarterItem[] = [
  OAT_MILK,
  ALMOND_MILK,
  LACTOSE_FREE_MILK,
  GLUTEN_FREE_BREAD,
  {
    en: "Gluten-free pasta",
    ar: "مكرونة خالية من الجلوتين",
    words: ["gluten free pasta", "مكرونة بدون جلوتين", "makarona gluten free", "pâtes sans gluten", "pasta sin gluten"],
  },
  {
    en: "Peanut butter",
    ar: "زبدة الفول السوداني",
    words: ["peanut butter", "زبدة فول سوداني", "زبدة فول", "zebdet fool sodany", "beurre de cacahuète", "crema de cacahuete", "mantequilla de maní"],
  },
  {
    en: "Chocolate hazelnut spread",
    ar: "شوكولاتة بالبندق للدهن",
    words: ["chocolate spread", "hazelnut spread", "شوكولاتة بالبندق", "شوكولاتة دهن", "chocolata bel bondo2", "pâte à tartiner", "crema de cacao"],
  },
  {
    en: "Tahini",
    ar: "طحينة",
    words: ["tahini", "tahina", "طحينة", "طحينه", "ta7ina", "crème de sésame", "tahín"],
  },
  {
    en: "Brown rice",
    ar: "أرز بني",
    words: ["brown rice", "رز بني", "ارز بني", "roz bonny", "riz complet", "arroz integral"],
  },
  {
    en: "Quinoa",
    ar: "كينوا",
    words: ["quinoa", "keenwa", "kinwa", "كينوا", "كينوا بيضاء", "quinua"],
  },
  {
    en: "Rolled oats",
    ar: "شوفان",
    words: ["oats", "oatmeal", "rolled oats", "شوفان", "shofan", "flocons d'avoine", "copos de avena"],
  },
  {
    en: "Whole-wheat flour",
    ar: "دقيق قمح كامل",
    words: ["whole wheat flour", "wholemeal flour", "دقيق اسمر", "دقيق قمح كامل", "de2i2 asmar", "farine complète", "harina integral"],
  },
  {
    en: "Almonds",
    ar: "لوز",
    words: ["almonds", "raw almonds", "لوز", "لوز ني", "loz", "amandes", "almendras"],
  },
  {
    en: "Dates",
    ar: "تمر",
    words: ["dates", "تمر", "بلح", "tamr", "bala7", "dattes", "dátiles"],
  },
  {
    en: "Honey",
    ar: "عسل نحل",
    words: ["honey", "natural honey", "عسل", "عسل نحل", "3asal", "miel"],
  },
  COCONUT_WATER,
  {
    en: "Sugar-free soft drink",
    ar: "مشروب غازي دايت",
    words: ["diet soda", "sugar free soda", "zero sugar drink", "حاجة ساقعة دايت", "مشروب غازي بدون سكر", "7aga sa23a diet", "soda sans sucre", "refresco sin azúcar"],
  },
  {
    en: "Greek yogurt",
    ar: "زبادي يوناني",
    words: ["greek yogurt", "greek yoghurt", "زبادي يوناني", "zabady younany", "yaourt grec", "yogur griego"],
  },
  {
    en: "Feta cheese",
    ar: "جبنة فيتا",
    words: ["feta", "feta cheese", "جبنة فيتا", "gebna feta", "fromage feta", "queso feta"],
  },
  {
    en: "Baby wipes",
    ar: "مناديل مبللة",
    words: ["baby wipes", "wet wipes", "مناديل مبللة", "مناديل مبلولة", "manadil mablola", "lingettes bébé", "toallitas húmedas"],
  },
  {
    en: "Batteries",
    ar: "بطاريات",
    words: ["batteries", "aa batteries", "aaa batteries", "بطارية", "بطاريات", "battareyat", "piles", "pilas"],
  },
  PHONE_CHARGER,
  {
    en: "Ice",
    ar: "ثلج",
    words: ["ice", "ice bag", "ice cubes", "تلج", "كيس تلج", "talg", "glaçons", "hielo"],
  },
  {
    en: "Sugar-free biscuits",
    ar: "بسكويت بدون سكر",
    words: ["sugar free biscuits", "diabetic biscuits", "بسكويت دايت", "بسكويت من غير سكر", "baskawit diet", "biscuits sans sucre", "galletas sin azúcar"],
  },
  {
    en: "Instant noodles",
    ar: "نودلز سريعة التحضير",
    words: ["instant noodles", "noodles", "نودلز", "نودلز سريعة", "nodlz", "nouilles instantanées", "fideos instantáneos"],
  },
];

const BAKERY: readonly StarterItem[] = [
  GLUTEN_FREE_BREAD,
  {
    en: "Whole-wheat bread",
    ar: "عيش سن",
    words: ["whole wheat bread", "brown bread", "wholemeal bread", "عيش سن", "خبز اسمر", "3eish sen", "pain complet", "pan integral"],
  },
  {
    en: "Sourdough bread",
    ar: "خبز العجين المخمر",
    words: ["sourdough", "sourdough bread", "ساوردو", "خبز مخمر", "sawardo", "pain au levain", "pan de masa madre"],
  },
  {
    en: "Rye bread",
    ar: "خبز الجاودار",
    words: ["rye bread", "rye", "خبز جاودار", "عيش راي", "3eish rye", "pain de seigle", "pan de centeno"],
  },
  {
    en: "Baguette",
    ar: "باجيت",
    words: ["baguette", "french bread", "باجيت", "باغيت", "bageet", "barra de pan"],
  },
  ALMOND_CROISSANT,
  {
    en: "Chocolate croissant",
    ar: "كرواسون شوكولاتة",
    words: ["chocolate croissant", "كرواسون شوكولاتة", "كرواسون شوكلت", "krwason chocolata", "pain au chocolat", "chocolatine", "napolitana de chocolate"],
  },
  {
    en: "Butter croissant",
    ar: "كرواسون سادة",
    words: ["croissant", "plain croissant", "كرواسون", "كرواسون سادة", "krwason", "croissant au beurre", "cruasán"],
  },
  {
    en: "Cinnamon roll",
    ar: "لفائف القرفة",
    words: ["cinnamon roll", "cinnamon bun", "سينامون رول", "رول قرفة", "sinamon rol", "roulé à la cannelle", "rollo de canela"],
  },
  {
    en: "Sugar-free cake",
    ar: "كيك بدون سكر",
    words: ["sugar free cake", "diabetic cake", "كيك دايت", "كيك من غير سكر", "keka diet", "gâteau sans sucre", "pastel sin azúcar"],
  },
  GLUTEN_FREE_CAKE,
  {
    en: "Vegan cake",
    ar: "كيك نباتي",
    words: ["vegan cake", "eggless cake", "كيك نباتي", "كيك من غير بيض", "keka nabaty", "gâteau vegan", "pastel vegano"],
  },
  {
    en: "Cheesecake",
    ar: "تشيز كيك",
    words: ["cheesecake", "cheese cake", "تشيز كيك", "تشيزكيك", "cheesecake slice", "gâteau au fromage", "tarta de queso"],
  },
  {
    en: "Carrot cake",
    ar: "كيكة الجزر",
    words: ["carrot cake", "كيكة جزر", "كيك الجزر", "keket gazar", "gâteau aux carottes", "pastel de zanahoria"],
  },
  {
    en: "Birthday cake",
    ar: "تورتة عيد ميلاد",
    words: ["birthday cake", "تورتة", "تورتة عيد ميلاد", "torta", "torta 3eid milad", "gâteau d'anniversaire", "tarta de cumpleaños"],
  },
  {
    en: "Kahk",
    ar: "كحك",
    words: ["kahk", "ka7k", "kaak", "كحك", "كعك العيد", "eid cookies", "gâteaux de l'aïd"],
  },
  {
    en: "Basbousa",
    ar: "بسبوسة",
    words: ["basbousa", "basbosa", "بسبوسة", "بسبوسه", "semolina cake", "gâteau de semoule", "pastel de sémola"],
  },
  {
    en: "Feteer meshaltet",
    ar: "فطير مشلتت",
    words: ["feteer", "fetir", "feteer meshaltet", "فطير", "فطير مشلتت", "layered pastry", "feuilleté égyptien"],
  },
  {
    en: "Pita bread",
    ar: "عيش شامي",
    words: ["pita", "pita bread", "عيش شامي", "خبز عربي", "3eish shamy", "pain pita", "pan de pita"],
  },
  {
    en: "Bagel",
    ar: "بيجل",
    words: ["bagel", "bagels", "بيجل", "بيغل", "bigel", "pain bagel"],
  },
  {
    en: "Brioche",
    ar: "بريوش",
    words: ["brioche", "brioche bun", "بريوش", "بريوش سكر", "bryosh", "pan brioche"],
  },
  {
    en: "Muffin",
    ar: "مافن",
    words: ["muffin", "muffins", "مافن", "مافنز", "mafen", "magdalena"],
  },
  {
    en: "Doughnut",
    ar: "دونات",
    words: ["donut", "doughnut", "donuts", "دونات", "دونتس", "beignet", "rosquilla"],
  },
  {
    en: "Brownies",
    ar: "براونيز",
    words: ["brownie", "brownies", "براوني", "براونيز", "brawnez", "brownie au chocolat", "brownie de chocolate"],
  },
  {
    en: "Date cookies",
    ar: "معمول بالتمر",
    words: ["maamoul", "ma3moul", "date cookies", "معمول", "معمول تمر", "gâteaux aux dattes", "galletas de dátiles"],
  },
  {
    en: "Keto bread",
    ar: "خبز كيتو",
    words: ["keto bread", "low carb bread", "عيش كيتو", "خبز كيتو", "3eish keto", "pain cétogène", "pan keto"],
  },
];

export const STARTER_ITEMS: Readonly<Record<StarterKind, readonly StarterItem[]>> = {
  cafe: CAFE,
  pharmacy: PHARMACY,
  grocery: GROCERY,
  bakery: BAKERY,
};

export function isStarterKind(kind: string): kind is StarterKind {
  return kind === "cafe" || kind === "pharmacy" || kind === "grocery" || kind === "bakery";
}

/** The rows sent to add_starter_items for a shop of this kind; none for "other". */
export function starterRows(kind: string): { name_en: string; name_ar: string; known_words: string[] }[] {
  if (!isStarterKind(kind)) return [];
  return STARTER_ITEMS[kind].map((item) => ({ name_en: item.en, name_ar: item.ar, known_words: [...item.words] }));
}
