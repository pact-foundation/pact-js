import * as MatchersV3 from '../v3/matchers';
import { XmlBuilder } from './xmlBuilder';
import type { XmlAttributes } from './xmlElement';

describe('xml builder', () => {
  describe('build', () => {
    it('includes the attributes given as a Map', () => {
      const body = new XmlBuilder('1.0', 'UTF-8', 'catalogue').build((el) => {
        el.setAttributes(new Map([['version', '2']]));
        el.eachLike('book', new Map([['id', '1']]), (book) => {
          book.appendElement('title', new Map([['lang', 'en']]), 'Pact');
        });
      });

      expect(JSON.parse(body)).toEqual({
        root: {
          name: 'catalogue',
          attributes: { version: '2' },
          children: [
            {
              'pact:matcher:type': 'type',
              examples: 1,
              value: {
                name: 'book',
                attributes: { id: '1' },
                children: [
                  {
                    name: 'title',
                    attributes: { lang: 'en' },
                    children: [{ content: 'Pact' }],
                  },
                ],
              },
            },
          ],
        },
      });
    });

    it.each([
      [undefined, { examples: 1 }],
      [{ examples: 3 }, { examples: 3 }],
      [{ min: 2 }, { min: 2, examples: 2 }],
      [{ min: 0 }, { min: 0, examples: 1 }],
      [{ max: 4 }, { max: 4, examples: 1 }],
      [
        { min: 2, max: 5, examples: 3 },
        { min: 2, max: 5, examples: 3 },
      ],
    ])('passes the eachLike options %j to the matcher', (options, expected) => {
      const body = new XmlBuilder('1.0', 'UTF-8', 'catalogue').build((el) => {
        el.eachLike('book', new Map(), undefined, options);
      });

      expect(JSON.parse(body).root.children).toEqual([
        {
          'pact:matcher:type': 'type',
          value: { name: 'book', attributes: {}, children: [] },
          ...expected,
        },
      ]);
    });

    it('includes the attributes given as a plain object', () => {
      const attributes = {
        id: MatchersV3.integer(1),
        type: 'activity',
      } as unknown as XmlAttributes;
      const body = new XmlBuilder('1.0', 'UTF-8', 'project').build((el) => {
        el.setAttributes(attributes);
      });

      expect(JSON.parse(body).root.attributes).toEqual({
        id: { 'pact:matcher:type': 'integer', value: 1 },
        type: 'activity',
      });
    });
  });
});
