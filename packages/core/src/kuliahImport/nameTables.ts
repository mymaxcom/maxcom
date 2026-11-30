// Word lists for lecturer name matching. Pure data, no behaviour.

/**
 * Titles and honorifics, lower case, without dots. Removed wherever they stand, also when glued to each
 * other or to a name by a dot or by nothing (see `nameParts`). "syed" is deliberately NOT here: it is part
 * of a person's name and stays a strong token.
 */
export const TITLES: readonly string[] = [
  'ust', 'ustaz', 'ustz', 'uztaz', 'ustazah', 'ustzh',
  'dr', 'prof', 'profdr', 'profmadya', 'madya', 'ir', 'ts',
  'tuan', 'guru', 'tg', 'tn', 'hj', 'haji', 'hjh', 'hajah',
  'dato', 'datuk', 'datin', 'tan', 'sri', 'seri',
  'syeikh', 'sheikh',
  'al-fadhil', 'alfadhil', 'fadhilatul', 'sahibus', 'samahah', 'sohibus',
  'pu', 'phd', 'hafiz', 'imam', 'kiyai', 'kh',
];

/** Titles that are a title only as the very first word of the name ("Hafiz Ali" is a title, "Ust Hafiz Ali" a given name). */
export const FIRST_ONLY_TITLES: readonly string[] = ['hafiz', 'imam'];

/**
 * Titles that are also family or given names. A name that carried one is not "the same" as one that did not:
 * the match is offered, never linked on its own.
 */
export const NAME_LIKE_TITLES: readonly string[] = ['tan', 'sri', 'seri', 'tuan', 'guru', 'hafiz', 'imam'];

/** Short titles whose letters begin real names ("khir", "irfan"): an all-title word made of one may be a name. */
export const AMBIGUOUS_SHORT_TITLES: readonly string[] = ['kh', 'ir', 'ts', 'tg', 'tn', 'pu'];

/**
 * Titles that may be cut off the front of a longer token written with nothing between title and name
 * ("DrHakim", "ustAli", "HajiAli"). The minimum length of what is left is given per title: short or
 * ambiguous titles (ir, ts, kh, tan, pu, tn, tg, sri) are NOT here, because real names start with the
 * same letters (Irfan, Khalid, Khairul, Tanzil, Tsabit, Pura).
 */
export const GLUE_TITLES: Readonly<Record<string, number>> = {
  ustazah: 3, ustaz: 3, ustzh: 3, ustz: 3, uztaz: 3, ust: 3,
  profdr: 4, profmadya: 4, prof: 4, dr: 4,
  haji: 4, hajah: 4, hjh: 4, hj: 4,
  datuk: 4, dato: 4, datin: 4,
  syeikh: 4, sheikh: 4,
};

/**
 * Given name spellings that count as one WEAK token class. A weak token never proves a match by itself.
 * "nurul" belongs to the class "nur" only as the first word of the name (see `nameParts`).
 */
export const WEAK_CLASSES: Readonly<Record<string, readonly string[]>> = {
  muhammad: ['mohd', 'muhd', 'md', 'mhd', 'muhammad', 'mohammad', 'mohamad', 'mohamed', 'muhamad', 'muhammed', 'mohammed', 'm'],
  abdul: ['abd', 'abdul', 'abdu', 'ab'],
  ahmad: ['ahmad', 'ahmed', 'ahamad'],
  nur: ['nur', 'nor', 'noor', 'nurul'],
  siti: ['siti', 'ct'],
};

/** Only the first word of the name counts as the weak spelling. */
export const WEAK_FIRST_ONLY: readonly string[] = ['nurul'];

/** Connectives dropped outright ("bin Ali"). */
export const CONNECTIVES: readonly string[] = ['bin', 'b', 'binti', 'bt', 'bte', 'binte', 'bn', 'al', 'ibn'];

/** Words written in lower case inside a display name (never as the first word). */
export const DISPLAY_LOWER: readonly string[] = ['bin', 'binti', 'binte', 'bte', 'bt', 'bn', 'ibn'];

/** Title spellings that are written out in full in a NEW lecturer's stored name. */
export const DISPLAY_TITLE_FORMS: Readonly<Record<string, string>> = {
  ust: 'Ustaz', ustz: 'Ustaz', uztaz: 'Ustaz', ustaz: 'Ustaz',
  ustzh: 'Ustazah', ustazah: 'Ustazah',
  phd: 'PhD', kh: 'KH',
};

/** Compound titles written as one word are shown as the words they are made of. */
export const DISPLAY_SPLIT: Readonly<Record<string, readonly string[]>> = {
  profdr: ['prof', 'dr'],
  profmadya: ['prof', 'madya'],
  alfadhil: ['al-fadhil'],
};
