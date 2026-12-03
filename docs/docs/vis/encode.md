# Encode

The vis layer starts with **encoding**: [_cm_.encode](#cm-encode) evaluates the channels of each row, such as _x_, _y_ and _fill_, and passes them down the flow, together with hints for their scales. [Data transforms](/docs/vis/data-transforms) then rearrange the rows, a [coordinate system](/docs/vis/coordinates) resolves the scales, and [marks](/docs/vis/marks) draw the rows in pixels.

```js eval t=example
const penguins = await d3.csv("/data/penguins.csv", d3.autoType);

const renderer = cm.svg({width: 640, height: 400});
const root = cm.flow().renderer(renderer);

root
  .data(penguins.filter((d) => Number.isFinite(d.body_mass_g)))
  .transform(cm.encode, {
    x: "flipper_length_mm",
    y: "body_mass_g",
    stroke: "species",
  })
  .transform(cm.plane, {stroke: {legend: true}})
  .add(cm.circle, {r: 3, fill: "none"});

root.render();
document.body.append(renderer.node());
```

## _cm_.encode(_channels_) {#cm-encode}

A transform, applied with `flow.transform(cm.encode, channels)`: binds the given _channels_ to the rows of the flow, like core's [_cm_.bind](/docs/core/transforms), and records how each is scaled. It must come before any other vis transform, which otherwise throw "No channels: call flow.transform(cm.encode, channels) before …".

```js
flow.transform(cm.encode, {x: "date", y: "close", stroke: "symbol"});
```

Each channel is one of:

- a **string**, the name of a field of the datum, such as `"date"`. The field name becomes the label of the channel's axis or legend. For _fill_ and _stroke_, a string that is a color, such as `"steelblue"`, is a constant instead.
- a **function** of the datum, its index and the data, such as `(d) => d.weight / 1000`.
- an **array** of values, one per row.
- a **constant**, such as `3` or `"red"`.
- a **descriptor**, `{value, scale}`: _value_ is any of the above, and _scale_ names the scale it uses, such as `{value: "culmen_length_mm", scale: "length"}`. Channels of the same scale name share one scale, across marks and charts, and the [coordinate system](/docs/vis/coordinates#scale-options) takes its options by that name. A channel other than a position can join a position scale, such as `{value: "low", scale: "y"}`.

The channels are free-form, but these have meaning downstream:

- _x_, _x1_, _y_, _y1_: the positions, scaled by [_cm_.plane](/docs/vis/coordinates#cm-plane) or [_cm_.polar](/docs/vis/coordinates#cm-polar).
- _fill_, _stroke_, _r_, _fillOpacity_, _strokeOpacity_: scaled only if they vary with the data, a field, function or array; a constant such as `"red"` or `3` is drawn as is.
- _z_: the series of a row, for lines, areas, stacks and groups. Without _z_, the series is _fill_, else _stroke_.
- _key_ and _groupKey_: the identity of a row for [transitions](/docs/core/transitions). A row updates into the row of the same key, and may split from or merge into the row whose key is its group key.
- _enterDelay_, _enterDuration_, _exitDelay_, _exitDuration_, _appearDelay_, _appearDuration_: the timings of transitions, scaled by a scale named _time_; see [_cm_.stackEnter](/docs/vis/data-transforms#cm-stackenter).

Encoding again adds to the channels: the hints of the channels encoded before are kept, unless encoded again.

### Strings in the options of shapes {#strings}

In the options of a shape added to an encoded flow, a string:

1. names a **bound channel**, if there is one, such as `{fill: "stroke"}` to fill dots with the color of their series, or `{y: "y1"}`;
2. else names a **field of the datum**, such as `{text: "name"}` for a label or `{r: "count"}`;
3. is a **constant** if it can only be one: a color for _fill_, _stroke_ or _halo_, such as `{fill: "white"}`, and options of style rather than data, such as _curve_, _textAlign_, _fontFamily_, _position_ or _format_.

On a flow that isn't encoded, strings are constants. [_cm_.annotate](/docs/vis/marks#cm-annotate) given data reads its strings as fields of that data. Function options receive the row as the shape sees it: its bound channels, such as `d.x` and `d.fill`, after scaling, and its datum, `d.datum`.

```js
flow
  .transform(cm.encode, {x: "letter", y: "frequency"})
  .transform(cm.spreadX)
  .transform(cm.plane)
  .add(cm.rect, {fill: "steelblue"}) // a constant color
  .add(cm.label, {text: "letter", position: "top"}); // a field, a literal
```
