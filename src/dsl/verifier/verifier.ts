/**
 * Provider Verifier service
 * @module ProviderVerifier
 */

import type * as http from 'node:http';
import type { AddressInfo } from 'node:net';
import url from 'node:url';
import serviceFactory, {
  type VerifierOptions as PactCoreVerifierOptions,
} from '@pact-foundation/pact-core';
import { isEmpty, omitKeys } from '../../common/utils';
import logger, { setLogLevel } from '../../common/logger';
import { localAddresses } from '../../common/net';
import ConfigurationError from '../../errors/configurationError';
import { createHooksState, createProxy, waitForServerReady } from './proxy';
import type { VerifierOptions } from './types';

export class Verifier {
  private address = 'http://127.0.0.1';

  private stateSetupPath = '/_pactSetup';

  private messageTransportPath = '/_messages';

  private config: VerifierOptions;

  private deprecatedFields: Array<keyof VerifierOptions> = [
    'providerStatesSetupUrl',
  ];

  constructor(config: VerifierOptions) {
    this.config = config;

    if (this.config.logLevel && !isEmpty(this.config.logLevel)) {
      serviceFactory.logLevel(this.config.logLevel);
      setLogLevel(this.config.logLevel);
    }

    this.deprecatedFields.forEach((f) => {
      if (this.config[f]) {
        logger.warn(
          `${f} is deprecated, and will be removed in future versions`,
        );
      }
    });

    if (this.config.validateSSL === undefined) {
      this.config.validateSSL = true;
    }

    if (this.config.proxyHost) {
      this.address = `http://${this.config.proxyHost}`;
    }

    if (this.config.changeOrigin === undefined) {
      this.config.changeOrigin = false;

      if (!this.isLocalVerification()) {
        this.config.changeOrigin = true;
        logger.debug(
          `non-local provider address ${this.config.providerBaseUrl} detected, setting 'changeOrigin' to 'true'. This property can be overridden.`,
        );
      }
    }

    if (
      !this.config.providerBaseUrl &&
      !this.config.messageProviders &&
      !this?.config?.transports
    ) {
      throw new ConfigurationError(
        "'providerBaseUrl' is mandatory if no 'messageProviders' or 'transports' given",
      );
    }
  }

  /**
   * Verify a HTTP Provider
   *
   * @param config
   */
  public verifyProvider(): Promise<string> {
    logger.info('Verifying provider');

    if (isEmpty(this.config)) {
      return Promise.reject(
        new ConfigurationError('No configuration provided to verifier'),
      );
    }

    if (
      !this.config.pactUrls?.length &&
      !this.config.pactBrokerUrl &&
      !process.env.PACT_BROKER_BASE_URL
    ) {
      return Promise.reject(
        new ConfigurationError(
          'Provide pactUrls or pactBrokerUrl (or set PACT_BROKER_BASE_URL) before verifying a provider',
        ),
      );
    }

    if (!this.config.pactUrls?.length && !this.config.provider) {
      return Promise.reject(
        new ConfigurationError(
          "'provider' is required when fetching pacts from a Pact Broker",
        ),
      );
    }

    // Start the verification CLI proxy server. The hooks state is owned here so
    // that any beforeEach/afterEach failures recorded during verification can be
    // surfaced once it completes.
    const hooksState = createHooksState();
    const server = createProxy(
      this.config,
      this.stateSetupPath,
      this.messageTransportPath,
      hooksState,
    );
    logger.trace(`proxy created, waiting for startup`);

    // Run the verification once the proxy server is available
    return waitForServerReady(server)
      .then((passOn) => {
        logger.trace(
          `Proxy is ready at ${(server.address() as AddressInfo).address}`,
        );
        return passOn;
      })
      .then(this.runProviderVerification())
      .then((result) => {
        logger.trace('Verification completed, closing server');
        server.close();
        if (hooksState.errors.length > 0) {
          throw new Error(
            `Provider verification hooks failed:\n${hooksState.errors
              .map((e) => `  - ${e.message}`)
              .join('\n')}`,
          );
        }
        return result;
      })
      .catch((e) => {
        logger.trace(`Verification failed(${e.message}), closing server`);
        server.close();
        throw e;
      });
  }

  // Run the Verification CLI process
  private runProviderVerification() {
    return (server: http.Server) => {
      const { port } = server.address() as AddressInfo;
      const opts: PactCoreVerifierOptions = {
        providerStatesSetupUrl: `${this.address}:${port}${this.stateSetupPath}`,
        ...omitKeys(this.config, 'handlers', 'tlsClientOptions'),
        providerBaseUrl: `${this.address}:${port}`,
        transports: (this.config.transports || []).concat([
          {
            port,
            path: this.messageTransportPath,
            protocol: 'message',
          },
        ]),
      };
      logger.trace(`Verifying pacts with: ${JSON.stringify(opts)}`);
      return serviceFactory.verifyPacts(opts);
    };
  }

  private isLocalVerification() {
    if (!this.config.providerBaseUrl) {
      return true;
    }

    const u = new url.URL(this.config.providerBaseUrl);
    return (
      localAddresses.includes(u.host) || localAddresses.includes(u.hostname)
    );
  }
}
