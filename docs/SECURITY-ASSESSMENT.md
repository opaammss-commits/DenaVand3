# DENAVAND security assessment — pre-release

## Scope and authorization

This assessment is limited to the DENAVAND repository and disposable CI services started by its own workflow. It does not target the public test host, production infrastructure, third-party systems, or real customer data. No destructive tests, credential guessing against live accounts, load tests, or data-exfiltration attempts are authorized or performed.

## Automated checks

- Backend CI: dependency advisory audit (npm audit --audit-level=high), migrations, build, syntax checks, and MySQL-backed integration/smoke tests for authentication, authorization, CSRF/API validation, XSS output handling, media uploads, rate limits, transport security, backup/restore, audit logging, and role restrictions.
- CodeQL: JavaScript/TypeScript security-extended analysis on pushes, pull requests, and weekly schedule.
- Gitleaks: scan tracked content and full Git history on pushes and pull requests.
- Dependency updates: Dependabot weekly npm and GitHub Actions update proposals.

## Manual review checklist

Review the following before production release and record findings with severity, affected path, reproduction conditions, and remediation:

1. Authentication/session lifecycle, cookie flags, CSRF enforcement, and role boundaries.
2. Object-level authorization for customer/order/address/media resources.
3. Server-side price, discount, stock, shipping, and order-state invariants.
4. SQL parameterization, input bounds, output encoding, and unsafe file/path handling.
5. Proxy trust, canonical HTTPS origin, HSTS behavior, and security headers.
6. Backup confidentiality, restore integrity, access restrictions, and recovery procedure.
7. Audit-log minimization, retention, access controls, and operational alerting.
8. Production environment secrets, database least privilege, filesystem permissions, and deployment configuration.

## Release gates and known limitations

- A clean automated scan is not proof that the application is vulnerability-free.
- The repository does not yet contain a committed package-lock.json; generate and review one, then use npm ci in CI and production deployment before release.
- Run an independent, authorized penetration test against a staging deployment after the final hosting/proxy configuration is known. This repository-only workflow is not a substitute for that external test.
- Verify backup encryption and a complete restore rehearsal on an isolated environment before launch.
- Review all CodeQL and Gitleaks alerts; do not dismiss findings without documenting the rationale.
- Keep all changes on the feature branch until reviewed. No production deployment or merge is part of this assessment.
