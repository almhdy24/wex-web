import { describe, it, expect } from 'vitest';
import { canonicalKey, matchOption } from '../utils/specNormalize';

const gb = (xs) => xs.map((v) => ({ value: String(v), label: v >= 1024 ? `${v / 1024} TB` : `${v} GB` }));
const RAM = gb([4, 8, 16, 32, 64]);
const STORAGE = gb([128, 256, 512, 1024, 2048]);
const GENS = Array.from({ length: 11 }, (_, i) => ({ value: String(i + 4), label: `الجيل ${i + 4}` }));
const SCREEN = ['11.6', '13.3', '14', '15.6', '17.3'].map((v) => ({ value: v, label: `${v} بوصة` }));

describe('matchOption', () => {
  it('maps spelling variants of RAM to the canonical option', () => {
    ['32GB', '32 gb', '32Gb', '32 GB', '٣٢ غيغا', '32g', '32'].forEach((x) => expect(matchOption(RAM, x)).toBe('32'));
  });
  it('maps storage in GB and TB', () => {
    expect(matchOption(STORAGE, '256GB')).toBe('256');
    expect(matchOption(STORAGE, '1TB')).toBe('1024');
    expect(matchOption(STORAGE, '1 tb')).toBe('1024');
    expect(matchOption(STORAGE, '2 تيرا')).toBe('2048');
    expect(matchOption(STORAGE, '1024GB')).toBe('1024');
  });
  it('maps screen sizes and generations', () => {
    expect(matchOption(SCREEN, '15.6"')).toBe('15.6');
    expect(matchOption(SCREEN, '15,6 inch')).toBe('15.6');
    expect(matchOption(SCREEN, '14')).toBe('14');
    expect(matchOption(GENS, '10th gen')).toBe('10');
    expect(matchOption(GENS, 'الجيل ١٠')).toBe('10');
    expect(matchOption(GENS, 'G8')).toBe('8');
  });
  it('matches Arabic labels loosely', () => {
    const o = [{ value: 'black', label: 'أسود' }, { value: 'white', label: 'أبيض' }];
    expect(matchOption(o, 'اسود')).toBe('black');
  });
  it('returns null for unknown or empty values and never guesses', () => {
    expect(matchOption(RAM, '24GB')).toBeNull();
    expect(matchOption(RAM, '')).toBeNull();
    expect(matchOption([{ value: 'a', label: '8' }, { value: 'b', label: '8 GB' }], '8')).toBe('a');
    expect(matchOption([{ value: 'a', label: '8 GB' }, { value: 'b', label: '8GB' }], '8gb')).toBeNull();
  });
  it('canonicalKey is stable', () => {
    expect(canonicalKey('32GB')).toBe(canonicalKey('٣٢ g'));
  });
});
