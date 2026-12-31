# Releasing

How changes move from a branch to a GitHub Release, and how a team coordinates around it.

## Versioning

- The project uses [semantic versioning](https://semver.org/): `MAJOR.MINOR.PATCH`.
  - **MAJOR**: incompatible changes to saves, controls or the core run format.
  - **MINOR**: new mechanics, content or screens (for example 1.1.0 added the Ash Clock and gear).
  - **PATCH**: fixes and small text/UI changes.
- The version lives in `package.json` and `package-lock.json`. Git tags are `vX.Y.Z` (for example `v1.1.0`).
- `CHANGELOG.md` is the source of truth for release notes. `scripts/release-notes.mjs` pulls one version's section for GitHub Releases.

## Branches and pull requests

- `main` always reflects the latest released (or release-ready) state. It is protected: no direct pushes.
- Work happens on short-lived branches: `feat/...`, `fix/...`, `docs/...`, `chore/...`.
- Every change lands through a pull request using `.github/PULL_REQUEST_TEMPLATE.md`.
- CI (`.github/workflows/ci.yml`) runs `npm run check`, `npm run build`, `npm run smoke`, `npm run test:rules` and `npm audit --audit-level=high` on every PR and on pushes to `main`. A PR needs green CI before merge.

## Dependency security checks

- CI runs `npm audit --audit-level=high` after `npm ci` on pull requests and pushes to `main` (`.github/workflows/ci.yml`). The Release workflow runs the same check before it builds the zip (`.github/workflows/release.yml`).
- A known high or critical problem in a dependency fails the job. Low and moderate findings are listed in the log but do not fail it.
- Fix a finding in a normal PR: raise the dependency version, run `npm install` so `package-lock.json` updates, and say what changed. Do not edit the lockfile by hand.
- If a finding has no fix yet, open an issue and link it in the PR. Do not hide a finding with `--ignore` flags or a lower audit level.
- `npm audit` reads the npm advisory database at run time. A new advisory can fail CI for a PR or a release even when no dependency changed; update the dependency and run the check again.
- With more than one developer, require at least one review approval before merge.

Recommended repository settings for the maintainer (not stored in the repo):

- Branch protection on `main`: require a pull request before merging, require the CI status check (job `check`, name "Check and build"), require branches to be up to date, block force pushes and deletions.
- Enable auto-delete of head branches after merge.
- Use **milestones** for each release (for example `v1.1.0 — Ash Clock & gear`) and put issues and PRs in them.

## Release checklist

Only the release owner named in [CONTRIBUTING.md](../CONTRIBUTING.md) runs this checklist.

1. **Check the milestone.** Every issue and PR in the release milestone is closed or moved to the next milestone. `main` is green.
2. **Open a release-prep PR** (`chore/release-vX.Y.Z`):
   - Bump the version: `npm version X.Y.Z --no-git-tag-version` (updates `package.json` and the lockfile), or edit both files.
   - In `CHANGELOG.md`, move the `Unreleased` items under `## [X.Y.Z] - YYYY-MM-DD` and leave a fresh empty `## [Unreleased]` heading above it.
   - Update any "current version" lines in `README.md`.
3. **Merge the release PR** after CI passes. The Pages workflow then deploys `main`; check the live site at <https://adambeltz2.github.io/1st-Person/>.
4. **Tag the release** on `main`:
   - Recommended: open GitHub → Releases → **Draft a new release**, choose tag `vX.Y.Z` targeting `main`, title `vX.Y.Z`, paste the changelog section, and publish.
   - Or from a local clone: `git tag vX.Y.Z && git push origin vX.Y.Z`.
5. **Let the Release workflow finish.** `.github/workflows/release.yml` runs on the tag: it checks that the tag matches `package.json`, runs `npm run check`, `npm run build` and `npm audit --audit-level=high`, zips `dist/` into `dust-and-bone-vX.Y.Z.zip`, writes release notes from `CHANGELOG.md`, and publishes or updates the GitHub Release with the zip attached.
6. **Verify the release page**: correct title, notes, and the zip asset. If the workflow failed, read the Actions log, fix the cause, delete the tag and release, and repeat from step 4.

## Hotfixes

1. Branch `fix/<name>` from `main`.
2. Fix, add a changelog line under `Unreleased`, open a PR.
3. After merge, follow the release checklist with a PATCH bump (`X.Y.(Z+1)`) and a `fix:` summary in the release notes.

## Working in parallel

- Keep PRs small and single-purpose so two developers rarely touch the same code.
- High-traffic files: `src/main.js` (game runtime) and `src/style.css`. If two PRs must touch them, merge the smaller one first and rebase the other.
- `index.html` holds UI markup and player-facing copy; `docs/ASH-CLOCK.md` holds mechanic numbers. Update both when a mechanic changes so the manual and docs agree with the code.
- Use issues for anything that is not being done right now, and label them with the release milestone they are planned for.
- Never commit credentials. For cloud saves, each developer uses their own local `.env.local` or Freebuff project secrets.

## Deploy to GitHub Pages

The game is served as a static site at <https://adambeltz2.github.io/1st-Person/>.

- `.github/workflows/pages.yml` runs on every push to `main` and on manual dispatch. It runs `npm run check`, builds `dist/` with the four `VITE_FIREBASE_*` values and deploys the result to GitHub Pages. `vite.config.js` sets the base path to `/1st-Person/` so assets load from the project site.
- Pages setup: `actions/configure-pages` runs with `enablement: true`, which turns Pages on with **Source: GitHub Actions** when the token is allowed to. If that step fails with `Get Pages site failed`, set **Settings → Pages → Build and deployment → Source: GitHub Actions** by hand, then rerun the workflow (**Actions → Deploy to GitHub Pages → Run workflow**). If the repo is private, GitHub Pages needs a paid plan; this repository is public.
- The four `VITE_FIREBASE_*` values live in **Settings → Secrets and variables → Actions → Variables**. Vite reads them when it builds; after a value changes, rerun the workflow (**Actions → Deploy to GitHub Pages → Run workflow**).
- Add `adambeltz2.github.io` to Firebase **Authentication → Settings → Authorized domains**. Firebase still handles sign-in and cloud saves; GitHub Pages only serves the files.
- Pull request branches are not deployed. Use the dev preview or the CI artifact for review.
- Release tags do not start a separate deploy. After the release PR merges, the site on `main` is already the release build.
- A custom domain needs its own DNS records, a `public/CNAME` file, `base: '/'` in `vite.config.js` and the new host in Firebase Authorized domains.

## What is not automated yet

- `npm run smoke` plays scripted moments in headless Chrome, and CI runs it on every PR. The Release workflow runs its `build` area against the files it is about to zip. It catches crashes and broken rules, not feel: that still needs a manual run (see `CONTRIBUTING.md`).
- The GitHub Release workflow needs Actions enabled for the repository and `contents: write` permission (set in the workflow file).

## If `firestore.rules` changed

The rules are not deployed with the game. When a release includes a change to `firestore.rules`, the release notes must say so, and the owner pastes the file into Firebase console → Firestore Database → Rules → Publish. Until then signed-in saves are refused. Check with `git diff <last tag> -- firestore.rules`.
