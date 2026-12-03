import {defineConfig} from "vitepress";
import config from "genji-theme-vitepress/config";
import {sections} from "../examples/examples.js";

// https://vitepress.dev/reference/site-config
export default defineConfig({
  title: "Charming",
  description: "A nested flow for data-driven drawing, animation and interaction",
  cleanUrls: true,
  extends: config,
  head: [["link", {rel: "icon", type: "image/png", href: "/logo.png"}]],
  appearance: false,
  themeConfig: {
    // https://vitepress.dev/reference/default-theme-config
    nav: [
      {text: "Docs", link: "/docs/introduction", activeMatch: "^/docs/"},
      {text: "Examples", link: "/examples/", activeMatch: "^/examples/"},
    ],
    socialLinks: [{icon: "github", link: "https://github.com/charming-art/charming"}],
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
            {text: "Why Charming?", link: "/docs/why-charming"},
            {text: "Get Started", link: "/docs/get-started"},
            {text: "API Index", link: "/docs/api-index"},
          ],
        },
        {
          text: "Core",
          items: [
            {text: "Flow", link: "/docs/core/flow"},
            {text: "Transforms", link: "/docs/core/transforms"},
            {text: "Shapes", link: "/docs/core/shapes"},
            {text: "Transitions", link: "/docs/core/transitions"},
            {text: "Signals", link: "/docs/core/signals"},
            {text: "Extensions", link: "/docs/core/extensions"},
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
            {text: "Terminal", link: "/docs/renderers/terminal"},
          ],
        },
        {
          text: "Toolkit",
          items: [{text: "Noise", link: "/docs/toolkit/noise"}],
        },
      ],
    },
    logo: "/logo.svg",
    logoLink: "/docs/introduction",
    outline: "deep",
  },
});
