# Rootwo

A type family drawn by one equation, |x|^p + |y|^p = 1. 21 styles and a variable font, 361 characters each.
Open `index.html` through a local web server to see the specimen.

- `fonts/ttf`: install these, or upload them to Figma, Canva and Adobe apps
- `fonts/woff2`: the same fonts for websites
- `src`: the programs that draw, space, kern and check them

## Rules

| What | Rule |
| --- | --- |
| Type size, cap height, x-height | 2 : √2 : 1 (2048, 1448, 1024 units) |
| Descender, x-height, ascender | 1 : 2 : 1 |
| Pen width | 2048 x 2^(-k/2), k = 9 Thin, 8 Light, 7 Regular, 6 Bold, 5 Black |
| Curves | p = 1 diamond, 2 circle, 2.5 superellipse, 4 squircle, ∞ square |
| Overshoot | height / (32p) |
| Letter widths of capitals | cap height x 2^(-q/4), q = 0 to 3 |
| Sidebearings | equal average white beside every letter |
| Italic slope | 2^(-5/2), about 10 degrees |

## Variable font

`Rootwo-Variable` has two axes: `wght` 100 to 900 and `NORM` (the exponent p) 1 to 8.

## Rebuild and check

```bash
pip install -r src/requirements.txt
python3 src/build_all.py fonts
python3 src/verify.py fonts
python3 src/verify_axis.py fonts
python3 src/crosscheck.py
```

No licence has been chosen yet. The name was not cleared as a trademark; search it before selling the fonts.
