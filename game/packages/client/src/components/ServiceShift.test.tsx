/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O5-26 | docs/BACKLOG.md#O5-43 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DESIGN_SYSTEM_APP.md §§14.153, 14.191 */
/** @verifies docs/BACKLOG.md#O5-26 | docs/BACKLOG.md#O5-43 | docs/DESIGN_GUIDE.md §3.4.1 | docs/MANUAL_PLAN.md §§10.132, 10.169 */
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
  it.each([['en', 'People past the mark add nothing.', '3k add nothing here.', 'Best crew'],
    ['fr', 'Au-delà du repère, le personnel n’apporte rien.', '3k n’apportent rien ici.',
      'Meilleure équipe']] as const)(
    'marks the recommended staff and counts the idle hands · %s', (lang, rule, idle, key) => {
      const shown = read({ value: 10, rule: 'capped' }, lang);
      expect(shown).toContain(key);
      expect(shown).toContain(idle);
      // Exactly the recommended staff: the mark is enough, no sentence.
      expect(read({ value: 7, rule: 'capped' }, lang)).not.toContain('crew-slider__note');
      expect(read({ value: 10, rule: 'capped', pooled: true }, lang)).toContain(rule);
    });

  it('does not count idle hands while some of the crew sleep or another building shares the service', () => {
    const shown = read({ value: 10, rule: 'capped', pooled: true });
    expect(shown).toContain('People past the mark add nothing.');
    expect(shown).not.toContain('add nothing here');
  });

  it('marks the whole hands that give full service, never one above', () => {
    // 0.7 × 9 = 6.3: the sixth worker gives full service.
    expect(read({ optimal: 9, value: 10, rule: 'capped' })).toContain('Best crew');
    expect(read({ optimal: 9, value: 10, rule: 'capped' })).toContain('4k add nothing here.');
  });

  it('says that a military line slows with too many people, as an industry does', () => {
    const shown = read({ value: 10, rule: 'curve' });
    expect(shown).toContain('Past the mark, the work slows down.');
    expect(shown).toContain('Best crew');
    expect(shown).not.toContain('add nothing');
  });

  it('says that a crew changes nothing in a house without a service, with no mark', () => {
    const shown = read({ value: 3, rule: 'free' });
    expect(shown).toContain('A crew changes nothing here.');
    expect(shown).not.toContain('Best crew');
    expect(shown).not.toContain('hw-mark');
  });
});
