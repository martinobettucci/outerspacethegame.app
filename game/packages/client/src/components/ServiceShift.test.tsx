/** @spec docs/BACKLOG.md#O5-26 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DESIGN_SYSTEM_APP.md §14.153 */
/** @verifies docs/BACKLOG.md#O5-26 | docs/DESIGN_GUIDE.md §3.4.1 | docs/MANUAL_PLAN.md §10.132 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LanguageScope } from '../i18n/session';
import { ServiceShift } from './ServiceShift';

const read = (props: Partial<React.ComponentProps<typeof ServiceShift>>, lang: 'en' | 'fr' = 'en') =>
  renderToStaticMarkup(<LanguageScope lang={lang}>
    <ServiceShift current={10} optimal={10} assigned={10} adults={40} value={10}
      edit={() => {}} commit={() => {}} {...props} />
  </LanguageScope>).replace(/\u00a0|\u202f/g, ' ');

describe('what extra people do on the staff setting of a service (O5.26)', () => {
  it.each([['en', 'Full service from 7k. More bring nothing.', '3k of them add nothing here and would be more useful elsewhere.'],
    ['fr', 'Plein service à partir de 7k. Au-delà, personne n’apporte rien.',
      'Dont 3k sans effet ici : ces personnes serviraient mieux ailleurs.']] as const)(
    'gives the recommended staff and counts the idle hands · %s', (lang, rule, idle) => {
      const shown = read({ value: 10, rule: 'capped' }, lang);
      expect(shown).toContain(rule);
      expect(shown).toContain(idle);
      // Exactly the recommended staff: the rule, no count.
      expect(read({ value: 7, rule: 'capped' }, lang)).not.toContain(idle.slice(-20));
      expect(read({ value: 7, rule: 'capped' }, lang)).toContain(rule);
    });

  it('does not count idle hands while some of the crew sleep or another building shares the service', () => {
    const shown = read({ value: 10, rule: 'capped', pooled: true });
    expect(shown).toContain('Full service from 7k.');
    expect(shown).not.toContain('of them add nothing');
  });

  it('offers the recommended staff as its target, never a hand above it', () => {
    // 0.7 × 9 = 6.3: the sixth worker gives full service.
    expect(read({ optimal: 9, value: 10, rule: 'capped' })).toContain('Target 6k');
    expect(read({ optimal: 9, value: 10, rule: 'capped' })).toContain('Full service from 6k.');
  });

  it('says that a military line slows with too many people, as an industry does', () => {
    const shown = read({ value: 10, rule: 'curve' });
    expect(shown).toContain('Best at 7k. Above that the work slows down, as in an industry.');
    expect(shown).not.toContain('bring nothing');
  });

  it('says that the crew of a house with no delay changes nothing', () => {
    const shown = read({ value: 3, rule: 'free' });
    expect(shown).toContain('The crew changes nothing here.');
    expect(shown).toContain('These 3k would be more useful elsewhere.');
    expect(shown).not.toContain('Target');
  });
});
