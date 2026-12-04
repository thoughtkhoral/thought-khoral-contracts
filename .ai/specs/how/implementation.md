# Contracts implementation

Follow the [root MVP foundation implementation plan](https://github.com/thoughtkhoral/thought-khoral/blob/main/.ai/specs/how/n2n-mvp-foundation-implementation-plan.md), the [ThoughtKhoral identity migration design](https://github.com/thoughtkhoral/thought-khoral/blob/main/.ai/specs/how/thoughtkhoral-identity-migration.md), and the root governance decisions before changing this project.

Implementation begins only after the relevant task is approved. The implementation produces language-neutral JSON Schema, protocol documentation, and compatibility fixtures without creating a shared runtime library.

The [controlled multi-agent contract specification](controlled-multi-agent.md)
defines the v2 room extensions and the internal delegation profile approved
under workspace Decision 010.

The accepted local [ThoughtKhoral identity decision](../decisions/002-thoughtkhoral-identity.md) renames this project to `thought-khoral-contracts`. Live schema `title` metadata uses ThoughtKhoral because it is human-facing display text. The `n2n.room.v1` wire value, v1 schema `$id` and `$ref` identifiers, `contractVersion` constants, fixture payloads, and immutable release history remain unchanged; database and persisted values are outside this identity migration. A future `thought-khoral.room.v2` protocol requires its own approved compatibility and migration decision and must be implemented separately.

## Message mentions and delivery patch

The retained-v1 mention patch adds optional typed `mentions` and `delivery` to
`chat.send` and normalized `mentions`, `delivery`, and `audienceIds` to
`message.created`. Omitted delivery is `room`; `mentioned` requires one or more
targets. The schema caps targets at 50, permits participant `{ id, token }`
targets and the fixed `allhumans`/`allagents` aliases, and rejects invalid
delivery values and token syntax. The fixture validator checks semantic
uniqueness by participant ID or alias for requests and persisted events;
schema `uniqueItems` alone catches only identical objects. Gateway resolution
and filtering follow the root [message delivery design](https://github.com/thoughtkhoral/thought-khoral/blob/main/.ai/specs/how/message-mentions-and-delivery.md).

## Browser WebSocket authentication patch

The accepted root [browser WebSocket authentication decision](https://github.com/thoughtkhoral/thought-khoral/blob/main/.ai/specs/decisions/002-browser-websocket-authentication.md) governs browser clients. This contract records `session.authenticate` as an additive `n2n.room.v1` patch: it is the only JSON-RPC method permitted before a connection is authenticated and its `params` object contains only a non-empty string `accessToken`. Existing authenticated room-method schemas and fixtures remain unchanged.

The gateway owns normative runtime behavior: it validates the token and its issuer, audience, signature, key identifier, algorithm, expiry, and not-before claims; it permits no room operation before successful authentication; and it closes a connection that fails authentication or misses the configured short authentication timeout. Schemas validate the message shape only and must never encode, log, or retain access tokens.

## Slash decisions compatibility patch

Root [decision 008](https://github.com/thoughtkhoral/thought-khoral/blob/main/.ai/specs/decisions/008-slash-decisions-and-facilitator-boundary.md)
governs the additive retained-v1 extension. The RPC schema accepts
`decision.delete` with a required UUID `decisionId` and permits an empty
`sourceEventIds` array for `decision.propose`. The room-event schema requires
`decision.deleted` to carry the deleted decision's ID, prior status, title,
summary, and source-event IDs. Fixtures prove valid deletion and empty-source
requests are accepted and malformed deletion requests are rejected. The
gateway, not the schema, enforces human-only deletion and atomic audit
persistence. Neither the v1 wire identity nor immutable history changes.

## Contract validation

The fixture verifier uses the maintained `ajv` 8.20.0 release as its validation dependency. Ajv is MIT licensed and its official documentation provides the dedicated `ajv/dist/2020` export required for JSON Schema Draft 2020-12; the project uses that export rather than the default Draft 07 validator. The verifier also uses the companion `ajv-formats` 3.0.1 package so UUID and RFC 3339 `date-time` formats are assertions rather than annotations. Both packages are development-only dependencies; Node's standard library loads fixtures and no shared runtime package is produced.

### Dependency and license verification

Initial graph checked 2026-09-11; the fast-uri patch was rechecked 2026-10-05 and its bounded 3.1.9 audit correction approved on 2026-11-20. Exact installed versions, npm registry tarball URLs, integrity hashes, and SPDX license declarations are locked in the committed `package-lock.json`; the matching installed source packages' `package.json` and license files were inspected before adoption. All licenses below are compatible with this repository's JSON-schema and documentation artifact distribution.

| Package | Version and authoritative source evidence | License | Compatibility conclusion |
| --- | --- | --- | --- |
| `ajv` | `8.20.0`; [upstream source](https://github.com/ajv-validator/ajv), [Draft 2020-12 documentation](https://ajv.js.org/json-schema.html); `package-lock.json` resolves `https://registry.npmjs.org/ajv/-/ajv-8.20.0.tgz` and the installed package declares the same version. | MIT | Compatible. Its dedicated `ajv/dist/2020` export supports the required Draft 2020-12 dialect. |
| `ajv-formats` | `3.0.1`; [upstream source](https://github.com/ajv-validator/ajv-formats); `package-lock.json` resolves `https://registry.npmjs.org/ajv-formats/-/ajv-formats-3.0.1.tgz` and its source package declares `ajv: ^8.0.0` as both dependency and peer dependency. | MIT | Compatible. The locked Ajv 8.20.0 satisfies `^8.0.0`; this package supplies the UUID and date-time format validators used by the fixture verifier. |
| `fast-deep-equal` | `3.1.3`; [upstream source](https://github.com/epoberezkin/fast-deep-equal); `package-lock.json` resolves `https://registry.npmjs.org/fast-deep-equal/-/fast-deep-equal-3.1.3.tgz`. | MIT | Compatible. It is an Ajv transitive implementation dependency and has no contract-runtime API exposure. |
| `fast-uri` | `3.1.9`; [upstream source](https://github.com/fastify/fast-uri); `package-lock.json` resolves `https://registry.npmjs.org/fast-uri/-/fast-uri-3.1.9.tgz`. | BSD-3-Clause | Compatible. The approved transitive patch retains identical BSD-3-Clause license bytes and satisfies Ajv's existing range, with no contract-runtime API exposure. See the [exact audit correction](fast-uri-319-correction-proposal.md). |
| `json-schema-traverse` | `1.0.0`; [upstream source](https://github.com/epoberezkin/json-schema-traverse); `package-lock.json` resolves `https://registry.npmjs.org/json-schema-traverse/-/json-schema-traverse-1.0.0.tgz`. | MIT | Compatible. It is an Ajv transitive schema-walking dependency with no contract-runtime API exposure. |
| `require-from-string` | `2.0.2`; [upstream source](https://github.com/floatdrop/require-from-string); `package-lock.json` resolves `https://registry.npmjs.org/require-from-string/-/require-from-string-2.0.2.tgz`. | MIT | Compatible. It is an Ajv transitive compilation dependency with no contract-runtime API exposure. |

The selected graph contains only Ajv, the Ajv format extension, and their five locked transitives. No dependency ships in a runtime library or is used to handle untrusted requests outside the development fixture verifier.

The verifier treats the RPC schema as the fixture entry point, registers the envelope and room-event schemas by stable `$id`, and requires every valid fixture to validate and every invalid fixture to fail. Schema and protocol changes remain spec-first and must be released under the compatibility rule in `protocol.md`.

## Agent task event patch

Per root [decision 006](https://github.com/thoughtkhoral/thought-khoral/blob/main/.ai/specs/decisions/006-agent-task-dispatch.md), the retained v1 event schema adds server-produced agent task lifecycle events. Their payloads carry stable task provenance and, on success, structured action items. The patch adds no client RPC method and does not alter `chat.send` compatibility semantics.

## Local A2A reference-task patch

Per root [decision 007](https://github.com/thoughtkhoral/thought-khoral/blob/main/.ai/specs/decisions/007-a2a-agent-gateway-foundation.md), the retained v1 contract adds human `agent.task.start` for the one registered local reference agent and its two allowed skills. Additive room events carry task, agent, requester, skill, and context-revision provenance; only meaningful progress is persisted, external-input handoff is optional, and exactly one terminal result or safe failure closes a task. Success citations must name authorized packet sources; a handoff contains only bounded instruction, validated HTTPS URL, destination host, task ID, and expiry. Schema and invalid fixtures reject unknown skills, unsafe URLs, malformed progress/results, and citation shapes. Existing `chat.send` and Decision 006 task semantics remain compatible; no A2A transport type becomes a room-domain wire type.


### Conversation Task 1 transitive security patch

The approved conversation Task 1 also refreshes `fast-uri` from 3.1.7 to the
compatible 3.1.8 patch while keeping Ajv 8.20.0 and ajv-formats 3.0.1 fixed.
A fresh archive install on 2026-10-05 reported the upstream
[host-normalization advisory](https://github.com/fastify/fast-uri/security/advisories/GHSA-hrr3-gc8f-f4qj),
which identifies 3.1.8 as the patched 3.x version. The existing package remains
a BSD-3-Clause development-only transitive dependency; it has no runtime
transport or provider role. Record package/license/integrity evidence in the
lockfile and require both fixture suites and a clean npm audit before publishing
the prepared contract release. This maintenance is within
[accepted Task 1 scope](https://github.com/thoughtkhoral/thought-khoral-contracts/issues/1).
