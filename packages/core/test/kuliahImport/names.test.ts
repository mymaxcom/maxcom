import { describe, expect, it } from 'vitest';
import { displayLecturerName, matchLecturer, nameParts, normaliseLecturerName, sameToken } from '../../src/kuliahImport/names.ts';
import type { ExistingLecturer, LecturerMatch } from '../../src/kuliahImport/names.ts';
import { CONNECTIVES, GLUE_TITLES, TITLES, WEAK_CLASSES } from '../../src/kuliahImport/nameTables.ts';
import { ALL_CASES, PLAN_CASES } from './nameCases.ts';

/** CPU time of this process in ms: other jobs on the machine do not count against a timing check. */
const cpuMs = (): number => { const u = process.cpuUsage(); return (u.user + u.system) / 1000; };

const lecturers = (names: readonly string[]): ExistingLecturer[] =>
  names.map((name, i) => ({ id: `p${i}`, name, hasPhoto: false }));

function describeMatch(m: LecturerMatch): { kind: string; ids?: string[] } {
  return m.kind === 'exact' ? { kind: 'exact', ids: [m.id] } : m.kind === 'near' ? { kind: 'near', ids: m.ids } : { kind: 'none' };
}

describe('name tables', () => {
  it('keeps syed out of the titles and lists the plan titles', () => {
    expect(TITLES).not.toContain('syed');
    for (const t of ['ust', 'ustazah', 'profdr', 'al-fadhil', 'tg', 'kiyai', 'hafiz', 'imam']) expect(TITLES).toContain(t);
  });
  it('has no word in two classes and no connective in a class', () => {
    const seen = new Map<string, string>();
    for (const [cls, words] of Object.entries(WEAK_CLASSES)) {
      for (const w of words) {
        expect(seen.has(w)).toBe(false);
        seen.set(w, cls);
        expect(CONNECTIVES).not.toContain(w);
        expect(TITLES).not.toContain(w);
      }
    }
  });
  it('only lets real titles be cut from the front of a longer token', () => {
    for (const t of Object.keys(GLUE_TITLES)) expect(TITLES).toContain(t);
    for (const risky of ['kh', 'ir', 'ts', 'tan', 'pu', 'tn', 'tg', 'sri', 'seri']) expect(Object.keys(GLUE_TITLES)).not.toContain(risky);
  });
});

describe('nameParts', () => {
  it('nameParts splits profdr and dr.mohamad', () => {
    expect(nameParts('ProfDr Arif Kasmo')).toEqual({ strong: ['arif', 'kasmo'], weak: [], canonical: 'arif kasmo' });
    expect(nameParts('profdr arif')).toEqual(nameParts('prof dr arif'));
    expect(nameParts('dr.mohamad arif')).toEqual({ strong: ['arif'], weak: ['muhammad'], canonical: 'muhammad arif' });
    expect(nameParts('ust.ali karim').strong).toEqual(['ali', 'karim']);
    expect(nameParts('USTAZ DR.MOHAMAD ARIP KASMO').canonical).toBe('muhammad arip kasmo');
  });

  it('nameParts folds doubled letters only in strong tokens', () => {
    expect(nameParts('Salehuddin').strong).toEqual(['salehudin']);
    expect(nameParts('Salleh').strong).toEqual(['saleh']);
    expect(nameParts('Kamal Ariffin').strong).toEqual(['kamal', 'arifin']);
    // weak spellings are looked up as written, so a doubled letter in a class word does not change its class
    expect(nameParts('Mohammad').weak).toEqual(['muhammad']);
    expect(nameParts('Mohammad').strong).toEqual([]);
    expect(nameParts('Ahmmad').strong).toEqual(['ahmad']);
  });

  it('keeps weak classes and strong tokens in reading order in the canonical form', () => {
    expect(normaliseLecturerName('Ust Ali Mohd Karim')).toBe('ali muhammad karim');
    expect(normaliseLecturerName('Ust Mohd Ali Karim')).toBe('muhammad ali karim');
    expect(nameParts('Ust Mohd Ali Karim')).toEqual({ strong: ['ali', 'karim'], weak: ['muhammad'], canonical: 'muhammad ali karim' });
  });

  it('drops connectives, one letter tokens and titles', () => {
    expect(nameParts('Ahmad bin Ali').canonical).toBe('ahmad ali');
    expect(nameParts('Aminah binti Hassan b. X').canonical).toBe('aminah hasan');
    expect(nameParts('Dr. Ust.').canonical).toBe('');
    expect(nameParts('').canonical).toBe('');
  });

  it('does not cut a title off a real name', () => {
    for (const n of ['khalid', 'khairul', 'irfan', 'irsyad', 'tanzil', 'tsabit', 'hajar', 'pura', 'drus', 'sriwijaya', 'guruh', 'imamuddin', 'hafizuddin', 'tuanku'])
      expect(nameParts(n).strong).toEqual([n.replace(/(.)\1+/g, '$1')]);
  });

  it('treats hafiz and imam as titles only as the first word, and nurul as nur only as the first given name', () => {
    expect(nameParts('Hafiz Karim').strong).toEqual(['karim']);
    expect(nameParts('Ust Hafiz Karim').strong).toEqual(['hafiz', 'karim']);
    expect(nameParts('Imam Karim').strong).toEqual(['karim']);
    expect(nameParts('Nurul Aisyah').weak).toEqual(['nur']);
    expect(nameParts('Ustazah Nurul Aisyah').weak).toEqual(['nur']);
    expect(nameParts('Siti Nurul Huda').strong).toEqual(['nurul', 'huda']);
    expect(nameParts('Siti Nurul Huda').weak).toEqual(['siti']);
  });

  it('never throws and ignores marks, control and direction characters', () => {
    const odd = ['\u202Eevil\u202C', '\u0000x', 'A\u0301li', '\u{1F600}', 'Ali\nKarim', '   ', '...', '12345'];
    for (const n of odd) expect(() => nameParts(n)).not.toThrow();
    expect(nameParts('A\u0301li Karim').strong).toEqual(['ali', 'karim']);
    expect(nameParts('\u202EAli\u202C Karim')).toEqual(nameParts('Ali Karim'));
    expect(nameParts(undefined as unknown as string).canonical).toBe('');
    expect(nameParts(42 as unknown as string).canonical).toBe('');
  });
});

describe('sameToken', () => {
  it('is true for equal tokens', () => {
    expect(sameToken('kamal', 'kamal', false)).toBe(true);
    expect(sameToken('ali', 'ali', false)).toBe(true);
  });
  it('allows one letter between tokens of 5 letters or more', () => {
    expect(sameToken('nazri', 'nazrin', false)).toBe(true);
    expect(sameToken('karim', 'karin', false)).toBe(true);
    expect(sameToken('syukri', 'shukri', false)).toBe(true);
    expect(sameToken('nazri', 'nazir', false)).toBe(false); // a swap is two edits
    expect(sameToken('othman', 'osman', false)).toBe(false);
  });
  it('allows one letter at 4 letters only with the same first letter and another shared token', () => {
    expect(sameToken('arif', 'arip', false)).toBe(false);
    expect(sameToken('arif', 'arip', true)).toBe(true);
    expect(sameToken('rais', 'wais', true)).toBe(false);
    expect(sameToken('arif', 'arifa', true)).toBe(true);
  });
  it('never fuzzes tokens shorter than 4 letters', () => {
    expect(sameToken('ali', 'ala', true)).toBe(false);
    expect(sameToken('abu', 'abi', true)).toBe(false);
  });
});

describe('matchLecturer table', () => {
  for (const [i, tc] of ALL_CASES.entries()) {
    it(`#${i} "${tc.poster}" vs [${tc.stored.join(' | ')}] is ${tc.expect}${tc.note ? ` (${tc.note})` : ''}`, () => {
      const existing = lecturers(tc.stored);
      const got = describeMatch(matchLecturer(tc.poster, existing));
      expect(got.kind).toBe(tc.expect);
      if (tc.ids) expect(got.ids).toEqual(tc.ids.map((k) => `p${k}`));
    });
  }

  it('has the plan lines and at least 100 lines in all', () => {
    expect(PLAN_CASES.length).toBe(28);
    expect(ALL_CASES.length).toBeGreaterThanOrEqual(100);
  });

  it('matching is symmetric for every table line', () => {
    for (const tc of ALL_CASES) {
      tc.stored.forEach((s, i) => {
        const forward = matchLecturer(tc.poster, lecturers([s])).kind;
        const reverse = matchLecturer(s, lecturers([tc.poster])).kind;
        expect({ line: `${tc.poster} / ${s} (#${i})`, kind: reverse }).toEqual({ line: `${tc.poster} / ${s} (#${i})`, kind: forward });
      });
    }
  });

  it('gives the same answer in the reverse direction for the single lines', () => {
    for (const tc of ALL_CASES) {
      if (tc.stored.length !== 1 || tc.ids === undefined) continue;
      const reverse = matchLecturer(tc.stored[0]!, lecturers([tc.poster]));
      expect(reverse.kind).toBe(tc.expect);
    }
  });
});

describe('matchLecturer rules', () => {
  it('near is never turned into exact, and exact needs exactly one record', () => {
    const one = matchLecturer('Ust Ali Karim', lecturers(['USTAZ MOHD ALI KARIM']));
    expect(one.kind).toBe('near');
    const two = matchLecturer('Ust Ali Karim', lecturers(['USTAZ ALI KARIM', 'ali karim']));
    expect(two).toEqual({ kind: 'near', ids: ['p0', 'p1'] });
  });

  it('a single stored name that matches by every rule at once is still only near when canonical differs', () => {
    expect(matchLecturer('Ust Ali Karim', lecturers(['USTAZ ALI KARIN'])).kind).toBe('near');
  });

  it('returns none for an empty list and for nothing but titles', () => {
    expect(matchLecturer('Ust Ali Karim', [])).toEqual({ kind: 'none' });
    expect(matchLecturer('Ust Dr.', lecturers(['USTAZ DR', 'USTAZ ALI KARIM']))).toEqual({ kind: 'none' });
  });

  it('offers at most 5 near candidates, in stored order when they tie', () => {
    const names = ['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((x) => `USTAZ KAMAL ${x}${x}${x}ADI`);
    const got = matchLecturer('Ust Kamal', lecturers(names));
    expect(got).toEqual({ kind: 'near', ids: ['p0', 'p1', 'p2', 'p3', 'p4'] });
  });

  it('ranking is stable', () => {
    const existing = lecturers(['USTAZ KAMAL HASSAN YUSOF', 'USTAZ KAMAL ARIFIN HASSAN', 'USTAZ KAMAL ARIFIN', 'USTAZ KAMAL HASSAN']);
    const a = matchLecturer('Ust Kamal Arifin Hassan Ismail', existing);
    const b = matchLecturer('Ust Kamal Arifin Hassan Ismail', existing);
    expect(a).toEqual(b);
    // p0 shares two of four tokens and leaves two unmatched on the poster side: not offered
    expect(a).toEqual({ kind: 'near', ids: ['p1', 'p2', 'p3'] });
  });

  it('ranks more shared tokens first, then fewer unmatched tokens, then fewer fuzzy pairs', () => {
    // poster tokens: kamal arifin hassan
    const more = matchLecturer('Ust Kamal Arifin Hassan', lecturers(['KAMAL', 'KAMAL ARIFIN', 'KAMAL ARIFIN HASSAN YUSOF']));
    expect(more).toEqual({ kind: 'near', ids: ['p2', 'p1', 'p0'] });
    // same shared count: the one with fewer unmatched tokens goes first
    const fewer = matchLecturer('Ust Kamal Arifin', lecturers(['KAMAL ARIFIN HASSAN YUSOF', 'KAMAL ARIFIN HASSAN']));
    expect(fewer).toEqual({ kind: 'near', ids: ['p1', 'p0'] });
    // same shared and unmatched: the fuzzy one goes after the plain one
    const fuzzy = matchLecturer('Ust Nazri Othman Idris', lecturers(['NAZRIN OTHMAN', 'NAZRI OTHMAN']));
    expect(fuzzy).toEqual({ kind: 'near', ids: ['p1', 'p0'] });
  });

  it('offers every stored lecturer that passes, also a weaker one behind the better ones', () => {
    const got = matchLecturer('Ust Kamal Arifin', lecturers(['USTAZ KAMAL HASSAN', 'USTAZ KAMAL ARIFIN HASSAN', 'USTAZ KAMAL ARIFIN YUSOF', 'USTAZ ALI KARIM']));
    expect(got).toEqual({ kind: 'near', ids: ['p1', 'p2'] });
  });

  it('never shares an id between exact and near, and returns ids of the given records', () => {
    const existing = lecturers(['USTAZ ALI KARIM', 'USTAZ ALI KARIM YUSOF']);
    const got = matchLecturer('Ust Ali Karim', existing);
    expect(got).toEqual({ kind: 'exact', id: 'p0' });
  });

  it('does not change the stored list', () => {
    const existing = lecturers(['USTAZ ALI KARIM', 'USTAZ KAMAL']);
    const copy = JSON.stringify(existing);
    matchLecturer('Ust Kamal Hassan', existing);
    expect(JSON.stringify(existing)).toBe(copy);
  });

  it('a name of 500 characters returns in under 5 ms and never throws', () => {
    const long = `Ust ${'Abdulrahman '.repeat(42)}`.slice(0, 500);
    expect(long.length).toBe(500);
    const existing = lecturers(['USTAZ ABDULRAHMAN', 'USTAZ ALI KARIM']);
    matchLecturer(long, existing); // warm up
    const times: number[] = [];
    for (let i = 0; i < 5; i++) {
      const t0 = cpuMs();
      const m = matchLecturer(long, existing);
      times.push(cpuMs() - t0);
      expect(['exact', 'near', 'none']).toContain(m.kind);
    }
    expect(Math.min(...times)).toBeLessThan(5);
    const weird = 'x'.repeat(500);
    expect(() => matchLecturer(weird, lecturers([weird, long]))).not.toThrow();
    expect(() => matchLecturer(' '.repeat(500), existing)).not.toThrow();
  });

  it('a stored name of 500 characters never throws', () => {
    const long = `${'Karim '.repeat(90)}`.slice(0, 500);
    expect(() => matchLecturer('Ust Karim Ali', lecturers([long]))).not.toThrow();
  });

  it('direction control characters in a name do not change the result', () => {
    const existing = lecturers(['USTAZ ALI KARIM', 'USTAZ ALI KARIM YUSOF', 'USTAZ KAMAL']);
    for (const poster of ['Ust Ali Karim', 'Ust Kamal Ariffin', 'Rohaimi', 'Ust Nazri Othman']) {
      const marked = poster.split('').join('\u200E').replace(/^/, '\u202E') + '\u202C';
      expect(matchLecturer(marked, existing)).toEqual(matchLecturer(poster, existing));
    }
    const markedStored = lecturers(['\u202EUSTAZ ALI\u200B KARIM\u202C']);
    expect(matchLecturer('Ust Ali Karim', markedStored)).toEqual({ kind: 'exact', id: 'p0' });
  });

  it('1000 stored lecturers match in under 50 ms', () => {
    const first = ['Ali', 'Kamal', 'Hakim', 'Faizal', 'Nazri', 'Syukri', 'Iskandar', 'Zainal', 'Rohaimi', 'Salleh'];
    const second = ['Karim', 'Ariffin', 'Rahman', 'Othman', 'Bakri', 'Abidin', 'Yusof', 'Hassan', 'Idris', 'Tahir'];
    const names: string[] = [];
    for (let i = 0; i < 1000; i++) names.push(`USTAZ ${i % 3 === 0 ? 'MOHD ' : ''}${first[i % 10]!.toUpperCase()} ${second[Math.floor(i / 10) % 10]!.toUpperCase()}${i % 7 === 0 ? ' BIN ALI' : ''}`);
    const existing = lecturers(names);
    matchLecturer('Ust Kamal Ariffin', existing); // warm up
    // best of five rounds per poster
    const worst: number[] = [];
    for (const poster of ['Ust Kamal Ariffin', 'Ust Nazri Othman Idris', 'Ust Ali', 'Ust Dr Hakim Salleh']) {
      const rounds: number[] = [];
      for (let i = 0; i < 5; i++) {
        const t0 = cpuMs();
        matchLecturer(poster, existing);
        rounds.push(cpuMs() - t0);
      }
      worst.push(Math.min(...rounds));
    }
    expect(Math.max(...worst)).toBeLessThan(50);
  });

  it('keeps linking safe on a surau whose stored names are one short form', () => {
    // two different people sharing a common given name must never be linked by the given name alone
    const existing = lecturers(['USTAZ MOHD ALI', 'USTAZ ALI KARIM', 'USTAZ ALI HASSAN']);
    expect(matchLecturer('Ust Ali Zakaria', existing)).toEqual({ kind: 'none' });
  });
});

describe('displayLecturerName', () => {
  it('displayLecturerName: UST PROFDR MD ARIF KASMO becomes Ustaz Prof Dr Md Arif Kasmo', () => {
    expect(displayLecturerName('UST PROFDR MD ARIF KASMO')).toBe('Ustaz Prof Dr Md Arif Kasmo');
  });

  it('displayLecturerName keeps bin lower case', () => {
    expect(displayLecturerName('USTAZ AHMAD BIN ALI')).toBe('Ustaz Ahmad bin Ali');
    expect(displayLecturerName('ustazah aminah BINTI hassan')).toBe('Ustazah Aminah binti Hassan');
  });

  it('displayLecturerName does not respell a given name', () => {
    expect(displayLecturerName('Ust Md Abd Rahman')).toBe('Ustaz Md Abd Rahman');
    expect(displayLecturerName('ust. mohd faizal')).toBe('Ustaz Mohd Faizal');
    expect(displayLecturerName('Ust Muhd Ariffin')).toBe('Ustaz Muhd Ariffin');
    expect(displayLecturerName('Ust Nor Aisyah')).toBe('Ustaz Nor Aisyah');
  });

  it('writes the leading title in full', () => {
    expect(displayLecturerName('Ust Ali Karim')).toBe('Ustaz Ali Karim');
    expect(displayLecturerName('Ust. Ali Karim')).toBe('Ustaz Ali Karim');
    expect(displayLecturerName('Ustz Ali Karim')).toBe('Ustaz Ali Karim');
    expect(displayLecturerName('Ustzh Aminah')).toBe('Ustazah Aminah');
    expect(displayLecturerName('USTAZAH AMINAH HAKIM')).toBe('Ustazah Aminah Hakim');
  });

  it('splits glued titles and folds capitals', () => {
    expect(displayLecturerName('ProfDr Hakim Salleh')).toBe('Prof Dr Hakim Salleh');
    expect(displayLecturerName('DR.MOHAMAD ARIF')).toBe('Dr Mohamad Arif');
    expect(displayLecturerName('Ust.Ali Karim')).toBe('Ustaz Ali Karim');
    expect(displayLecturerName('UstAli Karim')).toBe('Ustaz Ali Karim');
    expect(displayLecturerName('ʜᴀᴋɪᴍ')).not.toBe('');
  });

  it('keeps abbreviations as written', () => {
    expect(displayLecturerName('hj kamal ARIFFIN')).toBe('Hj Kamal Ariffin');
    expect(displayLecturerName('IR HAKIM')).toBe('Ir Hakim');
    expect(displayLecturerName('Ust Hakim Salleh PHD')).toBe('Ustaz Hakim Salleh PhD');
  });

  it('keeps hyphens and apostrophes and initials', () => {
    expect(displayLecturerName('Ust ABDUL-RAHMAN')).toBe('Ustaz Abdul-Rahman');
    expect(displayLecturerName("Ust MA'RUF")).toBe("Ustaz Ma'ruf");
    expect(displayLecturerName('Ust A. Karim')).toBe('Ustaz A. Karim');
    expect(displayLecturerName('Ust M.A. Karim')).toBe('Ustaz M. A. Karim');
  });

  it('does not split a name that starts like a title', () => {
    expect(displayLecturerName('Ust KHALID IRFAN')).toBe('Ustaz Khalid Irfan');
    expect(displayLecturerName('Ust TANZIL')).toBe('Ustaz Tanzil');
  });

  it('cleans control characters, folds white space and cuts to 120 characters', () => {
    expect(displayLecturerName('\u202EUst\u200B  Ali \n Karim\u202C')).toBe('Ustaz Ali Karim');
    expect(displayLecturerName('')).toBe('');
    expect(displayLecturerName('   ')).toBe('');
    const long = displayLecturerName(`Ust ${'abcdefgh '.repeat(40)}`);
    expect([...long].length).toBeLessThanOrEqual(120);
    expect(long.endsWith(' ')).toBe(false);
  });

  it('is stable: a stored display form matches itself exactly', () => {
    for (const poster of ['UST PROFDR MD ARIF KASMO', 'Ust Ali Karim', 'USTAZAH NUR AISYAH BINTI HASSAN', 'ust. dr. hakim salleh']) {
      const stored = displayLecturerName(poster);
      expect(displayLecturerName(stored)).toBe(stored);
      expect(matchLecturer(poster, lecturers([stored]))).toEqual({ kind: 'exact', id: 'p0' });
    }
  });
});
