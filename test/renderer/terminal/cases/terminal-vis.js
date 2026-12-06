import * as d3 from "d3";
import * as cm from "../../../../src/index.js";
import {renderTerminal} from "../../../helpers.js";

// Charts of the vis layer on the terminal, in pixels: a cell is 6 by 12 pixels, the size of the
// 10px text that the axes measure their labels in.
const pixels = {width: 640, height: 400, units: "pixels"};

export async function terminalVisColumns() {
  const seafood = await d3.csv("data/seafood.csv", d3.autoType);
  return renderTerminal((root) => {
    root
      .data(seafood)
      .transform(cm.encode, {x: "lake", y: "count"})
      .transform(cm.groupX, {y: "sum"})
      .transform(cm.spreadX)
      .transform(cm.plane)
      .add(cm.rect, {fill: "cell(#, steelblue)"});
  }, pixels);
}

export async function terminalVisLetters() {
  const alphabet = await d3.csv("data/alphabet.csv", d3.autoType);
  return renderTerminal((root) => {
    root
      .data(alphabet)
      .transform(cm.encode, {x: "letter", y: "frequency"})
      .transform(cm.spreadX)
      .transform(cm.plane, {y: {tickFormat: "%", grid: true}})
      .add(cm.rect, {fill: "steelblue"})
      .add(cm.annotate(cm.link), {y: 0.04, stroke: "red"});
  }, pixels);
}

export async function terminalVisStackedBars() {
  const seafood = await d3.csv("data/seafood.csv", d3.autoType);
  return renderTerminal((root) => {
    root
      .data(seafood)
      .transform(cm.encode, {x: "lake", y: "count", fill: "species"})
      .transform(cm.spreadX)
      .transform(cm.stackY)
      .transform(cm.plane, {fill: {legend: true}})
      .add(cm.rect);
  }, pixels);
}

export async function terminalVisLine() {
  const aapl = await d3.csv("data/aapl.csv", d3.autoType);
  return renderTerminal((root) => {
    root
      .data(aapl)
      .transform(cm.encode, {x: "Date", y: "Close"})
      .transform(cm.plane, {y: {grid: true}})
      .add(cm.lineY);
  }, pixels);
}

export async function terminalVisArea() {
  const aapl = await d3.csv("data/aapl.csv", d3.autoType);
  return renderTerminal((root) => {
    root
      .data(aapl)
      .transform(cm.encode, {x: "Date", y: "Close"})
      .transform(cm.stackY)
      .transform(cm.plane)
      .add(cm.areaY, {fill: "cell(:, steelblue)"})
      .add(cm.lineY);
  }, pixels);
}

export async function terminalVisScatter() {
  const penguins = await d3.csv("data/penguins.csv", d3.autoType);
  return renderTerminal((root) => {
    root
      .data(penguins)
      .transform(cm.encode, {x: "flipper_length_mm", y: "body_mass_g", stroke: "species"})
      .transform(cm.plane, {stroke: {legend: true}})
      .add(cm.circle, {r: 3});
  }, pixels);
}

export async function terminalVisPie() {
  const seafood = await d3.csv("data/seafood.csv", d3.autoType);
  return renderTerminal(
    (root) => {
      root
        .data(seafood.filter((d) => d.lake === "Lake A"))
        .transform(cm.encode, {x: "count", fill: "species"})
        .transform(cm.stackX)
        .transform(cm.polar, {innerRadius: 0.4})
        .add(cm.wedge)
        .add(cm.label, {text: "count", position: "center", contrast: true})
        .add(cm.label, {text: "species", position: "outside", padding: 12});
    },
    {width: 400, height: 400, units: "pixels"},
  );
}

export async function terminalVisWaffle() {
  const seafood = await d3.csv("data/seafood.csv", d3.autoType);
  return renderTerminal((root) => {
    root
      .data(seafood)
      .transform(cm.encode, {x: "lake", y: "count", fill: "species"})
      .transform(cm.spreadX)
      .transform(cm.unitY)
      .transform(cm.spreadY, {chunk: 5})
      .transform(cm.spreadX)
      .transform(cm.plane, {y: {axis: null}})
      .add(cm.rect, {fill: (d) => `cell(■, ${d.fill})`});
  }, pixels);
}

// terminalBar, drawn by the vis layer rather than by hand: horizontal bars of cells in a band each,
// an axis of x with its grid, a title, and a banner in a figlet font annotated in data units.
export async function terminalVisBar() {
  const data = [1.9, 1.9, 1.6, 1.0, 0.4, 0.1];
  const colors = ["#CC4A6A", "#6EBD41", "#D6B152", "#56ADD3", "#AC5ADA", "#7DDEBB"];
  return renderTerminal(
    (root) => {
      // The title in the second row, leaving the first as room, like the margins.
      root.append(cm.text, {text: "Bar Chart, Terminal", x: 240, y: 18, textAlign: "center", textBaseline: "middle"});
      root
        .data(data)
        .transform(cm.encode, {x: (d) => d, y: (d, i) => `${i}`, fill: (d, i) => `${i}`})
        .transform(cm.spreadY)
        .transform(cm.plane, {
          marginTop: 36,
          x: {domain: [0, 2], grid: true, label: null},
          y: {axis: null},
          fill: {range: colors.map((color) => `cell(#, ${color})`)},
        })
        .add(cm.rect)
        .add(cm.annotate(cm.text), {
          x: 2,
          y: "5",
          text: "2023",
          fontFamily: "figlet",
          textAlign: "end",
          textBaseline: "middle",
        });
    },
    {width: 480, height: 300, units: "pixels"},
  );
}

export async function terminalVisStackedArea() {
  const data = await d3.csv("data/riaa-us-revenue.csv", d3.autoType);
  return renderTerminal((root) => {
    root
      .data(data)
      .transform(cm.encode, {x: "year", y: "revenue", fill: "group"})
      .transform(cm.groupX, {y: "sum"})
      .transform(cm.stackY)
      .transform(cm.plane, {y: {grid: true, label: "revenue (millions)"}, fill: {legend: true}})
      .add(cm.areaY);
  }, pixels);
}
