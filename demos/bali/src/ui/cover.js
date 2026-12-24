// The very first view. The still picture (cover.jpg, cover-tall.jpg) and the first frame of the intro flight are the same camera,
// so the picture seems to come alive. y values are heights above W.heightAt at that point.
//   node tools/shot.mjs OUT cover@7.2=cam:420,430,1150,-250,0,-250 --size 1920x1080   (and --size 900x1600 for the tall one)
export const COVER = { cam: [420, 430, 1150, -250, 0, -250], hour: 7.2, fov: 60, aspect: 1920 / 1080, tall: 900 / 1600 };
