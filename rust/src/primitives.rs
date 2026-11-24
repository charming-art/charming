extern crate wasm_bindgen;
use crate::{backend::Backend, globals::Shape};
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
impl Backend {
    pub fn clear(&mut self) {
        self.shapes.clear();
    }

    pub fn point(&mut self, x: f64, y: f64) {
        self.push_shape(vec![x], vec![y], false, false);
    }

    pub fn line(&mut self, x: f64, y: f64, x1: f64, y1: f64) {
        self.push_shape(vec![x, x1], vec![y, y1], false, false);
    }

    // A rect covers the cells whose centers it contains: x: 1, width: 3 covers columns 1 to 3.
    pub fn rect(&mut self, x: f64, y: f64, width: f64, height: f64) {
        if width == 0.0 || height == 0.0 {
            return;
        }
        let (x0, x1) = (x.min(x + width), x.max(x + width));
        let (y0, y1) = (y.min(y + height), y.max(y + height));
        self.push_shape(vec![x0, x1, x1, x0], vec![y0, y0, y1, y1], true, true);
    }

    // A polygon or a polyline: rings of points separated by NaN, such as a donut's outer and
    // inner rings, filled even-odd.
    pub fn polygon(&mut self, xs: &[f64], ys: &[f64], closed: bool) {
        if xs.is_empty() {
            return;
        }
        self.push_shape(xs.to_vec(), ys.to_vec(), closed, closed);
    }
}

impl Backend {
    fn push_shape(&mut self, xs: Vec<f64>, ys: Vec<f64>, is_closed: bool, can_fill: bool) {
        let stroke = if self.has_stroke {
            Some(self.stroke_color)
        } else {
            None
        };
        let fill = if can_fill && self.has_fill {
            Some(self.fill_color)
        } else {
            None
        };
        if stroke.is_none() && fill.is_none() {
            return;
        }
        self.shapes.push(Shape {
            xs,
            ys,
            matrix: self.mode_view,
            is_closed,
            stroke,
            fill,
            clips: self.clips.clone(),
        });
    }
}

#[cfg(test)]
mod tests {

    use super::Backend;

    #[test]
    fn should_add_point() {
        let mut backend: Backend = Backend::new(10, 10);
        backend.point(0.0, 0.0);
        assert_eq!(backend.shapes[0].xs[0], 0.0);
        assert_eq!(backend.shapes[0].ys[0], 0.0);
    }

    #[test]
    fn should_clear_shapes_but_keep_transform() {
        let mut backend: Backend = Backend::new(10, 10);
        backend.translate(2.0, 3.0);
        backend.point(0.0, 0.0);
        backend.clear();
        assert_eq!(backend.shapes.len(), 0);
        assert_eq!(backend.mode_view[2], 2.0);
        assert_eq!(backend.mode_view[5], 3.0);
    }

    #[test]
    fn should_skip_shapes_without_stroke_or_fill() {
        let mut backend: Backend = Backend::new(10, 10);
        backend.no_stroke();
        backend.polygon(&[0.0, 5.0, 5.0], &[0.0, 0.0, 5.0], true);
        assert_eq!(backend.shapes.len(), 0);
    }
}
