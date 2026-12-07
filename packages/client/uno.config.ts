import { presetAnthonyDesign } from "@antfu/design/unocss";
import transformerDirectives from "@unocss/transformer-directives";
import { defineConfig, presetIcons, presetWind4 } from "unocss";

export default defineConfig({
  presets: [
    presetAnthonyDesign({ primary: "#6d5dfc" }),
    presetWind4(),
    presetIcons({
      scale: 1.2,
      extraProperties: { display: "inline-block", "vertical-align": "middle" },
    }),
  ],
  transformers: [transformerDirectives()],
  // The design preset ships no z-index scale; these are the named layers its
  // overlay components expect.
  shortcuts: {
    "z-nav": "z-[30]",
    "z-dropdown": "z-[40]",
    "z-tooltip": "z-[45]",
    "z-toast": "z-[50]",
    "z-modal-backdrop": "z-[60]",
    "z-modal-content": "z-[70]",
    "z-drawer-backdrop": "z-[80]",
    "z-drawer-content": "z-[90]",
  },
});
