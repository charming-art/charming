import * as cm from "../../../src/index.js";

// A chart of vertical bars as a mark, as a library of charts would offer it: it brings its own data
// and encoding, stacks the bars along y, and returns its chart, so that what's appended to the mark
// is added to the chart, in its scales. It makes a chart for each row of its group, such as small
// multiples in the cells of a chart, of its data, or with data as a function, of the data of that
// row. The options of its cm.plane are plane; the other options go to the bars.
export const barY = cm.mark((flow, value, {group, options: {data, encode, plane, ...style}}) =>
  flow
    .data((i) => (typeof data === "function" ? data(group[i]) : data))
    .transform(cm.encode, encode)
    .transform(cm.spreadX)
    .transform(cm.stackY)
    .transform(cm.plane, plane)
    .add(cm.rect, style),
);
