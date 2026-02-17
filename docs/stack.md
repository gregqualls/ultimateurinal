# Stack Reference

## Runtime and Tooling

- Runtime target: Node.js 20 LTS (local currently 20.16.0).
- Package manager: npm.
- Language: TypeScript.
- Build tool: Vite.
- Game framework: Phaser 3.

## Allowed Dependencies

- Runtime dependencies:
  - `phaser`
- Dev dependencies:
  - `typescript`
  - `vite`

## Dependency Guardrails

- Do not add new libraries for state management, UI frameworks, or audio unless a real gap exists.
- Prefer built-in Phaser systems and Web APIs before introducing packages.
- Keep assets light for mobile web performance.
- Favor simple utility modules over helper package installs.

## Build and Validation Commands

```bash
npm run dev
npm run build
```

## Notes

- Vite 7 warns that Node 20.19+ is preferred; current local 20.16.0 still installs/runs with warnings.
- Keep this file up to date before adding or changing tooling.
