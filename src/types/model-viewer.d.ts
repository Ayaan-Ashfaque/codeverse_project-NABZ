import type { DetailedHTMLProps, HTMLAttributes } from "react";

// Lets TypeScript accept the <model-viewer> tag (Google's 3D viewer web component).
declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "model-viewer": DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> & {
        src?: string;
        alt?: string;
        exposure?: string;
        loading?: "auto" | "lazy" | "eager";
        [attribute: `${string}-${string}`]: unknown;
      };
    }
  }
}
