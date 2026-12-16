export type Rect = {
  width: number;
  height: number;
};

type Point = {
  x: number;
  y: number;
};

export type Placement = Rect & Point;
