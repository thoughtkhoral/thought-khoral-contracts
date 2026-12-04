# Controlled multi-agent contracts

The [approved workspace design](https://github.com/thoughtkhoral/thought-khoral/blob/main/.ai/specs/how/controlled-multi-agent-mvp.md)
governs these interfaces. This specification records the schema inputs for
the first contracts candidate.

## Room connection and request

The client opts in with WebSocket subprotocol `n2n.room.v2`. The first
application message remains the retained `session.authenticate` RPC. A
negotiated connection accepts retained v1 requests and additionally accepts
the v2 `agent.skill.invoke` method. The new JSON-RPC request and its
`params` are closed objects.

| Parameter | Schema |
| --- | --- |
| `contractVersion` | Literal `n2n.room.v2` |
| `requestId`, `roomId`, `agentId` | UUID strings |
| `occurredAt` | RFC 3339 date-time with a `T` separator and a `Z` or `±HH:MM` offset |
| `skillId` | A lower-case ASCII slug using the same token grammar as direct mention tokens |
| `input` | String of 1–8,000 characters |

The JSON-RPC success result contains the allocated UUID `taskId`. An
identical authorized replay returns the same ID. The room gateway derives
the requesting human from the authenticated connection and verifies room
membership, agent admission, and skill permission at runtime.

## Persisted room events

The new events carry the v2 application envelope and the retained event
fields `sequence`, `eventId`, `eventType`, `actor` and `payload`. The
three variants use closed payloads. Each carries UUIDs `taskId` and `agentId`
plus the skill slug `skillId`. Delegated variants also require all three
linkage UUIDs `parentTaskId`, `delegationRequestId` and `sourceEventId`.

| Event | Actor role | Additional payload |
| --- | --- | --- |
| `agent.skill.requested` | `human` for a direct request, `agent` for delegation | Common and applicable linkage fields |
| `agent.skill.succeeded` | `agent` | `text` of 1–8,000 characters and `citations`, an array of up to 100 unique event UUIDs in lowercase hyphenated form |
| `agent.skill.failed` | `agent` | `code`, a registered failure code |

Reuse the retained codes `invalid_task_input` and `execution_failed`.
Use `authorization_revoked` when authorization is withdrawn after
acceptance. The terminal event identifies the assigned agent. A failure
before dispatch identifies the assigned agent whose task the room gateway
closed. The room gateway enforces actor ID, packet-bound citations and
request/result correlation across records.

The v2 validators accept each retained v1 request and event in its existing
form. Legacy clients receive only retained v1 shapes in live delivery and
replay. Both versions use the same sequence order and can encounter gaps.

## Internal delegation

In profile `agent-delegation.v1`, the successful Brief Agent
`request-summary` completion can carry one `delegation` object. The four
required fields are `requestId` (UUID), `targetAgentId` (UUID),
`skillId` (literal `summarize-context`) and `sourceEventId` (UUID).
The object is closed. The mediation transport binds the authenticated
workload and its active lease outside this object.

The room gateway applies admission and disclosure policy and owns the
authorization, idempotency and one-child rules. Schema validation checks
field shape and bounds. The gateway suites verify task bindings, stored
packet contents and cross-record behavior.

The [delegation binding vectors](../../../fixtures/room-v2/scenarios/delegation-bindings.json)
pair a request with its accepted child and terminal event. Run each attempt
with the specified starting number of children. Apply `requestChanges` to the
delegation object and `bindingChanges` to the submitted binding metadata.
The stored parent binding stays fixed. The declined attempt cases exercise
runtime checks on otherwise schema-valid delegation objects.
