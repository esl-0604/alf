# Agentic Lifecycle Framework (ALF)

**English** · [한국어](README.ko.md)

A self-hosted platform that links product requirements to code, verification, and releases without replacing Git or CI/CD.

**Status:** Phase 0. Design under review; try the [local SC-07 demo](examples/sc07-demo/README.md). No release yet.

## Continuous V-Model

[![V-model with two-stage URS and SyRS authoring, an approved SyRS leading to a development ticket and Git implementation, and QA tickets returning to a new cycle through impact review.](docs/diagrams/continuous-v-model.en.svg)](docs/diagrams/continuous-v-model.en.svg)

ALF tracks requirements and evidence. Developers keep control of code and branches in GitHub or GitLab.

[Lifecycle workflow](docs/workflows/lifecycle.md) · [How URS and SyRS are defined](docs/workflows/requirements-definition.md)

## Development

ALF uses the same V-model for its own development. Design docs are currently in Korean.

[Spec](PROJECT_SPEC.md) · [URS](docs/requirements/URS.md) / [SyRS](docs/requirements/SyRS.md) · [Development workflow](docs/workflows/self-development.md)
