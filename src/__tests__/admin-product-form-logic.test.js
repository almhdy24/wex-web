import { describe, it, expect } from 'vitest';
import { buildProductName, properCase, typoWarning, duplicateWarning } from '../pages/admin/productForm/formLogic';

describe('names and typo guard', () => {
  it('builds a properly-cased name from brand + model', () => {
    expect(buildProductName('HP', 'probook 440 g7')).toBe('HP ProBook 440 G7');
    expect(buildProductName('Dell', 'Dell Latitude 5420')).toBe('Dell Latitude 5420');
    expect(properCase('lenovo thinkpad t480')).toBe('Lenovo ThinkPad T480');
  });
  it('flags BROPOOK as a near miss of ProBook, but not correct names', () => {
    expect(typoWarning('HP BROPOOK 440 G7')).toMatch(/ProBook/);
    expect(typoWarning('HP ProBook 440 G7')).toBeNull();
  });
  it('warns on near-identical existing names', () => {
    expect(duplicateWarning('HP ProBook 440 G7', ['HP Probook 440 G7', 'Dell XPS'])).toMatch(/HP Probook 440 G7/);
    expect(duplicateWarning('Lenovo T14', ['HP ProBook 440 G7'])).toBeNull();
  });
});
