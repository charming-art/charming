// The examples, by section: first the features that set Charming apart, then
// charts by kind. Each slug is a page in this folder, with a thumbnail at
// /examples/<slug>.png.
export const sections = [
  {
    name: "Nesting",
    id: "nesting",
    description: "A chart nests in the rows of another: glyphs, facets and mosaics are one operator.",
    examples: [
      {slug: "pie-glyphs", title: "Scatterplot of Pies"},
      {slug: "titanic-mosaic", title: "Titanic Mosaic"},
      {slug: "unit-nested", title: "Nested Unit Chart"},
      {slug: "facet-circle", title: "Bars Around a Circle"},
      {slug: "calendar-pies", title: "Calendar of Pies"},
    ],
  },
  {
    name: "Composition",
    id: "composition",
    description: "Layers with shared or independent scales, grids of charts, and charts reused as marks.",
    examples: [
      {slug: "marginal-histogram", title: "Marginal Histograms"},
      {slug: "dual-axis", title: "Dual Axis"},
      {slug: "multi-axis-lines", title: "Three Axes"},
      {slug: "scatterplot-matrix", title: "Scatterplot Matrix"},
      {slug: "bar-chart-mark", title: "A Chart as a Mark"},
    ],
  },
  {
    name: "Animation",
    id: "animation",
    description: "Transitions, keyframes and staggered entrances, from the same flow that draws the chart.",
    examples: [
      {slug: "bar-chart-race", title: "Bar Chart Race"},
      {slug: "bars-to-points", title: "Bars to Points"},
      {slug: "nightingale-entrance", title: "Nightingale Entrance"},
      {slug: "bubble-sort", title: "Bubble Sort"},
      {slug: "shape-morph", title: "Shape Morph"},
      {slug: "signal", title: "Driven by a Signal"},
    ],
  },
  {
    name: "Interaction",
    id: "interaction",
    description: "Selections are data: brushes, hovers and clicks filter and redraw the flows that read them.",
    examples: [
      {slug: "crossfilter", title: "Crossfilter"},
      {slug: "crossfilter-transition", title: "Animated Crossfilter"},
      {slug: "brushable-scatterplot-matrix", title: "Brushable Scatterplot Matrix"},
      {slug: "focus-context", title: "Focus + Context"},
      {slug: "parallel-brush", title: "Brushing Parallel Coordinates"},
      {slug: "polar-multi-line-tip", title: "Radial Lines with Tips"},
      {slug: "legend-filter", title: "Legend Filter"},
      {slug: "canvas-tip", title: "Lines with Tips on Canvas"},
    ],
  },
  {
    name: "Terminal",
    id: "terminal",
    description:
      "The same flows in the terminal: charts of cells snapped to its grid, lines of characters that follow them, text a cell per character, and transitions cell by cell.",
    examples: [
      {slug: "terminal-columns", title: "Columns in the Terminal"},
      {slug: "terminal-letters", title: "Letter Frequency in the Terminal"},
      {slug: "terminal-stacked-bars", title: "Stacked Bars in the Terminal"},
      {slug: "terminal-bar-chart", title: "Bar Chart with a Banner in the Terminal"},
      {slug: "terminal-line", title: "Line in the Terminal"},
      {slug: "terminal-area", title: "Area in the Terminal"},
      {slug: "terminal-stacked-area", title: "Stacked Area in the Terminal"},
      {slug: "terminal-chart", title: "Scatterplot in the Terminal"},
      {slug: "terminal-pie", title: "Donut in the Terminal"},
      {slug: "terminal-waffle", title: "Waffle in the Terminal"},
      {slug: "terminal-bar-chart-race", title: "Bar Chart Race in the Terminal"},
      {slug: "terminal-bars-to-points", title: "Bars to Points in the Terminal"},
    ],
  },
  {
    name: "Bars",
    id: "bars",
    examples: [
      {slug: "stacked-bars", title: "Stacked Bars"},
      {slug: "grouped-columns", title: "Grouped Columns"},
      {slug: "labeled-bars", title: "Labeled Bars"},
      {slug: "histogram", title: "Histogram"},
      {slug: "marimekko", title: "Marimekko"},
      {slug: "population-pyramid", title: "Population Pyramid"},
      {slug: "state-population-change", title: "Diverging Bars"},
    ],
  },
  {
    name: "Lines",
    id: "lines",
    examples: [
      {slug: "line", title: "Line"},
      {slug: "multi-line", title: "Multiple Lines"},
      {slug: "labeled-multi-line", title: "Labeled Lines"},
      {slug: "connected-scatterplot", title: "Connected Scatterplot"},
    ],
  },
  {
    name: "Areas",
    id: "areas",
    examples: [
      {slug: "stacked-area", title: "Stacked Area"},
      {slug: "streamgraph", title: "Streamgraph"},
      {slug: "ribbon-area", title: "Ribbon Area"},
      {slug: "normalized-stack", title: "Normalized Stack"},
      {slug: "range-area", title: "Range Area"},
    ],
  },
  {
    name: "Dots and Cells",
    id: "dots-and-cells",
    examples: [
      {slug: "bubble", title: "Bubble Chart"},
      {slug: "simpsons-ratings", title: "Simpsons Ratings"},
      {slug: "seattle-heatmap", title: "Temperature Heatmap"},
    ],
  },
  {
    name: "Radial",
    id: "radial",
    examples: [
      {slug: "pie", title: "Pie"},
      {slug: "donut", title: "Donut"},
      {slug: "pie-labels", title: "Labeled Pie"},
      {slug: "rose", title: "Nightingale Rose"},
      {slug: "radial-area", title: "Radial Area"},
      {slug: "radial-stacked-bar", title: "Radial Stacked Bars"},
      {slug: "radar", title: "Radar"},
      {slug: "polar-ribbon", title: "Radial Ribbons"},
    ],
  },
  {
    name: "Units and Waffles",
    id: "units-and-waffles",
    examples: [
      {slug: "stacked-waffles", title: "Stacked Waffles"},
      {slug: "unit-penguins", title: "One Square per Penguin"},
      {slug: "waffle-seafood", title: "Waffles"},
    ],
  },
  {
    name: "Multiple Axes",
    id: "multiple-axes",
    examples: [
      {slug: "parallel-coordinates", title: "Parallel Coordinates"},
      {slug: "parallel-horizontal", title: "Horizontal Parallel Coordinates"},
    ],
  },
];
