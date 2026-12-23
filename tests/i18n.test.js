import { beforeAll, describe, expect, it } from 'vitest';

beforeAll(async () => {
  await import('../assets/i18n/site.js');
});

describe('site localization dictionary', () => {
  it('provides the same translation keys in Chinese and English', () => {
    const dictionaries = window.Aloop.i18n.dict;
    const zhKeys = Object.keys(dictionaries.zh).sort();
    const enKeys = Object.keys(dictionaries.en).sort();
    expect(zhKeys.length).toBeGreaterThan(0);
    expect(zhKeys).toEqual(enKeys);
  });

  it('does not reveal whether a signup email is already registered', () => {
    const { zh, en } = window.Aloop.i18n.dict;
    expect(zh['auth.signupSent']).toBe('如果该邮箱尚未注册，你将收到邮件；否则请登录或重置密码。');
    expect(en['auth.signupSent']).toMatch(/if this email is not registered/i);
    expect(en['auth.signupSent']).toMatch(/otherwise.*log in.*reset/i);
    expect(zh['auth.signupSent']).not.toContain('{email}');
    expect(en['auth.signupSent']).not.toContain('{email}');
  });
});
