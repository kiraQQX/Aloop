import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const source = readFileSync(join(process.cwd(), 'experiments/believe/runtime.js'), 'utf8');

describe('beLieve experiment content', () => {
  it('does not describe strawberries as botanically berries in the practice item', () => {
    expect(source).not.toContain('草莓属于浆果');
    expect(source).toContain('从植物学上说，香蕉是一种浆果。');
  });
});
