# API Index

Every function and method of Charming, by module.

## Core

### [Flow](/docs/core/flow)

- [_cm_.flow](/docs/core/flow#cm-flow) - Returns a new **root flow**, whose only row is `0`.
- [_flow_.renderer](/docs/core/flow#flow-renderer) - Sets or returns the renderer of the root.
- [_flow_.node](/docs/core/flow#flow-node) - Returns the node of the renderer, such as the svg element, to put on the page.
- [_flow_.data](/docs/core/flow#flow-data) - Returns a new flow whose rows are the values of _data_.
- [_flow_.datum](/docs/core/flow#flow-datum) - Equivalent to _flow_.data(`[datum]`).
- [_flow_.append](/docs/core/flow#flow-append) - Appends a _shape_ for each row of this flow and returns a new flow, under that shape, to nest more shapes in.
- [_flow_.add](/docs/core/flow#flow-add) - Like _flow_.append, but returns this flow, so that siblings share its rows and channels, such as the marks of a chart.
- [_flow_.transform](/docs/core/flow#flow-transform) - Records _transform_ with _params_ and returns a new flow.
- [_flow_.branch](/docs/core/flow#flow-branch) - Builds a pipeline for each of _branches_ and joins them, such as layers sharing the scales of _cm_.plane.
- [_flow_.call](/docs/core/flow#flow-call) - Calls _callback_ with this flow and _params_, and returns this flow, to reuse a piece of a flow in a chain.
- [_flow_.pipe](/docs/core/flow#flow-pipe) - Like _flow_.call, but returns what _callback_ returns, such as the flow it built, so the chain continues from it.
- [_flow_.render](/docs/core/flow#flow-render) - Runs the steps of the root and draws the tree with the renderer.
- [_flow_.clear](/docs/core/flow#flow-clear) - Drops what the root has built, so the next render draws only what's built after it.
- [_flow_.finished](/docs/core/flow#flow-finished) - Returns a promise that resolves when the transition of the last render ends.

### [Transforms](/docs/core/transforms)

- [_cm_.bind](/docs/core/transforms#cm-bind) - Binds channels to the rows of each group.
- [_cm_.scale](/docs/core/transforms#cm-scale) - Maps bound channels with scales.
- [_cm_.fit](/docs/core/transforms#cm-fit) - Maps the positions to the size of the renderer.

### [Shapes](/docs/core/shapes)

- [_cm_.circle](/docs/core/shapes#cm-circle) - Draws circles.
- [_cm_.ellipse](/docs/core/shapes#cm-ellipse) - Draws ellipses.
- [_cm_.arc](/docs/core/shapes#cm-arc) - Draws arcs: wedges, or rings with an inner radius.
- [_cm_.rect](/docs/core/shapes#cm-rect) - Draws rectangles.
- [_cm_.link](/docs/core/shapes#cm-link) - Draws straight lines from (**x**, **y**) to (**x1**, **y1**).
- [_cm_.line](/docs/core/shapes#cm-line) - Draws one line through the points (**x**, **y**) of the rows of each group.
- [_cm_.triangle](/docs/core/shapes#cm-triangle) - Draws triangles through (**x**, **y**), (**x1**, **y1**) and (**x2**, **y2**).
- [_cm_.polygon](/docs/core/shapes#cm-polygon) - Draws polygons.
- [_cm_.path](/docs/core/shapes#cm-path) - Draws paths.
- [_cm_.pathContext](/docs/core/shapes#cm-path-context) - Returns a d3-path-compatible context that records path commands as arrays, for the **d** of _cm_.path.
- [_cm_.point](/docs/core/shapes#cm-point) - Draws dots, 1 pixel in radius.
- [_cm_.text](/docs/core/shapes#cm-text) - Draws texts.
- [_cm_.g](/docs/core/shapes#cm-g) - Groups the shapes appended to it, translated and rotated.
- [_cm_.clear](/docs/core/shapes#cm-clear) - Fills the whole renderer with **fill**, such as the background of a frame.

### [Transitions](/docs/core/transitions)

- [_cm_.keyframe](/docs/core/transitions#cm-keyframe) - A shape whose rows are moments, played one after another rather than drawn at once.

### [Signals](/docs/core/signals)

- [_cm_.signal](/docs/core/signals#cm-signal) - Returns a signal holding _value_.
- [_signal_.value](/docs/core/signals#signal-value) - The value of the signal.

### [Extensions](/docs/core/extensions)

- [_cm_.primitive](/docs/core/extensions#cm-primitive) - Returns a shape drawn by the renderer itself.
- [_cm_.shape](/docs/core/extensions#cm-shape) - Returns a shape made of other shapes.
- [_cm_.mark](/docs/core/extensions#cm-mark) - Returns a mark, a shape that receives its options as they are rather than per row, such as a whole chart.

## Vis

### [Encode](/docs/vis/encode)

- [_cm_.encode](/docs/vis/encode#cm-encode) - Binds channels to the rows, like _cm_.bind, and records how each is scaled.

### [Data Transforms](/docs/vis/data-transforms)

- [_cm_.groupX](/docs/vis/data-transforms#cm-groupx) - Groups the rows by _x_ and turns each group into one row.
- [_cm_.groupY](/docs/vis/data-transforms#cm-groupy) - Like _cm_.groupX, but groups by _y_, with outputs `{x: "count"}` by default.
- [_cm_.group](/docs/vis/data-transforms#cm-group) - Like _cm_.groupX, but groups by _x_ and _y_, with outputs `{fill: "count"}` by default, such as the cells of a heatmap.
- [_cm_.binX](/docs/vis/data-transforms#cm-binx) - Bins the rows on _x_.
- [_cm_.binY](/docs/vis/data-transforms#cm-biny) - Like _cm_.binX, but bins on _y_, with outputs `{x: "count"}` by default.
- [_cm_.bin](/docs/vis/data-transforms#cm-bin) - Like _cm_.binX, but bins on _x_ and _y_, with outputs `{fill: "count"}` by default, such as the cells of a binned heatmap.
- [_cm_.stackY](/docs/vis/data-transforms#cm-stacky) - Stacks _y_ per _x_, from _y1_ to _y_, such as stacked columns or areas.
- [_cm_.stackX](/docs/vis/data-transforms#cm-stackx) - Like _cm_.stackY, but stacks _x_ per _y_, from _x1_ to _x_, such as stacked bars or a pie in _cm_.polar.
- [_cm_.stackEnter](/docs/vis/data-transforms#cm-stackenter) - Stacks the entrances of the rows along time, like G2's stackEnter.
- [_cm_.stackExit](/docs/vis/data-transforms#cm-stackexit) - Like _cm_.stackEnter, but for exits, with _exitDuration_.
- [_cm_.spreadX](/docs/vis/data-transforms#cm-spreadx) - Places each category of _x_ in a band, from _x_ to _x1_, like a d3 band scale, such as the columns of a bar chart.
- [_cm_.spreadY](/docs/vis/data-transforms#cm-spready) - Like _cm_.spreadX, for the categories of _y_, such as the bars of a horizontal bar chart.
- [_cm_.unitY](/docs/vis/data-transforms#cm-unity) - Turns the rows into one row per unit, such as the squares of a waffle.
- [_cm_.unitX](/docs/vis/data-transforms#cm-unitx) - Like _cm_.unitY, along _x_, grouped by _y_.
- [_cm_.fold](/docs/vis/data-transforms#cm-fold) - Folds fields of each row into rows of their own, like Vega-Lite's fold.
- [_cm_.pack](/docs/vis/data-transforms#cm-pack) - Packs the rows of each group into a grid of square cells, like G2's pack.

### [Coordinates](/docs/vis/coordinates)

- [_cm_.plane](/docs/vis/coordinates#cm-plane) - Maps _x_ and _x1_ to the frame from left to right, and _y_ and _y1_ from bottom to top, like Observable Plot.
- [_cm_.polar](/docs/vis/coordinates#cm-polar) - Maps _x_ to angles and _y_ to radii, like d3.arc.

### [Marks](/docs/vis/marks)

- [_cm_.lineY](/docs/vis/marks#cm-liney) - Draws one line per series along _x_, such as a time series.
- [_cm_.lineX](/docs/vis/marks#cm-linex) - Like _cm_.lineY, along _y_ at _x_, such as a vertical line.
- [_cm_.lineRadial](/docs/vis/marks#cm-lineradial) - The line of _cm_.polar: _x_ is the angle and _y_ the radius.
- [_cm_.areaY](/docs/vis/marks#cm-areay) - Draws one area per series along _x_, from _y1_ to _y_, such as the layers of a stacked area chart after _cm_.stackY.
- [_cm_.areaX](/docs/vis/marks#cm-areax) - Like _cm_.areaY, along _y_ from _x1_ to _x_, such as the halves of a population pyramid.
- [_cm_.areaRadial](/docs/vis/marks#cm-arearadial) - The area of _cm_.polar: _x_ is the angle, _y_ the outer radius and _y1_ the inner radius.
- [_cm_.wedge](/docs/vis/marks#cm-wedge) - Draws the wedges of _cm_.polar with d3.arc, such as the slices of a pie or the petals of a rose.
- [_cm_.label](/docs/vis/marks#cm-label) - Draws a text in or around the box of each row, like G2's labels.
- [_cm_.annotate](/docs/vis/marks#cm-annotate) - Turns a _shape_ into an annotation, drawn in data units, such as a rule at a value.

### [Guides](/docs/vis/guides)

- [_cm_.axisX](/docs/vis/guides#cm-axisx) - Draws the axis of _x_: tick marks, tick labels and title.
- [_cm_.axisY](/docs/vis/guides#cm-axisy) - Like _cm_.axisX, for _y_: on the left by default, or `"right"`.
- [_cm_.axis](/docs/vis/guides#cm-axis) - Draws both axes.
- [_cm_.legend](/docs/vis/guides#cm-legend) - Draws the legends of the colors, radii and opacities of the chart.
- [_cm_.tip](/docs/vis/guides#cm-tip) - Draws a box describing each row, pointing at it, like Plot's tip.

### [Interaction](/docs/vis/interaction)

- [_cm_.selection](/docs/vis/interaction#cm-selection) - Returns a new, empty selection: the rows chosen by its sources, one clause per source.
- [_selection_.test](/docs/vis/interaction#selection-test) - Returns whether the selection chooses a _row_.
- [_selection_.match](/docs/vis/interaction#selection-match) - Returns a channel: _selected_ for the rows chosen, else _other_.
- [_selection_.set](/docs/vis/interaction#selection-set) - Sets or removes the clause of a _source_.
- [_cm_.nearestX](/docs/vis/interaction#cm-nearestx) - Selects the row nearest the pointer along _x_, like Plot's pointerX.
- [_cm_.nearestY](/docs/vis/interaction#cm-nearesty) - Like _cm_.nearestX, along _y_ then _x_.
- [_cm_.nearest](/docs/vis/interaction#cm-nearest) - Like _cm_.nearestX, by distance in both directions.
- [_cm_.toggle](/docs/vis/interaction#cm-toggle) - Selects the rows clicked, adding more with shift.
- [_cm_.brushX](/docs/vis/interaction#cm-brushx) - Selects by dragging along _x_.
- [_cm_.brushY](/docs/vis/interaction#cm-brushy) - Like _cm_.brushX, along _y_; its _by_ is `"x"`.
- [_cm_.brush](/docs/vis/interaction#cm-brush) - Like _cm_.brushX, along _x_ and _y_, with _select_ `"rows"` by default.

### [Modifiers](/docs/vis/modifiers)

- [_cm_.inset](/docs/vis/modifiers#cm-inset) - Shrinks the box of a mark by _k_ on each side, like Plot's inset.
- [_cm_.insetX](/docs/vis/modifiers#cm-insetx) - Like _cm_.inset, on the left and right only, such as the bars of a histogram.
- [_cm_.insetY](/docs/vis/modifiers#cm-insety) - Like _cm_.inset, on the top and bottom only, such as the bars of a horizontal histogram.

## Renderers

### [SVG](/docs/renderers/svg)

- [_cm_.svg](/docs/renderers/svg#cm-svg) - Returns a renderer that draws into an SVG element.
- [_renderer_.node](/docs/renderers/svg#renderer-node) - Returns the element drawn into, to add to the page.

### [Canvas](/docs/renderers/canvas)

- [_cm_.canvas](/docs/renderers/canvas#cm-canvas) - Returns a renderer that draws into a canvas element.

### [Terminal](/docs/renderers/terminal)

- [_cm_.terminal](/docs/renderers/terminal#cm-terminal) - Returns a renderer that draws a terminal.

## Toolkit

### [Noise](/docs/toolkit/noise)

- [_cm_.noise](/docs/toolkit/noise#cm-noise) - Returns a function for generating smooth, continuous random values, known as Perlin noise.
