# GitHub Branching Strategy

## Long-lived branches

- `main`: production-ready releases only.
- `develop`: integration branch for the next release.

## Working branches

- `feature/<name>`: branch from and merge into `develop`.
- `fix/<name>`: branch from and merge into `develop`.
- `release/<version>`: branch from `develop`, then merge into both `main` and `develop`.
- `hotfix/<name>`: branch from `main`, then merge into both `main` and `develop`.

## Pull request policy

All changes to `main` and `develop` use a pull request, require at least one approval, and require successful CI checks. Direct pushes and force pushes are disabled. `main` receives only release and hotfix pull requests.

```text
feature/* or fix/* -> develop -> release/* -> main
hotfix/* -> main and develop
```

Create a version tag after a release reaches `main`, for example `v1.2.0`.
