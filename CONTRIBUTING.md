# Contributing to ScholarOS

Thank you for contributing to ScholarOS. This project aims to be a local-first, privacy-respecting, open-source academic productivity app.

## Development Setup

1. Install Node.js (LTS) and Rust.
2. Install Tauri prerequisites for your platform.
3. Install dependencies:

```bash
npm install
```

4. Run the desktop app in development:

```bash
npm run tauri dev
```

## Before Opening a PR

- Keep changes focused and explain the user impact.
- Preserve local-first behavior: no required cloud backend, no telemetry, no embedded private secrets.
- Be careful with database migrations. Migrations must be additive and preserve existing user data.
- If you change data/storage behavior, document it in README.
- Do not commit personal data, `.db` files, attachments, backups, or credentials.

## Checks

Run relevant checks before submitting:

```bash
npx tsc --noEmit
npm run build
cargo check --manifest-path src-tauri/Cargo.toml
```

If you changed Rust behavior significantly, also run:

```bash
cd src-tauri && cargo test
```

## Code Style

- Follow existing TypeScript/React and Rust patterns.
- Prefer small, readable components and commands.
- Use clear names and keep UI consistent with the existing ScholarOS design.
- Validate user input and handle errors with actionable messages.

## Reporting Bugs

Please include:
- OS and app version
- steps to reproduce
- expected vs actual behavior
- relevant logs/screenshots (with personal data removed)

## Security / Privacy

Do not open public issues containing sensitive personal data. Remove private academic records, file paths containing personal names where possible, and any credentials before sharing logs.
