// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import test from "node:test";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

const loadJson = async (path) =>
  JSON.parse(await readFile(new URL(`../${path}`, import.meta.url), "utf8"));

const ajv = new Ajv2020({ strict: true });
addFormats(ajv);
const retained = {};
for (const name of ["envelope", "rpc", "room-event"]) {
  const schema = await loadJson(`schemas/${name}.schema.json`);
  ajv.addSchema(schema);
  retained[name] = schema.$id;
}

const loadValidator = async (path) => ajv.compile(await loadJson(path));
ajv.addSchema(await loadJson("schemas/room-v2/envelope.schema.json"));
const rpc = await loadValidator("schemas/room-v2/rpc.schema.json");
const event = await loadValidator("schemas/room-v2/room-event.schema.json");
const delegation = await loadValidator("schemas/agent-delegation-v1/delegation.schema.json");
const receipt = ajv.getSchema(
  "https://n2n.redhat.com/schemas/n2n.room.v2/rpc.schema.json#/$defs/invocationResult",
);

async function fixtures(directory) {
  const names = (await readdir(new URL(`../${directory}/`, import.meta.url))).sort();
  assert.ok(names.length, `${directory} must contain fixtures`);
  return Promise.all(names.map(async (name) => [name, await loadJson(`${directory}/${name}`)]));
}

for (const [directory, validate, validateV1] of [
  ["fixtures/room-v2/requests", rpc, ajv.getSchema(retained.rpc)],
  ["fixtures/room-v2/events", event, ajv.getSchema(retained["room-event"])],
  ["fixtures/room-v2/results", receipt],
  ["fixtures/agent-delegation-v1", delegation],
]) {
  test(`${directory} matches its valid and invalid fixtures`, async () => {
    for (const [kind, expected] of [["valid", true], ["invalid", false]]) {
      for (const [name, value] of await fixtures(`${directory}/${kind}`)) {
        assert.equal(validate(value), expected, `${name}: ${ajv.errorsText(validate.errors)}`);
        if (validateV1) assert.equal(validateV1(value), false, `v1 rejects ${name}`);
      }
    }
  });
}

for (const [directory, validate, validateV1] of [
  ["fixtures", rpc, ajv.getSchema(retained.rpc)],
  ["fixtures/events", event, ajv.getSchema(retained["room-event"])],
]) {
  test(`${directory} retains every v1 schema outcome`, async () => {
    for (const kind of ["valid", "invalid"]) {
      for (const [name, value] of await fixtures(`${directory}/${kind}`)) {
        assert.equal(validate(value), validateV1(value), name);
      }
    }
  });
}

test("invocation bounds room input and rejects caller-supplied identity", async () => {
  const invoke = await loadJson("fixtures/room-v2/requests/valid/invoke.json");
  const withParams = (params) => ({ ...invoke, params: { ...invoke.params, ...params } });
  assert.equal(rpc(withParams({ input: "a".repeat(8000) })), true);
  assert.equal(rpc(withParams({ occurredAt: "2026-12-04T19:00:00.123+03:00" })), true);
  for (const params of [
    { input: "" },
    { input: "a".repeat(8001) },
    { skillId: "Summarize context" },
    { requesterId: invoke.params.agentId },
    { occurredAt: "2026-02-31T12:00:00Z" },
    { occurredAt: "2026-12-04T19:00:00+03" },
    { occurredAt: "2026-12-04T19:00:00+0300" },
    { occurredAt: "2026-12-04\t19:00:00Z" },
    { agentId: "reference-agent" },
  ]) {
    assert.equal(rpc(withParams(params)), false, JSON.stringify(Object.keys(params)));
  }
});

test("terminal events enforce result type, attribution, citations and linkage", async () => {
  const success = await loadJson("fixtures/room-v2/events/valid/delegated-success.json");
  const failure = await loadJson("fixtures/room-v2/events/valid/delegated-failure.json");
  const { payload } = success;
  const withPayload = (changes) => ({ ...success, payload: { ...payload, ...changes } });
  assert.equal(event(withPayload({ text: "a".repeat(8000) })), true);
  for (const changes of [
    { text: "" },
    { text: "a".repeat(8001) },
    { citations: [payload.sourceEventId, payload.sourceEventId] },
    { citations: ["90000000-0000-4000-8000-0000000000ab", "90000000-0000-4000-8000-0000000000AB"] },
    { citations: [payload.sourceEventId, `urn:uuid:${payload.sourceEventId}`] },
    { citations: Array.from({ length: 101 }, (_, i) =>
      `90000000-0000-4000-8000-${String(i).padStart(12, "0")}`) },
    { context: { events: [] } },
    { requestId: payload.delegationRequestId },
  ]) {
    assert.equal(event(withPayload(changes)), false, JSON.stringify(Object.keys(changes)));
  }
  assert.equal(event({ ...success, actor: { ...success.actor, role: "human" } }), false);
  assert.equal(event({ ...success, contractVersion: "n2n.room.v1" }), false);
  assert.equal(event({ ...failure, payload: { ...failure.payload, code: "unknown" } }), false);
  assert.equal(event({ ...failure, payload: { ...failure.payload, text: "private stack trace" } }), false);
});

test("delegation requires an approved skill, a brief source and a stable identifier", async () => {
  const value = await loadJson("fixtures/agent-delegation-v1/valid/summary-request.json");
  const { sourceEventId, ...withoutSource } = value;
  assert.equal(delegation(withoutSource), false);
  assert.equal(delegation({ ...value, sourceEventId: "latest" }), false);
  assert.equal(delegation({ ...value, skillId: "extract-action-items" }), false);
  assert.equal(delegation({ ...value, requestId: "retry" }), false);
  assert.equal(delegation({ ...value, credential: "unsolicited" }), false);
});

test("gateway delegation vectors link a single accepted child and its terminal result", async () => {
  const scenario = await loadJson("fixtures/room-v2/scenarios/delegation-bindings.json");
  const request = await loadJson(scenario.requestFixture);
  const requested = await loadJson(scenario.requestedEventFixture);
  const terminal = await loadJson(scenario.terminalEventFixture);
  assert.equal(delegation(request), true);
  assert.equal(event(requested), true);
  assert.equal(event(terminal), true);
  assert.equal(requested.roomId, scenario.parent.roomId);
  assert.equal(requested.actor.id, scenario.parent.agentId);
  assert.equal(requested.payload.parentTaskId, scenario.parent.taskId);
  assert.equal(requested.payload.delegationRequestId, request.requestId);
  assert.equal(requested.payload.agentId, request.targetAgentId);
  assert.equal(requested.payload.skillId, request.skillId);
  assert.equal(requested.payload.sourceEventId, request.sourceEventId);
  assert.equal(terminal.actor.id, request.targetAgentId);
  assert.equal(terminal.roomId, requested.roomId);
  assert.ok(terminal.sequence > requested.sequence);
  for (const [name, value] of Object.entries(requested.payload)) {
    assert.equal(terminal.payload[name], value, name);
  }
  assert.ok(terminal.payload.citations.includes(request.sourceEventId));
  for (const attempt of scenario.attempts) {
    assert.equal(delegation({ ...request, ...attempt.requestChanges }), true, attempt.name);
    if (attempt.expected.taskId) {
      assert.equal(attempt.expected.taskId, requested.payload.taskId, attempt.name);
    }
  }
});
