# Provider Verification

Pact JS supports both HTTP and non-HTTP verification (using plugins).

## Contract Testing Process (HTTP)

Pact is a consumer-driven contract testing tool, which is a fancy way of saying that the API `Consumer` writes a test to set out its assumptions and needs of its API `Provider`(s). By unit testing our API client with Pact, it will produce a `contract` that we can share to our `Provider` to confirm these assumptions and prevent breaking changes.

The process looks like this:

![diagram](./diagrams/summary.png)

1. The consumer writes a unit test of its behaviour using a Mock provided by Pact
1. Pact writes the interactions into a contract file (as a JSON document)
1. The consumer publishes the contract to a broker (or shares the file in some other way)
1. Pact retrieves the contracts and replays the requests against a locally running provider
1. The provider should stub out its dependencies during a Pact test, to ensure tests are fast and more deterministic.

In this document, we will cover steps 4-5.

## HTTP Provider package

The provider interface is: `Verifier`.

### Provider API Testing

<details>

<summary>Provider API</summary>

Once you have created Pacts for your Consumer, you need to validate those Pacts against your Provider. The Verifier object provides the following API for you to do so:

| API                |  Options  | Returns                         | Description                                                                 |
| ------------------ | :-------: | ------------------------------- | --------------------------------------------------------------------------- |
| `verifyProvider()` | See below | `Promise<string>`               | Run the verification, resolve with the raw output of the core               |
| `verify()`         | See below | `Promise<VerificationResult>`   | Run the verification, resolve with a structured result per interaction      |

</details>

1.  Start your local Provider service.
1.  Optionally, instrument your API with ability to configure [provider states](https://github.com/pact-foundation/pact-provider-verifier/)
1.  Then run the Provider side verification step

```js
const { Verifier } = require('@pact-foundation/pact');
const opts = {
  ...
};

new Verifier(opts).verifyProvider().then(function () {
	// do something
});
```

#### Verification Options

<details>

<summary>Verification Options</summary>

| Parameter                   | Required? | Type                                                                                  | Description                                                                                                                                                                                        |
| --------------------------- | --------- | ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `providerBaseUrl`           | true      | string                                                                                | Running API provider host endpoint.                                                                                                                                                                |
| `pactBrokerUrl`             | false     | string                                                                                | Base URL of the Pact Broker from which to retrieve the pacts. Required if `pactUrls` not given.                                                                                                    |
| `provider`                  | false     | string                                                                                | Name of the provider if fetching from a Broker                                                                                                                                                     |
| `consumerVersionSelectors`  | false     | ConsumerVersionSelector\|array                                                        | Using [Selectors](https://docs.pact.io/pact_broker/advanced_topics/consumer_version_selectors/) is a way we specify which pacticipants and versions we want to use when configuring verifications. |
| `consumerVersionTags`       | false     | string\|array                                                                         | Retrieve the latest pacts with given tag(s)                                                                                                                                                        |
| `providerVersionTags`       | false     | string\|array                                                                         | Tag(s) to apply to the provider application                                                                                                                                                        |
| `providerVersionBranch`     | false     | string                                                                                | Branch to apply to provider application version (recommended to set)                                                                                                                               |
| `includeWipPactsSince`      | false     | string                                                                                | Includes pact marked as WIP since this date. String in the format %Y-%m-%d or %Y-%m-%dT%H:%M:%S.000%:z                                                                                             |
| `pactUrls`                  | false     | array                                                                                 | Array of local pact file paths or HTTP-based URLs. Required if _not_ using a Pact Broker.                                                                                                          |
| `providerStatesSetupUrl`    | false     | string                                                                                | Deprecated (use URL to send PUT requests to setup a given provider state                                                                                                                           |
| `stateHandlers`             | false     | object                                                                                | Map of "state" to a function that sets up a given provider state. See docs below for more information                                                                                              |
| `requestFilter`             | false     | function ([Express middleware](https://expressjs.com/en/guide/using-middleware.html)) | Function that may be used to alter the incoming request or outgoing response from the verification process. See below for use.                                                                     |
| `tlsClientOptions`          | false     | object                                                                                | TLS client credentials sent by the verification proxy to an HTTPS provider. Supports `pfx` and `passphrase`, or `cert` and `key`.                                                                  |
| `beforeEach`                | false     | function                                                                              | Function to execute prior to each interaction being validated                                                                                                                                      |
| `afterEach`                 | false     | function                                                                              | Function to execute after each interaction has been validated                                                                                                                                      |
| `pactBrokerUsername`        | false     | string                                                                                | Username for Pact Broker basic authentication                                                                                                                                                      |
| `pactBrokerPassword`        | false     | string                                                                                | Password for Pact Broker basic authentication                                                                                                                                                      |
| `pactBrokerToken`           | false     | string                                                                                | Bearer token for Pact Broker authentication                                                                                                                                                        |
| `publishVerificationResult` | false     | boolean                                                                               | Publish verification result to Broker (_NOTE_: you should only enable this during CI builds)                                                                                                       |
| `providerVersion`           | false     | string                                                                                | Provider version, required to publish verification result to Broker. Optional otherwise.                                                                                                           |
| `enablePending`             | false     | boolean                                                                               | Enable the [pending pacts](https://docs.pact.io/pending) feature.                                                                                                                                  |
| `timeout`                   | false     | number                                                                                | The duration in ms we should wait to confirm verification process was successful. Defaults to 30000.                                                                                               |
| `logLevel`                  | false     | string                                                                                | not used, log level is set by [environment variable](#debugging-issues-with-pact-js-v3)                                                                                                            |

</details>

To dynamically retrieve pacts from a Pact Broker for a provider, provide the broker URL, the name of the provider, and the consumer version tags that you want to verify:

```js
const opts = {
  pactBroker: 'http://my-broker',
  provider: 'Animal Profile Service',
  consumerVersionTags: ['master', 'test', 'prod'],
};
```

To verify a pact at a specific URL (eg. when running a pact verification triggered by a 'contract content changed' webhook, or when verifying a pact from your local machine, or a network location that's not the Pact Broker, set just the `pactUrls`, eg:

```js
const opts = {
  pactUrls: [process.env.PACT_URL],
};
```

To publish the verification results back to the Pact Broker, you need to enable the 'publish' flag, set the provider version and optional provider version tags:

```js
const opts = {
  publishVerificationResult: true, //generally you'd do something like `process.env.CI === 'true'`
  providerVersion: 'version', //recommended to be the git sha
  providerVersionTags: ['tag'], //optional, recommended to be the git branch
};
```

If your broker has a self signed certificate, set the environment variable `SSL_CERT_FILE` (or `SSL_CERT_DIR`) pointing to a copy of your certificate.

To verify a provider that requires mutual TLS, pass the client credentials to
the verification proxy. PKCS#12 and PEM credentials are supported through the
standard Node.js TLS options:

```js
const fs = require('node:fs');

const opts = {
  providerBaseUrl: 'https://provider.example.com',
  tlsClientOptions: {
    pfx: fs.readFileSync('./client.p12'),
    passphrase: process.env.CLIENT_CERTIFICATE_PASSPHRASE,
  },
};

return new Verifier(opts).verifyProvider();
```

Read more about [Verifying Pacts](https://docs.pact.io/getting_started/verifying_pacts).

#### API with Provider States

If you have defined any `state`s in your consumer tests, the `Verifier` can put the provider into the right state prior to sending the request. For example, the provider can use the state to mock away certain database queries. To support this, set up a handler for each `state` using hooks on the `stateHandlers` property. Here is an example from our [http suite](https://github.com/pact-foundation/pact-js/tree/master/examples/http/provider.test.ts):

Provider state callbacks can also return a map of key-value values. These are used with provider-state injected values.

```js
const opts = {
  ...
      stateHandlers: {
        'Has no animals': () => {
          animalRepository.clear();
          return Promise.resolve({
            description: `Animals removed from the db`,
          });
        },
        'Has some animals': () => {
          importData();
          return Promise.resolve({
            description: `Animals added to the db`,
            count: animalRepository.count(),
          });
        },
        'Has an animal with ID': (parameters) => {
          importData();
          animalRepository.first().id = parameters.id;
          return Promise.resolve({
            description: `Animal with ID ${parameters.id} added to the db`,
            id: parameters.id,
          });
        },
        'is not authenticated': () => {
          token = '';
          return Promise.resolve({
            description: `Invalid bearer token generated`,
          });
        },
        'is authenticated': () => {
          token = 'token';
          return Promise.resolve({ description: `Bearer token generated` });
        },
      }
}

return new Verifier(opts).verifyProvider().then(...)
```

As you can see, for each state ("Has no animals", ...), we configure the local datastore differently. If this option is not configured, the `Verifier` will ignore the provider states defined in the pact and log a warning.

Read more about [Provider States](https://docs.pact.io/getting_started/provider_states).

#### Provider State Setup and Teardown

Provider States can optionally accepts a `setup` and `teardown` function that execute on the lifecycle of the state setup. `setup` runs prior to the test, and `teardown` runs after the actual request has been sent to the provider.

These are useful in situations where you'd like to cleanup data specific to the provider state

Provider state callbacks can also return a map of key-value values. These are used with provider-state injected values (see the section on that above).

```js
  'Whatever your state name is': {
    setup: (parameters) => {
      // do your setup here
      // return a promise if you need to
    },
    teardown: (parameters) => {
      // do your teardown here
      // return a promise if you need to
    },
  },
```

For a more detailed example, see the [provider state project](https://github.com/pact-foundation/pact-js/blob/master/examples/provider-state/provider.test.ts) in the examples folder

You can think of regular provider states as only being the "setup" phase.

#### Before and After Hooks

Sometimes, it's useful to be able to do things before or after a test has run, such as reset a database, log a metric etc. A `beforeEach` hook runs on each verification before any other part of the Pact test lifecycle, and a `afterEach` hook runs as the last step before returning the verification result back to the test.

You can add them to your verification options as follows:

```js
const opts = {
  ...
  beforeEach: () => {
    console.log('I run before everything else')
  },

  afterEach: () => {
    console.log('I run after everything else has finished')
  }
}
```

If the hook errors, the test will fail. See the lifecycle of an interaction below.

#### Pending Pacts

_NOTE_: This feature is available on [PactFlow] by default, and requires [configuration](https://docs.pact.io/pact_broker/advanced_topics/wip_pacts) if using a self-hosted broker.

Pending pacts is a feature that allows consumers to publish new contracts or changes to existing contracts without breaking Provider's builds. It does so by flagging the contract as "unverified" in the Pact Broker the first time a contract is published. A Provider can then enable a behaviour (via `enablePending: true`) that will still perform a verification (and thus share the results back to the broker) but _not_ fail the verification step itself.

This enables safe introduction of new contracts into the system, without breaking Provider builds, whilst still providing feedback to Consumers as per before.

See the [docs](https://docs.pact.io/pending) and this [article](http://blog.pact.io/2020/02/24/how-we-have-fixed-the-biggest-problem-with-the-pact-workflow/) for more background.

#### WIP Pacts

_NOTE_: This feature is available on [PactFlow] by default, and requires [configuration](https://docs.pact.io/pact_broker/advanced_topics/wip_pacts) if using a self-hosted broker.

WIP Pacts builds upon pending pacts, enabling provider tests to pull in _any_ contracts applicable to the provider regardless of the `tag` it was given. This is useful, because often times consumers won't follow the exact same tagging convention and so their workflow would be interrupted. This feature enables any pacts determined to be "work in progress" to be verified by the Provider, without causing a build failure. You can enable this behaviour by specifying a valid timestamp for `includeWipPactsSince`. This sets the start window for which new WIP pacts will be pulled down for verification, regardless of the tag.

See the [docs](https://docs.pact.io/wip) and this [article](http://blog.pact.io/2020/02/24/introducing-wip-pacts/) for more background.

#### Verifying multiple contracts with the same tag (e.g. for Mobile use cases)

Tags may be used to indicate a particular version of an application has been deployed to an environment - e.g. `prod`, and are critical in configuring can-i-deploy checks for CI/CD pipelines. In the majority of cases, only one version of an application is deployed to an environment at a time. For example, an API and a Website are usually deployed in replacement of an existing system, and any transition period is quite short lived.

Mobile is an exception to this rule - it is common to have multiple versions of an application that are in "production" simultaneously. To support this workflow, we have a feature known as [consumer version selectors](https://docs.pact.io/pact_broker/advanced_topics/consumer_version_selectors/). Using selectors, we can verify that _all_ pacts with a given tag should be verified. The following selectors ask the broker to "find all pacts with tag 'prod' and the latest pact for 'master'":

```js
consumerVersionSelectors: [
  {
    tag: 'prod',
    all: true,
  },
  {
    tag: 'master',
    latest: true,
  },
];
```

_NOTE: Using the `all` flag requires you to ensure you delete any tags associated with application versions that are no longer in production (e.g. if decommissioned from the app store)_

#### Modify Requests Prior to Verification (Request Filters)

Sometimes you may need to add things to the requests that can't be persisted in a pact file. Examples of these are authentication tokens with a small life span. e.g. an OAuth bearer token: `Authorization: Bearer 0b79bab50daca910b000d4f1a2b675d604257e42`.

For these cases, you can modify the request or response and its payload with `requestFilter`.

The verifier starts a small Express proxy between the Pact verifier and your provider. `requestFilter` is standard [Express middleware](https://expressjs.com/en/guide/using-middleware.html) registered with that proxy before the request is forwarded to `providerBaseUrl`. This means you can use the usual `req`, `res`, and `next` arguments, inspect or change request headers and body, and call `next()` to continue proxying the request. The lifecycle below shows where the request and response phases run relative to provider-state setup and verification hooks.

**Example API with Authorization**

For example, to have an `Authorization` bearer token header sent as part of the verification request, set the `verifyProvider` options as per below:

```js
let token
const opts = {
  provider: 'Animal Profile Service',
  ...
  stateHandlers: {
    "is authenticated": () => {
      token = "1234"
      Promise.resolve(`Valid bearer token generated`)
    },
    "is not authenticated": () => {
      token = ""
      Promise.resolve(`Expired bearer token generated`)
    }
  },

  // this middleware is executed for each request, allowing `token` to change between invocations
  // it is common to pair this with `stateHandlers` as per above, that can set/expire the token
  // for different test cases
  requestFilter: (req, res, next) => {
    req.headers["Authorization"] = `Bearer: ${token}`
    next()
  },
}

return new Verifier(opts).verifyProvider().then(...)
```

As you can see, this is your opportunity to modify\add to headers being sent to the Provider API, for example to create a valid time-bound token.

_Important Note_: You should only use this feature for things that can not be persisted in the pact file. By modifying the request, you are potentially modifying the contract from the consumer tests!

#### Structured Verification Results

`verifyProvider()` resolves with the raw output of the core and only tells you whether the run passed. `verify()` runs the same verification but resolves with a `VerificationResult` that lists every verified interaction:

```js
const { Verifier, ProviderVerificationError } = require('@pact-foundation/pact');

try {
  const result = await new Verifier(opts).verify();
  // result.success === true
  for (const interaction of result.interactions) {
    console.log(interaction.consumer, interaction.provider, interaction.description, interaction.duration);
  }
} catch (e) {
  if (e instanceof ProviderVerificationError) {
    // the run finished, but interactions failed: the full result is attached
    for (const interaction of e.result.interactions.filter((i) => !i.success)) {
      console.log(interaction.description, interaction.failure);
    }
  } else {
    throw e; // the verification could not run at all (configuration, hooks, core crash)
  }
}
```

Each `InteractionVerificationResult` has `description`, `success`, `pending`, `duration` and, for failed interactions, `failure` with the mismatches (`StatusMismatch`, `BodyMismatch`, `HeaderMismatch`, ...) or the error message. `consumer`, `provider` and `providerStates` are set when the core reports them (`@pact-foundation/pact-core` >= 20.2.0); with older cores they are only recovered for failed interactions. `groupByPact(result)` groups the interactions by consumer/provider pair.

A run can also fail without a failed interaction, e.g. when a pact could not be loaded or a file in the pact directory is not a pact. Such errors are listed in `result.unattributedErrors` (and named in the `ProviderVerificationError` message), so `result.success === false` always has a visible cause.

`verify()` requires `@pact-foundation/pact-core` >= 19.

#### Reporting each Pact and Interaction as a Test Case

By default a provider verification is a single test case in your test framework, no matter how many pacts and interactions it covers. `defineVerificationSuite()` turns it into one `describe` per pact and one `it` per interaction, so failures show up next to the interaction that caused them and CI reports (e.g. JUnit) list every interaction:

```ts
import { describe, it } from 'vitest'; // or from '@jest/globals', or the Jest/Mocha globals
import { defineVerificationSuite } from '@pact-foundation/pact';

defineVerificationSuite(
  {
    provider: 'UserProvider',
    providerBaseUrl: 'http://localhost:3001',
    pactUrls: [path.resolve(process.cwd(), 'pacts')], // files or directories
    stateHandlers: { ... },
  },
  { describe, it },
);
```

How it works:

- The pact files are read while the suite is defined, so the test framework knows all test cases up front. Only local pact files or directories can be used (`pactFiles` overrides `pactUrls`); for a Pact Broker see [Verifying from a Pact Broker](#verifying-from-a-pact-broker). The same pacts are selected that the core verifies: from a directory only the pacts of the configured `provider` (top-level `*.json` files, like the core), and only the consumers in `consumerFilters` if set.
- The verification runs **once**, when the first test case executes. All test cases share that run and report the result of their own interaction. Set `testTimeout` (default 30 s) high enough for the whole run, and start your provider in a `beforeAll` of the surrounding `describe`. (`timeout` keeps its usual meaning as a verifier option.)
- A failed interaction fails its test case with the mismatches in the message. Each result is used for exactly one test case, matched by the interaction's pact and V4 key, or else by its description and provider states. An interaction without a result (e.g. filtered out via `PACT_DESCRIPTION`) fails its test case instead of borrowing another result. Pending interactions never fail.
- One additional test case, `Provider verification > reports no failures outside the listed interactions`, fails when the run reported something that no interaction test case shows: a pact that could not be loaded, a file in the pact directory that is not a pact, or a verified interaction that belongs to none of the registered pacts. A failed run can therefore never be all green, and every verified interaction has a test case.
- If the sources contain no pact file for the provider, or the pact files contain no interactions, the call throws instead of registering nothing. A run that verified nothing must not look green.
- `pactName` and `interactionName` customise the `describe` and `it` names.

The adapter only needs `describe(name, fn)` and `it(name, fn, timeout)`, which Jest, Vitest and Mocha all provide (Mocha ignores the third argument; the suite sets the timeout on the returned test instead). Jest runs each test file in its own worker, so keep one suite per provider and test file. Vitest's `test.concurrent` is not supported because the test cases have to share one run.

#### Verifying from a Pact Broker

`defineVerificationSuite()` reads pact files, so it cannot enumerate pacts that live in a broker. For those, take the test cases from the verification result instead of from pact files:

```ts
import { describe, it } from 'vitest';
import { defineVerificationSuiteAsync } from '@pact-foundation/pact';

const server = createApp().listen(3001);

await defineVerificationSuiteAsync(
  {
    provider: 'UserProvider',
    providerBaseUrl: 'http://localhost:3001',
    pactBrokerUrl: process.env.PACT_BROKER_BASE_URL,
    consumerVersionSelectors: [{ mainBranch: true }, { deployedOrReleased: true }],
    publishVerificationResult: true,
    providerVersion: process.env.GIT_COMMIT,
  },
  { describe, it },
);
```

The verification runs as an ordinary broker verification, so the broker links stay intact and `publishVerificationResult` keeps working. Every pact the broker returned becomes a `describe` and every interaction an `it`, including pending and WIP pacts, without a second broker round trip and without local copies that could drift. The same `Provider verification` test case as above reports failures that belong to no interaction, e.g. when the broker could not be reached.

The trade-off is timing: the verification has to finish before the test cases can be registered, so the provider must already be reachable when the call is awaited, and the call has to happen before the framework starts running tests.

- **Vitest** and **Mocha**: `await` at the top level of the test file (Mocha needs `--delay` and a `run()` call afterwards). Start the provider at the top level too, not in `beforeAll`.
- **Jest** cannot await at the top level of a CommonJS test file. Run the verification in a [`globalSetup`](https://jestjs.io/docs/configuration#globalsetup-string) and hand the result to the test file:

```js
// global-setup.js
const { verifyForSuite } = require('@pact-foundation/pact');

module.exports = async () => {
  const server = createApp().listen(3001);
  const result = await verifyForSuite({ providerBaseUrl: 'http://localhost:3001', pactBrokerUrl: ... });
  server.close();
  require('node:fs').writeFileSync('verification-result.json', JSON.stringify(result));
};
```

```js
// provider.test.js
const { defineVerificationSuiteFromResult } = require('@pact-foundation/pact');

defineVerificationSuiteFromResult(
  JSON.parse(require('node:fs').readFileSync('verification-result.json', 'utf8')),
  { describe, it },
);
```

`verifyForSuite()` resolves with the result whether the verification passed or failed; only errors that prevented it from running at all are thrown.

Grouping the test cases by pact needs `@pact-foundation/pact-core` >= 20.2.0, which reports the consumer and provider of every interaction. With older versions the interactions whose pact is unknown end up in one shared group and a warning is logged.

See [`examples/verification-results`](../examples/verification-results) for a complete example with two consumers.

#### Lifecycle of a provider verification

For each _interaction_ in a pact file, the order of execution is as follows:

`BeforeEach` -> `State Handler` -> `Request Filter (request phase)` -> `Execute Provider Test` -> `Request Filter (response phase)` -> `AfterEach`

If any of the middleware or hooks fail, the tests will also fail.

#### Publishing Verification Results to a Pact Broker

If you're using a [Pact Broker](https://docs.pact.io/pact_broker), (e.g. a hosted one with our friends at [PactFlow](https://pactflow.io)), you can
publish your verification results so that consumers can query if they are safe
to release.

It looks like this:

![screenshot of verification result](https://cloud.githubusercontent.com/assets/53900/25884085/2066d98e-3593-11e7-82af-3b41a20af8e5.png)

To publish the verification results back to the Pact Broker, you need to enable the 'publish' flag, set the provider version and optional provider version tags:

```js
const opts = {
  publishVerificationResult: true, //recommended to only publish from CI by setting the value to `process.env.CI === 'true'`
  providerVersion: 'version', //recommended to be the git sha eg. process.env.MY_CI_COMMIT
  providerVersionBranch: 'master', //recommended to be the git branch eg. process.env.MY_GIT_SHA
  providerVersionTags: ['tag'], //optional, recommended to be the git branch eg. process.env.MY_CI_BRANCH
};
```
