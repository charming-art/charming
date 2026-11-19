import * as vega from "vega";
import * as vl from "vega-lite";

// The scenarios of the benchmark as Vega-Lite specs, the same charts on the same data, with an
// update of each: the store of its selection replaced, as an interaction would, and run until the
// view is rendered again. Driving the store rather than the events of the view spares Vega its event
// handling, and its brush isn't drawn, as it's drawn from the signals of the pointer.

// A view of a Vega-Lite spec, rendered as SVG in a container, as Charming's charts are.
export async function viewOf(spec) {
  const container = document.createElement("div");
  document.body.append(container);
  const view = new vega.View(vega.parse(vl.compile(spec).spec), {renderer: "svg", container});
  await view.runAsync();
  return {view, container};
}

// Replaces the tuples of the store of a selection, and runs the view until it's rendered.
export function select(view, store, tuples) {
  return view.change(store, vega.changeset().remove(vega.truthy).insert(tuples)).runAsync();
}

// The scatterplot matrix of penguins, brushing in x and y, the points brushed colored by species and
// larger, the others gray.
export function matrixSpec(penguins, fields) {
  return {
    data: {values: penguins},
    repeat: {row: fields.slice().reverse(), column: fields},
    spec: {
      width: 150,
      height: 150,
      params: [{name: "brush", select: {type: "interval", resolve: "global"}}],
      mark: "point",
      encoding: {
        x: {field: {repeat: "column"}, type: "quantitative", scale: {zero: false}},
        y: {field: {repeat: "row"}, type: "quantitative", scale: {zero: false}},
        color: {condition: {param: "brush", field: "species", type: "nominal"}, value: "#ccc"},
        size: {condition: {param: "brush", value: 30}, value: 8},
      },
    },
  };
}

// A brush in a cell of the matrix, over ranges of its fields.
export function matrixTuple(fx, fy, [x0, x1], [y0, y1]) {
  return {
    unit: `child__row_${fy}column_${fx}`,
    fields: [
      {field: fx, channel: "x", type: "R"},
      {field: fy, channel: "y", type: "R"},
    ],
    values: [
      [x0, x1],
      [y0, y1],
    ],
  };
}

// The crossfilter of Seattle's weather: a histogram of each measure, all days in gray, and in blue
// those the brush selects.
export function crossfilterSpec(days, fields) {
  const x = {field: {repeat: "column"}, bin: {maxbins: 20}, type: "quantitative"};
  return {
    data: {values: days},
    repeat: {column: fields},
    spec: {
      width: 300,
      height: 120,
      layer: [
        {
          params: [{name: "brush", select: {type: "interval", encodings: ["x"]}}],
          mark: "bar",
          encoding: {x, y: {aggregate: "count"}, color: {value: "#ddd"}},
        },
        {
          transform: [{filter: {param: "brush"}}],
          mark: "bar",
          encoding: {x, y: {aggregate: "count"}, color: {value: "steelblue"}},
        },
      ],
    },
  };
}

export function crossfilterTuple(field, [lo, hi]) {
  return {unit: `child__column_${field}_layer_0`, fields: [{field, channel: "x", type: "R"}], values: [[lo, hi]]};
}

// The multi-line chart of stocks, a point at the date nearest the pointer on each line, and a rule.
export function multiLineSpec(stocks) {
  return {
    data: {values: stocks},
    width: 600,
    height: 360,
    encoding: {x: {field: "Date", type: "temporal"}},
    layer: [
      {mark: "line", encoding: {y: {field: "Close", type: "quantitative"}, color: {field: "Symbol", type: "nominal"}}},
      {
        params: [{name: "hover", select: {type: "point", fields: ["Date"], nearest: true, on: "pointerover"}}],
        mark: {type: "point", opacity: 0},
        encoding: {y: {field: "Close", type: "quantitative"}},
      },
      {
        transform: [{filter: {param: "hover", empty: false}}],
        mark: {type: "point", filled: true},
        encoding: {y: {field: "Close", type: "quantitative"}, color: {field: "Symbol", type: "nominal"}},
      },
      {transform: [{filter: {param: "hover", empty: false}}], mark: "rule"},
    ],
  };
}

export function hoverTuple(date) {
  return {unit: "layer_1", fields: [{field: "Date", type: "E"}], values: [+date]};
}

// The stacked columns of the population by state and age, the ages chosen in the legend, and the
// columns stacked again of them.
export function legendSpec(data, ages) {
  return {
    data: {values: data},
    width: 600,
    height: 360,
    params: [{name: "chosen", select: {type: "point", fields: ["age"]}, bind: "legend"}],
    transform: [{filter: {param: "chosen", empty: true}}],
    mark: "bar",
    encoding: {
      x: {field: "state", type: "nominal"},
      y: {field: "population", type: "quantitative", aggregate: "sum"},
      color: {field: "age", type: "nominal", scale: {domain: ages}},
    },
  };
}

export function legendTuples(ages) {
  return ages.map((age) => ({unit: "", fields: [{field: "age", type: "E"}], values: [age]}));
}
