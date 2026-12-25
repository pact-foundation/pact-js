import type { ConsumerInteraction } from '@pact-foundation/pact-core';
import { vi } from 'vitest';
import { regex } from '../dsl/matchers';
import {
  contentTypeFromHeaders,
  setQuery,
  setRequestDetails,
  setResponseDetails,
} from './ffi';

describe('Pact FFI', () => {
  describe('#contentTypeFromHeaders', () => {
    ['content-type', 'Content-Type', 'CONTent-TYPE'].forEach((t) => {
      describe(`when the "${t}" header is set`, () => {
        it('detects the content type from the header', () => {
          const headers = { [t]: 'some-mime-type' };
          expect(contentTypeFromHeaders(headers, 'application/json')).toBe(
            'some-mime-type',
          );
        });
      });
    });

    describe('when the content-type header is a matcher', () => {
      const matcher = regex({
        generate: 'application/json',
        matcher: '^application/json(;\\s?charset=[\\w-]+)?$',
      });

      it('uses the example value of the matcher', () => {
        expect(
          contentTypeFromHeaders({ 'Content-Type': matcher }, 'text/plain'),
        ).toBe('application/json');
      });

      it('uses the first value when the header is an array', () => {
        expect(
          contentTypeFromHeaders({ 'Content-Type': [matcher] }, 'text/plain'),
        ).toBe('application/json');
      });
    });

    describe(`when the no content-type header is set`, () => {
      it('uses a default', () => {
        expect(contentTypeFromHeaders({}, 'application/json')).toBe(
          'application/json',
        );
      });
    });
  });

  describe('with a content-type header matcher and a body', () => {
    const headers = {
      'Content-Type': regex({
        generate: 'application/json',
        matcher: '^application/json(;\\s?charset=[\\w-]+)?$',
      }),
    };
    const body = { foo: 'bar' };

    it('sets the request body with the example content type', () => {
      const withRequestBody = vi.fn();
      const interaction = {
        withRequest: vi.fn(),
        withRequestBody,
        withRequestHeader: vi.fn(),
      } as unknown as ConsumerInteraction;

      setRequestDetails(interaction, {
        method: 'POST',
        path: '/',
        headers,
        body,
      });

      expect(withRequestBody).toHaveBeenCalledWith(
        JSON.stringify(body),
        'application/json',
      );
    });

    it('sets the response body with the example content type', () => {
      const withResponseBody = vi.fn();
      const interaction = {
        withStatus: vi.fn(),
        withResponseBody,
        withResponseHeader: vi.fn(),
      } as unknown as ConsumerInteraction;

      setResponseDetails(interaction, { status: 200, headers, body });

      expect(withResponseBody).toHaveBeenCalledWith(
        JSON.stringify(body),
        'application/json',
      );
    });
  });

  describe('#setQuery', () => {
    describe('with array values', () => {
      it('calls the query ffi function for each value', () => {
        const queryMock = vi.fn();

        const interaction = {
          withQuery: queryMock,
        } as unknown as ConsumerInteraction;
        const query = {
          foo: ['bar', 'baz'],
        };
        setQuery(interaction, query);
        expect(queryMock).toHaveBeenCalledTimes(2);
        expect(queryMock).toHaveBeenCalledWith('foo', 0, 'bar');
        expect(queryMock).toHaveBeenCalledWith('foo', 1, 'baz');
      });
    });

    describe('with single values', () => {
      it('calls the query ffi function for each value', () => {
        const queryMock = vi.fn();

        const interaction = {
          withQuery: queryMock,
        } as unknown as ConsumerInteraction;
        const query = {
          foo: 'bar',
        };
        setQuery(interaction, query);
        expect(queryMock).toHaveBeenCalledOnce();
        expect(queryMock).toHaveBeenCalledWith('foo', 0, 'bar');
      });
    });

    describe('with array and single values', () => {
      it('calls the query ffi function for each value', () => {
        const queryMock = vi.fn();

        const interaction = {
          withQuery: queryMock,
        } as unknown as ConsumerInteraction;
        const query = {
          foo: 'bar',
          baz: ['bat', 'foo'],
        };
        setQuery(interaction, query);
        expect(queryMock).toHaveBeenCalledTimes(3);
        expect(queryMock).toHaveBeenCalledWith('foo', 0, 'bar');
        expect(queryMock).toHaveBeenCalledWith('baz', 0, 'bat');
        expect(queryMock).toHaveBeenCalledWith('baz', 1, 'foo');
      });
    });
  });
});
