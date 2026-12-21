import type { ConsumerInteraction } from '@pact-foundation/pact-core';
import type { Matcher, TemplateHeaders, TemplateQuery } from '../../v3';
import { matcherValueOrString } from '../../v3/matchers';
import type { TemplateHeaderArrayValue } from '../http/types';
import type { V4GraphQLRequestBuilder } from './types';

export class GraphQLRequestBuilder implements V4GraphQLRequestBuilder {
  // tslint:disable:no-empty-function
  constructor(protected interaction: ConsumerInteraction) {}

  query(query: TemplateQuery): V4GraphQLRequestBuilder {
    for (const [k, v] of Object.entries(query)) {
      if (Array.isArray(v)) {
        (v as unknown[]).forEach((vv, i) => {
          this.interaction.withQuery(k, i, matcherValueOrString(vv));
        });
      } else {
        this.interaction.withQuery(k, 0, matcherValueOrString(v));
      }
    }

    return this;
  }

  headers(headers: TemplateHeaders): V4GraphQLRequestBuilder {
    for (const [k, v] of Object.entries(headers)) {
      if (Array.isArray(v)) {
        (v as TemplateHeaderArrayValue).forEach(
          (header: string | Matcher<string>, index: number) => {
            this.interaction.withRequestHeader(
              `${k}`,
              index,
              matcherValueOrString(header),
            );
          },
        );
      } else {
        this.interaction.withRequestHeader(`${k}`, 0, matcherValueOrString(v));
      }
    }

    return this;
  }
}
