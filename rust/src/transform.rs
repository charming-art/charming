extern crate wasm_bindgen;
use crate::{
    backend::Backend,
    globals::Ring,
    matrix3::{
        matrix3_identity, matrix3_rotate, matrix3_scale, matrix3_transform, matrix3_translate,
    },
};
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
impl Backend {
    pub fn translate(&mut self, x: f64, y: f64) {
        self.mode_view = matrix3_translate(&self.mode_view, x, y);
    }

    pub fn scale(&mut self, x: f64, y: f64) {
        self.mode_view = matrix3_scale(&self.mode_view, x, y);
    }

    pub fn rotate(&mut self, rad: f64) {
        self.mode_view = matrix3_rotate(&self.mode_view, rad);
    }

    // Scales each frame from the units of the shapes to cells, such as pixels by the size of a cell.
    // A cell's center is at its integer coordinates, so the scaled units are shifted by half a cell:
    // the first cell spans from 0 to 1 / x.
    #[wasm_bindgen(js_name = "baseScale")]
    pub fn base_scale(&mut self, x: f64, y: f64) {
        let shifted = matrix3_translate(&matrix3_identity(), -0.5, -0.5);
        self.base = matrix3_scale(&shifted, x, y);
        self.mode_view = self.base;
    }

    // Draws what's next in cells, such as the characters of a text placed from its anchor.
    #[wasm_bindgen(js_name = "resetMatrix")]
    pub fn reset_matrix(&mut self) {
        self.mode_view = matrix3_identity();
    }

    #[wasm_bindgen(js_name = "pushMatrix")]
    pub fn push_matrix(&mut self) {
        self.stacks.push((self.mode_view, self.clips.len()));
    }

    #[wasm_bindgen(js_name = "popMatrix")]
    pub fn pop_matrix(&mut self) {
        if let Some((matrix, clips)) = self.stacks.pop() {
            self.mode_view = matrix;
            self.clips.truncate(clips);
        }
    }

    // Clips what's drawn next, until the matrix is popped, to rings of points separated by NaN,
    // in the current coordinates.
    pub fn clip(&mut self, xs: &[f64], ys: &[f64]) {
        let mut ring: Ring = vec![];
        for i in 0..xs.len().min(ys.len()) {
            if xs[i].is_nan() || ys[i].is_nan() {
                // The rings of one clip are kept as one ring, with NaN between, for even-odd tests.
                ring.push([f64::NAN, f64::NAN]);
                continue;
            }
            let out = matrix3_transform(&[xs[i], ys[i], 1.0], &self.mode_view);
            ring.push([out[0], out[1]]);
        }
        self.clips.push(ring);
    }

    pub fn transform(&mut self, x: f64, y: f64) -> *const f64 {
        self.out = matrix3_transform(&[x, y, 1.0], &self.mode_view);
        self.out.as_ptr()
    }
}

#[cfg(test)]
mod tests {
    use super::Backend;

    #[test]
    fn should_pop_clips_with_the_matrix() {
        let mut backend: Backend = Backend::new(10, 10);
        backend.push_matrix();
        backend.clip(&[0.0, 5.0, 5.0, 0.0], &[0.0, 0.0, 5.0, 5.0]);
        assert_eq!(backend.clips.len(), 1);
        backend.pop_matrix();
        assert_eq!(backend.clips.len(), 0);
    }

    #[test]
    fn should_scale_each_frame() {
        let mut backend: Backend = Backend::new(10, 10);
        backend.base_scale(0.5, 0.25);
        assert_eq!(backend.mode_view[0], 0.5);
        assert_eq!(backend.mode_view[4], 0.25);
        assert_eq!(backend.mode_view[2], -0.5);
        assert_eq!(backend.mode_view[5], -0.5);
    }
}
