# 3d-beach-scene

Animated 3D beach background for websites, with waves, palm trees, and day, evening and night modes. Built with [three.js](https://threejs.org).

**Live demo:** https://3d-beach-scene.vercel.app

![Evening mode](docs/evening.jpg)

| Day | Night |
|---|---|
| ![Day mode](docs/day.jpg) | ![Night mode](docs/night.jpg) |

## Features

- Three moods: evening, day and night, switchable with buttons or from code
- Moving sea with surf that washes up the shore, and reflections on the water
- Palm trees that grow in and sway in the wind, grass, rocks, shells and driftwood
- Soft shadows, mist, depth of field and colour grading
- Drag to look around, tap a tree to break it
- Everything is generated in code, so there are no model or image files to host
- Drawing pauses while the scene is off screen
- Holds still for visitors who have "reduce motion" turned on

## Requirements

- A browser with WebGL 2
- three.js `0.160.0`
- For the commands below: [Node.js](https://nodejs.org) and Git

## Run the demo on your computer

```bash
git clone https://github.com/Skarycloud/3d-beach-scene.git
cd 3d-beach-scene
npx serve .
```

Open the address it prints (usually http://localhost:3000). Opening `index.html` directly as a file will not work, because browsers block modules loaded that way.

## Add it to your website

### Plain HTML

1. Download the library into your site folder:

```bash
curl -O https://raw.githubusercontent.com/Skarycloud/3d-beach-scene/main/beach-scene.js
```

2. Add this to your page:

```html
<div id="beach" style="width:100%;height:80vh"></div>

<script type="importmap">
{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js"}}
</script>
<script type="module">
  import { createBeachScene } from './beach-scene.js';
  createBeachScene(document.getElementById('beach'), { mood: 'evening' });
</script>
```

### Next.js (App Router)

1. Create a project, or skip this if you have one:

```bash
npx create-next-app@latest my-site
cd my-site
```

2. Install:

```bash
npm i github:Skarycloud/3d-beach-scene three@0.160.0
```

3. Add `transpilePackages` to your Next config (`next.config.ts` or `next.config.mjs`), keeping your other settings:

```js
const nextConfig = {
  transpilePackages: ['3d-beach-scene'],
};

export default nextConfig;
```

4. Use it in a page, for example `app/page.tsx`:

```jsx
import BeachScene from '3d-beach-scene/react';

export default function Page() {
  return <BeachScene mood="evening" />;
}
```

The package ships without TypeScript types. If TypeScript complains, add a file named `beach.d.ts`:

```ts
declare module '3d-beach-scene/react';
declare module '3d-beach-scene';
```

5. Run it:

```bash
npm run dev
```

### React with Vite

```bash
npm create vite@latest my-site -- --template react
cd my-site
npm install
npm i github:Skarycloud/3d-beach-scene three@0.160.0
```

Replace `src/App.jsx` with:

```jsx
import BeachScene from '3d-beach-scene/react';

export default function App() {
  return <BeachScene mood="day" />;
}
```

```bash
npm run dev
```

## Use it as a background

```jsx
<section style={{ position: 'relative', height: '100vh' }}>
  <BeachScene controls={false} style={{ position: 'absolute', inset: 0 }} />
  <div style={{ position: 'relative', pointerEvents: 'none', padding: 40, color: '#fff' }}>
    <h1>Your heading</h1>
  </div>
</section>
```

`pointerEvents: 'none'` lets visitors drag the scene through your text. Set `pointerEvents: 'auto'` on any buttons or links inside it.

## Options

| Option | Values | Default | What it does |
|---|---|---|---|
| `mood` | `'evening'`, `'day'`, `'night'` | `'evening'` | Starting time of day |
| `controls` | `true`, `false` | `true` | Shows the mood buttons |
| `interactive` | `true`, `false` | `true` | Drag to look, tap a tree to break it |
| `quality` | `'auto'`, `'low'`, `'high'` | `'auto'` | `auto` uses less detail on small screens |
| `depthOfField` | `true`, `false` | `true` | Soft lens blur |

The React component also accepts `className` and `style`.

## Control it from code

Without React:

```js
const beach = createBeachScene(element, { mood: 'day' });

beach.setMood('night'); // change the time of day
beach.destroy();        // remove the scene and free memory
```

In React, change the `mood` prop.

## Deploy your own copy

Fork this repository, then import it at [vercel.com/new](https://vercel.com/new). There is no build step.

## Performance

This is a heavy real-time scene. If it runs slowly, use `quality="low"` and `depthOfField={false}`.

## Project files

| File | Purpose |
|---|---|
| `beach-scene.js` | The library |
| `react.jsx` | React wrapper |
| `index.html` | Demo page |
| `docs/` | Screenshots |
