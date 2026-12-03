# Contracts documentation

[Current project applicability](../.ai/specs/README.md#current-applicability) · [Pi candidate scope and evidence](../.ai/specs/README.md#pi-room-text-turn-candidate)

This index is maintained from the [documentation requirements](../.ai/specs/what/public-documentation.md).
Use the [repository README](../README.md) for prerequisites, valid commands and
checkout context; use the [specification index](../.ai/specs/README.md) for
requirements and evidence authority. The page/source map below follows the
current documentation contract, not a new runtime or release decision.

## Checkout applicability

This checkout contains the published release tooling and evidence. The
maintainer authorized coordinated integration on 2026-11-23. The release tag
remains fixed at `f1c8621`; integration does not rebuild or retarget it.

The [workspace guide](https://github.com/thoughtkhoral/thought-khoral/blob/main/docs/workspace-status.md)
identifies canonical mains, prepared branches, published artifacts and exact
preserved inputs. Documentation-only HEADs do not replace frozen acceptance
commits or enable a prepared command in a checkout that lacks its implementation.

## Maintained pages and sources

| Page | Read it for | Governing specification |
| --- | --- | --- |
| [Repository README](../README.md) | Purpose, maturity, prerequisites, valid commands, compatibility and source links. | [Source](../.ai/specs/what/public-documentation.md) |
| [Protocol and compatibility](../protocol.md) | Versioned room and conversation interfaces, additive defaults, fixture semantics and immutable compatibility. | [Source](../.ai/specs/how/agent-conversation-profile.md) |
| [Published release evidence](evidence/conversation-v1.1-publication-2026-11-20.json) | Exact tag/source/asset identities and fresh-download verification. | [Source](../.ai/specs/how/agent-conversation-profile.md) |
| [Pi text-turn schema guide](../schemas/room-text-turn-v1/README.md) | Local candidate payloads and compatibility. | [Pi candidate specification](../.ai/specs/README.md#pi-room-text-turn-candidate) |

## Authoring and verification

1. Read the [component requirements](../.ai/specs/what/conversation-profile.md) and
   [implementation design](../.ai/specs/how/agent-conversation-profile.md). Update applicable specs and
   accepted evidence before changing their documentation.
2. Update the README, this index and affected guides with checkout-specific
   applicability. Keep historical anchors and exact source/image/contract IDs.
3. Validate local/source links and whitespace, and follow any project agent
   instructions for additional checks. Documentation validation does not prove
   runtime, real-browser, network, provider or production acceptance.

These are authored Markdown pages. CI validates their structure/links and does
not generate prose or rewrite specifications. Keep credentials, private state
and user content out of documentation; preserve licensing and legal notices.
