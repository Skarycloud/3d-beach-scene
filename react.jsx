'use client';
import { useEffect, useRef } from 'react';
import { createBeachScene } from './beach-scene.js';

export default function BeachScene({ mood = 'evening', controls = true, interactive = true,
  quality = 'auto', depthOfField = true, className, style = { width: '100%', height: '80vh' } }) {
  const box = useRef(null);
  const scene = useRef(null);

  useEffect(() => {
    scene.current = createBeachScene(box.current, { mood, controls, interactive, quality, depthOfField });
    return () => scene.current.destroy();
  }, [controls, interactive, quality, depthOfField]);

  useEffect(() => { scene.current?.setMood(mood); }, [mood]);

  return <div ref={box} className={className} style={style} />;
}
