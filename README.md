# Agentic Lifecycle Framework (ALF)

**English** · [한국어](README.ko.md)

A self-hosted platform that links product requirements to code, verification, and releases without replacing Git or CI/CD.

**Status:** Phase 0 (design only; no runnable release).

## Continuous V-Model

![User requirements pair with user validation, system requirements with system verification, and design with review and tests. Git and CI/CD connect implementation to verification and release. Operational feedback and untracked Git changes go back to impact review.](docs/diagrams/v-model-and-development-repo.en.svg)

ALF tracks requirements and evidence. Developers keep control of code and branches in GitHub or GitLab.

## Development

ALF uses the same V-model for its own development. Design docs are currently in Korean.

[Spec](PROJECT_SPEC.md) · [URS](docs/requirements/URS.md) / [SyRS](docs/requirements/SyRS.md) · [Development workflow](docs/workflows/self-development.md)
