import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const source = readFileSync(join(process.cwd(), 'experiments/believe/runtime.js'), 'utf8');

describe('beLieve experiment content', () => {
  it('does not describe strawberries as botanically berries in the practice item', () => {
    expect(source).not.toContain('草莓属于浆果');
    expect(source).toContain('从植物学上说，香蕉是一种浆果。');
  });

  it('phrases the sugar item as parental expectation rather than anchoring', () => {
    expect(source).not.toContain('锚定效应');
    expect(source).toContain('家长若抱有这种预期，就更容易觉得孩子闹。');
  });

  it('bumps APP_VERSION for the wording change while keeping the schema', () => {
    expect(source).toContain('const APP_VERSION = "0.2.1";');
    expect(source).toContain('schema: 3');
  });
});
