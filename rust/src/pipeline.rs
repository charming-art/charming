extern crate wasm_bindgen;
use crate::{
    backend::Backend,
    globals::{Color, Matrix3, Ring, Shape, AUTO_CHAR, CELL_SIZE, NULL_VALUE},
    matrix3::matrix3_transform,
};
use std::collections::HashSet;
use wasm_bindgen::prelude::*;

// A cell and what's drawn in it.
struct Fragment {
    x: isize,
    y: isize,
    color: Color,
}

// The rings of a shape in cells: its vertices transformed, and split where they're NaN, or where
// they aren't finite once transformed, such as a zero on a log scale, so that the points on either
// side of a gap are drawn without joining.
fn vertex_processing(xs: &[f64], ys: &[f64], m: &Matrix3) -> Vec<Ring> {
    let mut rings: Vec<Ring> = vec![];
    let mut ring: Ring = vec![];
    for i in 0..xs.len().min(ys.len()) {
        let out = matrix3_transform(&[xs[i], ys[i], 1.0], m);
        if !(out[0].is_finite() && out[1].is_finite()) {
            if !ring.is_empty() {
                rings.push(ring);
                ring = vec![];
            }
            continue;
        }
        ring.push([out[0], out[1]]);
    }
    if !ring.is_empty() {
        rings.push(ring);
    }
    rings
}

// The cells whose centers are inside the rings, even-odd. A cell's center is at its integer
// coordinates, and a span covers the centers from its start, inclusive, to its end, exclusive.
fn rasterization_region(rings: &[Ring], cols: isize, rows: isize) -> Vec<(isize, isize)> {
    let mut y0 = f64::INFINITY;
    let mut y1 = f64::NEG_INFINITY;
    for ring in rings {
        for p in ring {
            y0 = y0.min(p[1]);
            y1 = y1.max(p[1]);
        }
    }
    let mut cells: Vec<(isize, isize)> = vec![];
    if !(y0.is_finite() && y1.is_finite()) {
        return cells;
    }
    let start = (y0.ceil() as isize).max(-1);
    let end = (y1.ceil() as isize).min(rows + 1);
    for y in start..end {
        let yc = y as f64;
        let mut xs: Vec<f64> = vec![];
        for ring in rings {
            let n = ring.len();
            for i in 0..n {
                let a = ring[i];
                let b = ring[(i + 1) % n];
                if (a[1] > yc) != (b[1] > yc) {
                    xs.push(a[0] + (yc - a[1]) * (b[0] - a[0]) / (b[1] - a[1]));
                }
            }
        }
        xs.sort_by(|a, b| a.total_cmp(b));
        for pair in xs.chunks(2) {
            if pair.len() < 2 {
                break;
            }
            let from = (pair[0].ceil() as isize).max(-1);
            let to = (pair[1].ceil() as isize).min(cols + 1);
            for x in from..to {
                cells.push((x, y));
            }
        }
    }
    cells
}

// A character for a cell on the outline of a region: "-" where the outside is above or below,
// "|" where it's left or right, and "+" at corners.
fn outline_char(x: isize, y: isize, region: &HashSet<(isize, isize)>) -> u32 {
    let vertical = !region.contains(&(x, y - 1)) || !region.contains(&(x, y + 1));
    let horizontal = !region.contains(&(x - 1, y)) || !region.contains(&(x + 1, y));
    let ch = match (vertical, horizontal) {
        (true, true) => '+',
        (true, false) => '-',
        _ => '|',
    };
    ch as u32
}

// A character for a line along its slope, seen with cells taller than wide by aspect.
fn slope_char(dx: f64, dy: f64, aspect: f64) -> u32 {
    let dy = dy * aspect;
    let ch = if dx == 0.0 && dy == 0.0 {
        '*'
    } else if dy.abs() <= dx.abs() * 0.414 {
        '-'
    } else if dy.abs() >= dx.abs() * 2.414 {
        '|'
    } else if (dx > 0.0) == (dy > 0.0) {
        '\\'
    } else {
        '/'
    };
    ch as u32
}

fn with_char(color: Color, ch: u32) -> Color {
    if color[0] != AUTO_CHAR {
        return color;
    }
    [ch, NULL_VALUE, color[2], color[3]]
}

// Clips a segment to the grid, with a margin of a cell, so that a line far outside doesn't take
// long to rasterize. Returns None if it's outside.
// @see https://en.wikipedia.org/wiki/Liang%E2%80%93Barsky_algorithm
fn clip_segment(
    a: [f64; 2],
    b: [f64; 2],
    cols: isize,
    rows: isize,
) -> Option<([f64; 2], [f64; 2])> {
    let (xmin, ymin, xmax, ymax) = (-1.0, -1.0, cols as f64, rows as f64);
    let (dx, dy) = (b[0] - a[0], b[1] - a[1]);
    let mut t0: f64 = 0.0;
    let mut t1: f64 = 1.0;
    for (p, q) in [
        (-dx, a[0] - xmin),
        (dx, xmax - a[0]),
        (-dy, a[1] - ymin),
        (dy, ymax - a[1]),
    ] {
        if p == 0.0 {
            if q < 0.0 {
                return None;
            }
        } else {
            let r = q / p;
            if p < 0.0 {
                t0 = t0.max(r);
            } else {
                t1 = t1.min(r);
            }
        }
    }
    if t0 > t1 {
        return None;
    }
    Some((
        [a[0] + t0 * dx, a[1] + t0 * dy],
        [a[0] + t1 * dx, a[1] + t1 * dy],
    ))
}

// The cell of a coordinate, the nearest center. A coordinate on the boundary of two cells, such as
// the middle of a band two cells wide, takes the one after it, even if computing it left it a hair
// before, so that the same position lands in the same cell each time.
fn cell_of(v: f64) -> isize {
    (v + 1e-6).round() as isize
}

// @see https://en.wikipedia.org/wiki/Bresenham%27s_line_algorithm
fn rasterization_line(from: [f64; 2], to: [f64; 2], color: Color, out: &mut Vec<Fragment>) {
    let (mut x, mut y) = (cell_of(from[0]), cell_of(from[1]));
    let (x1, y1) = (cell_of(to[0]), cell_of(to[1]));
    let dx: isize = (x1 - x).abs();
    let dy: isize = -(y1 - y).abs();
    let sx: isize = if x < x1 { 1 } else { -1 };
    let sy: isize = if y < y1 { 1 } else { -1 };
    let mut error: isize = dx + dy;
    loop {
        out.push(Fragment { x, y, color });
        if x == x1 && y == y1 {
            break;
        }
        let error2: isize = error * 2;
        if error2 >= dy {
            error += dy;
            x += sx;
        }
        if error2 <= dx {
            error += dx;
            y += sy;
        }
    }
}

// The cells of rings thinner than a cell in one direction, such as a short bar, which contain no
// cell's center, and whether they're a row rather than a column. Across, they're the cells whose
// centers they span, as for other shapes; along their thin direction, the cell they cover next to
// the edge they grow from, so that a short bar ends where a tall one does: a tall bar from y to y1
// ends in the last row whose center is above y1. A bar grows from its edge on a cell boundary,
// where snapping puts a baseline, such as a bar below the axis from its top edge; if neither edge
// or both are on one, from its bottom edge, or its left edge.
fn thin_cells(rings: &[Ring], cols: isize, rows: isize) -> Option<(Vec<(isize, isize)>, bool)> {
    let (mut x0, mut y0) = (f64::INFINITY, f64::INFINITY);
    let (mut x1, mut y1) = (f64::NEG_INFINITY, f64::NEG_INFINITY);
    for p in rings.iter().flatten() {
        (x0, y0) = (x0.min(p[0]), y0.min(p[1]));
        (x1, y1) = (x1.max(p[0]), y1.max(p[1]));
    }
    // The centers from a, inclusive, to b, exclusive, or if there are none, the cell next to the
    // edge it grows from: b by default, if end, or else a.
    let on_boundary = |v: f64| (v - 0.5 - (v - 0.5).round()).abs() < 1e-6;
    let span = |a: f64, b: f64, end: bool| {
        let (first, last) = (a.ceil() as isize, b.ceil() as isize - 1);
        let end = match (on_boundary(a), on_boundary(b)) {
            (true, false) => false,
            (false, true) => true,
            _ => end,
        };
        if first <= last {
            (first, last)
        } else if end {
            (last, last)
        } else {
            (first, first)
        }
    };
    let horizontal = y1 - y0 < 1.0;
    if !horizontal && x1 - x0 >= 1.0 {
        return None;
    }
    let (r0, r1) = span(y0, y1, true);
    let (c0, c1) = span(x0, x1, false);
    let mut cells = vec![];
    for y in r0.max(-1)..=r1.min(rows) {
        for x in c0.max(-1)..=c1.min(cols) {
            cells.push((x, y));
        }
    }
    Some((cells, horizontal))
}

// The cell at the center of rings about a cell across or less, if they are.
fn dot(rings: &[Ring]) -> Option<(isize, isize)> {
    let (mut x0, mut y0) = (f64::INFINITY, f64::INFINITY);
    let (mut x1, mut y1) = (f64::NEG_INFINITY, f64::NEG_INFINITY);
    for p in rings.iter().flatten() {
        (x0, y0) = (x0.min(p[0]), y0.min(p[1]));
        (x1, y1) = (x1.max(p[0]), y1.max(p[1]));
    }
    if x1 - x0 <= 1.5 && y1 - y0 <= 1.5 {
        Some((cell_of((x0 + x1) / 2.0), cell_of((y0 + y1) / 2.0)))
    } else {
        None
    }
}

// The points of a ring a cell apart or more: the points in the cell of the one before are merged,
// so that a line of many short steps, such as a time series, follows its slope across cells rather
// than the noise within one. The last point is kept.
fn merged(ring: &Ring) -> Ring {
    let cell = |p: &[f64; 2]| (cell_of(p[0]), cell_of(p[1]));
    let mut points: Ring = vec![];
    for (i, p) in ring.iter().enumerate() {
        let last = i == ring.len() - 1;
        match points.last() {
            Some(q) if cell(q) == cell(p) && !last => {}
            Some(q) if cell(q) == cell(p) && points.len() > 1 => *points.last_mut().unwrap() = *p,
            _ => points.push(*p),
        }
    }
    points
}

// An open ring that goes one way along x, across more columns than rows, such as the line of a
// time series, as one point per column it crosses: the mean of its points in the column, or, in a
// column without any, between the columns on either side. It then reads as a line, rather than
// the steps of its values within a column. A ring that turns back along x, such as a curve, or
// that goes more along y than along x, such as a vertical line, isn't resampled.
fn resampled(ring: &Ring) -> Option<Ring> {
    let n = ring.len();
    if n < 3 {
        return None;
    }
    let (mut y0, mut y1) = (f64::INFINITY, f64::NEG_INFINITY);
    for p in ring {
        (y0, y1) = (y0.min(p[1]), y1.max(p[1]));
    }
    if (ring[n - 1][0] - ring[0][0]).abs() <= y1 - y0 {
        return None;
    }
    let forward = ring[n - 1][0] >= ring[0][0];
    if !ring.windows(2).all(|w| {
        if forward {
            w[1][0] >= w[0][0]
        } else {
            w[1][0] <= w[0][0]
        }
    }) {
        return None;
    }
    let (c0, c1) = (cell_of(ring[0][0]), cell_of(ring[n - 1][0]));
    let (lo, hi) = (c0.min(c1), c0.max(c1));
    let count = (hi - lo + 1) as usize;
    let mut sums = vec![(0.0, 0usize); count];
    for p in ring {
        let k = (cell_of(p[0]) - lo) as usize;
        sums[k].0 += p[1];
        sums[k].1 += 1;
    }
    // The columns with points, then those between, by the columns on either side.
    let known: Vec<(usize, f64)> = sums
        .iter()
        .enumerate()
        .filter(|(_, (_, k))| *k > 0)
        .map(|(i, (sum, k))| (i, sum / *k as f64))
        .collect();
    let mut points: Ring = vec![];
    for w in known.windows(2) {
        let ((i0, y0), (i1, y1)) = (w[0], w[1]);
        for i in i0..i1 {
            let t = (i - i0) as f64 / (i1 - i0) as f64;
            points.push([(lo + i as isize) as f64, y0 + t * (y1 - y0)]);
        }
    }
    let (i, y) = *known.last()?;
    points.push([(lo + i as isize) as f64, y]);
    if !forward {
        points.reverse();
    }
    Some(points)
}

// The segments of rings: consecutive points, and the last to the first if closed.
fn segments(rings: &[Ring], is_closed: bool) -> Vec<([f64; 2], [f64; 2])> {
    let mut segments = vec![];
    for ring in rings {
        let ring = &if is_closed {
            merged(ring)
        } else {
            resampled(ring).map_or_else(|| merged(ring), |r| merged(&r))
        };
        let n = ring.len();
        if n == 1 {
            segments.push((ring[0], ring[0]));
            continue;
        }
        // A closed ring that already ends at its start, as a path closed with Z, isn't closed again.
        let ends_at_start = ring[n - 1] == ring[0];
        let end = if is_closed && n > 2 && !ends_at_start {
            n
        } else {
            n - 1
        };
        for i in 0..end {
            segments.push((ring[i], ring[(i + 1) % n]));
        }
    }
    segments
}

fn rasterization_segments(
    rings: &[Ring],
    is_closed: bool,
    color: Color,
    aspect: f64,
    cols: isize,
    rows: isize,
    out: &mut Vec<Fragment>,
) {
    for (a, b) in segments(rings, is_closed) {
        let color = with_char(color, slope_char(b[0] - a[0], b[1] - a[1], aspect));
        if let Some((a, b)) = clip_segment(a, b, cols, rows) {
            rasterization_line(a, b, color, out);
        }
    }
}

fn rasterization(
    shape: &Shape,
    rings: &[Ring],
    aspect: f64,
    cols: isize,
    rows: isize,
) -> Vec<Fragment> {
    let mut out: Vec<Fragment> = vec![];
    if shape.is_closed {
        let cells = rasterization_region(rings, cols, rows);
        // About a cell across, covering one cell's center at most, such as the dot of a
        // scatterplot: one cell, the one it covers or else the one at its center, its fill under
        // its stroke.
        if let Some(center) = dot(rings).filter(|_| cells.len() <= 1) {
            let (x, y) = if cells.len() == 1 { cells[0] } else { center };
            if let Some(fill) = shape.fill {
                let ch = if shape.stroke.is_some() { ' ' } else { '*' };
                out.push(Fragment {
                    x,
                    y,
                    color: with_char(fill, ch as u32),
                });
            }
            if let Some(stroke) = shape.stroke {
                out.push(Fragment {
                    x,
                    y,
                    color: with_char(stroke, 'o' as u32),
                });
            }
            return out;
        }
        if cells.is_empty() {
            if let Some((cells, horizontal)) = thin_cells(rings, cols, rows) {
                for (x, y) in cells {
                    if let Some(fill) = shape.fill {
                        out.push(Fragment {
                            x,
                            y,
                            color: with_char(fill, '*' as u32),
                        });
                    }
                    if let Some(stroke) = shape.stroke {
                        let ch = if horizontal { '-' } else { '|' };
                        out.push(Fragment {
                            x,
                            y,
                            color: with_char(stroke, ch as u32),
                        });
                    }
                }
                return out;
            }
            // Thinner than a cell in no one direction, such as a diagonal sliver: its edges, so
            // that it's still seen.
            if let Some(fill) = shape.fill {
                rasterization_segments(
                    rings,
                    true,
                    with_char(fill, '*' as u32),
                    aspect,
                    cols,
                    rows,
                    &mut out,
                );
            }
            if let Some(stroke) = shape.stroke {
                rasterization_segments(rings, true, stroke, aspect, cols, rows, &mut out);
            }
            return out;
        }
        if let Some(fill) = shape.fill {
            for &(x, y) in &cells {
                out.push(Fragment { x, y, color: fill });
            }
        }
        if let Some(stroke) = shape.stroke {
            let region: HashSet<(isize, isize)> = cells.iter().copied().collect();
            for &(x, y) in &cells {
                let inside = region.contains(&(x - 1, y))
                    && region.contains(&(x + 1, y))
                    && region.contains(&(x, y - 1))
                    && region.contains(&(x, y + 1));
                if !inside {
                    let color = with_char(stroke, outline_char(x, y, &region));
                    out.push(Fragment { x, y, color });
                }
            }
        }
    } else if let Some(stroke) = shape.stroke {
        rasterization_segments(rings, false, stroke, aspect, cols, rows, &mut out);
    }
    out
}

// Whether a point is inside rings separated by NaN, even-odd: each ring is closed on itself, from
// its last point to its first, as a path's rings are filled.
fn contains(rings: &Ring, x: f64, y: f64) -> bool {
    let mut inside = false;
    for ring in rings.split(|p| p[0].is_nan() || p[1].is_nan()) {
        let n = ring.len();
        for i in 0..n {
            let a = ring[i];
            let b = ring[(i + 1) % n];
            if (a[1] > y) != (b[1] > y) && x < a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1]) {
                inside = !inside;
            }
        }
    }
    inside
}

fn clipping(fragment: &Fragment, clips: &[Ring], cols: isize, rows: isize) -> bool {
    let (x, y) = (fragment.x, fragment.y);
    if x < 0 || x >= cols || y < 0 || y >= rows {
        return false;
    }
    clips.iter().all(|ring| contains(ring, x as f64, y as f64))
}

// Writes a fragment to its cell. A fragment without a background keeps the cell's, so that a
// label is drawn on a bar.
fn fragment_processing(fragment: &Fragment, buffer: &mut [u32], cols: isize) {
    let index: usize = ((fragment.x + fragment.y * cols) as usize) * CELL_SIZE;
    let color = fragment.color;
    buffer[index] = color[0];
    buffer[index + 1] = color[1];
    buffer[index + 2] = color[2];
    if color[3] != NULL_VALUE {
        buffer[index + 3] = color[3];
    }
}

fn background_processing(has_background: bool, color: Color, buffer: &mut Vec<u32>) {
    if has_background {
        for cell in buffer.chunks_mut(CELL_SIZE) {
            cell.copy_from_slice(&color);
        }
    } else {
        buffer.fill(NULL_VALUE);
    }
}

#[wasm_bindgen]
impl Backend {
    pub fn render(&mut self) -> *const u32 {
        let (cols, rows) = (self.cols as isize, self.rows as isize);
        background_processing(self.has_background, self.background_color, &mut self.buffer);
        for shape in &self.shapes {
            let rings = vertex_processing(&shape.xs, &shape.ys, &shape.matrix);
            for fragment in rasterization(shape, &rings, self.aspect, cols, rows) {
                if clipping(&fragment, &shape.clips, cols, rows) {
                    fragment_processing(&fragment, &mut self.buffer, cols);
                }
            }
        }
        self.has_background = false;
        self.has_stroke = true;
        self.has_fill = false;
        self.shapes.clear();
        self.stacks.clear();
        self.clips.clear();
        self.mode_view = self.base;
        self.buffer.as_ptr()
    }
}

#[cfg(test)]
mod tests {
    use super::Backend;
    use crate::globals::{AUTO_CHAR, CELL_SIZE, NULL_VALUE};

    const X: u32 = 'x' as u32;

    // The characters of the grid, a string per row, with "." for empty cells.
    fn grid(backend: &mut Backend) -> Vec<String> {
        backend.render();
        let (cols, rows) = (backend.cols, backend.rows);
        (0..rows)
            .map(|y| {
                (0..cols)
                    .map(|x| {
                        let ch = backend.buffer[(x + y * cols) * CELL_SIZE];
                        if ch == NULL_VALUE {
                            '.'
                        } else {
                            char::from_u32(ch).unwrap()
                        }
                    })
                    .collect()
            })
            .collect()
    }

    #[test]
    fn should_clear_reset() {
        let mut backend: Backend = Backend::new(10, 10);
        backend.base_scale(2.0, 2.0);
        backend.translate(1.0, 1.0);
        backend.point(0.0, 0.0);
        backend.render();
        assert_eq!(backend.shapes.len(), 0);
        assert_eq!(backend.stacks.len(), 0);
        assert_eq!(backend.mode_view[0], 2.0);
        assert_eq!(backend.mode_view[2], -0.5);
        assert_eq!(backend.has_background, false);
        assert_eq!(backend.has_stroke, true);
        assert_eq!(backend.has_fill, false);
    }

    #[test]
    fn should_fill_a_rect_and_outline_it() {
        let mut backend: Backend = Backend::new(6, 5);
        backend.stroke(AUTO_CHAR, NULL_VALUE, 0, NULL_VALUE);
        backend.fill(X, NULL_VALUE, 0, NULL_VALUE);
        backend.rect(1.0, 1.0, 4.0, 3.0);
        assert_eq!(
            grid(&mut backend),
            ["......", ".+--+.", ".|xx|.", ".+--+.", "......"]
        );
    }

    #[test]
    fn should_fill_a_concave_polygon() {
        let mut backend: Backend = Backend::new(7, 5);
        backend.no_stroke();
        backend.fill(X, NULL_VALUE, 0, NULL_VALUE);
        // A U: the notch from 2.5 to 4.5 covers the centers of columns 3 and 4.
        let xs = [0.0, 7.0, 7.0, 4.5, 4.5, 2.5, 2.5, 0.0];
        let ys = [0.0, 0.0, 5.0, 5.0, 2.0, 2.0, 5.0, 5.0];
        backend.polygon(&xs, &ys, true);
        assert_eq!(
            grid(&mut backend),
            ["xxxxxxx", "xxxxxxx", "xxx..xx", "xxx..xx", "xxx..xx"]
        );
    }

    #[test]
    fn should_fill_a_ring_with_a_hole() {
        let mut backend: Backend = Backend::new(5, 5);
        backend.no_stroke();
        backend.fill(X, NULL_VALUE, 0, NULL_VALUE);
        let nan = f64::NAN;
        let xs = [0.0, 5.0, 5.0, 0.0, nan, 1.5, 3.5, 3.5, 1.5];
        let ys = [0.0, 0.0, 5.0, 5.0, nan, 1.5, 1.5, 3.5, 3.5];
        backend.polygon(&xs, &ys, true);
        assert_eq!(
            grid(&mut backend),
            ["xxxxx", "xxxxx", "xx..x", "xx..x", "xxxxx"]
        );
    }

    #[test]
    fn should_draw_shapes_thinner_than_a_cell() {
        let mut backend: Backend = Backend::new(3, 3);
        backend.no_stroke();
        backend.fill(X, NULL_VALUE, 0, NULL_VALUE);
        // Narrower than a cell: the column right of its left edge, where a wider bar would start.
        backend.rect(1.1, 0.0, 0.3, 3.0);
        assert_eq!(grid(&mut backend), ["..x", "..x", "..x"]);
    }

    #[test]
    fn should_end_short_bars_where_tall_ones_end() {
        let mut backend: Backend = Backend::new(5, 4);
        backend.no_stroke();
        backend.fill(X, NULL_VALUE, 0, NULL_VALUE);
        // A baseline between two cells' centers, at 2.6: a tall bar ends in row 2, the last row
        // whose center is above it, and so does a bar shorter than a cell.
        backend.rect(0.0, 0.0, 2.0, 2.6);
        backend.rect(3.0, 2.45, 2.0, 0.15);
        assert_eq!(grid(&mut backend), ["xx...", "xx...", "xx.xx", "....."]);
    }

    #[test]
    fn should_draw_short_bars_on_the_side_of_their_baseline() {
        let mut backend: Backend = Backend::new(5, 5);
        backend.no_stroke();
        backend.fill(X, NULL_VALUE, 0, NULL_VALUE);
        // A baseline on the boundary of rows 2 and 3, at 2.5: a short bar above it is in row 2,
        // and a short bar below it, which grows down from its top edge, is in row 3.
        backend.rect(0.0, 2.35, 2.0, 0.15);
        backend.rect(3.0, 2.5, 2.0, 0.15);
        assert_eq!(
            grid(&mut backend),
            [".....", ".....", "xx...", "...xx", "....."]
        );
        // A baseline on the boundary of columns 2 and 3: a short bar left of it is in column 2.
        let mut backend: Backend = Backend::new(5, 4);
        backend.no_stroke();
        backend.fill(X, NULL_VALUE, 0, NULL_VALUE);
        backend.rect(2.35, -0.5, 0.15, 2.0);
        backend.rect(2.5, 1.5, 0.15, 2.0);
        assert_eq!(grid(&mut backend), ["..x..", "..x..", "...x.", "...x."]);
    }

    #[test]
    fn should_pick_characters_along_lines() {
        let mut backend: Backend = Backend::new(5, 5);
        backend.aspect(1.0);
        backend.stroke(AUTO_CHAR, NULL_VALUE, 0, NULL_VALUE);
        backend.line(0.0, 0.0, 4.0, 0.0);
        backend.line(0.0, 1.0, 0.0, 4.0);
        backend.line(1.0, 1.0, 3.0, 3.0);
        backend.line(4.0, 2.0, 2.0, 4.0);
        // The last line drawn wins where they cross.
        assert_eq!(
            grid(&mut backend),
            ["-----", "|\\...", "|.\\./", "|../.", "|./.."]
        );
    }

    #[test]
    fn should_follow_the_slope_across_cells() {
        let mut backend: Backend = Backend::new(5, 1);
        backend.aspect(1.0);
        backend.stroke(AUTO_CHAR, NULL_VALUE, 0, NULL_VALUE);
        // Steps that go up and down within a cell are a flat line across cells.
        let xs = [0.0, 0.2, 0.4, 1.0, 1.2, 2.0, 3.0, 4.0];
        let ys = [0.0, 0.3, -0.3, 0.0, 0.3, 0.0, 0.0, 0.0];
        backend.polygon(&xs, &ys, false);
        assert_eq!(grid(&mut backend), ["-----"]);
    }

    #[test]
    fn should_draw_shapes_smaller_than_a_cell_as_one() {
        let mut backend: Backend = Backend::new(3, 1);
        backend.stroke(AUTO_CHAR, NULL_VALUE, 0, NULL_VALUE);
        let xs = [0.8, 1.2, 1.2, 0.8];
        let ys = [-0.2, -0.2, 0.2, 0.2];
        backend.polygon(&xs, &ys, true);
        assert_eq!(grid(&mut backend), [".o."]);
    }

    #[test]
    fn should_break_lines_at_points_that_arent_finite() {
        let mut backend: Backend = Backend::new(5, 1);
        backend.aspect(1.0);
        backend.stroke(AUTO_CHAR, NULL_VALUE, 0, NULL_VALUE);
        // The points on either side of the gap are drawn, and don't join across it.
        let xs = [0.0, 1.0, f64::INFINITY, 3.0, 4.0];
        let ys = [0.0, 0.0, 0.0, 0.0, 0.0];
        backend.polygon(&xs, &ys, false);
        assert_eq!(grid(&mut backend), ["--.--"]);
        // Nor does a rotation make it NaN, which can't be sorted.
        backend.rotate(0.5);
        backend.no_stroke();
        backend.fill(X, NULL_VALUE, 0, NULL_VALUE);
        backend.polygon(&[f64::NEG_INFINITY, 2.0, 2.0], &[0.0, 0.0, 1.0], true);
        backend.render();
    }

    #[test]
    fn should_close_a_closed_ring_once() {
        let mut backend: Backend = Backend::new(5, 1);
        backend.aspect(1.0);
        backend.stroke(AUTO_CHAR, NULL_VALUE, 0, NULL_VALUE);
        // A path closed with Z ends at its start: no zero-length edge draws a "*". Thinner than a
        // cell, it's the row of the cells whose centers it spans, 0 to 3.
        backend.polygon(&[0.0, 4.0, 4.0, 0.0], &[0.1, 0.1, 0.3, 0.1], true);
        assert_eq!(grid(&mut backend), ["----."]);
    }

    #[test]
    fn should_clip_to_rings_that_dont_end_at_their_start() {
        let mut backend: Backend = Backend::new(5, 1);
        backend.no_stroke();
        backend.fill(X, NULL_VALUE, 0, NULL_VALUE);
        let nan = f64::NAN;
        // Two open rings, each closed on itself: columns 0 to 1 and 3 to 4.
        let xs = [-0.5, 1.5, 1.5, -0.5, nan, 2.5, 4.5, 4.5, 2.5];
        let ys = [-0.5, -0.5, 0.5, 0.5, nan, -0.5, -0.5, 0.5, 0.5];
        backend.push_matrix();
        backend.clip(&xs, &ys);
        backend.rect(0.0, 0.0, 5.0, 1.0);
        backend.pop_matrix();
        assert_eq!(grid(&mut backend), ["xx.xx"]);
    }

    #[test]
    fn should_draw_a_line_along_x_one_cell_per_column() {
        let mut backend: Backend = Backend::new(5, 3);
        backend.aspect(1.0);
        backend.stroke(AUTO_CHAR, NULL_VALUE, 0, NULL_VALUE);
        // Values up and down a row around each column's center: one cell per column, their mean.
        let xs: Vec<f64> = (0..5)
            .flat_map(|c| [c as f64 - 0.3, c as f64, c as f64 + 0.3])
            .collect();
        let ys: Vec<f64> = (0..5).flat_map(|_| [0.0, 1.0, 2.0]).collect();
        backend.polygon(&xs, &ys, false);
        assert_eq!(grid(&mut backend), [".....", "-----", "....."]);
    }

    #[test]
    fn should_draw_vertical_and_steep_lines_whole() {
        let mut backend: Backend = Backend::new(3, 6);
        backend.aspect(1.0);
        backend.stroke('x' as u32, NULL_VALUE, 0, NULL_VALUE);
        // Along y, not x: drawn as it is, from its first point to its last.
        backend.polygon(&[1.0, 1.0, 1.0], &[0.0, 2.5, 5.0], false);
        assert_eq!(
            grid(&mut backend),
            [".x.", ".x.", ".x.", ".x.", ".x.", ".x."]
        );
        backend.polygon(&[0.0, 0.2, 0.4, 0.6], &[0.0, 2.0, 4.0, 5.0], false);
        assert_eq!(grid(&mut backend)[0], "x..");
        assert_eq!(grid(&mut backend).len(), 6);
    }

    #[test]
    fn should_draw_the_fill_of_a_dot_under_its_stroke() {
        let mut backend: Backend = Backend::new(3, 1);
        backend.fill(' ' as u32, NULL_VALUE, NULL_VALUE, 7);
        backend.stroke(AUTO_CHAR, NULL_VALUE, 1, NULL_VALUE);
        backend.rect(1.0, 0.0, 1.0, 1.0);
        backend.render();
        assert_eq!(&backend.buffer[4..8], &['o' as u32, NULL_VALUE, 1, 7]);
    }

    #[test]
    fn should_fill_a_shape_about_a_cell_across_that_covers_several_centers() {
        let mut backend: Backend = Backend::new(3, 3);
        backend.no_stroke();
        backend.fill(X, NULL_VALUE, 0, NULL_VALUE);
        backend.rect(0.0, 0.0, 1.5, 1.5);
        assert_eq!(grid(&mut backend), ["xx.", "xx.", "..."]);
    }

    #[test]
    fn should_clip() {
        let mut backend: Backend = Backend::new(5, 3);
        backend.no_stroke();
        backend.fill(X, NULL_VALUE, 0, NULL_VALUE);
        backend.push_matrix();
        backend.clip(&[1.0, 4.0, 4.0, 1.0], &[0.0, 0.0, 2.0, 2.0]);
        backend.rect(0.0, 0.0, 5.0, 3.0);
        backend.pop_matrix();
        backend.point(0.0, 2.0);
        assert_eq!(grid(&mut backend), [".xxx.", ".xxx.", "....."]);
    }

    #[test]
    fn should_keep_the_background_under_text() {
        let mut backend: Backend = Backend::new(1, 1);
        backend.no_stroke();
        backend.fill(' ' as u32, NULL_VALUE, NULL_VALUE, 7);
        backend.rect(0.0, 0.0, 1.0, 1.0);
        backend.stroke('a' as u32, NULL_VALUE, 1, NULL_VALUE);
        backend.point(0.0, 0.0);
        backend.render();
        assert_eq!(&backend.buffer[..4], &['a' as u32, NULL_VALUE, 1, 7]);
    }
}
