// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2026 AFPS contributors

/**
 * @afps-spec/schema — AFPS 0.3 Zod schemas for manifest validation.
 *
 * Default exports are AFPS v0 schemas. Use createSchemas(majorVersion)
 * to generate schemas for a specific version.
 */

export {
  // Factory
  createSchemas,
  // Top-level manifest schemas
  agentManifestSchema,
  agentManifestObjectSchema,
  refineIntegrationsConfiguration,
  refineSkillsConfiguration,
  skillManifestSchema,
  integrationManifestSchema,
  // Shared primitives / sub-schemas — reusable by consumers
  scopedName,
  packageTypeEnum,
  metaSchema,
  schemaObject,
  schemaWrapper,
  integrationConfigurationObject,
  skillConfigurationObject,
  // dependencies (§4)
  dependenciesSchema,
  // local server (§7.1)
  localServerTypeEnum,
  // integration source (§7.1)
  integrationSource,
  transportEnum,
  // integration auth (§7.2 – §7.10)
  authTypeEnum,
  authMethod,
  tokenEndpointAuthMethodEnum,
  credentialsConfig,
  // connection variables (§7.12)
  variablesConfig,
  VARIABLE_NAME_REGEX,
  URL_TEMPLATE_REGEX,
  deliverySchema,
  deliveryEncodingEnum,
  connectSchema,
  setupGuide,
  // JSON Schema generation helper
  afpsJsonSchemaOverride,
} from "./schemas.ts";

export type {
  AgentManifest,
  SkillManifest,
  IntegrationManifest,
  PackageType,
} from "./schemas.ts";
