# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react/README.md) uses [Babel](https://babeljs.io/) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

## Kaspersky UIF (Hexa UI)

The React frontend uses `@kaspersky/hexa-ui` 6.430.1 and its icon package:
ThemeProvider, bundled global styles/fonts, Menu, Card, Button, Textbox, Select,
Checkbox and Modal. The dark workspace and navigation use UIF components.
Existing API calls, routing and virtualized packet lists remain in place.

`src/components/Kuif` contains small adapters for native button attributes,
input DOM refs and modal content. `src/styles/hexa.css` handles application layout.
The Vite build removes an unused upstream FontAwesome CDN font declaration;
all required fonts and assets are bundled locally, checked during every build.

Validate with `npm test`, `npx tsc --noEmit` and `npm run build`.
Rebuild and restart only the frontend, without rebuilding dependencies:

```sh
docker compose up -d --build --no-deps frontend
```
