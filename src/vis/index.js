// The visualization layer. Its transforms pass contexts down the flow, one per group of rows, and
// each stage reads and writes their fields:
//
// - Bind: cm.encode, over core's cm.bind, evaluates the channels of the rows, group, whose index is
//   I: value, an array per channel, such as value.x; accessors, how each channel reads a datum, for
//   selections; hints, per channel, what its scale should be, such as its type, domain, label or
//   scale name; and resolve, how the options of shapes read strings, below. cm.fold binds too.
// - Data and space: cm.groupX, cm.binX, cm.stackY, cm.spreadX and their pairs, cm.fold and cm.unitX
//   read value, hints, group and I, may change the rows, group, I and value, and add hints, such as
//   the band of a spread, a domain, or the timings of cm.stackEnter; cm.fold also records folded,
//   its fields.
// - Coordinates: cm.plane and cm.polar, last before shapes, read value and hints, resolve the
//   scales, and write value in pixels, or in angles and radii; scales, the records of the scales,
//   for axes and interactors; frame, the chart area; clip; guides, the axes and legends to draw;
//   derived, the channels added to draw rather than encoded; in cm.plane, layout, what a grid of
//   cells nested in the chart asks of it; and in cm.polar, titles, the labels given to its scales,
//   and project, how shapes place their points. They drop hints. A chart nested in a row of another
//   is drawn in the frame of that row.
// - Cells: cm.pack reads frame, so it goes after cm.plane, and writes value in pixels, a square cell
//   per row, such as the dots of a unit chart in each band of another.
//
// Shapes then read value, scales, frame and guides. In their options, a string names a channel
// bound to the flow, such as {y: "v2"}, and is otherwise a field of the datum, such as {text:
// "name"}, like Plot's, except a color for a paint, such as {fill: "red"}; in a flow without
// cm.encode, it's a constant. Given data of its own, cm.annotate reads strings as fields of it. The options of scales
// are given to cm.plane and cm.polar by name, with those of their axes and legends, such as {x:
// {domain, axis: "top", grid: true}}, and their other options are reserved, as their comments list.

export {annotate} from "./shape/annotate.js";
export {wedge} from "./shape/wedge.js";
export {areaRadial, areaX, areaY} from "./shape/area.js";
export {axis, axisX, axisY} from "./shape/axis.js";
export {brush, brushX, brushY} from "./shape/brush.js";
export {bin, binX, binY} from "./transform/bin.js";
export {encode} from "./transform/encode.js";
export {fold} from "./transform/fold.js";
export {group, groupX, groupY} from "./transform/group.js";
export {inset, insetX, insetY} from "./modifier/inset.js";
export {label} from "./shape/label.js";
export {legend} from "./shape/legend.js";
export {lineRadial, lineX, lineY} from "./shape/line.js";
export {nearest, nearestX, nearestY} from "./shape/nearest.js";
export {pack} from "./transform/pack.js";
export {plane} from "./transform/plane.js";
export {polar} from "./transform/polar.js";
export {selection} from "./selection.js";
export {spreadX, spreadY} from "./transform/spread.js";
export {stackEnter, stackExit, stackX, stackY} from "./transform/stack.js";
export {tip} from "./shape/tip.js";
export {toggle} from "./shape/toggle.js";
export {unitX, unitY} from "./transform/unit.js";
