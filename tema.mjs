import { writeFileSync } from 'node:fs'

const TEMAS = {
  petroleo: { canvas: '#073334', surface: '#0a4143', elevated: '#0f5052', line: '#1d6b6c', ink: '#f2fbf9', muted: '#93c4bf', brand: '#ff7a1a', strong: '#e8660a' },
  violeta:  { canvas: '#1a0b3d', surface: '#231152', elevated: '#2e1a68', line: '#43298f', ink: '#f6f2ff', muted: '#b3a3e0', brand: '#ffb020', strong: '#e89a0a' },
  floresta: { canvas: '#0a3322', surface: '#0f4430', elevated: '#165640', line: '#247052', ink: '#f0fbf5', muted: '#94c7ad', brand: '#ff8a1f', strong: '#e8750c' },
  vinho:    { canvas: '#3a0d1b', surface: '#4b1224', elevated: '#5d1a2f', line: '#7d2a43', ink: '#fff3f5', muted: '#d9a3b0', brand: '#ffb347', strong: '#f09a2a' },
  grafite:  { canvas: '#0c0c0d', surface: '#121214', elevated: '#1a1a1d', line: '#242428', ink: '#f4f4f5', muted: '#8e8e98', brand: '#ff6a1a', strong: '#e85a0c' },
}

const nome = process.argv[2] ?? 'petroleo'
const t = TEMAS[nome]
if (!t) {
  console.log('Temas disponiveis: ' + Object.keys(TEMAS).join(', '))
  process.exit(1)
}

const css = `@theme {
  --font-sans: "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif;
  --font-mono: "JetBrains Mono", ui-monospace, monospace;

  --color-canvas: ${t.canvas};
  --color-surface: ${t.surface};
  --color-elevated: ${t.elevated};
  --color-line: ${t.line};
  --color-ink: ${t.ink};
  --color-muted: ${t.muted};

  --color-brand: ${t.brand};
  --color-brand-strong: ${t.strong};
  --color-ok: #4ade80;
  --color-warn: #ffd24a;
  --color-danger: #ff6b81;
  --color-info: #7dd3fc;
}
`
writeFileSync(new URL('./src/theme.css', import.meta.url), css)
console.log('Tema aplicado: ' + nome)