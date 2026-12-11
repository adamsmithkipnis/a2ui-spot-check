# A2UI spot check: rendering spike (Dec 11, 2026)

Result: A2UI protocol 1.0 renders headless with the React renderer.

## Working combination
- @a2ui/react 0.17.0
- @a2ui/web_core 0.17.0 (basic catalog from `@a2ui/web_core/catalogs/basic/v1`)
- @a2ui/markdown-it 0.2.5 (needed for headings in Text)
- react / react-dom 19, esbuild for bundling, Playwright for capture
- Node 22

## Findings
1. Messages carry `version: "1.0"`; data bindings are `{"@path": "/x"}`.
2. Text needs a markdown renderer passed through `MarkdownContext`, or headings print as raw `##`.
3. Theming works through `--a2ui-*` CSS variables on the page (see public/index.html).
4. The processor rejects missing required props and version mismatches (`VALIDATION_ERROR`).
5. The processor does NOT reject unknown component names; the renderer draws nothing for them.
   Pair generation needs its own check of component names against the catalog.
6. Basic Catalog components: Text, Image, Icon, Video, AudioPlayer, Row, Column, List, Card,
   Tabs, Modal, Divider, Button, TextField, CheckBox, ChoicePicker, Slider, DateTimeInput.
7. The package ships 30+ v1.0 example payloads under
   node_modules/@a2ui/web_core/src/v1_0/schemas/catalogs/basic/examples/.

## Pair file format
`{id, scenario, userMessage, pairType, attribute | change, a: [messages], b: [messages]}`
