import type { MatchingResult } from '@pact-foundation/pact-core';
import {
  displayQuery,
  displayRequest,
  generateMockServerError,
} from './display';

describe('V3 Display helpers', () => {
  describe('#displayQuery', () => {
    it('formats single and repeated query parameters', () => {
      expect(
        displayQuery({
          foo: ['bar'],
          tag: ['alpha', 'beta'],
        }),
      ).toBe('foo=bar&tag=alpha&tag=beta');
    });

    it('returns an empty string for an empty query object', () => {
      expect(displayQuery({})).toBe('');
    });

    it('omits keys whose value array is empty', () => {
      expect(displayQuery({ empty: [], active: ['true'] })).toBe('active=true');
    });
  });

  describe('#displayRequest', () => {
    it('formats method, path, query string, indented headers, and body', () => {
      const output = displayRequest(
        {
          method: 'POST',
          path: '/orders',
          query: { page: ['1'], filter: ['open', 'pending'] },
          headers: {
            accept: ['application/json'],
            'x-multi': ['one', 'two'],
          },
          body: 'hello-world-payload-12345',
        },
        '  ',
      );

      expect(output).toBe(
        [
          '',
          '  Method: POST\n  Path: /orders',
          '  Query String: page=1&filter=open&filter=pending',
          '  Headers:\n    accept: application/json\n    x-multi: one,two',
          '  Body: "hello-world-payload... (27 length)',
        ].join('\n'),
      );
    });

    it('omits optional sections when query, headers, and body are absent', () => {
      const output = displayRequest({
        method: 'GET',
        path: '/health',
      });

      expect(output).toBe('\nMethod: GET\nPath: /health');
    });
  });

  describe('#generateMockServerError', () => {
    it('formats missing-request and request-not-found entries with query and headers', () => {
      const mismatches: MatchingResult[] = [
        {
          type: 'request-not-found',
          method: 'GET',
          path: '/items',
          request: {
            method: 'GET',
            path: '/items',
            query: { q: ['pact'] },
            headers: { host: ['localhost'] },
          },
        },
        {
          type: 'missing-request',
          method: 'DELETE',
          path: '/items/1',
          request: {
            method: 'DELETE',
            path: '/items/1',
          },
        },
      ];

      const report = generateMockServerError(mismatches, '\t');

      expect(report).toContain(
        '0) The following request was not expected: \n\t    Method: GET\n\t    Path: /items\n\t    Query String: q=pact\n\t    Headers:\n\t      host: localhost',
      );
      expect(report).toContain(
        '1) The following request was expected but not received: \n\t    Method: DELETE\n\t    Path: /items/1',
      );
    });
  });
});
