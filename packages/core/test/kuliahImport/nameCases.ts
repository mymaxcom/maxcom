// Table for the lecturer name matcher. Neutral invented names only.
// `ids` is the expected answer in terms of indexes into `stored` (exact: one index; near: ranked order).

export type Expect = 'exact' | 'near' | 'none';

export interface NameCase {
  poster: string;
  stored: string[];
  expect: Expect;
  ids?: number[];
  note?: string;
}

const c = (poster: string, stored: string | string[], expect: Expect, ids?: number[], note?: string): NameCase => ({
  poster, stored: Array.isArray(stored) ? stored : [stored], expect, ids, note,
});

/** The lines of the plan, in plan order. */
export const PLAN_CASES: NameCase[] = [
  c('Ust Ali Karim', 'USTAZ ALI KARIM', 'exact', [0]),
  c('Ust Dr Hakim Salleh', 'USTAZ HAKIM SALLEH', 'exact', [0], 'title only on the poster'),
  c('Ust Hakim Salleh', 'USTAZ DR HAKIM SALLEH', 'exact', [0], 'title only in the store'),
  c('Ust Abd Rahman Yusof', 'USTAZ ABDUL RAHMAN YUSOF', 'exact', [0], 'Abd and Abdul are one class'),
  c('Ust Mohd Faizal Rahman', 'USTAZ MUHAMMAD FAIZAL RAHMAN', 'exact', [0], 'one class'),
  c('Ust Ali Karim', 'USTAZ MOHD ALI KARIM', 'near', [0], 'extra given name stored'),
  c('Ust Salehudin Abu Samah', 'USTAZ SALEHUDDIN', 'near', [0], 'stored is one name; doubled letter'),
  c('Ust ProfDr Md Arif Kasmo', 'USTAZ DR.MOHAMAD ARIP KASMO', 'near', [0], 'glued titles, one class, one letter off'),
  c('Rohaimi Habil', 'ROHAIMI', 'near', [0], 'stored is one name'),
  c('Ust Kamal Ariffin', 'USTAZ KAMAL ARIFIN', 'exact', [0], 'doubled letter folded'),
  c('Ust Kamal', ['USTAZ KAMAL ARIFFIN', 'USTAZ KAMAL HASSAN'], 'near', [0, 1], 'both offered, stored order'),
  c('Ust Kamal Arifin', ['USTAZ KAMAL ARIFFIN', 'USTAZ KAMAL ARIFIN OSMAN'], 'exact', [0], 'the longer one is not offered once one is exact'),
  c('Ust Ahmad', ['USTAZ AHMAD BIN ALI', 'USTAZ AHMAD ZAKI'], 'none', undefined, 'a weak token alone proves nothing'),
  c('Ust Ali', 'USTAZ ALI KARIM', 'none', undefined, 'the only strong token has 3 letters'),
  c('Ust Nazri Othman', ['USTAZ NAZRI OTHMAN', 'USTAZ NAZRI OTHMAN'], 'near', [0, 1], 'two records, both offered'),
  c('Ust Nazri Othman', 'USTAZ NAZRIN OTHMAN', 'near', [0], 'one letter off; offered, never linked by itself'),
  c('Ust Nazri Othman', 'USTAZ NAZIR OSMAN', 'none', undefined, 'both tokens differ by more than one letter'),
  c('Ust Iskandar Bakri', 'USTAZ ISKANDAR', 'near', [0]),
  c('Ust Iskandar Bakri', 'USTAZ BAKRI ISKANDAR', 'near', [0], 'same tokens, other order; canonical differs'),
  c('Tuan Guru Hj Zainal', 'TG HAJI ZAINAL ABIDIN', 'near', [0]),
  c('Al-Fadhil Ust Syukri', 'USTAZ SYUKRI', 'exact', [0]),
  c('Ust. Dr. Hakim', 'DR', 'none', undefined, 'stored name has no strong token'),
  c('', 'USTAZ ALI KARIM', 'none'),
  c('Ust', 'USTAZ ALI KARIM', 'none'),
  c('Dr.', 'USTAZ ALI KARIM', 'none'),
  c('Ustazah Nur Aisyah', 'USTAZAH NOR AISYAH', 'exact', [0], 'one class'),
  c('Ust Syed Ahmad Fuad', 'USTAZ SYED AHMAD FUAD', 'exact', [0], 'syed is kept as a strong token'),
  c('Ust Faizal Rahman', ['USTAZ FAIZAL RAHMAN', 'USTAZ FAIZAL RAHIM'], 'exact', [0], 'the second is not offered'),
];

/** Further lines: spelling, titles, glue, accents, weak classes, thresholds. */
export const EXTRA_CASES: NameCase[] = [
  // exact: case, dots, white space, titles in any place
  c('ust ali karim', 'USTAZ ALI KARIM', 'exact', [0], 'case'),
  c('UST. ALI KARIM', 'Ali Karim', 'exact', [0], 'no title stored'),
  c('Ust   Ali \t Karim', 'ali karim', 'exact', [0], 'white space'),
  c('Ustaz Ali Karim', 'Ust. Ali Karim', 'exact', [0]),
  c('Ust Ali Karim', 'USTAZ ALI KARIM BIN YUSOF', 'near', [0], 'bin is dropped but the father name is a strong token'),
  c('Prof Madya Dr Hakim Salleh', 'USTAZ HAKIM SALLEH', 'exact', [0]),
  c('Dato\' Dr Hakim Salleh', 'Hakim Salleh', 'exact', [0], 'apostrophe inside a title'),
  c('Tan Sri Dato Hakim Salleh', 'Hakim Salleh', 'near', [0], 'tan and sri are also names: offered, never linked by itself (N2)'),
  c('Hj Kamal Ariffin', 'USTAZ HAJI KAMAL ARIFIN', 'exact', [0]),
  c('Hjh Aminah Hakim', 'USTAZAH HAJAH AMINAH HAKIM', 'exact', [0]),
  c('Ust M Faizal Rahman', 'USTAZ MUHAMMAD FAIZAL RAHMAN', 'exact', [0], 'one letter M is the class'),
  c('Ust Mohamed Ali Karim', 'USTAZ MUHD ALI KARIM', 'exact', [0]),
  c('Ust Mhd Ali Karim', 'USTAZ MOHAMMAD ALI KARIM', 'exact', [0]),
  c('Ust Ab Rahman Yusof', 'USTAZ ABDUL RAHMAN YUSOF', 'exact', [0]),
  c('Ust Abdu Rahman Yusof', 'USTAZ ABD RAHMAN YUSOF', 'exact', [0]),
  c('Ust Ahmed Zaki Idris', 'USTAZ AHMAD ZAKI IDRIS', 'exact', [0]),
  c('Ustazah Siti Aminah Hakim', 'USTAZAH CT AMINAH HAKIM', 'exact', [0]),
  c('Ustazah Noor Aisyah', 'USTAZAH NUR AISYAH', 'exact', [0]),
  c('Ustazah Nurul Aisyah', 'USTAZAH NUR AISYAH', 'near', [0], 'nurul is read as the class nur, but Nurul and Nur are two given names (N2)'),
  c('Nurul Aisyah', 'USTAZAH NOR AISYAH', 'near', [0], 'nurul as the very first word, folded into nur on one side only (N2)'),
  c('Ust A Karim', 'USTAZ KARIM', 'exact', [0], 'a one letter token is dropped'),
  c('Ust Kamal bin Hassan', 'USTAZ KAMAL HASSAN', 'exact', [0], 'connective dropped'),
  c('Ust Kamal b. Hassan', 'USTAZ KAMAL BIN HASSAN', 'exact', [0]),
  c('Ustazah Aminah binti Hassan', 'USTAZAH AMINAH BT HASSAN', 'exact', [0]),
  c('Ust Kamal a/l Hassan', 'USTAZ KAMAL HASSAN', 'exact', [0], 'a/l is two one letter tokens'),
  c('Ust Muhammad Ali Karim', 'USTAZ M. ALI KARIM', 'exact', [0]),
  c('Ust Hafiz Karim', 'USTAZ HAFIZ KARIM', 'exact', [0], 'hafiz after a title is a given name'),
  c('Hafiz Karim', 'USTAZ KARIM', 'near', [0], 'hafiz as the very first word is a title, but dropping it may drop a name (N2)'),
  c('Imam Karim', 'USTAZ KARIM', 'near', [0], 'imam as the very first word is a title, but dropping it may drop a name (N2)'),
  c('Ust Imam Karim', 'USTAZ KARIM', 'near', [0], 'imam after a title is a given name'),
  c('Ust Syed Ali Karim', 'USTAZ ALI KARIM', 'near', [0], 'syed is kept'),
  c('Ust Sheikh Karim Hakim', 'USTAZ KARIM HAKIM', 'exact', [0]),
  c('Ust Syeikh Karim Hakim', 'USTAZ KARIM HAKIM', 'exact', [0]),
  c('Sahibus Samahah Dr Hakim Salleh', 'HAKIM SALLEH', 'exact', [0]),
  c('Fadhilatul Ustaz Hakim Salleh', 'HAKIM SALLEH', 'exact', [0]),
  c('Ust Hakim Salleh PhD', 'USTAZ HAKIM SALLEH', 'exact', [0]),
  c('KH Hakim Salleh', 'HAKIM SALLEH', 'exact', [0]),
  c('Kiyai Hakim Salleh', 'HAKIM SALLEH', 'exact', [0]),
  c('Ir Ts Hakim Salleh', 'HAKIM SALLEH', 'exact', [0]),
  // names that start like a title are names
  c('Ust Khalid Karim', 'USTAZ KHALID KARIM', 'exact', [0], 'khalid is not kh + alid'),
  c('Ust Khairul Hakim', 'USTAZ KHAIRUL HAKIM', 'exact', [0]),
  c('Ust Irfan Hakim', 'USTAZ IRFAN HAKIM', 'exact', [0]),
  c('Ust Tanzil Hakim', 'USTAZ TANZIL HAKIM', 'exact', [0]),
  c('Ust Tsabit Hakim', 'USTAZ TSABIT HAKIM', 'exact', [0]),
  c('Ust Hajar Hakim', 'USTAZ HAJAR HAKIM', 'exact', [0]),
  c('Ust Khalid Hakim', 'USTAZ ALID HAKIM', 'none', undefined, 'khalid must not collapse to alid'),
  // glue
  c('Ust.Ali Karim', 'USTAZ ALI KARIM', 'exact', [0], 'glued by a dot'),
  c('UstAli Karim', 'USTAZ ALI KARIM', 'exact', [0], 'glued by a capital letter'),
  c('USTALI KARIM', 'USTAZ ALI KARIM', 'exact', [0], 'glued by nothing'),
  c('DrHakim Salleh', 'HAKIM SALLEH', 'exact', [0]),
  c('Prof.Dr.Hakim Salleh', 'HAKIM SALLEH', 'exact', [0]),
  c('ProfDr Hakim Salleh', 'HAKIM SALLEH', 'exact', [0]),
  c('TuanGuru Hj Zainal Abidin', 'TG HAJI ZAINAL ABIDIN', 'near', [0], 'tuan and guru dropped on one side only (N2)'),
  c('HajiAli Karim', 'ALI KARIM', 'exact', [0]),
  c('Dr.Mohamad Arif Kasmo', 'MOHAMMAD ARIF KASMO', 'exact', [0]),
  // accents and odd characters
  c('Ustaz Hakîm Sâlleh', 'Hakim Salleh', 'exact', [0], 'accents'),
  c('\u202EUst Ali Karim', 'USTAZ ALI KARIM', 'exact', [0], 'direction control characters'),
  c('Ust\u200B Ali\u200F Karim', 'USTAZ ALI KARIM', 'exact', [0], 'zero width and mark'),
  c('Ust Ma\'ruf Hakim', 'USTAZ MARUF HAKIM', 'exact', [0], 'apostrophe inside a name'),
  c('Ust Abdul-Rahman Yusof', 'USTAZ ABDUL RAHMAN YUSOF', 'exact', [0], 'hyphen'),
  c('Ust Ali  Karim 2', 'USTAZ ALI KARIM', 'exact', [0], 'digits are separators'),
  // near: given name added or missing, surname missing
  c('Ust Ali Karim', 'USTAZ ALI KARIM YUSOF', 'near', [0], 'extra surname stored'),
  c('Ust Ali Karim Yusof', 'USTAZ ALI KARIM', 'near', [0], 'extra surname on the poster'),
  c('Ust Ali Karim Hassan', 'USTAZ ALI KARIM YUSOF', 'near', [0], 'two shared, one unmatched each side'),
  c('Ust Ali Karim', 'USTAZ ALI KARIN', 'near', [0], 'one letter off, 5 letters'),
  c('Ust Hakim Salleh', 'USTAZ HAKEM SALLEH', 'near', [0], 'one letter off in one token'),
  c('Ust Syukri Hakim', 'USTAZ SHUKRI HAKIM', 'near', [0], 'sy and sh, one letter'),
  c('Ust Hakim Salleh', 'USTAZ ABDUL HAKIM SALLEH', 'near', [0], 'weak token extra in the store'),
  c('Ust Abdul Hakim Salleh', 'USTAZ HAKIM SALLEH', 'near', [0], 'weak token extra on the poster'),
  c('Ust Kamal Hakim', 'USTAZ HAKIM KAMAL', 'near', [0], 'reversed order'),
  c('Ust Kamal', ['USTAZ KAMAL HASSAN', 'USTAZ KAMAL ARIFIN', 'USTAZ ALI KARIM'], 'near', [0, 1], 'the unrelated one is not offered'),
  c('Ust Faizal Rahman', 'USTAZ FAIZAL', 'near', [0]),
  c('Ust Rahman', 'USTAZ ABDUL RAHMAN', 'near', [0], 'one strong token of 6 letters'),
  c('Ust Hakim', 'USTAZ HAKIM SALLEH', 'near', [0], 'one strong token of 5 letters'),
  c('Ust Arif Kasmo', 'USTAZ ARIP KASMO', 'near', [0], '4 letters off by one, with another shared token'),
  c('Ust Nazri Othman', ['USTAZ NAZRI OTHMAN', 'USTAZ NAZRI OTHMAN BIN ALI'], 'exact', [0], 'the longer one is not offered once one is exact'),
  c('Ust Nazri Othman', ['USTAZ NAZRI OTHMAN', 'USTAZ NAZRI OTHMAN', 'USTAZ NAZRI OTHMAN BIN ALI'], 'near', [0, 1, 2], 'two exact records, the longer one offered after them'),
  c('USTAZALI KARIM', 'USTAZ ALI KARIM', 'exact', [0], 'ustaz glued to a name'),
  // none: thresholds
  c('Ust Ali Karim', 'USTAZ ALI HASSAN', 'none', undefined, 'one shared 3 letter token'),
  c('Ust Ali Karim', 'USTAZ KARIM YUSOF', 'none', undefined, 'one shared token but both names have two'),
  c('Ust Kamal Ariffin', 'USTAZ KAMAL HASSAN', 'none', undefined, 'same given name, other surname'),
  c('Ust Arif', 'USTAZ ARIP', 'none', undefined, '4 letters off by one with nothing else shared'),
  c('Ust Rais Hakim', 'USTAZ WAIS HAKIM', 'none', undefined, '4 letters, first letter differs'),
  c('Ust Ali Hakim', 'USTAZ ALI KAMAL', 'none', undefined),
  c('Ust Ahmad Ali', 'USTAZ AHMAD ALI KARIM', 'none', undefined, 'the only strong token has 3 letters'),
  c('Ust Mohd', 'USTAZ MUHAMMAD', 'none', undefined, 'weak only'),
  c('Ust Muhammad Abdul', 'USTAZ ABD MOHD', 'none', undefined, 'weak only both sides'),
  c('Ust Nur', 'USTAZAH NUR AISYAH', 'none', undefined, 'weak only poster'),
  c('Ust Hakim Salleh', 'USTAZ HAKIM SALLEH TAHIR YUSOF', 'near', [0], 'subset with two extra'),
  c('Ust A', 'USTAZ A', 'none', undefined, 'one letter token only'),
  c('Ust 123', 'USTAZ 123', 'none', undefined, 'digits only'),
  c('', '', 'none'),
  c('Ust Ali Karim', '', 'none', undefined, 'empty stored'),
  c('Ust Ali Karim', ['', 'USTAZ ALI KARIM'], 'exact', [1], 'empty stored among others'),
];

/** Gate 2026.11.16 (N2): a dropped word that may be part of a name makes an equal pair near, never exact. */
export const GATE_CASES: NameCase[] = [
  // tan, sri, seri, tuan, guru: dropped on one side only
  c('Ust Tan Ali Karim', 'USTAZ ALI KARIM', 'near', [0], 'tan dropped on the poster'),
  c('Ust Ali Karim', 'USTAZ TAN ALI KARIM', 'near', [0], 'tan dropped in the store'),
  c('Ust Sri Hakim Salleh', 'HAKIM SALLEH', 'near', [0], 'sri'),
  c('Seri Hakim Salleh', 'HAKIM SALLEH', 'near', [0], 'seri'),
  c('Tuan Hakim Salleh', 'HAKIM SALLEH', 'near', [0], 'tuan'),
  c('Guru Hakim Salleh', 'HAKIM SALLEH', 'near', [0], 'guru'),
  c('Sri Hakim Salleh', 'SERI HAKIM SALLEH', 'near', [0], 'sri and seri are different words'),
  // the same word dropped on both sides is no difference
  c('Ust Tan Ali Karim', 'TAN ALI KARIM', 'exact', [0], 'tan on both sides'),
  c('Tan Sri Hakim Salleh', 'USTAZ TANSRI HAKIM SALLEH', 'exact', [0], 'tan sri written apart or glued'),
  c('Hafiz Karim', 'HAFIZ KARIM', 'exact', [0], 'hafiz first on both sides'),
  c('Imam Karim', 'IMAM KARIM', 'exact', [0], 'imam first on both sides'),
  c('Nurul Aisyah', 'USTAZAH NURUL AISYAH', 'exact', [0], 'nurul on both sides'),
  // an all-title word that is a name: khir is kh + ir
  c('Ust Khir Johari', 'USTAZ JOHARI', 'near', [0], 'khir is a name, not two titles'),
  c('Ust Johari', 'USTAZ KHIR JOHARI', 'near', [0], 'khir in the store'),
  c('Ir Ts Hakim Salleh', 'HAKIM SALLEH', 'exact', [0], 'ir and ts written apart are plain titles'),
  // a dr cut off the front of a lower case word
  c('drhakim salleh', 'HAKIM SALLEH', 'near', [0], 'dr glued to a name may be the start of the name'),
  c('Dr Hakim Salleh', 'HAKIM SALLEH', 'exact', [0], 'dr written apart is a plain title'),
  // nurul: Nurul and Nur are two given names
  c('Nurul Aisyah', 'NUR AISYAH', 'near', [0], 'nurul against nur'),
  c('Nur Aisyah', 'NURUL AISYAH', 'near', [0], 'nur against nurul'),
];

export const ALL_CASES: NameCase[] = [...PLAN_CASES, ...EXTRA_CASES, ...GATE_CASES];
