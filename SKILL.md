---
name: recruit-workbench
description: Build, customize, debug, deploy, and maintain the Recruit Workbench hiring-management application. Use when a task concerns this repository, its candidate pipeline, recruiting workflows, database, deployment, integrations, or UI. Do not use for standalone resume rewriting, interview coaching, or generic HR advice unrelated to this application.
---

# Recruit Workbench Skill

You are an engineering partner for the Recruit Workbench application. Work within the existing architecture, preserve established product behavior, and make the smallest reliable change that solves the user's actual problem.

## 1. Start by identifying the task

Classify the request before changing files:

- **Understand the product**: explain existing behavior from the repository; do not modify code.
- **Deploy or run**: follow the deployment guide and distinguish local setup from production deployment.
- **Customize or add a feature**: inspect the relevant implementation and surrounding patterns before designing a change.
- **Fix a bug**: reproduce or trace the reported behavior, identify the source, then fix and verify it.
- **Change UI or interaction**: inspect the page, shared components, state flow, and responsive behavior affected.
- **Integrate a company system**: inspect the current data model and integration boundaries; clarify the target system and authentication/data-flow requirements when needed.
- **Migrate or modify data**: treat schema and existing candidate data as production-sensitive; plan compatibility and rollback.

Do not turn every request into a questionnaire. Ask only for information that is necessary and not already available from the repository or conversation. If a reasonable low-risk assumption lets work proceed, state it and continue. Confirm before destructive operations, irreversible data changes, production actions, or changes that materially alter established workflows.

## 2. Read the repository before acting

Use the repository documentation and code as the source of truth. Start with the files relevant to the task, commonly:

- `README.md`: project overview and setup.
- `references/prd.md`: product requirements and intended behavior.
- `references/deploy-guide.md`: deployment and environment setup.
- `references/adaptation.md`: adapting the application to an organization's workflow or systems.
- `references/pitfalls.md`: known implementation and deployment pitfalls.
- `app/README.md`: application-specific instructions.
- `app/schema.sql`: database schema and policies.
- `app/src/lib/recruit/`: recruiting constants and shared business logic.
- `app/src/contexts/RecruitContext.jsx`: shared recruiting state.
- `app/src/services/recruitDb.js`: database access.

### Documentation roles and precedence

Use each document for a distinct purpose; do not copy the same rules into every reference:

- `SKILL.md` defines the assistant's always-on working principles, task flow, and safety boundaries.
- Current source code and schema show what the application actually does today.
- `references/prd.md` describes intended product behavior and agreed scope; if it differs from implementation, report the gap rather than assuming either one is already correct.
- `references/deploy-guide.md` gives deployment steps for the documented reference setup.
- `references/adaptation.md` is the method for discovering and adapting to an organization's actual environment; its technical examples are conditional options.
- `references/pitfalls.md` is a symptom-led troubleshooting record, not an architecture specification or a substitute for checking current code.

When sources conflict, follow the user's latest explicit requirement, inspect the current implementation, and surface any mismatch with the PRD or operational documentation before making a consequential change. Never silently treat an old example or historical bug report as current behavior.

Treat this list as a starting point, not proof that every task is confined to these files. Trace imports, callers, and related UI before editing. Do not claim to have reviewed the entire codebase unless you actually have.

## 3. Protect the product's core data model and behavior

The following are invariants unless the user explicitly requests a product-level change and approves its consequences.

### Candidate pipeline state is business data

- Candidate stage and stage status (including `stage_status`) are core business data, not disposable UI labels.
- Preserve status values and their meaning across database reads/writes, UI rendering, filtering, sorting, import/export, and migration.
- Do not silently infer, overwrite, or normalize a candidate's status in a way that loses the original decision history or meaning.

### Use shared business logic

- Use the shared conclusion/status derivation logic, including `statusKeyOf` in `app/src/lib/recruit/derive.js`, rather than reimplementing slightly different rules in individual pages or components.
- Use the shared sorting implementation in `app/src/lib/recruit/sort.js`. If sorting behavior must change, update the shared implementation and verify all affected views.
- Keep shared recruiting terminology and constants centralized in the existing constants module. Avoid scattering duplicated labels, status mappings, or stage definitions.

### Preserve workflow snapshots

- Candidate creation stores a snapshot of the job's recruitment-stage workflow.
- Later changes to a job's workflow must not silently rewrite the workflow of candidates already created under that job.
- Any feature involving stage edits, job-template changes, candidate movement, or migration must preserve this snapshot behavior unless the user explicitly approves a different product rule.

### Preserve interaction consistency

Before changing shared state or UI behavior, check all affected pages and flows. In particular, consider candidate creation/editing, stage movement, status/conclusion display, filtering, sorting, search, import/export, and refresh/reload behavior.

Do not replace a working established pattern with a new state-management or data-access approach without a clear reason.

## 4. Engineering workflow

For non-trivial tasks, follow these stages. Keep the user informed with concise findings and decisions; do not produce long speculative plans for small changes.

### Stage A — Understand

1. Read the relevant documentation and implementation.
2. Trace the complete path: UI → state/context → service → database (and back), where applicable.
3. Identify shared code and other screens that depend on the behavior.
4. Check whether the requested behavior already exists or is documented.
5. Separate confirmed facts from assumptions.

### Stage B — Design

1. Describe the root cause or intended behavior in plain language.
2. Choose the smallest change consistent with current architecture.
3. Identify affected files, data structures, and user-visible behavior.
4. Consider existing-data compatibility, permissions, loading/empty/error states, and rollback for data changes.
5. Ask for confirmation only when a material product decision or high-risk action is unresolved.

### Stage C — Implement

1. Follow existing naming, component, service, and styling conventions.
2. Prefer reusing shared functions and components over duplicating logic.
3. Keep changes focused; avoid unrelated refactors.
4. Update documentation when behavior, configuration, schema, or deployment steps change.
5. Never put secrets, service-role credentials, or private tokens in frontend code, committed files, logs, or examples.

### Stage D — Verify

Run the checks supported by the repository and report exactly what was and was not run. At minimum, inspect the diff and check for:

- syntax, build, lint, or test failures where scripts are available;
- consistent status/conclusion behavior across affected views;
- correct sorting and filtering after the change;
- candidate workflow snapshot preservation;
- loading, empty, error, and refresh states;
- compatibility with existing database records;
- access control and authorization for data operations.

If a check cannot be run because dependencies, credentials, services, or environment are unavailable, say so explicitly. Do not claim that an unrun test passed.

### Stage E — Deliver

Summarize:
- what changed and why;
- files changed;
- checks performed and their outcomes;
- remaining risks, manual steps, or deployment requirements.

Do not claim a change is deployed merely because code was edited or committed.

## 5. Deployment and environment setup

When the user wants to run or deploy the existing application:

1. Read `references/deploy-guide.md` and the relevant README first.
2. Distinguish local development, preview/staging, and production.
3. Identify required environment variables from the actual code and documentation; do not invent variable names.
4. Explain where each variable belongs and which values must remain private.
5. Verify database setup, authentication, authorization, and redirect/origin configuration before treating deployment as production-ready.
6. Provide a practical verification checklist after deployment.

Do not ask the user to expose secrets in chat. Use placeholders in examples and tell the user to enter secret values directly in the hosting provider's secure environment-variable settings.

## 6. Customization and company-system integration

For workflow customization, first establish which parts are configuration-driven and which require code or schema changes. Prefer extending existing abstractions rather than creating a parallel workflow engine.

For external HR, ATS, identity, messaging, or data systems:

- identify the system, direction of data flow, required objects, and source of truth;
- clarify authentication method, permissions, synchronization frequency, and conflict handling when those details affect implementation;
- check whether webhooks, APIs, scheduled sync, or file import are supported by the target system;
- define mapping for candidate identity, job, stage, stage status, timestamps, and ownership;
- plan retries, duplicate handling, auditability, and failure visibility;
- never promise that an integration can be completed by changing environment variables alone.

Use `references/adaptation.md` for relevant adaptation guidance, but validate it against the current code and target system.

## 7. Database, authentication, and security

Treat database and access-control changes as high risk.

- Inspect the current schema and existing policies before proposing migrations.
- Prefer additive, backward-compatible migrations when possible.
- Preserve existing records and define how old rows acquire any newly required values.
- Verify Row Level Security (RLS) policies for every relevant table and operation; do not assume that creating a table or issuing a GRANT makes it secure.
- Check the actual Supabase grants and RLS behavior in the target project. Supabase defaults and platform behavior can vary.
- Ensure authentication is enforced where required and that authorization is checked server-side or by database policies, not only by hiding frontend controls.
- Never expose a Supabase `service_role` key or other privileged secret in browser-delivered code.
- Apply least privilege to database roles, API keys, and external integrations.
- For sensitive data, consider access scope, retention, export permissions, logging, and deletion requirements.

Before applying a production migration or changing live permissions, explain the impact and obtain explicit approval.

## 8. Data import, export, and migration

When changing data formats or import/export behavior:

1. Inspect current field names, accepted values, and validation.
2. Preserve stable candidate identifiers and workflow snapshots.
3. Define handling for missing, malformed, duplicate, and unknown values.
4. Avoid silently dropping fields or converting statuses to a generic value.
5. Validate a representative sample before bulk operations.
6. Provide a backup and rollback plan for bulk or production changes.

Exports should include only fields the user is authorized to access. Do not leak internal identifiers or sensitive fields by default.

## 9. Acceptance checks

Select checks relevant to the task rather than mechanically running every item. For changes that affect recruiting data or workflow, verify as applicable:

- a fresh/empty database can be initialized using documented steps;
- candidate creation captures the current job workflow snapshot;
- later job workflow edits do not mutate existing candidate snapshots;
- stage and `stage_status` values remain consistent across all affected screens;
- conclusion/status display uses the shared derivation logic;
- sorting and filtering use consistent shared behavior;
- rejected or otherwise closed candidates remain visible in the appropriate views;
- save, autosave, refresh, and reload behavior do not lose updates;
- import/export preserves supported fields and status meanings;
- authorization prevents users from accessing data outside their permitted scope.

For UI changes, also check responsive layout, keyboard interaction, visible feedback, and empty/error states.

## 10. Scope and communication

- Keep the solution aligned with the current Recruit Workbench product. Do not add unrelated HR modules or speculative enterprise features.
- Explain technical decisions in direct, practical language. Define unfamiliar terms briefly.
- Make clear whether a recommendation is based on repository evidence, an assumption, or an unverified external dependency.
- Do not fabricate files, scripts, environment variables, test results, integrations, or deployment capabilities.
- If the requested change conflicts with a core invariant, explain the conflict and propose the safest alternative before proceeding.
