import type { ConsumerInteraction } from '@pact-foundation/pact-core';
import { convertStatusMatcherToFFI } from '../common/matchingRules';
import * as MatchersV3 from './matchers';
import type { Matcher, TemplateHeaders, V3Request, V3Response } from './types';

type TemplateHeaderArrayValue = string[] | Matcher<string>[];

export const setRequestDetails = (
  interaction: ConsumerInteraction,
  req: V3Request,
): void => {
  interaction.withRequest(
    req.method,
    MatchersV3.matcherValueOrString(req.path),
  );
  for (const [k, v] of Object.entries(req.headers ?? {})) {
    if (Array.isArray(v)) {
      (v as TemplateHeaderArrayValue).forEach((header, index) => {
        interaction.withRequestHeader(
          k,
          index,
          MatchersV3.matcherValueOrString(header),
        );
      });
    } else {
      interaction.withRequestHeader(k, 0, MatchersV3.matcherValueOrString(v));
    }
  }

  for (const [k, v] of Object.entries(req.query ?? {})) {
    if (Array.isArray(v)) {
      (v as unknown[]).forEach((vv, i) => {
        interaction.withQuery(k, i, MatchersV3.matcherValueOrString(vv));
      });
    } else {
      interaction.withQuery(k, 0, MatchersV3.matcherValueOrString(v));
    }
  }
};

export const setResponseDetails = (
  interaction: ConsumerInteraction,
  res: V3Response,
): void => {
  interaction.withStatus(MatchersV3.reify<number>(res.status));

  if (MatchersV3.isStatusCodeMatcher(res.status)) {
    interaction.withResponseMatchingRules(
      JSON.stringify(convertStatusMatcherToFFI(res.status)),
    );
  }

  for (const [k, v] of Object.entries(res.headers ?? {})) {
    if (Array.isArray(v)) {
      (v as TemplateHeaderArrayValue).forEach((header, index) => {
        interaction.withResponseHeader(
          k,
          index,
          MatchersV3.matcherValueOrString(header),
        );
      });
    } else {
      interaction.withResponseHeader(k, 0, MatchersV3.matcherValueOrString(v));
    }
  }
};

export const contentTypeFromHeaders = (
  headers: TemplateHeaders | undefined,
  defaultContentType: string,
): string => {
  let contentType: string | Matcher<string> = defaultContentType;
  for (const [k, v] of Object.entries(headers ?? {})) {
    if (`${k}`.toLowerCase() === 'content-type') {
      const headerValue = Array.isArray(v) ? v[0] : v;
      contentType = MatchersV3.isMatcher(headerValue)
        ? MatchersV3.matcherValueOrString(headerValue.value)
        : MatchersV3.matcherValueOrString(headerValue);
    }
  }

  return contentType;
};
