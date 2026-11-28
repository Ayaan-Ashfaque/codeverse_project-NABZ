"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ModelSpec } from "./organs";

type Material = {
  setDoubleSided: (v: boolean) => void;
  pbrMetallicRoughness: {
    setBaseColorFactor: (c: string) => void;
    setMetallicFactor: (v: number) => void;
    setRoughnessFactor: (v: number) => void;
    baseColorTexture: { texture: unknown; setTexture: (t: null) => void } | null;
  };
};
type ModelViewerElement = HTMLElement & { model?: { materials: Material[] } };

/**
 * A slowly turning 3D model used as decoration: hidden from screen readers and not clickable.
 * The 3D library (about 1 MB) is downloaded only in the browser, after the page has appeared, and
 * models below the fold load only when they scroll near the screen.
 */
export function FloatingModel({
  model,
  eager = false,
  orbit = "0deg 80deg auto",
  speed = "16deg",
  className = "",
}: {
  model: ModelSpec;
  eager?: boolean;
  orbit?: string;
  speed?: string;
  className?: string;
}) {
  const ref = useRef<ModelViewerElement>(null);
  const [ready, setReady] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const still = useSyncExternalStore(subscribeMotion, prefersStill, () => false);

  useEffect(() => {
    let alive = true;
    import("@google/model-viewer").then(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const paint = () => {
      for (const m of el.model?.materials ?? []) {
        const pbr = m.pbrMetallicRoughness;
        if (pbr.baseColorTexture?.texture) pbr.baseColorTexture.setTexture(null);
        pbr.setBaseColorFactor(model.color);
        pbr.setMetallicFactor(0);
        pbr.setRoughnessFactor(model.roughness);
        m.setDoubleSided(true); // some models have small gaps that would otherwise show through
      }
      setLoaded(true);
    };
    el.addEventListener("load", paint);
    return () => el.removeEventListener("load", paint);
  }, [model, ready]);

  return (
    <div className={`pointer-events-none select-none ${className}`} aria-hidden>
      {ready && (
        <model-viewer
          ref={ref}
          src={model.src}
          loading={eager ? "eager" : "lazy"}
          camera-orbit={orbit}
          auto-rotate={still ? undefined : true}
          auto-rotate-delay="0"
          rotation-per-second={speed}
          interaction-prompt="none"
          shadow-intensity="0.55"
          shadow-softness="1"
          exposure="1"
          environment-image="neutral"
          tabIndex={-1}
          style={{ width: "100%", height: "100%", background: "transparent", opacity: loaded ? 1 : 0, transition: "opacity 0.8s ease" }}
        />
      )}
    </div>
  );
}

const MOTION = "(prefers-reduced-motion: reduce)";
function subscribeMotion(onChange: () => void) {
  const media = matchMedia(MOTION);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}
function prefersStill() {
  return matchMedia(MOTION).matches;
}
