# Agentic Lifecycle Framework (ALF)

**English** · [한국어](README.ko.md)

A self-hosted platform that links product requirements to code, verification, and releases without replacing Git or CI/CD.

**Status:** Phase 0. Requirements and design for the first scope (URS → SyRS → system architecture → DEV issuance) are approved, and a local demo runs that flow. No release yet.

## Continuous V-Model

[![V-model with two-stage URS and SyRS authoring, an approved SyRS leading to a development ticket and Git implementation, and QA tickets returning to a new cycle through impact review.](docs/diagrams/continuous-v-model.en.svg)](docs/diagrams/continuous-v-model.en.svg)

ALF tracks requirements and evidence. Developers keep control of code and branches in GitHub or GitLab.

[Lifecycle workflow](docs/workflows/lifecycle.md) · [How URS and SyRS are defined](docs/workflows/requirements-definition.md)

## Usage

### 1. Try the flow in the demo

Requires Node.js 22.13 or later. No packages to install.

```sh
cd examples/sc07-demo
npm start   # http://127.0.0.1:8844/
```

1. **Register a product:** enter a name and create an empty product (빈 제품 만들기) or a sample one (샘플로 만들기). No repository is needed.
2. **URS:** define user-facing categories, then write each requirement with its situation, observable outcome, and acceptance criteria. Approve.
3. **SyRS:** define system-responsibility categories, link each system requirement to the approved URS, and add a verification method. Approve.
4. **System architecture:** define components and allocate every SyRS to one. Approve.
5. **Issue a DEV ticket:** choose the approved SyRS and architecture revisions, then set the scope and the done and verification criteria.

A missing field, an unapproved upstream document, or a revision mismatch blocks approval or issuance, and the reason is shown. Only the product owner role can approve or issue; the agent role can only draft. Data is stored in `examples/sc07-demo/.local/demo.sqlite3`. There is no login, so keep it on your machine and do not enter real company or customer data. The demo UI is in Korean; see the [demo guide](examples/sc07-demo/README.md).

### 2. Apply the process to your product

Until the platform is built, follow the same process with documents and Git. ALF itself is developed this way.

1. Create a private repository for the product's records. Leave the product's code repository as it is.
2. Following the [definition procedure](docs/workflows/requirements-definition.md), define categories first, then write the URS and SyRS. Use ALF's [URS](docs/requirements/URS.md), [SyRS](docs/requirements/SyRS.md), and [traceability matrix](docs/requirements/traceability.md) as templates.
3. Allocate the approved SyRS to components in an [architecture document](docs/architecture/sc-07-system-architecture.md), then open one DEV issue per component.
4. Link the DEV in each implementation PR and record SyVE and SyVA results with the [PR template](.github/pull_request_template.md). Handle failures, defects, and release exit criteria as described in the [lifecycle workflow](docs/workflows/lifecycle.md).
5. People approve. Agents draft, implement, and submit evidence, but never approve their own changes or judge them as passed.

### Not yet available

Login and team sharing, Git and CI integration, automatic DEV candidates, running SyVE and SyVA, deployment, and QA feedback. They are follow-up scope in the [URS](docs/requirements/URS.md).

## Development

ALF uses the same V-model for its own development. Design docs are currently in Korean.

[Spec](PROJECT_SPEC.md) · [URS](docs/requirements/URS.md) / [SyRS](docs/requirements/SyRS.md) · [Development workflow](docs/workflows/self-development.md) · [Records](docs/records/README.md) · [Tools](tools/README.md)
