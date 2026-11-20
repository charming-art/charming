import {defineConfig} from "vitepress";
import config from "genji-theme-vitepress/config";
import {sections} from "../examples/examples.js";

// https://vitepress.dev/reference/site-config
export default defineConfig({
  title: "Charming",
  description: "A nested, data-driven flow for composing, animating and interacting with visualizations",
  cleanUrls: true,
  extends: config,
  // Hidden for now: the toolkit and the old essay.
  srcExclude: ["docs/toolkit/**", "docs/why-charming.md"],
  vite: {
    ssr: {
      noExternal: ["points-on-path"],
    },
  },
  head: [["link", {rel: "icon", type: "image/png", href: "/logo.png"}]],
  appearance: false,
  themeConfig: {
    // https://vitepress.dev/reference/default-theme-config
    nav: [
      {text: "Intro", link: "/"},
      {text: "Examples", link: "/examples/", activeMatch: "^/examples/"},
      {text: "Docs", link: "/docs/introduction", activeMatch: "^/docs/"},
    ],
    sidebar: {
      "/examples/": [
        {text: "Examples", link: "/examples/"},
        ...sections.map((section) => ({
          text: section.name,
          collapsed: false,
          items: section.examples.map(({slug, title}) => ({text: title, link: `/examples/${slug}`})),
        })),
      ],
      "/docs/": [
        {
          text: "Introduction",
          items: [
            {text: "What is Charming?", link: "/docs/introduction"},
            {text: "Get Started", link: "/docs/get-started"},
          ],
        },
        {
          text: "Core",
          items: [
            {text: "Flow", link: "/docs/core/flow"},
            {text: "Shapes", link: "/docs/core/shapes"},
            {text: "Custom Shapes", link: "/docs/core/custom-shapes"},
            {text: "Signals", link: "/docs/core/signals"},
            {text: "Transitions", link: "/docs/core/transitions"},
            {text: "Transforms", link: "/docs/core/transforms"},
          ],
        },
        {
          text: "Vis",
          items: [
            {text: "Encode", link: "/docs/vis/encode"},
            {text: "Data Transforms", link: "/docs/vis/data-transforms"},
            {text: "Coordinates", link: "/docs/vis/coordinates"},
            {text: "Marks", link: "/docs/vis/marks"},
            {text: "Guides", link: "/docs/vis/guides"},
            {text: "Interaction", link: "/docs/vis/interaction"},
            {text: "Modifiers", link: "/docs/vis/modifiers"},
          ],
        },
        {
          text: "Renderers",
          items: [
            {text: "SVG", link: "/docs/renderers/svg"},
            {text: "Canvas", link: "/docs/renderers/canvas"},
            {text: "WebGL", link: "/docs/renderers/webgl"},
            {text: "Terminal", link: "/docs/renderers/terminal"},
          ],
        },
      ],
    },
    logo: "/logo.svg",
    outline: "deep",
  },
});
