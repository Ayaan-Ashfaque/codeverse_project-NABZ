/** Decorative 3D models on the home page. Files live in /public/models; credits are shown on the page. */
export type ModelSpec = {
  src: string;
  /** Natural colour for the organ (any CSS hex colour). */
  color: string;
  roughness: number;
};

export const MODELS = {
  heart: { src: "/models/heart.glb", color: "#b3262f", roughness: 0.42 },
  kidneys: { src: "/models/kidneys.glb", color: "#8c3328", roughness: 0.5 },
  brain: { src: "/models/brain.glb", color: "#e3a19c", roughness: 0.6 },
  skeleton: { src: "/models/skeleton.glb", color: "#ece6d6", roughness: 0.7 },
} satisfies Record<string, ModelSpec>;

export const MODEL_CREDITS =
  "3D models: Heart, Kidneys and Brain by Poly by Google; Skeleton by VR art studio. Licensed CC-BY, via Poly Pizza.";
