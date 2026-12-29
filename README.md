# 3d-beach-scene

Animated 3D beach background for websites, with waves, palm trees, and day, evening and night modes. Built with three.js.

**Live demo:** https://3d-beach-scene.vercel.app

## Plain HTML

Copy `beach-scene.js` to your site, then add:

```html
<div id="beach" style="width:100%;height:80vh"></div>
<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js"}}</script>
<script type="module">
  import { createBeachScene } from './beach-scene.js';
  createBeachScene(document.getElementById('beach'), { mood: 'evening' });
</script>
```

## React / Next.js

```bash
npm i github:Skarycloud/3d-beach-scene three@0.160.0
```

In Next.js, add this to `next.config.js`:

```js
module.exports = { transpilePackages: ['3d-beach-scene'] };
```

Then use it:

```jsx
import BeachScene from '3d-beach-scene/react';

export default function Page() {
  return <BeachScene mood="evening" />;
}
```

## Options

| Option | What it does | Default |
|---|---|---|
| `mood` | `evening`, `day` or `night` | `evening` |
| `controls` | show the mood buttons | `true` |
| `interactive` | drag to look, tap a tree to break it | `true` |
| `quality` | `auto`, `low` or `high` | `auto` |
| `depthOfField` | soft lens blur | `true` |

Without React, `createBeachScene()` returns `setMood(name)` and `destroy()`.

## Run the demo locally

```bash
git clone https://github.com/Skarycloud/3d-beach-scene.git
cd 3d-beach-scene
npx serve .
```

Needs WebGL 2. Drawing pauses while the scene is off screen.
