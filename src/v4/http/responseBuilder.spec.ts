import type { ConsumerInteraction } from '@pact-foundation/pact-core';
import { vi } from 'vitest';
import { MatchersV3 } from '../../v3';
import { XmlBuilder } from '../../v4';
import { ResponseBuilder } from './responseBuilder';

describe('V4 ResponseBuilder', () => {
  let withResponseBody: ReturnType<typeof vi.fn>;
  let withResponseHeader: ReturnType<typeof vi.fn>;
  let interaction: ConsumerInteraction;
  let builder: ResponseBuilder;

  beforeEach(() => {
    withResponseBody = vi.fn();
    withResponseHeader = vi.fn();
    interaction = {
      withResponseBody,
      withResponseHeader,
    } as unknown as ConsumerInteraction;
    builder = new ResponseBuilder(interaction);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('#headers', () => {
    it('sets each value of an array header at its own index', () => {
      builder.headers({ 'Set-Cookie': ['a=1', 'b=2'] });

      expect(withResponseHeader.mock.calls).toEqual([
        ['Set-Cookie', 0, 'a=1'],
        ['Set-Cookie', 1, 'b=2'],
      ]);
    });

    it('supports matchers in an array header', () => {
      const matcher = MatchersV3.string('no-cache');

      builder.headers({ 'Cache-Control': [matcher, 'no-store'] });

      expect(withResponseHeader.mock.calls).toEqual([
        ['Cache-Control', 0, JSON.stringify(matcher)],
        ['Cache-Control', 1, 'no-store'],
      ]);
    });

    it('sets a single value at index 0', () => {
      builder.headers({ 'X-Request-Id': 'abc' });

      expect(withResponseHeader.mock.calls).toEqual([
        ['X-Request-Id', 0, 'abc'],
      ]);
    });
  });

  describe('#xmlBody', () => {
    it('calls withResponseBody with application/xml content type', () => {
      const body = new XmlBuilder('1.0', 'UTF-8', 'root').build((el) => {
        el.appendElement('item', new Map(), 'value');
      });

      builder.xmlBody(body);

      expect(withResponseBody).toHaveBeenCalledOnce();
      expect(withResponseBody).toHaveBeenCalledWith(body, 'application/xml');
    });

    it('supports XmlBuilder with matchers', () => {
      const body = new XmlBuilder('1.0', 'UTF-8', 'items').build((el) => {
        el.eachLike('item', new Map(), (item) => item.appendText('value'));
      });

      builder.xmlBody(body);

      expect(withResponseBody).toHaveBeenCalledOnce();
      expect(withResponseBody).toHaveBeenCalledWith(body, 'application/xml');
    });

    it('returns the builder for chaining', () => {
      const body = new XmlBuilder('1.0', 'UTF-8', 'root').build(() => {});

      const result = builder.xmlBody(body);

      expect(result).toBe(builder);
    });
  });
});
