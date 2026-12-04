# ThoughtKhoral room protocol v1

See [controlled multi-agent room v2](#controlled-multi-agent-room-v2) for
the opt-in multi-agent contract candidate.

The Pi candidate adds a separate HTTP text-turn profile. Pi replies appear as
ordinary persisted room message events in the retained room protocol.
[Pi payloads and fixtures](schemas/room-text-turn-v1/README.md)

## Current workspace context — 2026-11-20

Conversation v1.1.0 is published at frozen source `f1c8621810c8c121c1aafc8e5a342d6626c4b843`; the TAR, lock, sidecar and all 156 payload hashes were verified from a fresh download. The source includes the approved fast-uri 3.1.9 correction and passing source/extracted tests and online audits. The original synthetic candidate keeps its immutable candidate metadata; v1.0 artifacts are unchanged.

This checkout contains the published release tooling and evidence. The
maintainer authorized coordinated integration on 2026-11-23. The release tag
remains fixed at `f1c8621`; integration does not rebuild or retarget it.

Derived from the [local specification index](.ai/specs/README.md) and
[root workspace authority](https://github.com/thoughtkhoral/thought-khoral/blob/main/.ai/specs/how/workspace-state.md).
The cited tests retain their original source identities; this documentation
refresh adds no activation, publication or runtime acceptance.

`n2n.room.v1` defines JSON-RPC 2.0 room requests and normalized, immutable room events. Every request has `jsonrpc: "2.0"`, a non-empty string `id`, a supported `method`, and object `params`. The connection-establishment request `session.authenticate` has only a non-empty `accessToken`; authenticated room-operation payloads include `contractVersion: "n2n.room.v1"`, UUID `requestId`, UUID `roomId`, and RFC 3339 `occurredAt`.

## Controlled multi-agent room v2

Clients explicitly negotiate WebSocket subprotocol `n2n.room.v2` and
authenticate using the retained `session.authenticate` frame. A v2
connection accepts retained v1 requests and the v2
`agent.skill.invoke` request. The new method uses the v2 application
envelope and carries the target agent UUID, skill slug, and bounded
input. Its success result is `{ "taskId": "<uuid>" }`. An identical
authorized retry returns the same task ID.

The gateway publishes `agent.skill.requested` and a terminal
`agent.skill.succeeded` or `agent.skill.failed` event. Each event includes
the task and assigned agent IDs. A delegation also links its parent task,
delegation request and brief source event. The request actor is the
initiating human or delegating agent. The terminal actor identifies the
assigned agent, including when the gateway closes a task before dispatch.

Legacy connections receive the v1 projection in live delivery and replay.
The room sequence orders both versions, so filtering v2 events can leave
gaps in a v1 stream. A consumer must resume from its room cursor and accept
the next visible event across those gaps. Historical events retain their
original v1 envelope on v2 connections.

The internal `agent-delegation.v1` profile defines the closed
`delegation` object for an authenticated, lease-bound completion. The
room gateway checks authorization, correlation and source visibility before
creating a child task. Schema validation covers the shape of the submitted
object and the resulting room events.

Consumers pin the reviewed release containing both profiles and their
referenced v1 schemas. Run `node --test test/multi-agent-mvp.test.mjs`
to verify the candidate, including retained v1 fixture outcomes.
[Contract specification](.ai/specs/how/controlled-multi-agent.md) ·
[Room RPC schema](schemas/room-v2/rpc.schema.json) ·
[Room event schema](schemas/room-v2/room-event.schema.json) ·
[Delegation schema](schemas/agent-delegation-v1/delegation.schema.json)

## Methods

| Method | Parameters | Success result |
| --- | --- | --- |
| `session.authenticate` | `accessToken` | Authenticated connection identity and role. |
| `room.join` | `roomId`, `requestId`, `occurredAt`, `afterSequence?` | Ordered room snapshot, events after the cursor, and the participant snapshot. |
| `chat.send` | `roomId`, `requestId`, `occurredAt`, `text`, `mentions?`, `delivery?` | Normalized `message.created` event. |
| `decision.propose` | `roomId`, `requestId`, `occurredAt`, `title`, `summary`, `sourceEventIds` | `decision.proposed` event. |
| `decision.transition` | `roomId`, `requestId`, `occurredAt`, `decisionId`, `action`, `editedTitle?`, `editedSummary?` | `decision.confirmed`, `decision.edited`, or `decision.dismissed` event. |
| `decision.delete` | `roomId`, `requestId`, `occurredAt`, `decisionId` | `decision.deleted` event. |
| `agent.task.start` | `roomId`, `requestId`, `occurredAt`, `agentId`, `skillId`, `input` | Accepted external-agent task. |

Only `confirm`, `edit`, and `dismiss` are valid actions. `edit` requires non-empty `editedTitle` and `editedSummary`; the other actions must not supply either edit field.

`decision.propose` accepts an empty `sourceEventIds` array when a decision has no source evidence.

`chat.send` remains room-wide when `delivery` is omitted or set to `room`. For targeted delivery, set `delivery` to `mentioned` and provide one or more `mentions`, up to 50 targets. A participant target has `type: "participant"`, a UUID `id`, and a lower-case ASCII slug `token` matching the direct mention token; both single-word tokens such as `maya` and hyphen-separated tokens such as `maya-chen` are valid. An alias target has `type: "alias"` and is restricted to the fixed aliases `allhumans` and `allagents`. Mention identities are semantically unique: participant targets are unique by `id`, and alias targets are unique by `alias`, even if their other fields differ. This rule applies to both `chat.send` requests and persisted `message.created` payloads; JSON Schema `uniqueItems` rejects only structurally identical items, so contract validation enforces semantic uniqueness. The request schema enforces this target shape and token boundary; resolving whether a participant is currently addressable is gateway behavior.

The `@allhumans` alias targets all known human participants; agents are not included unless independently mentioned. The `@allagents` alias targets all known agents and is also visible to all known human participants in the room. A targeted message is replayed only to the resolved audience, while room-wide messages are replayed to all room participants. The gateway returns `-32013` when a direct participant target cannot be resolved or its token is not canonical for the current roster.

## Governed external-agent tasks

`agent.task.start` begins a governed external-agent task. Its `agentId` is the
registered identity `74686f75-6768-746b-686f-72616c000003`; its `skillId` is
restricted to `summarize-context` or `extract-action-items`, and `input` is a
non-empty string of at most 8,000 characters. The gateway records the
additive task-event order `agent.task.requested`, zero or more
`agent.task.progressed`, optionally `agent.task.awaiting_external_input`, and
one terminal `agent.task.succeeded` or `agent.task.failed`. Every new event
has `taskId`, `agentId`, `requesterId`, `skillId`, and `contextRevision`.

Progress is durable only when the task reaches a meaningful change of phase:
`accepted`, `retrieving-context`, `working`, or `finalizing`. Its `text` is
bounded to 512 characters and optional `percent` is an integer from 0 through
100. A terminal event is immutable and never coalesced with another terminal
event.

Successful external tasks use a bounded discriminated `result`: either
`context-summary.v1` with `summary` and `citations`, or `action-items.v1` with
`actionItems` and `citations`. Citation values are UUID names for sources
visible in the task's context packet; the gateway verifies packet visibility
before it persists the event. A failure carries only the safe `failure.code`
(`invalid_task_input` or `execution_failed`).

An `agent.task.awaiting_external_input` event has only the task core and a
handoff containing an instruction, HTTPS URL, host, and expiry. The URL has
no userinfo, and its host exactly matches the persisted `host`. Browser and
agent secrets, tokens, credentials, request headers, and callback bodies never
enter this contract. The handoff is an instruction to a user or external
system, not an authorization channel.

The existing retained `agent.task.queued`, `agent.task.running`, and
`agent.task.succeeded` Action Items fixtures remain valid legacy v1 events;
the governed external-agent shapes are additive and do not reinterpret them.

The gateway may send the JSON-RPC notification `room.participants.updated` without
an `id`. Its params contain `contractVersion`, `roomId`, and a `participants`
array. Each participant has `id`, `role`, `displayName`, and `online`. The list
contains actors found in room history and currently joined connections; presence
is ephemeral and is not persisted as a room event.

## Browser WebSocket authentication

Per the accepted root [browser WebSocket authentication decision](https://github.com/thoughtkhoral/thought-khoral/blob/main/.ai/specs/decisions/002-browser-websocket-authentication.md), a browser opens an unauthenticated connection and its first application message must be `session.authenticate`. Before token validation succeeds, the gateway permits no method other than `session.authenticate`; it validates that access token's issuer, audience, signature, key identifier, algorithm, expiry, and not-before claims before binding identity and role to the connection. The schema validates only that the token is a non-empty string and must not cause a token to be logged or retained.

Failed authentication produces structured error `-32001` and the gateway closes the connection when it can send the error. A connection that does not authenticate within its short configured timeout is closed. These failed-authentication and timeout rules are normative gateway behavior, not client fallback behavior.

## Errors

| Code | Meaning |
| --- | --- |
| `-32600` | Invalid request. |
| `-32601` | Unknown method. |
| `-32001` | Unauthenticated. |
| `-32003` | Forbidden. |
| `-32004` | Room or decision not found. |
| `-32009` | Unsupported contract version. |
| `-32010` | Invalid state transition. |
| `-32011` | Expired context packet. |
| `-32012` | Duplicate request with a different payload. |
| `-32013` | Mention target not found. |

## Decision transitions

Only a participant with the `human` role may invoke `decision.transition`. `confirm` changes `draft` to `active`; `dismiss` changes `draft` to `dismissed`; `edit` changes the old draft to `superseded`, creates a new `active` decision with `derivedFromDecisionId` set to the old identifier, and emits both immutable events in one database transaction.

Only a participant with the `human` role may invoke `decision.delete`. The gateway locks the requested decision row, copies its `decisionId`, prior status, title, summary, and source-event IDs into a `decision.deleted` audit event, deletes the row, and commits the deletion, event, and request-ledger record atomically. A missing decision returns `-32004`; a non-human caller returns `-32003`. `dismiss` remains a state transition and is not the physical delete operation.

## Compatibility

`n2n.room.v1` remains a retained compatibility wire value for the ThoughtKhoral project. Existing room requests and events remain compatible, and the deletion method/event and empty-source create rule are additive within this retained contract. The optional event actor `displayName`, participant snapshot, and participant notification are additive fields/messages and do not invalidate existing events or room requests.

This accepted addition of the pre-authentication `session.authenticate` handshake is an additive `n2n.room.v1` patch and preserves all pre-existing authenticated room methods. Other additive optional fields are minor-compatible. Required-field, enum, method, or semantic changes require a new major contract version. A future `thought-khoral.room.v2` protocol is a separate migration and requires its own approved compatibility decision.


## Separate agent conversation HTTP profile

The approved [agent conversation profile](.ai/specs/how/agent-conversation-profile.md)
and [versioning decision](.ai/specs/decisions/003-conversation-profile-versioning.md)
govern `thought-khoral.agent-conversation.v1` at `/api/agent-conversations/v1`
and its authenticated workload/control interfaces. The normative profile owns
exact field lists, error mapping, authority and canonicalization semantics.

The artifacts are `schemas/agent-conversation-v1/{turn,view,catalog,task,input,
update,result,error,ack,resolved-settings}.schema.json`. All objects are closed. Consumers load the
complete schema directory, including shared definitions in `turn.schema.json`.
Schema validation must be combined with the normative semantic checks; shape
validation alone cannot authorize a room, acknowledge native history, validate
current leases, or provide idempotent database persistence.

A human invocation submits one profile turn, whose accepted prompt is an ordinary
room-wide message event. The final public assistant reply is also an ordinary
message event. Conversation task lifecycle, model/effort settings and usage are
separate profile objects; native IDs and lease tokens are never browser fields.
An ordinary retained `chat.send` message does not acquire Codex inference behavior.
No retained schema, wire enum, event discriminator or fixture is changed here.

The [fixture manifest](fixtures/agent-conversation-v1/manifest.json) documents
positive/negative schema and semantic cases with synthetic validation contexts,
including raw JSON and canonical vectors. Stateful comparisons exercise supplied
prior records; consumers still need their own transaction/recovery tests.

Breaking conversation changes require a new profile major identifier/API path.
Consumers pin the published reviewed release commit and archive digest after the
separate release gate; these artifacts do not claim a live compatible deployment.

### Additive resolved defaults query

This section describes the approved unreleased v1.1 candidate. The published
v1.0.0 artifact does not contain `ResolvedSettingsView`; the
[owning specification checkpoint](.ai/specs/README.md#published-conversation-artifact)
records immutable v1.0 provenance and the separately pinned candidate.

The [approved defaults amendment](.ai/specs/how/agent-conversation-profile.md#approved-defaults-discovery-amendment--2026-10-07)
adds `GET /api/agent-conversations/v1/rooms/{roomId}/agents/{agentId}/defaults`
with no body or query. HTTP 200 returns the closed `ResolvedSettingsView`:
`{profileVersion, roomId, agentId, selectedSettings}`. The profile remains
`thought-khoral.agent-conversation.v1`; `selectedSettings` reuses the required
model, reasoningEffort and catalogRevision shape from `turn.schema.json`.
Room/agent bindings, current catalog revision and supported model/effort pair
must be verified against trusted current authority. Model list order is not a
default-selection rule.

Malformed IDs map to 400; absent/invalid authentication to 401; authority denial
to 403; unavailable room/agent scope to 404; admission, catalog or configured
default-pair failure to 503 with `runtime_unavailable`. Error bodies use the
existing closed `ProfileError`. Responses use `Cache-Control: no-store` and the
current five-second settings-validation bound. This read creates no conversation,
task, human event, lease or native state and cannot produce a terminal task failure.
It contains no effective-settings confirmation or private/native identifiers.

The additive [fixture manifest](fixtures/agent-conversation-v1.1/manifest.json)
is independent of the unchanged 125-case v1.0 manifest. The proposed v1.1.0
artifact is an unreleased local candidate built from an exact clean source
commit, with a full repository TAR, closed lock and per-file SHA-256 mapping.
Consumers must anchor the lock SHA-256 outside the candidate and verify it,
the archive and vendored payload before adoption. A mutable lock's own digest
sidecar alone does not establish trust. Publication remains a separate gate.
