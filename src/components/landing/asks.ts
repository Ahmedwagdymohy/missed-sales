// Words customers use at counters around the world, and the item each one becomes.
// Illustrations for the landing page: invented, but each spelling is real usage in its language.

export type Ask = {
  /** What the customer said, as staff would type it. */
  said: string;
  /** BCP 47 language tag of the words, for `lang`. */
  lang: string;
  /** English name of the language, for screen readers and captions. */
  language: string;
  /** The item it is grouped into. */
  item: string;
};

/** Two rows for the "every counter, every language" marquee: each row mixes scripts. */
export const MARQUEE_ROWS: readonly (readonly Ask[])[] = [
  [
    { said: "حليب شوفان", lang: "ar", language: "Arabic", item: "Oat milk" },
    { said: "leche de avena", lang: "es", language: "Spanish", item: "Oat milk" },
    { said: "पैरासिटामोल", lang: "hi", language: "Hindi", item: "Paracetamol" },
    { said: "抹茶ラテ", lang: "ja", language: "Japanese", item: "Matcha latte" },
    { said: "şarj kablosu", lang: "tr", language: "Turkish", item: "Phone charger" },
    { said: "pão de queijo", lang: "pt", language: "Portuguese", item: "Cheese bread" },
    { said: "кофе без кофеина", lang: "ru", language: "Russian", item: "Decaf coffee" },
    { said: "glutenfreies Brot", lang: "de", language: "German", item: "Gluten-free bread" },
    { said: "충전기", lang: "ko", language: "Korean", item: "Phone charger" },
    { said: "ibuprofin", lang: "en", language: "English, misspelt", item: "Ibuprofen" },
    { said: "नारियल पानी", lang: "hi", language: "Hindi", item: "Coconut water" },
  ],
  [
    { said: "باراسيتامول", lang: "ar", language: "Arabic", item: "Paracetamol" },
    { said: "lait d'avoine", lang: "fr", language: "French", item: "Oat milk" },
    { said: "充电线", lang: "zh-Hans", language: "Chinese", item: "Phone charger" },
    { said: "agua de coco", lang: "es", language: "Spanish", item: "Coconut water" },
    { said: "قهوة بدون كافيين", lang: "ar", language: "Arabic", item: "Decaf coffee" },
    { said: "ขนมปังไม่มีกลูเตน", lang: "th", language: "Thai", item: "Gluten-free bread" },
    { said: "ibuprofeno", lang: "es", language: "Spanish", item: "Ibuprofen" },
    { said: "şekersiz sakız", lang: "tr", language: "Turkish", item: "Sugar-free gum" },
    { said: "ओट मिल्क", lang: "hi", language: "Hindi", item: "Oat milk" },
    { said: "cargador de móvil", lang: "es", language: "Spanish", item: "Phone charger" },
    { said: "paracétamol", lang: "fr", language: "French", item: "Paracetamol" },
  ],
];

/** The collapse scene: twelve ways of asking, three items. */
export const COLLAPSE_GROUPS: readonly { item: string; asks: readonly Ask[] }[] = [
  {
    item: "Oat milk",
    asks: [
      { said: "halib shofan", lang: "ar-Latn", language: "Franco-Arabic", item: "Oat milk" },
      { said: "حليب شوفان", lang: "ar", language: "Arabic", item: "Oat milk" },
      { said: "leche de avena", lang: "es", language: "Spanish", item: "Oat milk" },
      { said: "ओट मिल्क", lang: "hi", language: "Hindi", item: "Oat milk" },
    ],
  },
  {
    item: "Paracetamol",
    asks: [
      { said: "paracétamol", lang: "fr", language: "French", item: "Paracetamol" },
      { said: "باراسيتامول", lang: "ar", language: "Arabic", item: "Paracetamol" },
      { said: "पैरासिटामोल", lang: "hi", language: "Hindi", item: "Paracetamol" },
      { said: "paracetamol 500", lang: "en", language: "English", item: "Paracetamol" },
    ],
  },
  {
    item: "Phone charger",
    asks: [
      { said: "phone cable", lang: "en", language: "English", item: "Phone charger" },
      { said: "شاحن", lang: "ar", language: "Arabic", item: "Phone charger" },
      { said: "cargador", lang: "es", language: "Spanish", item: "Phone charger" },
      { said: "şarj kablosu", lang: "tr", language: "Turkish", item: "Phone charger" },
    ],
  },
];
