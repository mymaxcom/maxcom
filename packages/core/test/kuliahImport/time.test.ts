import { describe, expect, it } from 'vitest';
import { lectureTime, nearestSlot, parseClock, slotFromLabel } from '../../src/kuliahImport/index.ts';

describe('lectureTime', () => {
  it('lectureTime rounds up 05:56 plus 15 to 06:15', () => expect(lectureTime('05:56', 15, 5)).toBe('06:15'));
  it('lectureTime rounds up 19:07 plus 15 to 19:25', () => expect(lectureTime('19:07', 15, 5)).toBe('19:25'));
  it('lectureTime leaves an exact multiple alone', () => expect(lectureTime('19:05', 15, 5)).toBe('19:20'));
  it('lectureTime with round 0 adds the gap only', () => expect(lectureTime('19:07', 15, 0)).toBe('19:22'));
  it('rounds to 10 minutes', () => expect(lectureTime('19:07', 15, 10)).toBe('19:30'));
  it('gives null past 23:59 and for a bad input', () => {
    expect(lectureTime('23:50', 15, 5)).toBeNull();
    expect(lectureTime('nope', 15, 5)).toBeNull();
  });
});

describe('parseClock', () => {
  it('parseClock reads 8.30 malam as 20:30', () => expect(parseClock('8.30 malam')).toBe('20:30'));
  it('reads the other printed forms', () => {
    expect(parseClock('20:30')).toBe('20:30');
    expect(parseClock('9 pagi')).toBe('09:00');
    expect(parseClock('9.00 mlm')).toBe('21:00');
    expect(parseClock('5:45 ptg')).toBe('17:45');
    expect(parseClock('12 tengah hari')).toBe('12:00');
    expect(parseClock('12 malam')).toBe('00:00');
  });
  it('gives null when there is none or it is not a real time', () => {
    expect(parseClock(null)).toBeNull();
    expect(parseClock('')).toBeNull();
    expect(parseClock('selepas maghrib')).toBeNull();
    expect(parseClock('25:00')).toBeNull();
    expect(parseClock('8.75 malam')).toBeNull();
    expect(parseClock('8.30')).toBeNull();
  });
});

describe('slotFromLabel', () => {
  it('slotFromLabel reads Kuliah Maghrib', () => expect(slotFromLabel('Kuliah Maghrib')).toBe('maghrib'));
  it('reads the other prayers and spellings', () => {
    expect(slotFromLabel('Kuliah Subuh')).toBe('subuh');
    expect(slotFromLabel('Kuliah Zuhur')).toBe('zohor');
    expect(slotFromLabel('Kuliah Zohor')).toBe('zohor');
    expect(slotFromLabel('kuliah asar')).toBe('asar');
    expect(slotFromLabel("Selepas Isya'")).toBe('isyak');
    expect(slotFromLabel('Isyak')).toBe('isyak');
  });
  it('gives null for no prayer word', () => {
    expect(slotFromLabel('Kuliah')).toBeNull();
    expect(slotFromLabel('')).toBeNull();
  });
});

describe('nearestSlot', () => {
  const day = { subuh: '05:56', zohor: '13:10', asar: '16:20', maghrib: '19:07', isyak: '20:18' } as const;
  it('takes the latest prayer at or before the time within 120 minutes', () => {
    expect(nearestSlot('20:30', day)).toBe('isyak');
    expect(nearestSlot('19:30', day)).toBe('maghrib');
    expect(nearestSlot('06:15', day)).toBe('subuh');
  });
  it('gives lain when none is that close or there are no times', () => {
    expect(nearestSlot('10:00', day)).toBe('lain');
    expect(nearestSlot('20:30', null)).toBe('lain');
  });
});
