# Agent Format Packaging Standard (AFPS) Specification

**Copyright** &copy; 2026 AFPS contributors. Licensed under [Apache-2.0](./LICENSE).

## Version 0.3 -- Draft

### Abstract

Agent Format Packaging Standard (AFPS) is an open specification for declaring portable AI workflow packages. It defines a JSON-based manifest format for three package types — agents, skills, and integrations — along with their dependency model, schema system, archive layout, and integration authentication metadata. AFPS standardizes package definition and composition; it does not define tool-calling protocols, agent-to-agent transport, or runtime execution APIs.

AFPS uses a `snake_case` field vocabulary across all package types. The `integration` package type wraps a capability source (a local MCP server declared inline in the integration, a remote MCP endpoint, or an HTTP API) with authentication and credential-delivery metadata; the inline run declaration of a local server adopts the MCP Bundle ([MCPB]) field vocabulary.

### Status of this Document

This document is a **draft** of the AFPS specification, published at version `0.3` for community review and early implementation feedback. As a `0.x` draft, every part of this specification — field names, package model, and schema system — may change before a stable `1.0` release. There is no commitment to backward compatibility between `0.x` minor revisions.

- **Status**: Draft
- **Version**: 0.3
- **Date**: 2026-08-21
- **Editor**: AFPS contributors
- **Feedback**: [GitHub Issues](https://github.com/afps-spec/afps-spec/issues) using the [spec change template](https://github.com/afps-spec/afps-spec/issues/new?template=spec-change.yml)
- **License**: [Apache-2.0](./LICENSE)

This draft is published for community review and early implementation feedback. It is expected to evolve based on implementation experience and community input before reaching a stable release.

### Table of Contents

- [1. Introduction](#1-introduction)
  - [1.1 Purpose](#11-purpose)
  - [1.2 Scope](#12-scope)
    - [1.2.1 Relationship to Other Standards](#121-relationship-to-other-standards)
  - [1.3 Terminology](#13-terminology)
  - [1.4 Conformance](#14-conformance)
- [2. Package Model](#2-package-model)
  - [2.1 Package Types](#21-package-types)
  - [2.2 Package Identity](#22-package-identity)
  - [2.3 Versioning](#23-versioning)
  - [2.4 Schema Version Compatibility](#24-schema-version-compatibility)
  - [2.5 Package Archive Format](#25-package-archive-format)
- [3. Manifest Specification](#3-manifest-specification)
  - [3.1 Common Fields](#31-common-fields)
  - [3.2 Agent Manifest](#32-agent-manifest)
  - [3.3 Skill Package](#33-skill-package)
  - [3.4 Integration Package](#34-integration-package)
- [4. Dependency Model](#4-dependency-model)
  - [4.1 Dependency Declaration](#41-dependency-declaration)
  - [4.2 Version Range Resolution](#42-version-range-resolution)
  - [4.3 Circular Dependencies](#43-circular-dependencies)
  - [4.4 Integration Configuration](#44-integration-configuration)
  - [4.5 Skill Configuration](#45-skill-configuration)
- [5. Schema System](#5-schema-system)
  - [5.1 JSON Schema Properties](#51-json-schema-properties)
  - [5.2 File Field Convention](#52-file-field-convention)
  - [5.3 Schema Object Structure](#53-schema-object-structure)
  - [5.4 Input and Output Schemas](#54-input-and-output-schemas)
- [6. Execution Model](#6-execution-model)
  - [6.1 Execution Context](#61-execution-context)
  - [6.2 Timeout](#62-timeout)
- [7. Integration Authentication](#7-integration-authentication)
  - [7.1 Capability Source](#71-capability-source)
  - [7.2 Auth Methods](#72-auth-methods)
  - [7.3 OAuth2 Configuration and Discovery](#73-oauth2-configuration-and-discovery)
  - [7.4 Scopes](#74-scopes)
  - [7.5 Credential Schema](#75-credential-schema)
  - [7.6 Credential Delivery](#76-credential-delivery)
  - [7.7 Declarative Credential Acquisition (connect)](#77-declarative-credential-acquisition-connect)
  - [7.8 Per-Tool Policy](#78-per-tool-policy)
  - [7.9 URI Restrictions](#79-uri-restrictions)
  - [7.10 Setup Guide](#710-setup-guide)
  - [7.11 OpenAPI Security Scheme Mapping (Informative)](#711-openapi-security-scheme-mapping-informative)
  - [7.12 Connection Variables](#712-connection-variables)
- [8. Security Considerations](#8-security-considerations)
  - [8.1 Archive Processing](#81-archive-processing)
  - [8.2 Local Server Code Execution](#82-local-server-code-execution)
  - [8.3 Credential Handling](#83-credential-handling)
  - [8.4 Prompt Injection](#84-prompt-injection)
  - [8.5 Supply Chain](#85-supply-chain)
  - [8.6 URI Restrictions](#86-uri-restrictions)
  - [8.7 Credential Discovery (SSRF)](#87-credential-discovery-ssrf)
- [9. Privacy Considerations](#9-privacy-considerations)
- [10. Extensibility](#10-extensibility)
  - [10.1 The `_meta` Extension Mechanism](#101-the-_meta-extension-mechanism)
  - [10.2 Future Standard Fields](#102-future-standard-fields)
- [11. References](#11-references)
- [Appendices](#appendices)
  - [Appendix A. Field Reference Table](#appendix-a-field-reference-table)
  - [Appendix B. Regex Patterns](#appendix-b-regex-patterns)
  - [Appendix C. Default Values](#appendix-c-default-values)
  - [Appendix D. Origins](#appendix-d-origins)

---

## 1. Introduction

### 1.1 Purpose

Agent Format Packaging Standard (AFPS) defines a declarative package format for AI workflows and closely related package types.

The central artifact in AFPS is the **agent** — a package that captures the user's intent (via a `prompt.md` companion file) together with everything the agent needs to fulfill it: skills, integration connections, input and output schemas, and execution settings. An agent execution is **non-interactive and run-to-completion**: the agent receives the objective, the input data, and the available resources, processes the task autonomously, and returns a structured result. There is no conversational back-and-forth — the agent runs from start to finish without user interaction. Where other standards define agent capabilities (what an agent *can do*), an AFPS agent defines an objective (what the agent *should accomplish*).

AFPS also defines two supporting package types — **skills** (reusable instructions) and **integrations** (bindings to external services, optionally credentialed, whose capability source may be a local MCP server shipped inside the integration) — that agents compose as dependencies.

The goal of AFPS is to let producers publish portable artifacts that describe:

- what a package is;
- which other packages it depends on;
- which integration connections it expects;
- which input and output shapes it exposes; and
- which companion files are required for distribution.

AFPS is intentionally centered on package definition. It standardizes package metadata and package layout, not runtime execution APIs.

### 1.2 Scope

This specification defines:

- package types: `agent`, `skill`, `integration`;
- package identity and versioning;
- manifest fields and companion file requirements;
- ZIP archive structure;
- dependency declaration and dependency cycle semantics;
- a constrained schema system used by `input`, `output`, and selected credential definitions;
- the inline declaration and packaging of local MCP servers inside integrations, and their projection to MCP Bundles (MCPB); and
- integration authentication, credential acquisition, and credential delivery metadata.

This specification does not define:

- tool-calling protocols;
- agent-to-agent transport;
- prompt semantics beyond package structure;
- user interface behavior; or
- registry APIs.

AFPS is transport-agnostic: it does not prescribe how packages are fetched, transferred, or cached.

### 1.2.1 Relationship to Other Standards

AFPS occupies the **packaging-and-composition** layer: one archive declares an agent's goal and every skill and integration it depends on, with versioned dependencies between them. Existing AI standards each package a single artifact type (MCPB → one MCP server; Agent Skills → one skill; A2A AgentCard → one runtime agent endpoint); AFPS composes agents, skills, and integrations (including the local servers integrations carry) in a single distribution archive.

```text
─────────────────────────────────────────────────────────────
Distribution    AFPS Registry · npm · OCI · any HTTP store     not in spec —
                (hosts versioned .afps archives)               transport-agnostic
─────────────────────────────────────────────────────────────
                                ▲ publish / fetch
─────────────────────────────────────────────────────────────
Packaging       AFPS .afps (ZIP) — manifest.json + companions  this spec
(this spec)       ├── agent       (NEW)
                  ├── skill       (extends Agent Skills)
                  └── integration (source + auths + delivery;
                                   local source adopts MCPB vocab)
─────────────────────────────────────────────────────────────
                                ▲ consumed by
─────────────────────────────────────────────────────────────
Runtime         Agent runtime executes prompt.md, resolves     not in spec
                dependencies, applies integration auth
─────────────────────────────────────────────────────────────
                                ▲ talks to services via
─────────────────────────────────────────────────────────────
Wire protocols  MCP (tool calls) · HTTP/REST · A2A             not in spec
                (agent-to-agent)
─────────────────────────────────────────────────────────────
```

An agent's `prompt.md` replaces what a human would type to give an agent its objective. Skills and integrations are the resources the agent uses to fulfill that objective. AFPS packages all of these together into a portable, versioned artifact.

Existing standards address different concerns, and AFPS adopts several of them verbatim rather than reinventing them:

- **MCP** [Model Context Protocol]: defines how agents invoke tools at runtime (JSON-RPC transport). AFPS does not define tool-calling transport. A runtime MAY expose AFPS capabilities via MCP, but this is an implementation concern, not an AFPS requirement.
- **MCPB** [MCP Bundle]: defines the manifest and archive format for packaging a **local** MCP server (command, runtime, configuration). The `source.server` object of an AFPS `local` integration (§7.1) adopts the MCPB field vocabulary (`type`, `entry_point`, `mcp_config`, `tools`) verbatim. An AFPS integration archive is not a strict MCPB bundle; §7.1.1 defines the mechanical projection between a `local` integration and a strict MCPB bundle.
- **Agent Skills** [Anthropic / AAIF]: defines the `SKILL.md` format for declaring reusable agent capabilities. AFPS skill packages (§3.3) are a strict superset of Agent Skills: a valid Agent Skill directory (`SKILL.md` plus optional `scripts/`, `references/`, `assets/`) becomes a valid AFPS skill package when a `manifest.json` is added. The `SKILL.md` format, including all frontmatter fields defined by Agent Skills, is preserved unchanged. AFPS adds package identity, versioning, dependency declarations, and a distribution format — it does not alter the skill content model. Skills define **capabilities**, not **goals** — the goal comes from the AFPS agent that composes them.
- **OAuth 2.0 / OpenID Connect**: AFPS integration authentication (§7) declares OAuth 2.0 [RFC 6749] authorization servers using the metadata vocabulary of [RFC 8414] (OAuth Authorization Server Metadata) and [OpenID Connect Discovery], requests resources per [RFC 8707], and uses PKCE per [RFC 7636]. This aligns AFPS with the same standards the MCP Authorization specification builds on.
- **OpenAPI Arazzo** [Arazzo]: the OpenAPI workflows specification. AFPS `connect.login` (§7.7) aligns with the Arazzo request → assert → extract → reuse model (`success_criteria`, `outputs`, runtime expressions), with documented AFPS extensions for credential extraction.
- **A2A** [Agent-to-Agent Protocol]: defines inter-agent discovery and communication. AFPS does not compete with A2A; a future extension could declare A2A Agent Card metadata within an AFPS manifest using the `_meta` mechanism (§10).

These standards are complementary and operate at different layers:

```text
Discovery    MCP Registry / A2A Agent Cards     "where to find agents and tools"
Transport    MCP JSON-RPC / A2A Tasks            "how agents communicate at runtime"
Capability   Agent Skills / MCP Tools            "what an agent knows how to do"
Goal         AFPS Agent                           "what the agent should accomplish"
Packaging    AFPS                                 "how it is all declared and distributed"
```

### 1.3 Terminology

- **Producer**: software or a human author that emits AFPS packages.
- **Consumer**: software that reads, validates, installs, or executes AFPS packages. Three conformance targets are recognized:
  - **AFPS Producer**: emits manifests and package archives conforming to this specification.
  - **AFPS Consumer**: reads, validates, and processes AFPS packages.
  - **AFPS Registry**: stores versioned AFPS packages, resolves dependencies, and enforces publish-time constraints.
- **Manifest**: the root `manifest.json` file contained in every AFPS package archive.
- **Companion file**: a required non-manifest file such as `prompt.md`, `SKILL.md`, or the entry point of a local integration's server.
- **Dependency**: an entry under `dependencies`, declaring a package that this package depends on, with a semver version range.
- **Local server**: the MCP tool server a `local` integration declares inline under `source.server` and ships in its own archive, using the MCP Bundle (MCPB) field vocabulary for its run declaration (§7.1).
- **Integration**: a package describing a binding to an external service, optionally credentialed — its capability source, any authentication methods, and credential delivery (§3.4, §7).
- **Capability source**: the surface an integration binds to — a local MCP server, a remote MCP endpoint, or an HTTP API (§7.1).
- **Auth method**: a named authentication configuration under an integration's `auths` map (§7.2). This document uses "auth method" and "authentication method" interchangeably.
- **Delivery**: the declaration of where an acquired credential is injected at runtime — HTTP request, environment variable, or file (§7.6). The runtime act of placing the credential is referred to as *injection*; "credential delivery" and "delivery" denote the same declaration.

### 1.4 Conformance

The key words "MUST", "MUST NOT", "REQUIRED", "SHALL", "SHALL NOT", "SHOULD", "SHOULD NOT", "RECOMMENDED", "NOT RECOMMENDED", "MAY", and "OPTIONAL" in this document are to be interpreted as described in BCP 14 [RFC 2119] [RFC 8174] when, and only when, they appear in all capitals, as shown here.

Conforming producers MUST emit manifests and package archives that satisfy the requirements in this document. Conforming consumers MUST reject malformed packages and SHOULD preserve unknown fields when round-tripping manifests. AFPS allows extensibility: manifests and several nested objects accept additional fields unless this specification explicitly forbids them. Extension fields SHOULD follow the `_meta` mechanism defined in §10.

## 2. Package Model

### 2.1 Package Types

AFPS defines three package types:

- `agent`: a complete workflow package consisting of manifest metadata and a `prompt.md` companion file;
- `skill`: a declarative capability package consisting of a minimal manifest and `SKILL.md`;
- `integration`: a binding to an external service, optionally credentialed, described by `manifest.json`, plus the server payload when its source is a local server (§3.4, §7.1).

A package's `type` field is the dispatch key used by validators and archive parsers. Producers MUST set it to exactly one of the values above.

### 2.2 Package Identity

Every AFPS package MUST have a stable AFPS package identity of the form `@scope/name`. The `scope` and `name` segments MUST each match `SLUG_PATTERN`:

```text
[a-z0-9]([a-z0-9-]*[a-z0-9])?
```

As a consequence:

- uppercase letters are not allowed;
- underscores are not allowed;
- a slug MUST start and end with an alphanumeric character; and
- hyphens MAY appear only in the middle.

The full scoped-name pattern is:

```text
^@[a-z0-9]([a-z0-9-]*[a-z0-9])?\/[a-z0-9]([a-z0-9-]*[a-z0-9])?$
```

The AFPS package identity is the top-level `name` field for all three package types. Dependency references (§4) always use this identity.

### 2.3 Versioning

The top-level `version` field MUST be a valid semantic version per [SemVer]. Dependency values MUST be valid semantic version ranges.

AFPS itself does not define its own range syntax. It delegates version parsing and range parsing to widely used semantic-version semantics. In practice:

- package versions are exact semantic versions such as `1.0.0`;
- dependency declarations use ranges such as `^1.0.0`, `~2.1`, `>=3.0.0`, or `*`;
- prerelease handling follows the semver implementation used by the consumer; and
- when resolving ranges against a catalog, consumers SHOULD pick the highest satisfying version.

How consumers resolve version ranges against a package catalog is an implementation concern.

### 2.4 Schema Version Compatibility

AFPS package model evolution is tracked by the `schema_version` field, a `MAJOR.MINOR` string. A change in `MAJOR` indicates a breaking manifest model change; a change in `MINOR` indicates an additive, backwards-compatible revision. Packages targeting this specification emit `schema_version: "0.3"`. While AFPS is at major version `0`, any minor revision MAY introduce breaking changes.

`schema_version` applies to all three package types.

When a consumer encounters a manifest whose `schema_version` has a higher MAJOR number than the highest version it supports, it MUST reject the manifest and SHOULD report an error identifying the unsupported schema version. Processing a manifest with an unknown major version could lead to silent data loss or incorrect behavior.

When a consumer encounters a manifest whose `schema_version` has the same MAJOR number but a higher MINOR number than the highest version it supports, it SHOULD process the manifest on a best-effort basis. Unknown fields SHOULD be preserved. Consumers MAY emit a warning indicating that some fields may not be fully understood.

When `schema_version` is absent from a `skill` or `integration` manifest (where the field is optional), consumers SHOULD treat the package as targeting schema version `0.3`.

### 2.5 Package Archive Format

AFPS packages are distributed as ZIP archives.

Every package archive MUST contain `manifest.json` at the archive root. Additional required files depend on `manifest.type`:

| Type | Required companion content |
| --- | --- |
| `agent` | `prompt.md` at archive root, non-empty |
| `skill` | `SKILL.md` at archive root; optional `scripts/`, `references/`, `assets/` directories (see §3.3) |
| `integration` | optional `INTEGRATION.md` at archive root; when `source.kind` is `local`, the server payload referenced by `source.server.entry_point` (see §3.4, §7.1) |

Producers SHOULD use the `.afps` file extension for package archives (e.g., `customer-intake-1.0.0.afps`). Consumers MUST accept archives regardless of file extension. The `.afps` extension is a convention for human recognition and tool association; it does not alter the archive format, which remains standard ZIP.

A `local` integration archive is not, by itself, a strict MCPB bundle: the manifest carries AFPS-native fields (`type`, `schema_version`, `dependencies`, scoped `name`, `auths`) alongside the MCPB-vocabulary `source.server` object. §7.1.1 defines the projection to and from a strict MCPB bundle.

All text files in the archive MUST be encoded in UTF-8.

Consumers SHOULD sanitize ZIP entries before processing them. At minimum, entries with path traversal segments (`..`), absolute paths, null bytes, backslashes, `__MACOSX/` prefixes, or directory-only entries SHOULD be ignored.

## 3. Manifest Specification

All manifests are JSON objects. Unknown top-level fields and unknown nested fields in extensible objects are allowed by the validation model and SHOULD be preserved by tooling unless a tool intentionally normalizes the manifest. Producers SHOULD prefer the `_meta` extension mechanism (§10) over ad-hoc top-level fields.

### 3.1 Common Fields

#### `name`
- **Type**: string
- **Required**: MUST for all package types
- **Format**: a scoped name matching `^@${SLUG_PATTERN}\/${SLUG_PATTERN}$` (§2.2)
- **Description**: Package identifier.
- **Example**: `@example/customer-intake`
- **Default**: none

#### `version`
- **Type**: string
- **Required**: MUST for all package types
- **Format**: valid semantic version
- **Description**: Version of the package being published.
- **Example**: `1.2.0`
- **Default**: none

#### `type`
- **Type**: string
- **Required**: MUST for all package types
- **Format**: one of `agent`, `skill`, `integration`
- **Description**: Determines package validation and required companion files.
- **Example**: `agent`
- **Default**: none

#### `display_name`
- **Type**: string
- **Required**: MUST for `agent`; SHOULD for `skill` and `integration`
- **Format**: for agents, minimum length 1
- **Description**: Human-facing label for the package.
- **Example**: `Customer Intake Assistant`
- **Default**: none

#### `description`
- **Type**: string
- **Required**: MAY
- **Format**: free text
- **Description**: Short summary of package purpose.
- **Example**: `Collects inbound requests and produces a structured summary.`
- **Default**: none

#### `long_description`
- **Type**: string
- **Required**: MAY
- **Format**: Markdown
- **Description**: Detailed long-form description of the package, intended for catalog listings.
- **Example**: `Collects inbound support requests, normalizes them, and produces a structured triage summary.`
- **Default**: none

#### `keywords`
- **Type**: array of strings
- **Required**: MAY
- **Format**: JSON string array
- **Description**: Search and classification keywords.
- **Example**: `["workflow", "email", "support"]`
- **Default**: none

#### `license`
- **Type**: string
- **Required**: MAY
- **Format**: SPDX identifier RECOMMENDED ([SPDX]); free text accepted
- **Description**: Declares package licensing metadata.
- **Example**: `MIT`
- **Default**: none

#### `author`
- **Type**: `Author` — either a string (compact form) or an object
- **Required**: MUST for `agent`; MAY for `skill` and `integration`
- **Format**: `string` (free text), or `object` with `name` (REQUIRED), `email` (OPTIONAL), `url` (OPTIONAL). The object form is aligned with the npm `author` field.
- **Description**: Human author or publishing identity.
- **Example (string)**: `"AFPS Examples"`
- **Example (object)**: `{ "name": "AFPS Examples", "email": "team@example.com", "url": "https://example.com" }`
- **Default**: none
- **Note**: When a producer emits the string form, consumers SHOULD treat it as equivalent to `{ "name": "<string>" }`.

#### `repository`
- **Type**: `Repository` — either a string (compact form) or an object
- **Required**: MAY
- **Format**: `string` URI (when the repository can be unambiguously identified by a URL), or `object` with `type` (REQUIRED, e.g. `"git"`), `url` (REQUIRED, URI), and `directory` (OPTIONAL, path within the repository). The object form is aligned with the npm `repository` field.
- **Description**: Source repository or project home.
- **Example (string)**: `"https://example.com/afps/customer-intake"`
- **Example (object)**: `{ "type": "git", "url": "https://github.com/example/intake.git", "directory": "packages/intake" }`
- **Default**: none

#### `homepage`
- **Type**: string (URI)
- **Required**: MAY
- **Description**: Package homepage. Aligned with the npm `homepage` field.
- **Example**: `https://example.com/products/customer-intake`
- **Default**: none

#### `documentation`
- **Type**: string (URI)
- **Required**: MAY
- **Description**: Documentation URL for the package.
- **Example**: `https://docs.example.com/customer-intake`
- **Default**: none

#### `support`
- **Type**: string (URI)
- **Required**: MAY
- **Description**: Support or issue-tracker URL (analogous to npm `bugs.url`).
- **Example**: `https://github.com/example/intake/issues`
- **Default**: none

#### `icon`
- **Type**: string
- **Required**: MAY
- **Format**: relative archive path to a PNG image, or an absolute URI
- **Description**: Single-icon presentation hint.
- **Example**: `assets/icon.png`
- **Default**: none

#### `icons`
- **Type**: array of `Icon` objects
- **Required**: MAY
- **Format**: each entry is an object `{ src, size?, theme? }`. `src` is REQUIRED (archive path or URI). `size` is OPTIONAL, of the form `"WIDTHxHEIGHT"`. `theme` is OPTIONAL, one of `light`, `dark`, `high-contrast`. When both `icon` and `icons` are present, `icons` is authoritative.
- **Example**: `[{ "src": "assets/icon-128.png", "size": "128x128" }, { "src": "assets/icon-dark.png", "theme": "dark" }]`
- **Default**: none

#### `screenshots`
- **Type**: array of strings
- **Required**: MAY
- **Format**: each entry is a relative archive path to an image or an absolute URI.
- **Description**: Screenshot images for catalog listings.
- **Example**: `["assets/screenshot-1.png"]`
- **Default**: none

#### `privacy_policies`
- **Type**: array of strings (URIs)
- **Required**: MAY
- **Description**: Privacy-policy URLs for external services the package interacts with.
- **Example**: `["https://example.com/privacy"]`
- **Default**: none

#### `compatibility`
- **Type**: object
- **Required**: MAY
- **Format**: object with OPTIONAL `platforms` (array of `darwin`/`win32`/`linux`), OPTIONAL `runtimes` (map of runtime name → semver range, e.g. `{ "node": ">=18.0.0", "python": ">=3.10" }`), and OPTIONAL `clients` (map of client identifier → semver range, e.g. `{ "claude_desktop": ">=1.0.0" }`).
- **Description**: Declares environment requirements for the package.
- **Example**: `{ "platforms": ["darwin", "linux"], "runtimes": { "node": ">=18.0.0" } }`
- **Default**: none
- **Note (skill)**: an Agent Skills `SKILL.md` frontmatter `compatibility` (a free-text string, see §3.3) is preserved for upstream compatibility but is non-authoritative when the manifest declares the structured `compatibility` object.

#### `schema_version`
- **Type**: string
- **Required**: MUST for `agent`; MAY for `skill` and `integration`
- **Format**: `MAJOR.MINOR` where both segments are non-negative integers (e.g., `0.1`). The format follows a subset of semantic versioning without the patch component. A change in `MAJOR` indicates a breaking manifest model change; a change in `MINOR` indicates an additive, backwards-compatible revision. (While AFPS is at `MAJOR` `0`, a minor revision MAY also break compatibility.)
- **Description**: Declares which version of the AFPS manifest model the package targets. This field allows consumers to select the appropriate validation rules when the specification evolves. Producers MUST emit at least `0.3` for packages targeting this specification; producers using fields introduced in a later minor revision MUST emit at least the minor that introduced them.
- **Example**: `0.3`
- **Default**: none

#### `dependencies`
- **Type**: object
- **Required**: MAY
- **Format**: object containing optional `skills` and `integrations` maps. Each map value is a semver-range string (§4.1). The maps declare which packages are depended on and at what versions — nothing more.
- **Description**: Declares packages that this package depends on. Consumers use this field for dependency resolution, installation, and composition.
- **Example**: `{ "integrations": { "@example/gmail": "^1.0.0" }, "skills": { "@example/rewrite-tone": "^1.0.0" } }`
- **Default**: none

### 3.2 Agent Manifest

Agent manifests extend the common fields above. A conforming agent manifest MUST include `schema_version`, `display_name`, and `author` (§3.1). Per-integration runtime configuration (tool selection, requested OAuth scopes, auth-method selection, whether the integration is required) is declared in the top-level `integrations_configuration` map (§4.4). Per-skill configuration (whether the model reads a skill on demand) is declared in the top-level `skills_configuration` map (§4.5).

#### Required files

An `agent` archive MUST contain `manifest.json` at the archive root and a non-empty `prompt.md` companion file (§6.1). `prompt.md` carries the agent's objective — the instructions sent to the language model. All other agent fields below are manifest fields.

#### `input`
- **Type**: object
- **Required**: MAY
- **Format**: wrapper object containing a required `schema` member
- **Description**: Describes per-run input — data that a user or caller supplies each time the agent runs. A consumer SHOULD prompt for input values at run time. Typical examples include a search query, a file to process, or a message to analyze.
- **Example**: `{ "schema": { "type": "object", "properties": { "query": { "type": "string" } } } }`
- **Default**: none

#### `output`
- **Type**: object
- **Required**: MAY
- **Format**: wrapper object containing a required `schema` member
- **Description**: Describes the structured result that the agent produces at the end of each run. A consumer MAY use this schema to validate or parse the language model's response.
- **Example**: `{ "schema": { "type": "object", "properties": { "summary": { "type": "string" } } } }`
- **Default**: none

#### `timeout`
- **Type**: number
- **Required**: MAY
- **Format**: positive number, in seconds
- **Description**: Timeout hint communicating how long the agent needs to complete. Consumers MAY use this to limit execution duration.
- **Example**: `300`
- **Default**: none

### 3.3 Skill Package

AFPS skill packages are a superset of the [Agent Skills] format. A valid Agent Skill directory becomes a valid AFPS skill package when a `manifest.json` is added alongside the existing `SKILL.md`. The `SKILL.md` format and all companion directories defined by Agent Skills are preserved unchanged.

#### Required files

A skill package MUST contain `manifest.json` and `SKILL.md` at the archive root. The manifest MUST validate as a common manifest with `type: "skill"`.

#### `SKILL.md` format

`SKILL.md` SHOULD begin with a YAML frontmatter block followed by a Markdown body containing the skill instructions. For interoperable skill packages:

- frontmatter `name` SHOULD be present;
- frontmatter `description` SHOULD be present; and
- the body SHOULD describe intended usage.

Consumers SHOULD reject skill packages with a missing frontmatter `name`. A missing frontmatter `description` is tolerated but SHOULD be avoided.

The following frontmatter fields are recognized from the Agent Skills specification and SHOULD be preserved by AFPS consumers:

| Field | Required | Description |
| --- | --- | --- |
| `name` | SHOULD | Skill identifier. Max 64 characters, lowercase alphanumeric and hyphens. |
| `description` | SHOULD | What the skill does and when to use it. Max 1024 characters. |
| `license` | MAY | License name or reference to a bundled license file. |
| `compatibility` | MAY | Environment requirements (intended product, system packages, network access). Max 500 characters. |
| `metadata` | MAY | Arbitrary key-value mapping for additional metadata. |
| `allowed-tools` | MAY | Space-delimited list of pre-approved tools. Experimental in Agent Skills. |

AFPS does not extend or modify the frontmatter vocabulary. Additional frontmatter fields defined by future Agent Skills revisions SHOULD be preserved by AFPS consumers.

#### Optional companion directories

Skill packages MAY include the following directories, as defined by Agent Skills:

- `scripts/` — executable code that agents can run (e.g., Python, Bash, JavaScript);
- `references/` — additional documentation loaded on demand (e.g., `REFERENCE.md`, domain-specific files);
- `assets/` — static resources such as templates, images, or data files.

Additional files and directories beyond those listed above MAY be included in the archive. Consumers SHOULD preserve them when round-tripping packages.

#### Progressive disclosure

Skill content is designed for efficient context usage across three levels:

1. **Metadata** (~100 tokens): the `name` and `description` frontmatter fields, loaded at startup for skill discovery;
2. **Instructions** (< 5000 tokens recommended): the full `SKILL.md` body, loaded when the skill is activated — for a skill an agent declares, when the execution starts, unless the agent configures it as `on_demand` (§4.5);
3. **Resources** (as needed): files in `scripts/`, `references/`, `assets/`, loaded only when required.

Producers SHOULD keep `SKILL.md` under 500 lines and move detailed reference material to separate files.

### 3.4 Integration Package

An `integration` package is a manifest, an optional `INTEGRATION.md` companion, and — when its `source.kind` is `local` — the server payload referenced by `source.server.entry_point`. It describes a **binding to an external service**: which capability surface the service is reached through (`source`), how the caller authenticates (`auths`, absent for a service that needs no credential), how an acquired credential is injected at runtime (`delivery`), and optional per-tool metadata. The full authentication model is specified in §7.

An integration is service-centric: the service (for example Gmail, Stripe) is the identity, and the capability source is one way to reach it. Authentication is bound to the integration, not to the source. An integration is an AFPS-native manifest; it is never an MCPB manifest and is not installed directly into an MCPB host. When an integration's `source.kind` is `local`, it declares its MCP server inline and carries the server payload in its own archive (§7.1); the integration's authentication layer is applied by the AFPS runtime on top of that server. A `local` integration archive MUST contain the payload referenced by `source.server.entry_point`, and a published archive MUST be self-contained: every runtime dependency of the entry point MUST be bundled into the archive.

#### Common fields

An integration manifest uses the common fields (§3.1): `name` (scoped), `version`, `type: "integration"`, `schema_version`, `display_name`, and any of the optional common fields — `description`, `long_description`, `keywords`, `license`, `author`, `homepage`, `documentation`, `support`, `repository`, `icon`, `icons`, `screenshots`, `privacy_policies`, `compatibility`, `dependencies`, `_meta`. No common field is excluded for integrations; the integration-specific fields (`source`, `auths`, …) are added on top.

#### `source`
- **Type**: object
- **Required**: MUST for `integration`
- **Format**: object with a `kind` discriminant and exactly one matching sub-object (§7.1)
- **Description**: The capability surface the integration binds to: `local` (a server declared inline and shipped in the archive), `remote` (a hosted MCP endpoint), or `none` (no MCP backing — capabilities, if any, come from vendor `_meta` extensions).
- **Example**: `{ "kind": "local", "server": { "type": "node", "entry_point": "server/index.js", "mcp_config": { "command": "node", "args": ["${__dirname}/server/index.js"] } } }`
- **Default**: none

#### `auths`
- **Type**: object
- **Required**: MAY (MUST when `source.kind` is `none`)
- **Format**: map keyed by an auth-method key matching `^[a-z][a-z0-9_]*$`; each value is an auth-method object (§7.2). When present, at least one entry is REQUIRED.
- **Description**: The authentication methods the integration supports. An integration that omits `auths` is unauthenticated (§7.2). See §7 for the full vocabulary.
- **Example**: `{ "oauth": { "type": "oauth2", "issuer": "https://accounts.google.com", "delivery": { "http": { "in": "header", "name": "Authorization", "prefix": "Bearer ", "value": "{$credential.access_token}" } } } }`
- **Default**: none

#### `variables`
- **Type**: object
- **Required**: MAY
- **Format**: `{ "schema": <JSON Schema 2020-12 object> }`; at least one property; each property a required `string` variable named per `VARIABLE_NAME_REGEX` (Appendix B)
- **Description**: Connection variables — non-secret values the user supplies when creating a connection, before any authorization step, shared by every auth method and referenced as `{$variable.<name>}`. They let a URL-valued field name an upstream chosen per connection, such as a self-hosted instance. See §7.12.
- **Example**: `{ "schema": { "type": "object", "properties": { "base_url": { "type": "string", "format": "uri" } }, "required": ["base_url"] } }`
- **Default**: none

> The integration manifest uses the common-fields `icon` / `icons` (§3.1) for presentation.
>
> The integration manifest also accepts the tool-surface fields `tools_policy`, `hidden_tools`, `allow_undeclared_tools`, and `default_tools` — full descriptions live under §7.8 (Per-Tool Policy) since they are part of the authentication / runtime-surface model rather than the structural envelope.

#### `INTEGRATION.md`
- **Required**: MAY
- **Format**: Markdown file at archive root
- **Description**: Optional companion file providing API documentation for agent consumption. When present, consumers SHOULD make this file available to the agent at run time, as described under Progressive disclosure below. The file SHOULD contain concise API documentation optimized for language model consumption: key endpoints, request/response examples, common patterns, and important constraints. The file has no required frontmatter: the manifest `description` serves as its catalog entry. Producers SHOULD keep `INTEGRATION.md` under 500 lines to support progressive disclosure — detailed reference material belongs in external documentation.

#### Progressive disclosure

Integration documentation follows the same staged loading as an `on_demand` skill (§4.5):

1. **Catalog entry**: at run start, a consumer SHOULD disclose to the agent one entry per integration available for the run — the package identity (§2.2), the manifest `description`, and the location of `INTEGRATION.md` when the package includes one — rather than the file's content;
2. **Documentation** (as needed): the consumer SHOULD make `INTEGRATION.md` readable by the agent on demand at that location. The agent is expected to read it before relying on the integration's API.

A consumer whose runtime gives the agent no file-read capability MAY instead include the content of `INTEGRATION.md` in the agent's context at run start. Integrations that are not available for a run (for example, a declared dependency with no usable connection) SHOULD NOT be listed as available.

## 4. Dependency Model

### 4.1 Dependency Declaration

A package declares its dependencies using the `dependencies` field. The field contains optional maps keyed by dependency type:

```json
{
  "dependencies": {
    "integrations": { "@acme/gmail": "^1.0.0" },
    "skills": { "@acme/rewrite-tone": "^1.0.0" }
  }
}
```

Each map entry is an AFPS package identity (§2.2) paired with a **dependency value**. Dependency keys MUST be valid scoped names matching the pattern defined in §2.2. All package types MAY declare a top-level `dependencies` field.

A dependency value MUST be a valid semver range string (e.g. `"^1.0.0"`, `"~2.1"`, `">=3.0.0"`, `"*"`). Each dependency map is a flat record of package identity to version range; it carries no per-dependency configuration.

Per-integration agent configuration (tool selection, OAuth scopes, auth-method selection, whether the integration is required) is declared separately, in the top-level `integrations_configuration` map (§4.4):

```json
{
  "dependencies": {
    "integrations": { "@acme/gmail": "^1.0.0", "@acme/slack": "^2.0.0" }
  },
  "integrations_configuration": {
    "@acme/gmail": {
      "tools": ["list_messages"],
      "scopes": ["https://www.googleapis.com/auth/gmail.readonly"],
      "required": true
    },
    "@acme/slack": { "tools": ["post_message"] }
  }
}
```

Per-skill agent configuration (whether the model reads the skill on demand) is declared the same way, in the top-level `skills_configuration` map (§4.5).

The following diagram illustrates how an agent composes its dependencies:

```text
                  ┌────────────────────────────────┐
                  │  @acme/customer-intake         │
                  │  type: agent                   │
                  │  prompt.md (objective)         │
                  └──────┬─────────────────────────┘
                         │ dependencies
          ┌──────────────┼──────────────┐
          ▼              ▼              ▼
  ┌──────────────┐ ┌────────────┐ ┌────────────┐
  │ @acme/gmail  │ │ @acme/     │ │ @acme/     │
  │ integration  │ │ rewrite-   │ │ fetch-json │
  │ (OAuth2)     │ │ tone       │ │ integration│
  │              │ │ skill      │ │ (local)    │
  └──────────────┘ └────────────┘ └────────────┘
```

### 4.2 Version Range Resolution

A dependency value MUST be a valid semver range (e.g., `^1.0.0`, `~2.1`, `>=3.0.0`, `*`). Consumers MUST reject invalid semver range syntax. How consumers resolve ranges against a package catalog is an implementation concern.

### 4.3 Circular Dependencies

A package MUST NOT declare a dependency on itself. Consumers SHOULD detect circular dependencies in the transitive dependency graph and report them with a concrete cycle path.

### 4.4 Integration Configuration

The top-level `integrations_configuration` map, keyed by integration package id, declares per-integration agent configuration. It is an agent-manifest field (§3.2).

Each key MUST be a scoped name (§2.2) that corresponds to an entry in `dependencies.integrations` — `dependencies.integrations` is the canonical declaration that an integration is a dependency, and configuration for an integration not declared there is an error. Each value is an object with the following OPTIONAL fields:

- `tools` (array of strings or the wildcard literal `"*"`) — the integration tool names the agent consumes. Consumers use this selection to build the runtime tool allowlist exposed to the agent and to infer the minimum OAuth scope set (the union of the scopes required by the selected tools, §7.4). An empty array selects no tools. When `tools` is absent — the integration has no `integrations_configuration` entry, or its entry carries no `tools` — the agent inherits the integration's `default_tools` (§7.8) when the integration declares a non-empty array or `"*"`, and selects no tools otherwise; an inherited selection builds the tool allowlist, and contributes to scope inference (§7.4), as an explicit one does. Inheritance applies, as configuration does, to an integration declared in the agent's own `dependencies.integrations`, not to one reached only through a dependency of the agent (a skill's integration, for instance). An explicit `tools` value, the empty array included, always replaces the default. Whether a consumer accepts — publishes, or starts an execution of — an agent whose selection for a declared integration resolves to no tool is consumer-defined. The wildcard form `tools: "*"` opts the agent into every tool the upstream MCP server advertises at runtime; consumers MUST reject it unless the referenced integration declares `allow_undeclared_tools: true` (§7.8), and they MUST then infer its scopes as those of a selection naming every tool of `tools_policy` (§7.4).
- `scopes` (array of strings) — explicit OAuth scopes the agent requests from this integration, in addition to any inferred from `tools`. Consumers compute the effective requested scope set as the union across the agent's configured integrations (§7.4).
- `auth_key` (string) — selects an `auths.<key>` entry when the referenced integration declares more than one auth method. When omitted, consumers select the integration's sole auth method, or apply consumer-defined policy when multiple exist. A consumer MUST reject an `auth_key` for an unauthenticated integration (§7.2).
- `required` (boolean, default `false`) — when `true`, a consumer MUST NOT start an execution of the agent (§6.1) unless a credential for this integration (for an unauthenticated integration, its connection when it declares `variables`; nothing otherwise) — for the auth method `auth_key` selects, when set — is provided to that execution, whether or not `tools` selects any tool. When `false` or absent, a consumer MAY start the execution without one; when it does, it MUST present the integration to the agent as unavailable (§6.1) and SHOULD report it to whoever started the execution.

Producers MAY add fields under `_meta` within a configuration object (§10).

### 4.5 Skill Configuration

The top-level `skills_configuration` map, keyed by skill package id, declares per-skill agent configuration. It is an agent-manifest field (§3.2).

```json
{
  "dependencies": {
    "skills": { "@acme/tone": "^1.0.0", "@acme/yearly-report": "^2.0.0" }
  },
  "skills_configuration": {
    "@acme/yearly-report": { "on_demand": true }
  }
}
```

Each key MUST be a scoped name (§2.2) that corresponds to an entry in the agent's own `dependencies.skills`; configuration for a skill not declared there is an error. Each value is an object with the following OPTIONAL field:

- `on_demand` (boolean, default `false`) — when `false` or absent — the skill has no `skills_configuration` entry, or its entry carries no `on_demand` — a consumer that executes the agent MUST make the whole `SKILL.md` of the skill available in the model's context when the execution starts (§6.1). When `true`, the consumer MUST instead present the skill's `name` and `description` (§3.3) to the model when the execution starts, and MUST give the model a way to read `SKILL.md` when it needs it.

A skill reached only through a dependency of the agent (another skill's dependency, for instance) MUST be presented as an `on_demand` one is; configuration does not apply to it. In every case, the other files of a skill (`scripts/`, `references/`, `assets/`, §3.3) are read on demand.

Producers MAY add fields under `_meta` within a configuration object (§10).

## 5. Schema System

AFPS uses standard JSON Schema 2020-12 for property definitions within agent `input` and `output` sections, within an integration auth method's `credentials.schema` (§7.5), and within an integration's `variables.schema` (§7.12). The container schema MUST be an object with `type: "object"` and a `properties` record. Any valid JSON Schema 2020-12 keyword may be used within property definitions.

### 5.1 JSON Schema Properties

All property definitions within an AFPS schema MUST be valid JSON Schema 2020-12. The full JSON Schema vocabulary is supported, including composition keywords (`allOf`, `anyOf`, `oneOf`, `not`), conditional keywords (`if`/`then`/`else`), references (`$ref`, `$defs`), and all type-specific keywords.

The following keywords are commonly used in AFPS schemas:

| Keyword | Type | Required | Description |
| --- | --- | --- | --- |
| `type` | string | MAY | Declares the field kind (`string`, `number`, `integer`, `boolean`, `array`, `object`). |
| `description` | string | MAY | Human-facing explanation of the field. |
| `default` | any | MAY | Suggested default value. |
| `enum` | array | MAY | Enumerated allowed values. |
| `format` | string | MAY | Formatting hint (`date-time`, `email`, `uri`, etc.). |
| `contentMediaType` | string | MAY | IANA media type (RFC 2046). Used with `format: "uri"` to indicate file fields (see §5.2). |
| `items` | object | MAY | Describes array items (when `type` is `array`). |
| `maxItems` | integer | MAY | Maximum number of array items. |

> JSON Schema keywords such as `contentMediaType` and `maxItems` are part of the JSON Schema 2020-12 vocabulary and retain their standard (camelCase) spelling. The AFPS `snake_case` convention applies to AFPS-defined manifest fields, not to embedded JSON Schema documents.

This is not an exhaustive list. Any keyword defined by JSON Schema 2020-12 is valid within property definitions.

### 5.2 File Field Convention

AFPS represents file upload fields using standard JSON Schema types rather than a custom `file` type. A consumer detects a file field by the combination of `format: "uri"` and the presence of `contentMediaType`.

**Single file:**

```json
{
  "type": "string",
  "format": "uri",
  "contentMediaType": "application/octet-stream",
  "description": "Upload a document"
}
```

**Multiple files:**

```json
{
  "type": "array",
  "items": {
    "type": "string",
    "format": "uri",
    "contentMediaType": "application/octet-stream"
  },
  "maxItems": 5,
  "description": "Upload supporting documents"
}
```

At runtime, the field value is a URI reference to the uploaded file. The `contentMediaType` value MAY be `application/octet-stream` (any file type) or a more specific media type such as `application/pdf`.

The URI scheme is consumer-defined. A consumer MAY use `http(s)://` for direct references, `data:` for inline content, or a private scheme (for example `upload://upl_xxx`) to denote a pre-uploaded blob managed by the consumer. Consumers MUST resolve the URI to the actual file bytes before passing the value to an agent at run time.

Upload constraints such as accepted file extensions and maximum file size are not JSON Schema concerns. They are declared in the `file_constraints` section of the schema wrapper (see §5.4).

### 5.3 Schema Object Structure

An AFPS schema container MUST have:

- `type: "object"`;
- a `properties` object whose values are AFPS property definitions.

It MAY also contain:

- `required`: an array of property names.

Property definitions support the full JSON Schema 2020-12 vocabulary, including composition (`allOf`, `anyOf`, `oneOf`), conditionals (`if`/`then`/`else`), and references (`$ref`, `$defs`). The schema validator validates property definitions against the official JSON Schema 2020-12 meta-schema.

### 5.4 Input and Output Schemas

`input` and `output` both use a wrapper shape containing a required `schema` member and optional AFPS metadata:

```json
{
  "schema": {
    "type": "object",
    "properties": {}
  },
  "file_constraints": {},
  "ui_hints": {},
  "property_order": []
}
```

The `schema` member MUST be a valid JSON Schema 2020-12 object. The remaining fields are AFPS-specific metadata that lives outside the schema to preserve JSON Schema purity.

The wrapper object is required when any of these sections are present. A bare schema object is not valid in those locations.

#### `file_constraints`
- **Type**: object (keyed by property name)
- **Required**: MAY
- **Description**: Upload constraints for file fields. Each entry MAY contain:
  - `accept` (string): comma-separated file extensions or MIME-type selectors (e.g., `.pdf,.docx`).
  - `max_size` (number): maximum accepted file size in bytes for a single file.
- **Example**: `{ "attachments": { "accept": ".pdf,.docx", "max_size": 10485760 } }`

#### `ui_hints`
- **Type**: object (keyed by property name)
- **Required**: MAY
- **Description**: UI rendering hints for schema fields. Each entry MAY contain:
  - `placeholder` (string): hint text shown before the user provides a value.
- **Example**: `{ "query": { "placeholder": "label:inbox newer_than:7d" } }`

#### `property_order`
- **Type**: array of strings
- **Required**: MAY
- **Description**: Presentation hint for property ordering. Listed properties SHOULD be rendered first, in the given order. Properties present in `properties` but absent from `property_order` SHOULD be appended after the listed ones, in their natural object-key order.
- **Example**: `["query", "attachments", "priority"]`

Although the two sections share the same structural format, they differ in direction: `input` is supplied to the agent, `output` is produced by it.

| Section | Direction | Description |
| --- | --- | --- |
| `input` | Supplied to the agent at the start of a run | Data the agent needs to do its work (e.g., a search query, a file to process). |
| `output` | Produced by the agent at the end of a run | Structured result the agent returns (e.g., a summary, a report). |

A consumer SHOULD prompt for `input` values it does not already have, and MAY persist them across runs — a value that is stable for a deployment need not be re-entered on each run. A property's `default` (§5.1) declares a value the producer considers usable as-is; a consumer MAY apply it without prompting.

## 6. Execution Model

### 6.1 Execution Context

An `agent` package MUST include a non-empty `prompt.md` companion file. That file contains the primary instructions for the agent.

An agent execution is **non-interactive and run-to-completion**: the agent receives the full execution context, processes the task autonomously, and returns a structured result. There is no conversational back-and-forth — the agent runs from start to finish without user interaction.

A consumer MAY construct an execution context from:

- the validated agent manifest;
- `prompt.md`;
- validated `input` data;
- resolved skills and integrations;
- per-skill configuration declared in the agent's top-level `skills_configuration` map (§4.5) — `on_demand`; and
- per-integration configuration declared in the agent's top-level `integrations_configuration` map (§4.4) — `tools` (a string array, or the wildcard literal `"*"` when permitted by the integration's `allow_undeclared_tools`; when absent, the selection is the integration's `default_tools`, if any — §7.8), `scopes`, `auth_key`, and `required`.

Whether an execution may start without a credential for a declared integration, and how the agent is then told, is governed by `required` (§4.4). Whether the model has a skill's `SKILL.md` in its context when the execution starts, or reads it on demand, is governed by §4.5.

AFPS does not define prompt templating, state persistence, scheduling, or transport semantics. Those concerns are out of scope.

### 6.2 Timeout

`timeout` is a numeric hint expressed in seconds. It communicates the producer's expectation of how long the agent needs to complete.

AFPS v0.3 does not impose a manifest-level default for this field. If a consumer chooses a local default, it SHOULD document it separately from the manifest itself.

## 7. Integration Authentication

This section specifies the `integration` manifest model: its capability source, authentication methods, credential delivery, and declarative credential acquisition.

An integration authenticates the **upstream-credential hop** — the credential the integration's source needs to reach the external service. This is distinct from, and complementary to, the client-to-server authorization an MCP host performs (which the MCP Authorization specification covers): AFPS describes the upstream hop that MCP declares out of scope.

### 7.1 Capability Source

`source` declares the surface the integration binds to. It is an object with a `kind` discriminant and exactly one matching sub-object.

```jsonc
"source": {
  "kind": "local" | "remote" | "none",

  // kind = local: the server is declared inline (MCPB vocabulary) and shipped in the archive.
  "server": {
    "type": "node",                                  // node | python | binary | uv
    "entry_point": "server/index.js",                // relative path inside the integration archive
    "mcp_config": {
      "command": "node",
      "args": ["${__dirname}/server/index.js"],
      "env": {},                                     // literal, non-secret values only
      "platform_overrides": {}
    },
    "tools": [{ "name": "fetch_json", "description": "Fetch a JSON document" }]  // OPTIONAL, advisory
  },

  // kind = remote: a hosted MCP endpoint.
  "remote": { "url": "https://example.com/mcp", "transport": "streamable-http" | "sse" }

  // kind = none: no MCP backing; the discriminant is the whole contract.
}
```

- **`local`** — `source.server` is the **run declaration** of an MCP server the integration ships in its own archive. Its fields adopt the MCPB vocabulary verbatim:
  - `type` (REQUIRED): one of `node`, `python`, `binary`, `uv`;
  - `entry_point` (REQUIRED): a relative path, inside the integration archive, to the server entry point;
  - `mcp_config` (REQUIRED): `{ command, args?, env?, platform_overrides? }`, with `command` REQUIRED. A runtime derives how the server is launched from `type` and `entry_point` alone; `command`, `args` and `platform_overrides` are **informative**, carried so the declaration stays interoperable with MCPB (§7.1.1), and a runtime MUST NOT be required to execute them. `mcp_config.env` carries **literal, non-secret strings**: a runtime merges them beneath the auth method's `delivery.env` (which wins on conflict) and MUST NOT expand any placeholder (`${__dirname}`, `${user_config.*}`, …) in them. Credentials reach the server exclusively through the auth method's `delivery.env` / `delivery.files` (§7.6), rendered by the runtime into the server process. A `${user_config.*}` reference MUST NOT be relied on to supply a credential;
  - `tools` (OPTIONAL): an advisory list of `{ name, description }` entries. It is the canonical tool catalog of a `local` source (§7.8); the authoritative list at run time is still obtained from the running server.

  The archive MUST contain the server payload referenced by `entry_point`, and a published archive MUST be self-contained (§3.4). The integration's authentication layer is applied by the AFPS runtime on top of the server. Build provenance of bundled dependencies (for example a [Package URL]) MAY be recorded under `_meta`; it is never a reference mechanism.
- **`remote`** — `source.remote` declares a hosted MCP endpoint with a `url` and a `transport` (`streamable-http` or `sse`). A remote source carries no server payload and has no `.mcpb` form. When the endpoint's location varies per connection (a self-hosted instance, a tenant host), `url` MAY be a URL template over connection variables (§7.12), e.g. `{$variable.base_url}/mcp`.
- **`none`** — the integration declares no MCP backing. It exposes no MCP-tool catalog of its own; any capabilities it offers come from vendor `_meta` extensions (§10) — for example a runtime that injects credentials into a direct HTTP surface. The `kind` discriminant carries no further spec-defined fields. Vendor extensions are non-normative: a runtime that does not recognise them sees an integration with auth methods and no tools.

A source whose surface is not a local MCP server (`remote`, or `none`) carries no server payload and has no `.mcpb` form. This is a property of the source kind, not a runnability gradient.

#### 7.1.1 MCPB Interoperability (Projection)

A `local` integration maps mechanically to a strict MCP Bundle ([MCPB]) and back. The projection is defined between the `local` integration and the bundle's `manifest.json` plus payload; it does not change the AFPS archive. Because a runtime launches the server from `type` and `entry_point` alone and expands no placeholder in `mcp_config.env` (§7.1), `mcp_config.command`, `args` and `platform_overrides` cross the projection verbatim without ever being executed by an AFPS runtime.

**Export (integration → `.mcpb`).** A producer emitting a bundle from a `local` integration MUST generate an MCPB `manifest.json` as follows:

- `manifest_version` is `"0.3"`, or `"0.4"` when `source.server.type` is `uv`; a producer MUST NOT emit another value;
- `name` is the integration `name` without its scope; `display_name`, `version`, `license`, `keywords` and `icon` are copied from the integration manifest when present, and `icon` is kept only when it names a PNG file present in the archive. `description` is the integration's, else its `display_name`, else its `name`;
- `author` is `{ "name", "email"?, "url"? }`: an object `author` is copied field by field, a string `author` becomes `{ "name": <string> }`, and when the integration declares none the producer MUST use the package scope without its `@` (never a string beginning with `@`);
- `server` is built by **picking** `type`, `entry_point` and `mcp_config` (`command`, `args`, `env`, and for each `platform_overrides.<platform>` its `command`, `args` and `env`); no other key of `source.server` or of `mcp_config` is copied, because MCPB objects admit no unknown field. `tools` is `source.server.tools` when present and non-empty, with each entry reduced to `{ name, description? }`;
- each `delivery.env` entry of the auth method being exported is written into `server.mcp_config.env` under its environment-variable name, with every `{$credential.<field>}` reference in its `value` replaced by `${user_config.<field>}`. Each credential field so referenced becomes exactly one `user_config` entry `{ "type": "string", "required": true, "sensitive": true }` keyed by the field name, whose `title` and `description` are those of the field's schema property (the field name when absent, and the `title` when only the `description` is absent). A credential is a secret: the entry is `sensitive: true` whatever the `sensitive` flag of the `delivery.env` entry says. A credential delivered to several variables is therefore asked for once;
- payload files are copied verbatim, except the integration's own `manifest.json` and `INTEGRATION.md`, which MCPB has no place for.

A producer MUST refuse the export, rather than drop a credential or a setting, when the integration:

- declares connection `variables` (§7.12);
- declares more than one auth method;
- uses `delivery.http` or `delivery.files` on its auth method;
- is not a `local` integration whose `source.server` carries `type`, `entry_point` and an `mcp_config` with a `command`.

**Import (`.mcpb` → integration).** A consumer importing a bundle MUST build the integration as follows. The reader is lenient on the version: it accepts any `manifest_version` (or `dxt_version`) string, because the fields it reads are stable across MCPB versions, and it keeps only the fields named here.

- `name` is `@<scope>/<bundle name>` with the bundle name reduced to lowercase `[a-z0-9-]`; `display_name` is the bundle's, else its `name`; `description`, `version`, `license` and `keywords` are copied; `author` keeps the bundle's `{ name, email?, url? }` object;
- `source.server` is the bundle's `type`, `entry_point` and `mcp_config` (`command`, `args`, `env`, `platform_overrides`) together with its `tools`. `mcp_config.env` and every `platform_overrides.<platform>.env` MUST consist of strings, or the import fails;
- every `user_config` entry with `sensitive: true` becomes a property of the `credentials.schema` of one `custom` auth method keyed `primary` (a `string` property carrying the entry's `title` and `description`, with `writeOnly: true`, and listed in `required` when the entry is `required`). A bundle does not declare the hosts its server reaches, so that auth method is `allow_all_uris: true`; an author SHOULD narrow it to the hosts the server needs before publishing. A sensitive entry MUST have `type: "string"` and a key made of `[A-Za-z0-9_]` only, and a `default` it carries is ignored;
- every `${user_config.KEY}` of a sensitive `KEY` in an **`env` value of the top-level `mcp_config`** becomes a `delivery.env` entry `{ "value": "{$credential.<KEY>}", "sensitive": true }` (the rest of the value kept around the reference), and the variable is removed from `mcp_config.env`. A credential reaches the server through its environment only: a consumer MUST refuse a sensitive reference anywhere else, namely `mcp_config.command`, `mcp_config.args`, and the `command`, `args` and `env` of any `platform_overrides.<platform>`;
- a non-sensitive `user_config` entry with a `default` is inlined as a literal wherever it is referenced: `command`, `args`, `env`, and the same three fields of each platform override. A non-sensitive entry without a `default` MUST make the import fail, since an integration has no place to store it;
- a `${user_config.KEY}` whose `KEY` is not declared in `user_config` MUST make the import fail, and so MUST a `user_config` entry with `multiple: true`;
- once defaults are inlined, an `env` value (top-level or in a platform override) still holding a `${…}` placeholder (`${__dirname}`, `${HOME}`, `${DESKTOP}`, `${DOCUMENTS}`, `${DOWNLOADS}`, `${pathSeparator}`, `${/}`) MUST make the import fail, since environment values are literal and nothing expands them. A placeholder left in `command` or `args` is kept verbatim: it is not executed, and the declaration stays round-trippable;
- a bundle whose `compatibility.platforms` is present and names no platform the consumer's runtime can run a local server on MUST be refused (a runtime that launches local servers in a Linux runner refuses a bundle that does not list `"linux"`). Otherwise `compatibility` is dropped, as are `icon`, `screenshots`, `privacy_policies`, `localization`, `prompts` and every other field not named here; the payload files are kept verbatim;
- when no `user_config` entry is sensitive, the integration declares no `auths` and is unauthenticated (§7.2).

### 7.2 Auth Methods

`auths` is a map of one or more named authentication methods. It is OPTIONAL (below). The key matches `^[a-z][a-z0-9_]*$` and disambiguates methods when a manifest declares more than one. Each value is an object whose `type` selects the authentication model:

- `oauth2` — OAuth 2.0 / OpenID Connect (§7.3), its first token acquired through the authorization-code flow or, when it declares `connect.login`, by a token request (§7.7);
- `api_key` — a user-supplied API key or token, described by `credentials.schema` (§7.5);
- `basic` — HTTP Basic credentials, described by `credentials.schema` (§7.5);
- `mtls` — mutual TLS client authentication. The user-supplied client certificate and private key (and optional intermediate chain) are described by `credentials.schema` (§7.5); they are injected via `delivery.files` (§7.6) at well-known paths the underlying HTTP client loads. Maps to OpenAPI `mutualTLS` (§7.11);
- `custom` — credentials acquired by a declarative `connect` flow (§7.7) or supplied directly, described by `credentials.schema` (§7.5).

Every auth method MUST declare `delivery` (§7.6) — where its credential is injected at runtime. An auth method MAY declare `authorized_uris` / `allow_all_uris` (§7.9).

#### Unauthenticated integrations

An integration whose service needs no credential — a public remote MCP server (the [Model Context Protocol authorization model] makes authorization OPTIONAL), or a local MCP server that reaches nothing private — omits `auths`. An empty `auths` object MUST NOT be used: the absence of the field is the only spelling. Such an integration is **unauthenticated**:

- its `source.kind` MUST be `local` or `remote`; a `none` source exposes nothing without an auth method;
- a consumer acquires and injects no credential for it. When it declares no `variables` (§7.12), it needs no connection: a consumer MUST NOT require the user to create one before an execution. When it declares `variables`, a connection holds only their values;
- `tools_policy` (§7.8) declares no `required_scopes`, which name auth methods;
- when a remote server answers with an authorization challenge, the consumer MUST NOT start an authorization the manifest does not declare: it reports the integration unavailable (§6.1).

The egress controls on `source.remote.url` (§8.7) apply to an unauthenticated integration as to any other.

### 7.3 OAuth2 Configuration and Discovery

For an auth method of `type: "oauth2"`, the endpoint set is resolved **discovery-first**: a consumer SHOULD fetch the authorization server's metadata document and MAY accept manual overrides. Discovery is best-effort enrichment, never a precondition — many providers publish no discovery document, so every discovered field MUST be overridable (within *Client binding*, below) and a fully-manual configuration MUST be supported.

#### `issuer`
- **Type**: string (URI)
- **Required**: SHOULD (REQUIRED to enable discovery)
- **Description**: The OAuth 2.0 / OIDC issuer identifier. Consumers use it to locate the authorization server metadata document. When `issuer` is absent, the manual endpoint fields below are REQUIRED — **except** when the integration's `source.kind` is `remote` (§7.1), in which case both `issuer` and the manual endpoints MAY be omitted and are resolved at connect time from `source.remote.url` (see *Remote MCP authorization* below), and when the auth method declares `connect.login` (§7.7), which requires `token_endpoint` alone, whether `issuer` is present or not.

An auth method's authorization server is **chosen per connection** — for a self-hosted instance — in two cases, and **fixed** otherwise:

- its `issuer` is a URL template over connection variables (§7.12). It MUST then declare none of `authorization_endpoint`, `token_endpoint`, `userinfo_endpoint`, and `resource`. Discovery against the rendered issuer (below) MUST yield `authorization_endpoint` and `token_endpoint`, or the consumer MUST NOT use the connection; the consumer uses a `userinfo_endpoint` only when the discovered metadata advertises one, sends no [RFC 8707] resource indicator unless the source is `remote` (whose protected-resource `resource` is always sent, below), and acquires its client as in step 3 of *Remote MCP authorization* (below);
- `source.remote.url` is a URL template. Every `oauth2` auth method of the integration MUST then declare none of the endpoints and `resource`, and MAY declare an `issuer` only as a URL template over variables of `source.remote.url`. Its authorization server comes from remote MCP authorization against the rendered URL (below), and is named by the server the user chose, not by the author: the consumer uses only an entry of its `authorization_servers` that equals the rendered `issuer` when one is declared, and otherwise has the origin of the rendered URL, and MUST NOT continue when there is none.

No other field of an auth method is templated: an endpoint the user could choose apart from the issuer would receive the client credentials of the issuer's client.

#### Endpoint fields (RFC 8414 / OIDC Discovery vocabulary, verbatim)

These fields use the snake_case field names defined by [RFC 8414] and [OpenID Connect Discovery] so that a value may be copied directly from a discovery document. Any field a consumer obtains from discovery MUST be overridable by an explicit manifest value, except where *Client binding* (below) forbids presenting client credentials to it.

- `authorization_endpoint` (string, URI) — REQUIRED when discovery is unavailable, unless the auth method declares `connect.login` (§7.7). [RFC 8414]
- `token_endpoint` (string, URI) — REQUIRED when discovery is unavailable, and on an auth method that declares `connect.login` (§7.7). [RFC 8414]
- `userinfo_endpoint` (string, URI) — OPTIONAL. [OpenID Connect Discovery]
- `token_endpoint_auth_method` (string) — OPTIONAL. One of the values defined by [RFC 7591] / [OpenID Connect Core]: `client_secret_basic` (default per [RFC 8414] §2 / [RFC 7591] §2), `client_secret_post`, `client_secret_jwt`, `private_key_jwt`, `tls_client_auth`, `self_signed_tls_client_auth`, or `none`.
- `code_challenge_methods_supported` (array of strings) — OPTIONAL; PKCE methods, e.g. `["S256"]`. [RFC 8414] / [RFC 7636]. A consumer SHOULD use `S256` when supported. When a provider supports PKCE but does not advertise it, a manifest MAY supply `["S256"]` as a manual override.
- `resource` (string, URI) — OPTIONAL; the protected-resource indicator sent on authorization and token requests per [RFC 8707]. This field is named `resource`, not `audience`. A consumer SHOULD send it for forward compatibility even when the authorization server is known to ignore it; the resource server MUST independently validate the token audience.
- `authorization_params` (object) — OPTIONAL; additional query parameters appended to the authorization request (an AFPS field), e.g. `{ "access_type": "offline" }`.

#### Discovery procedure

When `issuer` is present and a consumer performs discovery, it MUST probe the three well-known locations, in order, until one returns a valid document whose `issuer` member equals the requested issuer (after stripping any trailing `/`):

1. RFC 8414 path-insertion: `https://{host}/.well-known/oauth-authorization-server{/path}`;
2. OIDC path-insertion: `https://{host}/.well-known/openid-configuration{/path}`;
3. OIDC path-append: `https://{host}{/path}/.well-known/openid-configuration`.

A consumer MUST validate that the returned `issuer` equals the configured issuer — the rendered issuer, when it is templated — before using any discovered endpoint. Discovery failure MUST fall back to the manual endpoint fields; it MUST NOT block configuration when those fields are present. See §8.7 for the SSRF considerations of fetching discovery documents.

#### Remote MCP authorization

When the integration's `source.kind` is `remote` (§7.1), the remote MCP server is an OAuth 2.0 **protected resource** and its authorization server is not known until connect time. For such an integration an `oauth2` auth MAY omit `issuer` and the manual endpoints entirely; a consumer that supports remote MCP authorization resolves them from `source.remote.url` following the [Model Context Protocol authorization model]:

1. **Protected-resource metadata** ([RFC 9728]) — the consumer fetches the protected-resource metadata of `source.remote.url` from, in order, the `resource_metadata` parameter of a `WWW-Authenticate` challenge to an unauthenticated request, the path-inserted well-known location, and the root well-known location. A document advertises the canonical `resource` (used as the [RFC 8707] resource indicator) and the `authorization_servers`. The consumer MUST use a document only when its `resource` is identical, after stripping every trailing `/`, to the resource identifier its location was derived from ([RFC 9728] §3.3) — `source.remote.url` for the challenge and the path-inserted location, its origin for the root location — and otherwise tries the next location. When none qualifies, it MUST NOT continue unless the manifest declares the `issuer` or the endpoints and `source.remote.url` is not a URL template (a templated `issuer` beside a templated `source.remote.url` only selects among the advertised `authorization_servers`).
2. **Authorization-server metadata** ([RFC 8414]) — discovery against the advertised issuer yields `authorization_endpoint`, `token_endpoint`, and — when the server supports it — a `registration_endpoint`.
3. **Client acquisition** — the consumer obtains an OAuth client for that authorization server, in priority order: a client the operator pre-registered with that authorization server for this integration, if one exists; otherwise a client established without manual pre-registration ([Client ID Metadata Documents] when the authorization server advertises support, or [RFC 7591] Dynamic Client Registration when it advertises a `registration_endpoint`). Public-client + PKCE ([RFC 7636]) is the norm (`token_endpoint_auth_method: "none"`).

A manifest MAY still declare `issuer`, endpoints, or `resource` for a `remote` source whose `source.remote.url` is not a URL template; any explicitly declared value overrides the discovered one (discovery is enrichment, not a precondition — §7.3). This onboarding is a **consumer concern**: AFPS describes the manifest surface, not the runtime OAuth client implementation. A consumer that does not support remote MCP authorization MUST still treat a manually-configured `remote` integration (one that declares `issuer` or endpoints) as valid. See §8.7 for the SSRF considerations of fetching discovery and registration documents.

When `source.remote.url` is a URL template (§7.12), every step above uses the rendered URL, and the connection variables are collected before step 1.

#### Client binding

Client credentials an authorization server issues — the secret or key of a pre-registered client, or of a client registered with [RFC 7591] — are bound to that authorization server, identified by the `issuer` of its validated metadata (§7.3 discovery) or, when it has none, by its token endpoint URL. A consumer MUST present them only to that server's endpoints: those of its validated metadata or, for a server without metadata, the token endpoint the operator registered the client with — never an endpoint the manifest alone names. In particular a manifest-declared endpoint that differs from the validated metadata of the server whose client is used MUST NOT receive them. Every client assertion a consumer signs MUST carry a single audience naming that server: its issuer identifier, or its token endpoint URL. For an authorization server chosen per connection, whose metadata a connection's user controls, the audience MUST be the `issuer` of its validated metadata. A [Client ID Metadata Documents] `client_id` is designed for use with any authorization server and carries no issued credential.

When an auth method's authorization server is chosen per connection, a consumer acquires its client per rendered authorization server and integration, in the order of step 3 of *Remote MCP authorization*: a client is never shared by two authorization servers, nor by two integrations unless the operator designates it. Such a consumer interacts with several authorization servers, so in every authorization flow it MUST defend against mix-up attacks ([RFC 9700] §4.4): it MUST compare the `iss` authorization response parameter ([RFC 9207]), whenever present, with the `issuer` of the validated metadata of the server the request was sent to, by simple string comparison, and MUST reject a response without it from an authorization server whose metadata advertises `authorization_response_iss_parameter_supported` as `true`. For an authorization server whose metadata does not advertise it, the consumer MUST use a redirect URI distinct from that of every other authorization server it uses, whether chosen per connection or fixed, and MUST reject a response not received at the redirect URI of the authorization server the request was sent to.

### 7.4 Scopes

OAuth scopes are declared in two AFPS fields, distinct from the non-authoritative `scopes_supported` of [RFC 8414]:

#### `required_scopes`
- **Type**: array of strings
- **Required**: MAY
- **Description**: The scopes a consumer requests on every authorization of this auth method, whatever an agent selects: those a connection cannot work without, such as the scopes that resolve its identity (below), that obtain a refresh token, or that the server demands for any call. The scopes requested for an agent are the union of `required_scopes`, of the scopes its tool selection requires under this auth (`tools_policy.<tool>.required_scopes`, §7.8) and of its explicit `scopes` (§4.4). A selection inherited from the integration's `default_tools` (§7.8) is inferred from as a written one is. The wildcard form `tools: "*"`, written or inherited (§7.8 `allow_undeclared_tools`), is inferred from as a selection naming every tool of `tools_policy`: a tool the manifest does not enumerate declares no scope. A consumer that authorizes a connection on behalf of no agent requests `required_scopes` and SHOULD add the scopes the integration's `default_tools` require. Non-`oauth2` auths (`api_key`, `basic`, `custom`, `mtls`) have no scope mechanism.

#### `scope_catalog`
- **Type**: array of objects
- **Required**: MAY
- **Description**: The AFPS catalog of scopes this integration recognizes, used for selection UX and policy. Each entry is `{ value, label, description?, implies? }`:
  - `value` (string) — the OAuth scope string;
  - `label` (string) — a short human-facing label;
  - `description` (string) — OPTIONAL longer explanation;
  - `implies` (array of strings) — OPTIONAL scopes implied by granting this one.
- **Note**: `scope_catalog` is the AFPS source of truth for scope selection. [RFC 8414] `scopes_supported` is RECOMMENDED-only and frequently incomplete; a consumer MAY seed catalog values from discovery but MUST treat the manifest `scope_catalog` as authoritative. The `label`/`description`/`implies` data is not provided by any OAuth metadata standard.

#### Identity claims

- `identity_claims` (object) — OPTIONAL; maps AFPS identity keys to JSONPath queries (§7.7) evaluated against the connection's identity document (for example, the token response or the `userinfo_endpoint` response), e.g. `{ "account_id": "$.sub", "email": "$.email" }`. A query that selects nothing yields no value for its key.
- `required_identity_claims` (array of strings) — OPTIONAL; the OIDC claims that MUST be present on a resolved identity, e.g. `["sub"]`.

### 7.5 Credential Schema

For auth methods of `type` `api_key`, `basic`, `mtls`, or `custom`, and for an `oauth2` auth method that declares `connect.login` (§7.7), `credentials.schema` is REQUIRED. It declares the shape of the user-supplied credential bag — for such an `oauth2` auth method, the fields the user submits to its token request. For `mtls`, the schema SHOULD describe the client certificate (PEM), the private key (PEM), and an optional intermediate chain.

- `credentials.schema` MUST be a self-contained JSON Schema 2020-12 document (the dialect adopted by §5). Each property defines a credential field the user must supply.
- Any `$ref` inside `credentials.schema` MUST be a local fragment-only pointer (`#/...`). External or remote `$ref` MUST NOT be used. This keeps credential schemas offline-validatable and prevents schema-fetch SSRF (§8.7).

### 7.6 Credential Delivery

`delivery` declares where an acquired credential is injected at runtime. At least one of `{http, env, files}` MUST be declared per auth method.

The block below is a **syntax catalogue** showing all three delivery shapes; it is NOT a valid single `delivery` object. `http` is mutually exclusive with `env`/`files` (see the rule after this block), so a real auth method declares either `http` alone, or any combination of `env` and `files`.

```jsonc
"delivery": {
  // HTTP injection. `in` + `name` adopt the OpenAPI Security Scheme location vocabulary;
  // `prefix`, `value`, and `encoding` are AFPS additions.
  "http": {
    "in": "header" | "query" | "cookie",
    "name": "Authorization",
    "prefix": "Bearer ",                       // OAuth/bearer: no encoding
    "value": "{$credential.access_token}",
    "allow_server_override": false
  },
  // HTTP Basic vendor pattern (RFC 7617): base64 over the rendered `value` only;
  // the `Basic ` prefix is concatenated AFTER encoding (the scheme prefix is not base64'd).
  // "http": { "in": "header", "name": "Authorization", "prefix": "Basic ",
  //           "value": "{$credential.email}/token:{$credential.api_key}",
  //           "encoding": "base64" },
  // Environment-variable injection (Kubernetes-style vocabulary).
  "env": {
    "GMAIL_TOKEN": {
      "value": "{$credential.access_token}",
      "sensitive": true
    }
  },
  // File injection (Kubernetes-style vocabulary). `mode` is an octal string; default "0400".
  "files": {
    "/run/creds/token": { "value": "{$credential.token}", "mode": "0400" }
  }
}
```

- **`http`** — credential injection into an HTTP request. `in` (`header`, `query`, `cookie`) and `name` adopt the OpenAPI Security Scheme location vocabulary; `prefix` and `value` are AFPS additions (OpenAPI has no value template). The combination `http` + `Authorization` + `"Bearer "` maps to the `Authorization: Bearer` convention. `encoding` is OPTIONAL and, when present, MUST be `base64` ([RFC 4648] §4), applied to the rendered `value` string (NOT to `prefix`), with the encoded result then concatenated after `prefix` — expressing HTTP Basic vendor patterns per [RFC 7617] (for example `value: "{$credential.email}/token:{$credential.api_key}"`, `prefix: "Basic "`, `encoding: "base64"` produces `Authorization: Basic <base64(email/token:api_key)>`, leaving the `"Basic "` scheme prefix unencoded). Consumers MUST reject an unknown `encoding`. `allow_server_override` (boolean, default `false`) governs whether the source server may override the injected value. HTTP delivery is a man-in-the-middle/proxy injection in which the source server never sees the secret.
- **`env`** — injection as one or more environment variables. Each entry has a `value` template and an OPTIONAL `sensitive` boolean. For a `local` source (§7.1), the runtime renders each entry into the environment of the server process: the source server holds the secret. This is the delivery mode through which a credential reaches a `local` integration's server, and the one the MCPB projection (§7.1.1) maps to `user_config`.
- **`files`** — injection as one or more files. Each entry has a `value` template and an OPTIONAL `mode` (an octal string such as `"0400"`; default `"0400"`).

`http` (proxy injection, server never holds the secret) and `env`/`files` (server holds the secret) are mutually exclusive per auth method: an auth method MUST NOT mix `http` with `env`/`files`.

No specification standardizes runtime secret injection into environment variables and files; the `env`/`files` vocabulary borrows Kubernetes naming (`mode`, mount-style paths) and is an AFPS contribution.

Value templates reference the connection's credential fields as `{$credential.<field>}` and its connection variables (§7.12) as `{$variable.<name>}`; no other expression is rendered, and a consumer MUST reject a template carrying one. For a `custom` auth method with `connect` (§7.7), the credential fields are its declared outputs: output `<name>` is `{$credential.<name>}`. A credential field holds any [JSON] value (§7.5): a string is substituted as it is, any other value as its [JSON] text (`5432` renders `5432`, `true` renders `true`, `["a","b"]` renders `["a","b"]`), and a `null` value is an absent field. This rule applies to every `{$credential.<field>}` reference, in a value template as in an `authorized_uris` entry (§7.9).

### 7.7 Declarative Credential Acquisition (connect)

`connect` declares how an auth method acquires its credential through a declarative flow. It is valid for `type: "custom"`, whose credential it acquires without OAuth, and its `login` mode is also valid for `type: "oauth2"`, whose first token it acquires by a token request (*On an `oauth2` auth method*, below). `connect.tool` is valid only for `type: "custom"`. A `connect` object MUST contain exactly one of:

- `login` — a declarative HTTP login flow (specified below); or
- `tool` — an orchestrated acquisition driven by a tool. This mode is OPTIONAL and experimental: its field shapes are specified, but its security properties are left to the implementation.

```jsonc
"connect": {
  "login": {
    // Inline HTTP request. (AFPS divergence from Arazzo, which references an OpenAPI
    // operation; an integration has no OpenAPI document to point at, so the request is inline.)
    "request": {
      "method": "POST",
      "url": "https://api.example.com/login",
      "headers": {},
      "body": "…",
      "content_type": "application/json"
    },
    // Arazzo Criterion vocabulary (condition + optional context + type). When omitted,
    // success defaults to HTTP 2xx (AFPS-defined; Arazzo leaves HTTP success undefined).
    "success_criteria": [ { "condition": "$statusCode == 200" } ],
    // Outputs: each value is an Arazzo runtime-expression string, an Arazzo
    // Selector Object, OR an AFPS extractor object for cases Arazzo cannot
    // express (cookie, jwt).
    "outputs": {
      "token": "$response.body#/access_token",
      "exp":   "$response.header.X-Expires-After",
      "user":  { "context": "$response.body", "selector": "$.profile.id", "type": "jsonpath" },
      "csrf":  { "from": "cookie", "name": "XSRF-TOKEN" },
      "sub":   { "from": "jwt", "token": "{$credential.token}", "path": "/sub" }
    },
    "expires_in_output": "exp",
    "identity_outputs": ["sub"]
  },
  "limits": { "request_timeout_ms": 30000, "max_response_bytes": 5000000 }
}
```

- **`request`** — the inline HTTP request issued to obtain the credential. `content_type` declares the body's media type, sent as the `Content-Type` header unless `headers` sets one. `url`, header values, and `body` MAY carry `{{<name>}}` placeholders, each replaced by the user-supplied `credentials.schema` field `<name>` before the request is sent; an unresolved placeholder MUST fail the login. No other `{$…}` expression is evaluated in the request. A placeholder's value is never itself evaluated, and it is encoded for its position so that it cannot change the request's structure — add a URL component, a form parameter, a JSON member, an XML element, a multipart part or a header line:
  - in `url`, a placeholder at the very start of the template is a base URL, inserted verbatim (the resulting URL is still checked against `authorized_uris`); every other placeholder is percent-encoded as one URI component, as ECMAScript `encodeURIComponent` does ([ECMA-262]), wherever it sits — so a template writes literally every `/`, `?` and `#` it needs (`https://example.com/{{tenant}}/login`, never `https://example.com{{path}}`);
  - in a header value, the value is inserted verbatim; consumers MUST fail the login when it is not a valid field value ([RFC 9110] §5.5) or, in a `Cookie` header, when it holds a character outside `cookie-octet` ([RFC 6265] §4.1.1);
  - in `body`, by the media type of the request's `Content-Type` header, else of `content_type`: `application/x-www-form-urlencoded` — encoded as one name or value by the [WHATWG URL] `application/x-www-form-urlencoded` serializer; JSON (`application/json`, `text/json`, `application/x-json`, any `+json`) — inside a string literal, escaped as a [JSON] string's characters, and anywhere else one [JSON] value of the field's `credentials.schema` type (a `string` field is a JSON string whatever its text, a `number` field a number); XML (`application/xml`, `text/xml`, any `+xml`) — `&`, `<`, `>`, `"` and `'` replaced by their predefined entities, except inside a CDATA section, where `]]>` is split across two sections; `multipart/*` — consumers MUST fail the login when the value holds CR or LF; any other media type — verbatim.

  A field value that is not a string is its [JSON] text, except in a JSON body outside a string literal; a `null` value is an absent field, so its placeholder is unresolved. A consumer that fails a login because a value cannot be encoded where it is placed MUST NOT send the request.
- **`success_criteria`** — an array of Arazzo Criterion objects (`condition`, optional `context`, optional `type` of `simple`/`regex`/`jsonpath`/`xpath`). When omitted, success is HTTP 2xx.
- **`outputs`** — a map of named outputs. Each value is one of:
  - an **Arazzo runtime-expression string** (Arazzo §5.9): `$statusCode`, `$response.body`, `$response.body#/{json-pointer}` ([RFC 6901]), `$response.header.{name}`;
  - an **Arazzo Selector Object** (Arazzo 1.1 §5.8.13) with `{ context (runtime expression), selector (string), type ("jsonpath" | "xpath" | "jsonpointer") }`. Consumers MUST resolve `jsonpath` per [RFC 9535] (restricted to singular queries, see below), `jsonpointer` per [RFC 6901], and, when they support it (it is outside the evaluation profile below), `xpath` per [XML Path Language 3.1];
  - an **AFPS extractor object** that extends Arazzo for cases the Selector Object cannot express. It carries no Selector Object field (`context`, `selector`, `type`):
    - `{ "from": "cookie", "name": "<cookie-name>" }`;
    - `{ "from": "jwt", "token": "{$credential.<name>}", "path": "/<json-pointer>" }`, where `<name>` is a declared output that is not itself a `jwt` extractor;
    - `{ "from": "regex", "source": "$response.body", "pattern": "<regex>", "group": <n> }`, where `source` is `$response.body` or `$response.header.<name>`, `pattern` is an ECMA-262 regular expression, and `group` (default 1) is 0 (the whole match) or a capture group `pattern` declares — note: Arazzo expresses regular-expression matching only on the *assertion* side, via a Criterion with `type: "regex"` (Arazzo Criterion `type ∈ simple | regex | jsonpath | xpath`); the Arazzo Selector Object used on the *output* side does not offer a `regex` type (its `type ∈ jsonpath | xpath | jsonpointer`). AFPS therefore introduces `from: "regex"` as an output-side extractor with no direct Selector Object equivalent, spelled for symmetry with `cookie`/`jwt`.
- **`expires_in_output`** — the name of the output that carries credential expiry.
- **`identity_outputs`** — the names of outputs that establish the connection identity.
- **`limits`** — OPTIONAL request guardrails: `request_timeout_ms`, `max_response_bytes`.

**JSONPath.** Every JSONPath in an integration manifest — a `jsonpath` Selector Object `selector`, the `condition` of a `jsonpath` Criterion, and the values of `identity_claims` (§7.4) — MUST be an absolute singular query ([RFC 9535] §2.3.5.1): `$` followed only by name segments (`.name`, `['name']`) and index segments (`[0]`, `[-1]`), e.g. `$.profile.id`. Wildcards, slices, filters, unions, and descendant segments MUST NOT be used; consumers MUST reject a manifest that uses them. A `jsonpath` Criterion is met when its query selects a value other than `null`, an empty string, or an empty array.

**Evaluation profile.** For `success_criteria` and Selector Objects, every consumer MUST evaluate the following forms; it MAY evaluate any other Criterion or Selector Object form, or omit it. Runtime-expression output strings and the AFPS extractor objects are not part of this choice: every consumer evaluates them.

- a `simple` Criterion of the form `<expr> == <operand>`: exactly one `==`; no other `=`, `!`, `<`, `>`, `&&`, `||`, `(` or `)` outside a quoted literal; each side a runtime expression or a literal, at least one side a runtime expression. The runtime expressions are `$statusCode`, `$response.body`, `$response.body#/<json-pointer>` and `$response.header.<name>`. A literal is a [JSON] number, `true`, `false`, `null`, or a single-quoted string in which `''` stands for one quote; a consumer MAY also accept a double-quoted string holding no double quote. Strings compare case-insensitively, as Arazzo requires; a number equals a string only when the string is the same [JSON] number; an absent value (a missing header or body member) equals nothing;
- a `jsonpath` Criterion whose `context` is `$response.body` (the default), under the JSONPath rule above;
- a `regex` Criterion whose `context` is `$response.body` (the default) or `$response.header.<name>`, its `condition` an ECMA-262 regular expression;
- a Selector Object whose `context` is `$response.body` and whose `type` is `jsonpath` (under the JSONPath rule above) or `jsonpointer`.

A consumer that does not support a Criterion or Selector Object form a manifest declares, `xpath` included, MUST report it no later than when the manifest is installed or saved, and MUST NOT send a login request for it. A manifest meant for every consumer stays within this profile: one `simple` Criterion per comparison (all Criteria must be met), `success_criteria` omitted to require HTTP 2xx, and `regex` or `jsonpath` for any check an equality cannot express.

**Gating rule.** A `delivery.*` value template of a `custom` auth method that declares `connect` MAY only reference declared `connect` outputs, as `{$credential.<output>}` (or, for the orchestrated `tool` mode, its declared `produces`), and connection variables as `{$variable.<name>}`, within the limits §7.12 sets for an issued credential. A delivery referencing anything else — for example a bootstrap login secret — is a manifest error.

A value template embeds a credential field as `{$credential.<field>}` (for example `{$credential.token}`); the `connect.login` fields that name a part of the response (`context`, `source`, string outputs, criteria) are bare Arazzo runtime expressions. The runtime-expression grammar is adopted from [Arazzo]; the extractor objects (`from: jwt|regex|cookie`) are AFPS extensions.

#### On an `oauth2` auth method

An `oauth2` auth method MAY declare `connect.login` to acquire its first token by a token request to its token endpoint instead of through the authorization-code flow: the user obtains a grant outside the consumer — for example a refresh token — and submits it, and nothing is redirected. Such an auth method:

- MUST declare `token_endpoint` (§7.3) and `credentials.schema` (§7.5), whose properties are the fields the user submits; it requires neither `authorization_endpoint` nor `issuer`;
- MUST NOT declare an `issuer` that is a URL template (§7.12), MUST NOT declare `scope_catalog` (§7.4), and MUST NOT be declared by an integration whose `source.kind` is `remote` (§7.1);
- MUST NOT declare `connect.limits`: the limits the consumer applies to its own token requests apply.

`connect.login.request` describes only the grant parameters of an [RFC 6749] token request:

- `method` MUST be `POST`; `url` MUST equal the auth method's `token_endpoint` by simple string comparison, and neither of them carries a placeholder; `content_type` MUST be `application/x-www-form-urlencoded`; `headers` MUST NOT be declared;
- `body` MUST be declared and holds the grant parameters, `name=value` pairs joined by `&`: `grant_type` and the parameters of that grant. Every parameter name MUST be written literally as an [RFC 6749] §8.2 `param-name` (letters, digits, `-`, `.` and `_`): never percent-encoded, never a placeholder. Values follow the rules of any `application/x-www-form-urlencoded` body (above): `{{<name>}}` placeholders are replaced by `credentials.schema` fields and encoded. The value of `grant_type` MUST NOT carry a placeholder and, percent-decoded, MUST NOT be `password`: the resource owner password credentials grant MUST NOT be used ([RFC 9700] §2.4). The body MUST NOT carry `client_id`, `client_secret`, `client_assertion`, `client_assertion_type` or `resource`.
- `required_scopes` (§7.4) adds nothing to the request: a scope the grant needs is written in the body, as its `scope` parameter.

The consumer completes the request as it does a refresh request. It authenticates its client per `token_endpoint_auth_method` ([RFC 6749] §2.3, [RFC 7591] §2) — an HTTP Basic `Authorization` header for `client_secret_basic`, `client_id` and `client_secret` in the body for `client_secret_post`, `client_id` alone in the body for a public client (`none`), and the corresponding parameters or TLS client authentication for the other methods — with the client the connection is bound to, which is the client that later refreshes it; and it adds the [RFC 8707] `resource` parameter when it sends one (§7.3). A consumer MUST NOT send the request with a `token_endpoint_auth_method` it does not implement, and MUST NOT fall back to another method. A consumer MUST NOT send the request when *Client binding* (§7.3) forbids presenting that client to `token_endpoint`; in particular, when the auth method declares an `issuer`, the consumer MUST verify before sending that `token_endpoint` is the token endpoint of that issuer's validated metadata, and otherwise MUST NOT send the request. A consumer SHOULD present a given grant at most once per user submission: a rotating refresh token presented twice may revoke its whole family ([RFC 9700] §4.14.2).

`outputs`, `success_criteria`, `expires_in_output` and `identity_outputs` MUST NOT be declared: the response is processed as an [RFC 6749] §5.1 successful token response — `access_token` and `token_type` REQUIRED; `refresh_token`, `expires_in`, `scope` and `id_token` OPTIONAL — or an [RFC 6749] §5.2 error response. A consumer MUST NOT store a connection when the response is not a successful token response, nor one whose `token_type` it cannot use for the auth method's delivery: this specification defines `Bearer` ([RFC 6750], compared case-insensitively), and a consumer uses another type only when it implements it (a Token Exchange `N_A` token, for example, is not usable).

When the grant is `grant_type=refresh_token` and a successful response omits `refresh_token`, the value of the grant's `refresh_token` parameter, as sent, remains the connection's refresh token ([RFC 6749] §6); for any other grant, nothing is kept. The granted scope is the response's `scope`; when the response omits it, the `scope` parameter of the request body when present ([RFC 6749] §5.1), and unknown otherwise. The connection's identity comes from `identity_claims` evaluated over the token response and from the `userinfo_endpoint` response (§7.4). An `id_token` in the response is an identity source for this acquisition only when the consumer validates it per [OpenID Connect Core] §3.1.3.7 — its issuer, its audience naming the client, its expiry and its signature.

Once acquired, the connection is an ordinary `oauth2` connection: its expiry, its refresh ([RFC 6749] §6) and the rotation of its refresh token follow the rules of any `oauth2` auth method.

```json
"oauth": {
  "type": "oauth2",
  "token_endpoint": "https://idp.example.com/oauth/token",
  "token_endpoint_auth_method": "none",
  "credentials": {
    "schema": {
      "type": "object",
      "properties": { "refresh_token": { "type": "string", "title": "Refresh token" } },
      "required": ["refresh_token"]
    }
  },
  "connect": { "login": { "request": {
    "method": "POST",
    "url": "https://idp.example.com/oauth/token",
    "content_type": "application/x-www-form-urlencoded",
    "body": "grant_type=refresh_token&refresh_token={{refresh_token}}"
  } } },
  "delivery": { "http": { "in": "header", "name": "Authorization", "prefix": "Bearer ", "value": "{$credential.access_token}" } },
  "authorized_uris": ["https://api.example.com/**"]
}
```

### 7.8 Per-Tool Policy

`integration.tools_policy` is an OPTIONAL **sparse policy table** keyed by tool name. It carries per-tool authorization metadata for `local` and `remote` sources. It is NOT the catalog of "tools this integration exposes" — that catalog is canonical to the referenced surface (the disambiguating reason for the `_policy` suffix, distinct from `source.server.tools` which IS such a catalog for a local source):

- for `source.kind = local`, the canonical catalog is the `tools[]` array of `source.server` (§7.1);
- for `source.kind = remote`, the canonical catalog is obtained by introspecting the remote MCP endpoint at runtime;
- for `source.kind = none`, there is no MCP-tool catalog and `integration.tools_policy` is generally not used.

When `integration.tools_policy.<name>` is declared, it **augments** the canonical entry for `<name>`. Consumers SHOULD validate at install (or at publish, for a registry) that each key in `integration.tools_policy` corresponds to a tool present in the resolved canonical catalog. For `source.kind = none` there is no canonical catalog: a key names a tool a vendor `_meta` extension supplies (§7.1).

```jsonc
"tools_policy": {
  "list_issues": {
    "required_scopes": { "oauth": ["repo"] }
  }
}
```

- `required_scopes` (object — `{ <auth_key>: string[] }`) — per-auth scopes a tool requires; contributes to the agent-install scope union (§7.4). Each key MUST be a declared `auths` entry and its scopes MUST be ⊆ that auth's `scope_catalog`. Keying by auth binds the scopes to the IdP they're requested against — a tool MAY declare scopes under multiple auths. An auth absent from the map serves the tool with no scope requirement (e.g. a `pat` alongside a scoped `oauth`); the map is for OAuth consent inference, NOT an exclusivity lock — any connected auth may serve the tool at runtime.

#### `hidden_tools`

`integration.hidden_tools` is an OPTIONAL array of tool names. Tools listed here exist in the resolved canonical catalog but MUST NOT be exposed to the agent's tool picker / `tools/list` surface. Tools referenced by a `connect.tool` (run-start primitives) are auto-hidden, so `hidden_tools` only needs to enumerate the remaining tool names to suppress.

#### `allow_undeclared_tools`

`integration.allow_undeclared_tools` is an OPTIONAL boolean (default `false`). When `true`, an agent MAY set its `integrations_configuration.<id>.tools` to the wildcard literal `"*"` (§4.4), and the integration MAY declare `default_tools: "*"` (below), which an agent whose `tools` is absent inherits as that wildcard. The runtime then disables the per-tool allowlist filter and passes through every tool the upstream MCP server advertises at run time, including tools the manifest does not enumerate in `tools_policy`.

The scopes of an agent that uses `tools: "*"` under an `oauth2` auth are inferred as §7.4 states: those of every `tools_policy` entry, with the auth's `required_scopes` and the agent's explicit `scopes`. A tool the manifest does not enumerate declares no scope, so an integration whose undeclared tools need one declares it in the auth's `required_scopes`. Consumers MUST reject an agent that requests `tools: "*"` against an integration where `allow_undeclared_tools` is not `true`.

> **Note.** This is the integration author's opt-in to a coarse-grained, forward-compatible surface (e.g. a remote MCP that grows its toolset between manifest republishes). It preserves zero-trust: the agent author cannot bypass the policy table unless the integration author explicitly authorizes a blanket pass-through.
>
> **Note (placement).** Per-tool policy lives on the integration because the policy itself (the per-auth `required_scopes` map) is a property of how the credentialed binding is used, not of the server's tool list.

#### `default_tools`

`integration.default_tools` is an OPTIONAL array of tool names, or the wildcard literal `"*"`. It is the tool selection an agent inherits when it declares the integration and its `integrations_configuration.<id>.tools` is absent (§4.4): a consumer MUST build such an agent's tool allowlist from the integration's `default_tools` when the integration declares a non-empty one (a non-empty array, or `"*"`).

```jsonc
"default_tools": ["list_issues", "search_issues"]
```

- Each name MUST be a tool of the integration's canonical catalog, as resolved per `source.kind` above, that is neither listed in `hidden_tools` nor auto-hidden as a tool referenced by a `connect.tool`. Consumers SHOULD validate at install (or at publish, for a registry), wherever the catalog is known, that each name in `integration.default_tools` corresponds to such a tool. At run time a name the resolved catalog does not hold, or that is hidden, selects nothing: a consumer MUST NOT expose a tool on its account.
- For `source.kind = none` there is no canonical catalog: the names are those of tools a vendor `_meta` extension supplies (§7.1) — and the wildcard, every such tool. A consumer MUST NOT reject the manifest on account of a name unless it recognises every `_meta` extension of the manifest that may supply tools; a name it cannot resolve selects nothing.
- The wildcard `"*"` is valid only when the integration declares `allow_undeclared_tools: true` — the same condition as an agent's own `tools: "*"`. Consumers MUST reject an integration manifest that declares `default_tools: "*"` without `allow_undeclared_tools: true`.
- An absent `default_tools`, or an empty array, declares no default. A consumer MUST NOT substitute a default of its own (for instance, every tool of the catalog): what an agent inherits is the integration author's decision and does not vary by consumer.
- An inherited selection contributes to scope inference as a written one does (§7.4): an agent that inherits tools is requested the scopes those tools require.

### 7.9 URI Restrictions

An auth method MAY restrict which upstream URIs the integration may send credentials to:

- `authorized_uris` (array of strings) — allowed upstream URI patterns (glob `*`/`**`). An entry MAY be a credential or variable template (below).
- `allow_all_uris` (boolean) — explicit override permitting any upstream URI, except for an auth method that injects its credential (below). When omitted, consumers resolve `allow_all_uris` as `false`.

Consumers MUST NOT send credentials to URIs outside the authorized set unless `allow_all_uris` is explicitly `true`, and SHOULD treat `allow_all_uris: true` as security-sensitive (§8.6).

An auth method that injects its credential into HTTP requests — one that declares `delivery.http`, or one of `type` `oauth2`, `api_key`, or `basic` — MUST NOT set `allow_all_uris: true`, and MUST NOT declare an `authorized_uris` entry that leaves the host to the caller: a wildcard entry without a `scheme://` prefix, a wildcard in the scheme, a wildcard in an IP literal or in a host that ends in a number (the WHATWG URL Standard's "ends in a number" check: a last label of ASCII digits, or `0x` followed by hexadecimal digits), or a host wildcard that is not bounded. Consumers MUST reject such a manifest when it is published or saved, and at run time MUST refuse every credentialed request of such an auth method whose `authorized_uris` is empty or contains such an entry, whatever `allow_all_uris` says.

A host wildcard is judged on the host's **literal part**: the labels to the right of the last label that contains a wildcard. It is **bounded** when the literal part contains a registrable domain as defined by the Public Suffix List [PSL], ICANN and private sections alike, and a host one label below the literal part, whose added label no rule of the list names, has its registrable domain within the literal part. `https://*.example.com/**`, `https://*.example.co.uk/**` and `https://*.someone.github.io/**` are bounded; `https://**`, `https://*.com/**`, `https://example.*`, `https://*.co.uk/**` and `https://*.github.io/**` are not, since anyone may obtain a subdomain of a public suffix. A literal host is bounded whatever its suffix, and so is a host that a credential or variable template supplies (below): it is chosen by whoever creates the connection. When an authority holds both a wildcard and a credential template (`https://*.{$credential.tenant}.example.com/**`), each template counts as one literal label when the manifest is judged, and the entry rendered for a connection is judged again before a credential is sent. Results depend on the copy of the Public Suffix List a consumer uses; consumers SHOULD keep it current.

A bounded entry can still match a host below a deeper public suffix when a host wildcard spans more than one label: `https://*.amazonaws.com/**` is bounded, yet `bucket.s3.amazonaws.com` sits under the public suffix `s3.amazonaws.com`. At run time, for a target an agent or an upstream response chooses — a request the agent issues through the consumer, a redirect hop, a request the consumer intercepts to inject a credential — a consumer MUST NOT place a credential in the request, injecting it or substituting a credential value into the URL, a header, or the body, when the auth method's `authorized_uris` match that target only through host wildcards whose literal part does not contain the target's registrable domain; it MUST refuse such a request and, on a redirect hop, MUST NOT forward the credential to such a target. A target without a registrable domain (an IP address, or a public suffix itself) matched only through host wildcards never receives the credential. Under `https://*.amazonaws.com/**`, a credential may go to `sts.amazonaws.com` or `iam.amazonaws.com`, never to `s3.amazonaws.com` or `bucket.s3.amazonaws.com`; an author lists such hosts literally instead. A request to a URL the manifest author or the connecting user fixes (a remote MCP server URL, a `connect` login URL), a credential delivered through `env` or `files` (§7.6), and traffic the integration sends on its own network egress into which the consumer places no credential are bounded by the `authorized_uris` match alone.

#### Credential and variable templates

An `authorized_uris` entry MAY reference the connection's own credential fields with `{$credential.<field>}` placeholders, or its connection variables with `{$variable.<name>}` placeholders (§7.6, §7.12), so that an integration whose upstream is chosen per connection (a self-hosted instance, a tenant host, a webhook URL) bounds its credential to that upstream instead of declaring a catch-all pattern. A templated entry MUST take one of two forms:

- **Authority form** — the entry starts with `scheme://` and every placeholder lies in the authority (before the first `/`, `?`, or `#` that follows `://`), e.g. `https://{$credential.host}/**` or `ssh://{$credential.host}:{$credential.port}`.
- **URL form** — the entry starts with exactly one placeholder, followed either by nothing (the *bare* form, e.g. `{$credential.webhook_url}`) or by a suffix that begins with `/` and contains no placeholder, e.g. `{$credential.base_url}/v1/**`.

Every `{$credential.<field>}` reference MUST name a property of `credentials.schema` (§7.5) listed in its `required`, and an entry carrying one MUST NOT appear on an auth method of `type: "oauth2"` or on one that declares `connect` (§7.7), whose credential is not user-supplied. Every `{$variable.<name>}` reference MUST name a declared connection variable (§7.12). An entry carrying one MUST take the URL form, or the authority form with a single placeholder filling the host, alone or followed by literal labels (`https://{$variable.tenant}.example.com/**`). On an `oauth2` auth method, or one that declares `connect`, the credential is issued for an upstream: for an `oauth2` auth method, `source.remote.url` (§7.1) when the source is `remote` — the resource its tokens are for — and its `issuer` (§7.3) otherwise; for a `connect.tool`, `source.remote.url`; for the `connect.login` of a `custom` auth method, its request URL (§7.7), which carries no `{$variable.<name>}` and is therefore always fixed. When that upstream is a URL template, every entry of the auth method MUST carry a variable and share the template's origin — the same leading placeholder in the URL form; in the authority form, the same scheme and host as a host-form template, and no port — so that the credential reaches only the origin it was issued for. When the upstream is fixed, no entry carries a variable. A consumer that implements credential templates MUST reject a manifest that violates these rules; one that does not MUST treat every templated entry as matching no URI.

A consumer renders templated entries for each connection from that connection's values, and matches request URIs against the rendered list. A substituted value is a literal, never a pattern. A `{$variable.<name>}` value follows the rules of §7.12 — those of its URL form in the URL form, those of its host form in the authority form, where a variable fills only the host; a consumer matches and egress-checks the host as a [WHATWG URL] parser reads it (which turns `0x7f000001` into `127.0.0.1`). A `{$credential.<field>}` value is judged on its rendered text (§7.6), the same way when a consumer checks a connection's values on creation as when it renders its entries, and follows these:

- in the authority form, each value MUST be non-empty, MUST consist only of ASCII letters, digits, `.`, and `-`, and MUST NOT consist only of dots; a value substituted into the port MUST be a decimal integer from 1 to 65535, without leading zeros;
- in the URL form, the value MUST be an absolute URL with scheme `http` or `https`, a non-empty host, and no userinfo, fragment, empty query, or `*`, and it renders as its origin followed by its path. A bare entry keeps the value's query and therefore authorizes that exact URL; with a suffix, the value MUST NOT carry a query, and the suffix is appended once every trailing `/` of the rendered value is removed.

An entry whose value is missing or violates these rules cannot be rendered and MUST be dropped; the other entries still apply. When a declared, non-empty `authorized_uris` renders to no entry, the consumer MUST refuse every credentialed request on that connection (unless `allow_all_uris` is `true`); it MUST NOT fall back to the behavior of an auth method that declares no `authorized_uris`. Consumers SHOULD reject a connection whose values would leave an entry unrenderable when the connection is created.

### 7.10 Setup Guide

An integration MAY declare a `setup_guide` with human-facing instructions for configuring credentials (for example, registering an OAuth client):

- `setup_guide.steps` (array) — an ordered list of steps; each step MUST have a `label` and MAY have a `url`.

`callback_url_hint` is a property of an OAuth2 auth method (not of the integration as a whole), and is therefore declared under `auths.<key>.callback_url_hint` (string; often containing a placeholder such as `{{callback_url}}`).

### 7.11 OpenAPI Security Scheme Mapping (Informative)

An AFPS auth method maps onto an [OpenAPI] Security Scheme (also used by [A2A] `securitySchemes` and the [OpenAI Apps SDK]). Consumers MAY use this mapping to expose AFPS integrations to A2A clients, Apps SDK hosts, or other OpenAPI-aware tooling. Conversely, an integration manifest MAY be derived (in part) from a published OpenAPI Security Scheme.

| AFPS `auths.<key>.type` | OpenAPI Security Scheme |
| --- | --- |
| `oauth2` | `{ "type": "oauth2", "flows": { ... } }` — flows derived from `authorization_endpoint`/`token_endpoint`/`required_scopes`/`scope_catalog` |
| `api_key` | `{ "type": "apiKey", "in": "<delivery.http.in>", "name": "<delivery.http.name>" }` — when `delivery.http` is declared |
| `basic` | `{ "type": "http", "scheme": "basic" }` |
| `mtls` | `{ "type": "mutualTLS" }` (OpenAPI 3.1+) |
| `custom` | not standardly representable; SHOULD be omitted from a derived OpenAPI document or recorded under `_meta` (§10) |

This mapping is informative and does not impose normative requirements on AFPS consumers.

### 7.12 Connection Variables

An integration whose upstream is chosen per connection — a self-hosted instance, a tenant host — MAY declare **connection variables**: non-secret values the user supplies when creating a connection, before any authorization step, and that every auth method of the integration shares. They are declared in the top-level `variables` object and referenced as `{$variable.<name>}`.

```jsonc
"variables": {
  "schema": {
    "type": "object",
    "properties": {
      "base_url": {
        "type": "string",
        "format": "uri",
        "title": "Instance URL",
        "default": "https://forge.example.com"
      }
    },
    "required": ["base_url"]
  }
}
```

- `variables.schema` MUST be a self-contained JSON Schema 2020-12 document of `type: "object"` with at least one property, under the local-only `$ref` rule of `credentials.schema` (§7.5). Each property is one variable: its name MUST match `VARIABLE_NAME_REGEX` (Appendix B), its `type` MUST be the string `"string"`, and it MUST be listed in `required`, which names no other property. Validation keywords (`format`, `pattern`, `enum`) constrain the value, and a consumer MUST reject a value that does not validate against `variables.schema`. A consumer MAY pre-fill a form with `default`; a variable's value is only ever a value the user submitted.
- Variables are not credentials. Producers MUST NOT declare a secret as a variable; §8.3 does not apply to variable values, which consumers MAY display and log. Variables and credential fields are separate namespaces (`{$variable.*}`, `{$credential.*}`) and may share a name.
- A credential is acquired for the upstream its connection's variables name. When a variable of an existing connection changes, the connection MUST stop using its credential — and the client of its previous authorization server (§7.3) — until the consumer has acquired a credential for the new upstream — through a new authorization, or from the user again for a credential the user supplies.
- A consumer that does not implement connection variables MUST treat an integration that declares `variables` as unusable.

Under `source`, `auths` (outside `credentials.schema`), and `setup_guide`, `{$variable.<name>}` MAY appear only in value templates (§7.6), in `authorized_uris` (§7.9), and in the URL-valued fields below; anywhere else there it is a manifest error. Every reference MUST name a declared variable. On an `oauth2` auth method, or one that declares `connect`, a value template MUST reference only variables of the URL template that chooses the upstream its credential is for (§7.9) — none when that upstream is fixed — so that no variable steers an issued credential elsewhere.

#### URL-valued fields

`source.remote.url` (§7.1) and an `oauth2` auth method's `issuer` (§7.3) MAY be a **URL template** of one of two forms, matching `URL_TEMPLATE_REGEX` (Appendix B):

- **URL form** — a `{$variable.<name>}` placeholder, followed by nothing or by a path, e.g. `{$variable.base_url}/api/v4/mcp`.
- **Host form** — `https://`, a `{$variable.<name>}` placeholder, one or more literal domain labels (the last one starting with a letter), then nothing or a path, e.g. `https://{$variable.tenant}.forge.example.com/mcp`.

A path is a sequence of `/`-prefixed segments, optionally ending with `/`. A segment is non-empty, is neither `.` nor `..`, and consists only of ASCII letters, digits, and the characters `-._~!$&'()+,;=:@`.

A consumer renders a URL template for each connection by substituting the value and concatenating, never by resolving one part as a relative reference against another:

- in the URL form, the value MUST be an absolute URL with scheme `https`, a non-empty host, and no userinfo, query (empty or not), fragment (empty or not), or `*`. Without a path, the template renders as the value's [WHATWG URL] serialization; with a path, it renders as the serialized origin and path of the value, every trailing `/` removed, followed by the template's path;
- in the host form, the value MUST be one or more `.`-separated labels of 1 to 63 ASCII letters, digits, and `-`, none starting or ending with `-`. The rendered host MUST NOT exceed 253 characters.

A consumer MAY accept an `http` value only for a host its operator explicitly designates (for example, loopback during development). A consumer uses the [WHATWG URL] serialization of a rendered URL, which lowercases its host. Where this specification compares a rendered URL with one a server returns (§7.3), the two are equal when they are identical after stripping every trailing `/`. A consumer MUST refuse to create a connection whose variable values would leave a URL template unrenderable, and MUST NOT use an unrenderable template.

A rendered URL is chosen by the user who creates the connection, not by the package author: §8.6 and §8.7 govern the trust and the egress controls it is subject to.

## 8. Security Considerations

AFPS packages describe AI workflows that may access external services, process user data, and execute code. Implementers MUST consider the following threats.

### 8.1 Archive Processing

ZIP archives are a well-known vector for path traversal and denial-of-service attacks. Consumers MUST:

- reject entries containing `..` path segments, absolute paths, null bytes, or backslash separators (see §2.5);
- enforce a maximum uncompressed archive size to prevent zip bombs;
- limit the total number of entries extracted from a single archive.

Consumers SHOULD ignore `__MACOSX/` directories and other platform-specific metadata entries.

### 8.2 Local Server Code Execution

The server payload of a `local` integration (§3.4, §7.1) is code that consumers load and execute. This is the highest-risk surface in the AFPS model:

- consumers that execute server code SHOULD do so in a sandboxed environment with the minimum necessary permissions;
- consumers SHOULD prevent server code from accessing the host filesystem, network, or environment variables beyond the scope the server requires;
- consumers SHOULD apply a timeout to server execution to prevent resource exhaustion;
- registries SHOULD perform static analysis or review of the bundled server payload before making a package publicly available; registries that build the payload at publish time SHOULD additionally verify that the emitted artifact was produced from the declared source tree;
- consumers SHOULD verify the provenance of bundled dependencies recorded under the integration's `_meta` where available.

AFPS does not define how server code is loaded or executed beyond the run declaration in `source.server`. Consumers are responsible for implementing appropriate security measures for their execution environment.

### 8.3 Credential Handling

Integration packages (§3.4, §7) describe authentication configurations that involve OAuth tokens, API keys, and other secrets:

- consumers MUST store credentials encrypted at rest;
- consumers MUST NOT include credentials in manifest files, log entries, or error messages;
- consumers SHOULD transmit credentials only over TLS-secured connections;
- `delivery.env` and `delivery.files` entries marked `sensitive` (or carrying secrets) MUST be handled inside the trusted boundary that performs credential decryption;
- when `delivery.http` is used (proxy injection), the source server MUST NOT receive the secret unless `allow_server_override` permits it;
- the `authorized_uris` field (§7.9) SHOULD be enforced at runtime to prevent credential leakage to unintended endpoints;
- consumers SHOULD treat `allow_all_uris: true` as a security-sensitive configuration and warn users accordingly.

### 8.4 Prompt Injection

Agent packages include a `prompt.md` companion file whose content is typically sent to a language model. Malicious or compromised packages can embed prompt injection attacks:

- consumers SHOULD clearly delimit system instructions from package-provided prompts;
- consumers SHOULD sanitize or validate `input` data before interpolating it into prompts;
- consumers SHOULD NOT grant agent prompts the ability to modify system-level configurations or access credentials beyond those declared in `dependencies`.

### 8.5 Supply Chain

Packages distributed through registries are subject to supply chain attacks including typosquatting, dependency confusion, and malicious updates:

- registries SHOULD enforce scope ownership so that only authorized publishers can modify packages within a scope;
- registries SHOULD support package integrity verification using content-addressable hashes (e.g., SHA-256 SRI);
- registries SHOULD provide a mechanism to yank or retract compromised versions;
- consumers SHOULD verify package integrity after download;
- consumers SHOULD pin dependency versions or use lock files for production deployments;
- because a `local` integration bundles its server dependencies into the archive (§3.4), consumers SHOULD verify the provenance of bundled dependencies recorded under `_meta` where available;
- an agent that omits `tools` inherits `default_tools` (§7.8) from whichever integration version its range resolves to, so an integration update can widen the agent's tool surface without the agent changing: producers SHOULD limit `default_tools` to the tools an agent declaring the integration is expected to need, and SHOULD NOT declare `"*"` as a default without need; the producer of an agent that needs a fixed surface SHOULD list its `tools`; and consumers SHOULD show the inherited selection wherever they show what an agent can access.

### 8.6 URI Restrictions

Integration auth methods include `authorized_uris` to restrict which upstream endpoints a credential can be sent to:

- consumers MUST NOT send credentials to URIs outside the authorized set unless `allow_all_uris` is explicitly `true`;
- an auth method that injects its credential into HTTP requests MUST bound its hosts: no `allow_all_uris: true` and no `authorized_uris` entry that leaves the host to the caller, a host wildcard being bounded only under a registrable domain written in the entry, judged with the Public Suffix List [PSL] (§7.9); consumers MUST reject such a manifest and refuse such credentialed requests;
- for a target an agent or an upstream response chooses (an agent-issued request, a redirect hop, an intercepted request), a consumer MUST NOT place a credential in the request (injected, or substituted into the URL, a header, or the body) when it is matched only through host wildcards whose literal part does not contain the target's registrable domain (§7.9); a URL the manifest author or the connecting user fixes, `env`/`files` delivery and an integration's own egress into which the consumer places no credential are bounded by the `authorized_uris` match alone;
- URI patterns using wildcards (e.g., `https://api.example.com/**`) SHOULD be matched strictly — consumers MUST NOT allow pattern bypass via URL encoding, fragment injection, or open redirects;
- a host rendered from a template (§7.9, §7.12) is chosen by whoever creates the connection, not by the package author: consumers MUST NOT grant it the trust of an author-declared host (for example, an exemption from server-side request forgery checks);
- when `source.remote.url` is a URL template, its authorization server comes from metadata the user's chosen server publishes and may serve other resources: consumers MUST send the [RFC 8707] resource indicator on authorization and token requests, and SHOULD show the user the rendered URL before sending them to authorize.

### 8.7 Credential Discovery (SSRF)

OAuth discovery (§7.3) and credential schemas (§7.5) involve fetching or resolving URIs that may be influenced by package content:

- consumers performing OAuth discovery MUST validate that a fetched metadata document's `issuer` equals the configured issuer before using any endpoint from it (§7.3);
- consumers SHOULD restrict discovery fetches to the issuer host and SHOULD apply timeouts and response-size limits;
- a URL rendered from connection variables (§7.12) is user-supplied, and so is every URL a consumer obtains from a response to a request to such a URL — its body, headers, or redirects (`resource_metadata`, `authorization_servers`, `token_endpoint`, `registration_endpoint`, `jwks_uri`, …) — and, recursively, from responses to those: before connecting to one, consumers MUST apply the egress controls they apply to any user-supplied URL — for example, refusing loopback, link-local, and private addresses unless the operator explicitly allows them;
- `credentials.schema` `$ref` MUST be local fragment-only (§7.5); consumers MUST NOT dereference external or remote `$ref`, which would otherwise enable server-side request forgery;
- `connect.login` requests (§7.7) SHOULD be subject to the declared `limits` (on an `oauth2` auth method, to the consumer's token-request limits) and to the same egress controls as `authorized_uris`, and MUST be subject to those egress controls when the request URL carries a `{{<name>}}` placeholder.

## 9. Privacy Considerations

AFPS packages may process personally identifiable information (PII) through agent inputs, integration connections, and execution outputs:

- consumers SHOULD document which data is transmitted to external services during agent execution;
- consumers SHOULD provide users with visibility into what data an agent accesses via its `dependencies` declarations, its per-integration `scopes` in `integrations_configuration` (§4.4), and its tool selection, written or inherited (§7.8);
- consumers SHOULD ensure that execution state, credentials, and intermediate data are appropriately managed according to data protection requirements;
- registries SHOULD NOT require or store PII in package manifests beyond the `author` field.

Implementers operating in jurisdictions with data protection regulations (e.g., GDPR, CCPA) SHOULD consult their compliance requirements for the handling of user data within AI workflows.

## 10. Extensibility

AFPS manifests and several nested objects accept additional fields beyond those defined in this specification. This design allows producers and consumers to experiment with new metadata without requiring a specification revision.

### 10.1 The `_meta` Extension Mechanism

AFPS adopts the Model Context Protocol `_meta` key convention as its single extension mechanism, across all package types. Extension data MUST be placed inside a top-level `_meta` object (and SHOULD NOT appear as ad-hoc top-level fields):

```json
{
  "name": "@example/my-agent",
  "version": "1.0.0",
  "type": "agent",
  "schema_version": "0.3",
  "_meta": {
    "dev.afps/policy": { "tier": "high" },
    "com.example/cost-center": { "id": "engineering" }
  }
}
```

The `_meta` object is a record of namespaced keys. Each key is an OPTIONAL reverse-DNS prefix (a dotted label sequence followed by `/`) plus a name; for example `dev.afps/policy` or `com.example/cost-center`. The value at a namespaced key MUST be a JSON object.

- The `dev.afps/` prefix (reverse-DNS of the AFPS project domain `afps.dev`) is the vendor-neutral, spec-aligned namespace any AFPS runtime reads. This namespace is reserved for use by this specification and its successors.
- Vendors use their own reverse-DNS prefix for implementation-specific data (for example `com.example/`). A vendor MUST use a reverse-DNS prefix derived from a domain it controls.
- Producers MUST NOT use an `mcp` or `modelcontextprotocol` prefix; those are reserved by MCP.

> **Editorial note (namespace control).** The `afps.dev` domain corresponding to the `dev.afps/` prefix is controlled by the AFPS maintainers, so `dev.afps/` is unambiguously the spec-aligned namespace.

This convention:

- prevents collisions with future AFPS fields and across vendors;
- allows tooling to distinguish standard fields from extensions; and
- carries vendor extension data (e.g. bundler provenance, runtime-specific hints) across all three package types without polluting the AFPS-defined root vocabulary.

Consumers MUST NOT reject manifests that contain unknown `_meta` keys, and MUST NOT fail on `_meta` values they do not understand. Consumers MAY ignore extension data they do not understand and SHOULD preserve it when round-tripping manifests.

### 10.2 Future Standard Fields

When an extension carried under `_meta` gains broad adoption across multiple implementations, it MAY be promoted to a standard field in a future specification revision. Upon promotion, the standard field name becomes normative and the `_meta` entry becomes deprecated.

## 11. References

### Normative References

- **[RFC 2119]** Bradner, S., "Key words for use in RFCs to Indicate Requirement Levels", BCP 14, RFC 2119, March 1997. https://datatracker.ietf.org/doc/html/rfc2119
- **[RFC 8174]** Leiba, B., "Ambiguity of Uppercase vs Lowercase in RFC 2119 Key Words", BCP 14, RFC 8174, May 2017. https://datatracker.ietf.org/doc/html/rfc8174
- **[RFC 6749]** Hardt, D., "The OAuth 2.0 Authorization Framework", RFC 6749, October 2012. https://datatracker.ietf.org/doc/html/rfc6749
- **[RFC 6750]** Jones, M., Hardt, D., "The OAuth 2.0 Authorization Framework: Bearer Token Usage", RFC 6750, October 2012. https://datatracker.ietf.org/doc/html/rfc6750
- **[RFC 6901]** Bryan, P., Zyp, K., Nottingham, M., "JavaScript Object Notation (JSON) Pointer", RFC 6901, April 2013. https://datatracker.ietf.org/doc/html/rfc6901
- **[RFC 7591]** Richer, J., Ed., et al., "OAuth 2.0 Dynamic Client Registration Protocol", RFC 7591, July 2015. https://datatracker.ietf.org/doc/html/rfc7591
- **[RFC 7636]** Sakimura, N., Ed., Bradley, J., Agarwal, N., "Proof Key for Code Exchange by OAuth Public Clients", RFC 7636, September 2015. https://datatracker.ietf.org/doc/html/rfc7636
- **[RFC 8414]** Jones, M., Sakimura, N., Bradley, J., "OAuth 2.0 Authorization Server Metadata", RFC 8414, June 2018. https://datatracker.ietf.org/doc/html/rfc8414
- **[RFC 8707]** Campbell, B., Bradley, J., Jay, H., "Resource Indicators for OAuth 2.0", RFC 8707, February 2020. https://datatracker.ietf.org/doc/html/rfc8707
- **[RFC 9728]** Jones, M., Hunt, P., Parecki, A., "OAuth 2.0 Protected Resource Metadata", RFC 9728, April 2025. https://datatracker.ietf.org/doc/html/rfc9728
- **[RFC 9207]** Meyer zu Selhausen, K., Fett, D., "OAuth 2.0 Authorization Server Issuer Identification", RFC 9207, March 2022. https://datatracker.ietf.org/doc/html/rfc9207
- **[RFC 9700]** Lodderstedt, T., Bradley, J., Labunets, A., Fett, D., "Best Current Practice for OAuth 2.0 Security", BCP 240, RFC 9700, January 2025. https://datatracker.ietf.org/doc/html/rfc9700
- **[WHATWG URL]** WHATWG, "URL Standard", Living Standard. https://url.spec.whatwg.org/
- **[RFC 6265]** Barth, A., "HTTP State Management Mechanism", RFC 6265, April 2011. https://datatracker.ietf.org/doc/html/rfc6265
- **[RFC 9110]** Fielding, R., Ed., Nottingham, M., Ed., Reschke, J., Ed., "HTTP Semantics", STD 97, RFC 9110, June 2022. https://datatracker.ietf.org/doc/html/rfc9110
- **[ECMA-262]** Ecma International, "ECMAScript Language Specification". https://tc39.es/ecma262/
- **[RFC 4648]** Josefsson, S., "The Base16, Base32, and Base64 Data Encodings", RFC 4648, October 2006. https://datatracker.ietf.org/doc/html/rfc4648
- **[PSL]** Mozilla Foundation, "Public Suffix List". https://publicsuffix.org/
- **[RFC 9535]** Bormann, C., Bray, T., Gössner, S., "JSONPath: Query Expressions for JSON", RFC 9535, February 2024. https://datatracker.ietf.org/doc/html/rfc9535
- **[XML Path Language 3.1]** W3C Recommendation, "XML Path Language (XPath) 3.1", March 2017. https://www.w3.org/TR/xpath-31/
- **[SPDX]** "SPDX License List". https://spdx.org/licenses/
- **[OpenID Connect Discovery]** Sakimura, N., et al., "OpenID Connect Discovery 1.0". https://openid.net/specs/openid-connect-discovery-1_0.html
- **[OpenID Connect Core]** Sakimura, N., et al., "OpenID Connect Core 1.0". https://openid.net/specs/openid-connect-core-1_0.html
- **[MCPB]** MCP Bundle (MCPB) manifest and bundle format. https://github.com/anthropics/mcpb
- **[SemVer]** Preston-Werner, T., "Semantic Versioning 2.0.0". https://semver.org/spec/v2.0.0.html
- **[JSON]** ECMA-404, "The JSON Data Interchange Syntax", 2nd edition, December 2017. https://www.ecma-international.org/publications-and-standards/standards/ecma-404/
- **[JSON Schema]** JSON Schema: A Media Type for Describing JSON Documents, Draft 2020-12. https://json-schema.org/draft/2020-12/json-schema-core
- **[ZIP]** PKWARE, "APPNOTE.TXT - .ZIP File Format Specification". https://pkware.cachefly.net/webdocs/casestudies/APPNOTE.TXT

### Informative References

- **[MCP]** Model Context Protocol Specification. https://modelcontextprotocol.io/specification
- **[Model Context Protocol authorization model]** Model Context Protocol — Authorization. https://modelcontextprotocol.io/specification/draft/basic/authorization
- **[Client ID Metadata Documents]** OAuth Client ID Metadata Document (CIMD), MCP SEP-991. https://modelcontextprotocol.io/specification/draft/basic/authorization
- **[Arazzo]** OpenAPI Arazzo Specification (Workflows). https://spec.openapis.org/arazzo/latest.html
- **[A2A]** Agent-to-Agent Protocol. https://a2a-protocol.org/latest/specification/
- **[Agent Skills]** Anthropic Agent Skills Specification. https://agentskills.io/home
- **[OpenAPI]** OpenAPI Specification. https://spec.openapis.org/oas/latest.html
- **[OpenAI Apps SDK]** OpenAI Apps SDK Reference. https://developers.openai.com/apps-sdk/reference
- **[Package URL]** Package URL (purl) Specification, ECMA-427. https://github.com/package-url/purl-spec
- **[Kubernetes]** Kubernetes documentation, "Distribute Credentials Securely Using Secrets". https://kubernetes.io/docs/concepts/configuration/secret/

---

## Appendices

### Appendix A. Field Reference Table

| Field | Context | Type | Requirement | Constraints / Notes | Default |
| --- | --- | --- | --- | --- | --- |
| `name` | all manifests | string | MUST | scoped name `@scope/name` (§2.2) | none |
| `version` | all manifests | string | MUST | valid semver version | none |
| `type` | all manifests | string | MUST | `agent\|skill\|integration` | none |
| `display_name` | all manifests | string | MUST for agent; SHOULD for skill, integration | agent value min length 1 | none |
| `description` | all manifests | string | MAY | free text | none |
| `long_description` | all manifests | string | MAY | Markdown long-form description | none |
| `keywords` | all manifests | string[] | MAY | arbitrary strings | none |
| `license` | all manifests | string | MAY | SPDX identifier RECOMMENDED | none |
| `author` | all manifests | string \| object | MUST for agent; MAY for others | string form, or `{ name (REQUIRED), email?, url? }` (npm-aligned) | none |
| `repository` | all manifests | string \| object | MAY | URI string, or `{ type, url, directory? }` (npm-aligned) | none |
| `homepage` | all manifests | string | MAY | URI; package homepage | none |
| `documentation` | all manifests | string | MAY | URI; documentation page | none |
| `support` | all manifests | string | MAY | URI; support/issues | none |
| `icon` | all manifests | string | MAY | relative archive path to a PNG, or a URI | none |
| `icons` | all manifests | object[] | MAY | `[{ src, size?, theme? }]` | none |
| `screenshots` | all manifests | string[] | MAY | image paths/URIs | none |
| `privacy_policies` | all manifests | string[] | MAY | privacy-policy URIs | none |
| `compatibility` | all manifests | object | MAY | `{ platforms?, runtimes?, clients? }` | none |
| `schema_version` | all manifests | string | MUST for agent; MAY for skill, integration | `MAJOR.MINOR`; producers MUST emit `0.3` | none |
| `dependencies` | all manifests | object | MAY | optional dependency maps (§4.1) | none |
| `dependencies.skills` | all manifests | map | MAY | keys scoped names; values semver range string (§4.1) | none |
| `dependencies.integrations` | all manifests | map | MAY | keys scoped names; values semver range string (§4.1) | none |
| `integrations_configuration` | agent | map | MAY | per-integration config keyed by declared integration id (§4.4) | none |
| `integrations_configuration.<id>.tools` | agent | string[] \| "*" | MAY | integration tool names the agent consumes; `[]` selects none; when absent, the agent inherits the integration's `default_tools`, if any; `"*"` opts into all upstream tools when the integration declares `allow_undeclared_tools: true` (§4.4, §7.4, §7.8) | none |
| `integrations_configuration.<id>.scopes` | agent | string[] | MAY | requested OAuth scopes for the integration (§7.4) | none |
| `integrations_configuration.<id>.auth_key` | agent | string | MAY | selects an `auths.<key>` entry on the integration | none |
| `integrations_configuration.<id>.required` | agent | boolean | MAY | when `true`, no execution of the agent starts without a credential for the integration (§4.4) | `false` |
| `skills_configuration` | agent | map | MAY | per-skill config keyed by declared skill id (§4.5) | none |
| `skills_configuration.<id>.on_demand` | agent | boolean | MAY | when `true`, the model is given the skill's name and description and reads its `SKILL.md` when it needs it; otherwise the whole `SKILL.md` is in its context when the execution starts (§4.5) | `false` |
| `input` | agent | object | MAY | per-run data; requires `schema` child | none |
| `input.schema` | agent | object | MUST if `input` present | AFPS schema object | none |
| `output` | agent | object | MAY | per-run result; requires `schema` child | none |
| `output.schema` | agent | object | MUST if `output` present | AFPS schema object | none |
| `file_constraints` | agent schema wrapper | object | MAY | keyed by property name; `accept`, `max_size` | none |
| `ui_hints` | agent schema wrapper | object | MAY | keyed by property name; `placeholder` | none |
| `property_order` | agent schema wrapper | string[] | MAY | presentation order hint | none |
| `timeout` | agent | number | MAY | timeout hint in seconds | none |
| `prompt.md` | agent archive | file | MUST | non-empty companion file at archive root; the agent's objective (§6.1) | none |
| `source` | integration | object | MUST | `kind` ∈ `local\|remote\|none` plus matching sub-object (`none` has no sub-object) | none |
| `source.server` | integration | object | MUST for `kind=local` | inline run declaration (`type`, `entry_point`, `mcp_config`, `tools?`); MCPB vocabulary (§7.1) | none |
| `source.server.type` | integration | string | MUST for `kind=local` | `node\|python\|binary\|uv` | none |
| `source.server.entry_point` | integration | string | MUST for `kind=local` | relative path inside the integration archive to the server entry point | none |
| `source.server.mcp_config` | integration | object | MUST for `kind=local` | `{ command, args?, env?, platform_overrides? }`; `env` holds literal non-secret values only | none |
| `source.server.tools` | integration | array | MAY | advisory tool list (`{ name, description }`); canonical catalog of a local source (§7.8) | none |
| `source.remote` | integration | object | MUST for `kind=remote` | `{ url, transport: streamable-http\|sse }` | none |
| `source.remote.url` | integration | string | MUST for `kind=remote` | URI of the hosted MCP endpoint, or a URL template (§7.12) | none |
| `source.remote.transport` | integration | string | MUST for `kind=remote` | `streamable-http\|sse` | none |
| `variables` | integration | object | MAY | connection variables (§7.12): `{ schema }` | none |
| `variables.schema` | integration | object | MUST if `variables` present | self-contained JSON Schema 2020-12; ≥1 property; each a required `string` named per `VARIABLE_NAME_REGEX`; local `$ref` only | none |
| `auths` | integration | object | MAY (MUST for `kind=none`) | map keyed by `^[a-z][a-z0-9_]*$`; ≥1 entry when present; absent = unauthenticated (§7.2) | none |
| `auths.<key>.type` | integration | string | MUST | `oauth2\|api_key\|basic\|mtls\|custom` | none |
| `auths.<key>.issuer` | integration | string | SHOULD for oauth2 (not required when `source.kind` is `remote` or with `connect.login`) | OAuth/OIDC issuer; enables discovery. For a `remote` source, discovered at connect time from `source.remote.url` (§7.3). MAY be a URL template (§7.12), excluding the endpoints and `resource`; never with `connect.login` (§7.7) | none |
| `auths.<key>.authorization_endpoint` | integration | string | MUST for oauth2 w/o discovery (not required when `source.kind` is `remote` or with `connect.login`) | RFC 8414 | none |
| `auths.<key>.token_endpoint` | integration | string | MUST for oauth2 w/o discovery (not required when `source.kind` is `remote`); MUST with `connect.login` | RFC 8414 | none |
| `auths.<key>.userinfo_endpoint` | integration | string | MAY | OIDC Discovery | none |
| `auths.<key>.token_endpoint_auth_method` | integration | string | MAY | RFC 7591 / OIDC Core values; `client_secret_basic` default (RFC 8414 §2, RFC 7591 §2) | none |
| `auths.<key>.code_challenge_methods_supported` | integration | string[] | MAY | PKCE methods, e.g. `["S256"]` (RFC 8414 / RFC 7636) | none |
| `auths.<key>.resource` | integration | string | MAY | RFC 8707 resource indicator (not `audience`) | none |
| `auths.<key>.authorization_params` | integration | object | MAY | extra authorize query params (AFPS) | none |
| `auths.<key>.required_scopes` | integration | string[] | MAY | scopes requested on every authorization of the auth | none |
| `auths.<key>.scope_catalog` | integration | object[] | MAY (not with `connect.login`) | `{ value, label, description?, implies? }` (AFPS authoritative) | none |
| `auths.<key>.identity_claims` | integration | object | MAY | AFPS key → JSONPath (singular query) | none |
| `auths.<key>.required_identity_claims` | integration | string[] | MAY | required OIDC claims | none |
| `auths.<key>.credentials.schema` | integration | object | MUST for api_key/basic/mtls/custom, and for oauth2 with `connect.login` | self-contained JSON Schema 2020-12; local `$ref` only | none |
| `auths.<key>.delivery` | integration | object | MUST | ≥1 of `http`, `env`, `files`; `http` exclusive of `env`/`files` | none |
| `auths.<key>.delivery.http` | integration | object | MAY | `{ in, name, prefix?, value, encoding?, allow_server_override? }` | none |
| `auths.<key>.delivery.http.in` | integration | string | MUST if `http` present | `header\|query\|cookie` (OpenAPI) | none |
| `auths.<key>.delivery.http.name` | integration | string | MUST if `http` present | header/query/cookie parameter name (OpenAPI) | none |
| `auths.<key>.delivery.http.value` | integration | string | MUST if `http` present | value template (`{$credential.*}`, `{$variable.*}`) | none |
| `auths.<key>.delivery.http.prefix` | integration | string | MAY | literal prefix prepended to the rendered value (e.g. `"Bearer "`) | none |
| `auths.<key>.delivery.http.encoding` | integration | string | MAY | `base64` (RFC 4648 §4), applied to `value` only | none |
| `auths.<key>.delivery.http.allow_server_override` | integration | boolean | MAY | whether the source server may override the injected value | `false` |
| `auths.<key>.delivery.env` | integration | object | MAY | map of `VAR` → `{ value, sensitive? }`; rendered into the server process environment (§7.6) | none |
| `auths.<key>.delivery.env.<var>.value` | integration | string | MUST if entry present | value template for the environment variable | none |
| `auths.<key>.delivery.env.<var>.sensitive` | integration | boolean | MAY | marks the value secret | `false` |
| `auths.<key>.delivery.files.<path>.value` | integration | string | MUST if entry present | value template for the file contents | none |
| `auths.<key>.delivery.files.<path>.mode` | integration | string | MAY | octal string (e.g. `"0400"`) | `"0400"` |
| `auths.<key>.callback_url_hint` | integration | string | MAY | OAuth-client registration callback hint (often containing `{{callback_url}}`) | none |
| `auths.<key>.delivery.files` | integration | object | MAY | map of path → `{ value, mode? }`; `mode` octal string | `mode` `"0400"` |
| `auths.<key>.connect` | integration | object | MAY (custom; `login` only on oauth2) | exactly one of `login` / `tool`; optional `limits` | none |
| `auths.<key>.connect.login.request` | integration | object | MUST if `login` present | inline HTTP request `{ method, url, headers?, body?, content_type? }`; on oauth2, the grant parameters of a `POST` form request to `token_endpoint`, without `headers`, parameter names written literally, `grant_type` never `password` (§7.7) | none |
| `auths.<key>.connect.login.success_criteria` | integration | object[] | MAY (not on oauth2) | Arazzo Criterion; default HTTP 2xx | HTTP 2xx |
| `auths.<key>.connect.login.outputs` | integration | object | MAY (not on oauth2) | Arazzo runtime-expression string, Arazzo Selector Object `{context,selector,type}`, or AFPS extractor (`cookie`/`jwt`/`regex`) | none |
| `auths.<key>.connect.login.expires_in_output` | integration | string | MAY (not on oauth2) | name of the output carrying credential expiry | none |
| `auths.<key>.connect.login.identity_outputs` | integration | string[] | MAY (not on oauth2) | names of outputs that establish the connection identity | none |
| `auths.<key>.connect.tool` | integration | object | MAY (custom only) | experimental alternative to `login`; tools used are auto-hidden (`hidden_tools`) | none |
| `auths.<key>.connect.limits` | integration | object | MAY (not on oauth2) | `{ request_timeout_ms?, max_response_bytes? }` (positive numbers) | none |
| `auths.<key>.authorized_uris` | integration | string[] | MAY | allowed upstream URI patterns (glob; credential or variable templates, §7.9) | none |
| `auths.<key>.allow_all_uris` | integration | boolean | MAY | unrestricted upstream access | `false` |
| `tools_policy` | integration | object | MAY | sparse per-tool policy table (augments canonical tool catalog of the referenced source); keys name tools of the canonical catalog or, for `source.kind = none`, tools a vendor `_meta` extension supplies | none |
| `tools_policy.<name>.required_scopes` | integration | object `{ <auth_key>: string[] }` | MAY | per-auth scopes a tool requires; each key a declared `auths` entry, scopes ⊆ that auth's `scope_catalog` (consent inference, not an exclusivity lock) | none |
| `hidden_tools` | integration | string[] | MAY | tool names suppressed from the agent's surface; tools used as `connect.tool` are auto-hidden | none |
| `allow_undeclared_tools` | integration | boolean | MAY | opt-in: when `true`, an agent MAY set `integrations_configuration.<id>.tools = "*"` to pass through every upstream tool, and the integration MAY declare `default_tools: "*"` (§7.8) | `false` |
| `default_tools` | integration | string[] \| "*" | MAY | tool selection an agent inherits when its `integrations_configuration.<id>.tools` is absent (§4.4, §7.8); names are non-hidden tools of the canonical catalog or, for `source.kind = none`, tools a vendor `_meta` extension supplies; `"*"` requires `allow_undeclared_tools: true` | none |
| `setup_guide` | integration | object | MAY | setup metadata | none |
| `setup_guide.steps` | integration | object[] | MAY | ordered setup steps | none |
| `setup_guide.steps[].label` | integration | string | MUST if step present | non-empty recommended | none |
| `setup_guide.steps[].url` | integration | string | MAY | URI recommended | none |
| `INTEGRATION.md` | integration archive | file | MAY | optional API documentation for agent consumption, disclosed by catalog entry and read on demand (§3.4); no required frontmatter | none |
| `SKILL.md` frontmatter `name` | skill content | string | SHOULD | max 64 chars, lowercase alphanumeric and hyphens | none |
| `SKILL.md` frontmatter `description` | skill content | string | SHOULD | max 1024 chars; missing value warns | none |
| `SKILL.md` frontmatter `license` | skill content | string | MAY | license name or file reference | none |
| `SKILL.md` frontmatter `compatibility` | skill content | string | MAY | max 500 chars; environment requirements | none |
| `SKILL.md` frontmatter `metadata` | skill content | map | MAY | arbitrary string key-value pairs | none |
| `SKILL.md` frontmatter `allowed-tools` | skill content | string | MAY | space-delimited tool list; experimental | none |
| `scripts/` | skill archive | directory | MAY | executable code for agents | none |
| `references/` | skill archive | directory | MAY | additional documentation | none |
| `assets/` | skill archive | directory | MAY | static resources, templates | none |
| `_meta` | any manifest or extensible nested object | object | MAY | reverse-DNS namespaced extension data (§10); permitted on the root manifest and on any nested object the spec does not explicitly close | none |

### Appendix B. Regex Patterns

```text
SLUG_PATTERN         = [a-z0-9]([a-z0-9-]*[a-z0-9])?
SLUG_REGEX           = ^[a-z0-9]([a-z0-9-]*[a-z0-9])?$
SCOPED_NAME_REGEX    = ^@[a-z0-9]([a-z0-9-]*[a-z0-9])?\/[a-z0-9]([a-z0-9-]*[a-z0-9])?$
SCHEMA_VERSION_REGEX = ^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$
AUTH_KEY_REGEX       = ^[a-z][a-z0-9_]*$
META_NAMESPACE_KEY   = ^([a-z0-9-]+(\.[a-z0-9-]+)+\/)?[A-Za-z0-9._-]+$
VARIABLE_NAME_REGEX  = ^[a-z][a-z0-9_]*$
URL_TEMPLATE_REGEX   = ^(?:\{\$variable\.[a-z][a-z0-9_]*\}|https:\/\/\{\$variable\.[a-z][a-z0-9_]*\}(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)*\.[A-Za-z](?:[A-Za-z0-9-]*[A-Za-z0-9])?)(?:\/(?!\.\.?(?:\/|$))[A-Za-z0-9._~!$&'()+,;=:@-]+)*\/?$
```

Patterns are ECMA-262 regular expressions, the dialect of JSON Schema `pattern`, and MUST match the whole value. Semantic-version and range validation are delegated to semver parsing functions rather than regexes.

### Appendix C. Default Values

AFPS v0.3 validation does not inject manifest defaults. Omitted optional fields remain omitted.

Common consumer-side defaults observed in interoperable implementations include:

| Field | Resolved default | Notes |
| --- | --- | --- |
| `auths.<key>.token_endpoint_auth_method` | `client_secret_basic` | OAuth2 token request authentication; matches RFC 8414 §2 / RFC 7591 §2 default |
| `auths.<key>.allow_all_uris` | `false` | resolved integration auth method |
| `auths.<key>.delivery.files.<path>.mode` | `0400` | octal string |
| `auths.<key>.connect.login.success_criteria` | HTTP 2xx | when omitted |
| `schema_version` | `0.3` | common consumer default for new agents/integrations |
| `timeout` | `300` | common consumer default for new agents |

These defaults are non-normative unless a producer explicitly writes them into the manifest.

### Appendix D. Origins

AFPS is published as an independent, vendor-neutral open standard. The normative content of this specification (§1–§10) defines the standard independently of any specific implementation. Conforming implementations MAY use different internal structures, validation strategies, or execution models while maintaining specification compliance.

See [IMPLEMENTATIONS.md](./IMPLEMENTATIONS.md) for known implementations.
