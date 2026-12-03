pub const CELL_SIZE: usize = 4;

pub const NULL_VALUE: u32 = 0xFFFFFFFF;

// A character of 0 is drawn as one that follows the shape: by slope along a line, by side along
// an outline, or "*" for a point.
pub const AUTO_CHAR: u32 = 0;

// A cell: two characters, a foreground and a background.
pub type Color = [u32; CELL_SIZE];

// A shape to draw: rings of vertices, separated by NaN, in the coordinates of its matrix, and the
// clip regions, in cells, that it's drawn in.
pub struct Shape {
    pub(crate) xs: Vec<f64>,
    pub(crate) ys: Vec<f64>,
    pub(crate) matrix: Matrix3,
    pub(crate) is_closed: bool,
    pub(crate) stroke: Option<Color>,
    pub(crate) fill: Option<Color>,
    pub(crate) clips: Vec<Ring>,
}

// A ring of points, in cells.
pub type Ring = Vec<[f64; 2]>;

pub type Matrix3 = [f64; 9];

pub type Vector3 = [f64; 3];
