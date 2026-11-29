/**
 * Pact GraphQL module.
 *
 * @module GraphQL
 */
import { extend, isNil } from 'lodash';
import {
  escapeGraphQlQuery,
  type GraphQLVariables,
  validateQuery,
} from '../common/graphQL/graphQL';
import { OperationType } from '../common/graphQL/types';
import ConfigurationError from '../errors/configurationError';
import GraphQLQueryError from '../errors/graphQLQueryError';
import { Interaction, type InteractionStateComplete } from './interaction';
import { regex } from './matchers';

/**
 * GraphQL interface
 */
export class GraphQLInteraction extends Interaction {
  protected operation?: string | null = undefined;

  protected variables?: GraphQLVariables = undefined;

  protected query!: string;

  /**
   * The type of GraphQL operation. Generally not required.
   */
  public withOperation(operation: string | null): this {
    this.operation = operation;

    return this;
  }

  /**
   * Any variables used in the Query
   */
  public withVariables(variables: GraphQLVariables): this {
    this.variables = variables;

    return this;
  }

  /**
   * The actual GraphQL query as a string.
   *
   * NOTE: spaces are not important, Pact will auto-generate a space-insensitive matcher
   *
   *  e.g. the value for the "query" field in the GraphQL HTTP payload:
   *  '{ "query": "{
   *        Category(id:7) {
   *          id,
   *          name,
   *          subcategories {
   *            id,
   *            name
   *          }
   *        }
   *     }"
   *  }'
   */
  public withQuery(query: string): this {
    return this.queryOrMutation(query, 'query');
  }

  /**
   * The actual GraphQL mutation as a string.
   *
   * NOTE: spaces are not important, Pact will auto-generate a space-insensitive matcher
   *
   * e.g. the value for the "query" field in the GraphQL HTTP payload:
   *
   * mutation CreateReviewForEpisode($ep: Episode!, $review: ReviewInput!) {
   *   createReview(episode: $ep, review: $review) {
   *     stars
   *     commentary
   *   }
   * }
   */
  public withMutation(mutation: string): this {
    return this.queryOrMutation(mutation, 'mutation');
  }

  /**
   * Returns the interaction object created.
   */
  public json(): InteractionStateComplete {
    super.json();

    if (isNil(this.query)) {
      throw new ConfigurationError('You must provide a GraphQL query.');
    }
    if (isNil(this.state.description)) {
      throw new GraphQLQueryError(
        'You must provide a description for the query.',
      );
    }

    this.state.request = extend(
      {
        body: Object.fromEntries(
          Object.entries({
            operationName: this.operation,
            query: regex({
              generate: this.query,
              matcher: escapeGraphQlQuery(this.query),
            }),
            variables: this.variables,
          }).filter(([, v]) => v !== undefined),
        ),
        headers: { 'Content-Type': 'application/json' },
        method: 'POST',
      },
      this.state.request,
    );

    return this.state as InteractionStateComplete;
  }

  private queryOrMutation(query: string, type: string): this {
    if (isNil(query)) {
      throw new ConfigurationError(`You must provide a GraphQL ${type}.`);
    }

    try {
      validateQuery(
        query,
        type === 'query' ? OperationType.Query : OperationType.Mutation,
      );
    } catch (e) {
      const error = e instanceof Error ? e : new Error(String(e));
      throw new GraphQLQueryError(
        `GraphQL ${type} is invalid: ${error.message}`,
      );
    }

    this.query = query;

    return this;
  }
}
