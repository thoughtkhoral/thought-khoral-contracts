# Room text turn v1

This opt-in profile describes the first fixture-room integration with Pi. The
profile ID is `thought-khoral.room-text-turn.v1` and the admitted participant is
`74686f75-6768-746b-686f-72616c000005`.

The JSON Schema definitions cover the submit request, accepted reservation,
frozen input, and terminal result. The broker supplies the requester, trigger,
task ID, revision, and deadline. Authenticated adapters supply workload
authority and lease tokens separately from these payloads.

Frozen input is limited to 65,536 UTF-8 bytes in its compact JSON representation.
Entries are ordered by sequence and the final entry must match the human
requester's trigger event and revision. Entries and decision sources are scoped
to the authorized room-wide transcript. The context digest is lowercase SHA-256
of the frozen input with `contextDigest` omitted, using the same canonical JSON
rules as the [agent-conversation profile](../../.ai/specs/how/agent-conversation-profile.md).
The broker compares the result's task, room, agent and digest with the stored
input before publishing. A failed result provides a normalized error code in
place of text.
