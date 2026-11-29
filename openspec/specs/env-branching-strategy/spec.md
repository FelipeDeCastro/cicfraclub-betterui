# env-branching-strategy Specification

## Purpose
Defines how code moves from a feature to the Chrome Web Store: three environments with their own builds, the branching and pull-request model, the quality gates and the release.

## Requirements

### Requirement: Three environments with their own builds
The repository SHALL build the extension for three environments from the same source: Dev and Test builds carry "(Dev)" or "(Test)" in their name so they can be installed next to the store version, and the Production build carries the plain name and is packaged as a zip.

#### Scenario: Developing locally
- **WHEN** a developer runs the Dev build and loads it unpacked in Chrome
- **THEN** Chrome lists "Cifra Club Better UI (Dev)" beside any store-installed copy

#### Scenario: Production package
- **WHEN** the Production build runs
- **THEN** it writes a zip named with the version that holds only the extension's own files

### Requirement: One version number
The version SHALL be set in one place and written into every build; building SHALL never change it.

#### Scenario: Building twice
- **WHEN** the Production build runs twice without a version change
- **THEN** both zips carry the same version and no tracked file changes

### Requirement: Git branching model
The repository SHALL keep `main` for production, `test` for staging and `dev` for integration. Without GitHub branch protection, direct commits to `main` and `test` SHALL be blocked by the tracked pre-commit hook, pushes to them by the pre-push hook, and pull requests other than `feature/*` → `dev`, `dev` → `test` and `test` → `main` by the `PR Guard` workflow.

#### Scenario: Pull request from an unexpected branch
- **WHEN** a pull request is opened from `claude/fix` into `main`
- **THEN** the `PR Guard` check fails

#### Scenario: Commit on main
- **WHEN** someone commits on `main` with the hooks enabled
- **THEN** the commit is refused

### Requirement: CI quality gates
GitHub Actions SHALL run lint, typecheck, tests and the Production build on every push to `dev`, `test` and `main` and on every pull request into them. A promotion SHALL be merged only when these checks and `PR Guard` pass and the user has approved it.

#### Scenario: Failing test on a feature PR
- **WHEN** a test fails on a `feature/*` → `dev` pull request
- **THEN** the CI check fails

### Requirement: Test build for staging
Every push to `test` SHALL publish the Test build as a downloadable workflow artifact for installing unpacked.

#### Scenario: Promoting to test
- **WHEN** `dev` is merged into `test`
- **THEN** the run offers "cifraclub-betterui-test-<commit>" to download

### Requirement: Release for the Chrome Web Store
Every push to `main` with a version that has no release yet SHALL create the GitHub Release `v<version>` with the Production zip attached.

#### Scenario: Promoting a new version
- **WHEN** `test` is merged into `main` with version 2.0.0 and no release `v2.0.0` exists
- **THEN** release `v2.0.0` is created with `cifraclub-betterui-v2.0.0.zip`

#### Scenario: Promoting without a version bump
- **WHEN** `main` receives a merge and release `v2.0.0` already exists
- **THEN** no release is created or changed

### Requirement: Publish to the Chrome Web Store
After creating a new release, CI SHALL upload its zip to the existing Chrome Web Store item and submit it for review, so it is published once Google approves it. Listing text and images SHALL stay manual. The job SHALL fail when the store rejects the upload or submission.

#### Scenario: New version released
- **WHEN** release `v2.0.0` is created on `main`
- **THEN** the same zip is uploaded to the Chrome Web Store item and submitted for review, and the run shows the store's status

#### Scenario: Store credentials not set up
- **WHEN** release `v2.0.0` is created and the store credentials are missing
- **THEN** the release is still created, the upload is skipped, and the run shows a warning naming what is missing

#### Scenario: Store rejects the package
- **WHEN** the Chrome Web Store refuses the upload (for example, the version was already uploaded)
- **THEN** the job fails with the store's message and the GitHub Release stays

#### Scenario: No new version
- **WHEN** `main` receives a merge and release `v2.0.0` already exists
- **THEN** nothing is uploaded to the Chrome Web Store

### Requirement: Every change ships with tests
Every change to the extension's behavior SHALL include automated tests. A change without tests MUST state the exception explicitly.

#### Scenario: Behavior change without tests
- **WHEN** a change alters what the extension does on the page and adds no test
- **THEN** it is not ready for review unless the exception is stated
