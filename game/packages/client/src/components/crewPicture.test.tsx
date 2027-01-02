/** @spec docs/BACKLOG.md#O1-68 | docs/DESIGN_SYSTEM_APP.md §14.120 */
/** @verifies docs/BACKLOG.md#O1-68 | docs/ASSET_PIPELINE.md §10.14 | docs/DESIGN_SYSTEM_APP.md §14.120 | docs/DAT.md §14.102 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { FACES_PER_LOOK, GENDERS, PEOPLES, POD_ROLES } from '@atg/shared';
import { LanguageScope } from '../i18n/session';
import { CrewPortrait } from './CrewPortrait';
import { DRAWN_FACES, crewPicture, faceFile } from './crewPicture';

const everyFace = PEOPLES.flatMap((people) => POD_ROLES.flatMap((role) => GENDERS.flatMap((gender) =>
  Array.from({ length: FACES_PER_LOOK }, (_, i) => ({ people, role, gender, face: i + 1 })))));
const root = new URL('../../public/generated/', import.meta.url);

describe('the picture of a character', () => {
  it('takes the drawn face as soon as it exists', () => {
    const person = { people: 'vess', role: 'pilot', gender: 'androgynous', face: 2 };
    expect(crewPicture(person, new Set(['vess-pilot-androgynous-2']))).toEqual({
      backgroundImage: 'url(/generated/crew/vess-pilot-androgynous-2.webp)', backgroundSize: 'cover', backgroundPosition: 'center',
    });
  });

  it('keeps the present picture of the people and the role until then', () => {
    const present = { backgroundImage: 'url(/generated/crew-vess.webp)', backgroundSize: '300% 200%', backgroundPosition: '100% 100%' };
    const person = { people: 'vess', role: 'scientist' };
    for (const gender of GENDERS) for (const face of [1, 2, 3, 99])
      expect(crewPicture({ ...person, gender, face }, new Set())).toEqual(present);
    // A neighbour's face is not a substitute.
    expect(crewPicture({ ...person, gender: 'she', face: 1 }, new Set(['vess-scientist-she-2']))).toEqual(present);
    expect(crewPicture(person)).toEqual(present);
    expect(crewPicture({ people: 'nobody', role: 'scientist' })).toBeNull();
    expect(crewPicture({ people: 'vess', role: 'cook' })).toBeNull();
  });

  it('lists exactly the files of the directory, all of them wanted', () => {
    const directory = new URL('crew/', root);
    const files = existsSync(directory) ? readdirSync(directory) : [];
    expect([...DRAWN_FACES].map((name) => name + '.webp').sort()).toEqual(files.sort());
    const wanted = new Set(everyFace.map(faceFile));
    for (const name of DRAWN_FACES) expect(wanted.has(name)).toBe(true);
    for (const people of PEOPLES) expect(existsSync(new URL(`crew-${people}.webp`, root))).toBe(true);
  });

  it('asks the image agent for every face, and for no other', () => {
    const order = readFileSync(new URL('../../../../../docs/ASSET_PIPELINE.md', import.meta.url), 'utf8');
    const asked = [...order.matchAll(/^\| `crew\/([a-z0-9-]+)\.webp` \| (\w+) \| (\w+) \| (\w+) \| (\d) \|$/gm)]
      .map(([, name, people, role, gender, face]) => ({ name, people, role, gender, face: Number(face) }));
    expect(asked).toEqual(everyFace.map((person) => ({ name: faceFile(person), ...person })));
    expect(asked).toHaveLength(162);
  });

  it('is named in the words of the person', () => {
    const name = (lang: 'en' | 'fr', gender?: string) => /aria-label="([^"]+)"/.exec(renderToStaticMarkup(
      <LanguageScope lang={lang}><CrewPortrait people="human" role="engineer" rarity="uncommon" gender={gender} face={1} /></LanguageScope>))?.[1];
    expect(name('fr', 'she')).toBe('Humaine · ingénieure · peu commune');
    expect(name('fr', 'he')).toBe('Humain · ingénieur · peu commun');
    expect(name('fr', 'androgynous')).toBe('Peuple humain · spécialiste technique · peu ordinaire');
    expect(name('fr')).toBe(name('fr', 'androgynous'));
    for (const gender of [...GENDERS, undefined]) expect(name('en', gender)).toBe('Human · engineer · uncommon');
  });
});
