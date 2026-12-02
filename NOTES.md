# Nonogram solver

A line DP tracks how many runs have been placed and how many optional blanks
have been used. Forward and backward path counts give the number of placements
covering each cell. Only a count of zero or the full total forces a cell;
the crossing line then goes back on the dirty queue.

When propagation stalls, a weighted version of the DP exchanges fill odds
between rows and columns. These are hints, not deductions. The solver uses
them to propose a row-valid and a column-valid grid, then adjusts the cell
weights where those grids disagree. It tries nested search in widening
neighborhoods of the disagreements before falling back to whole-grid search.
Each guess propagates to a fixpoint and can be undone on a trail. Every
completed candidate is checked by recounting runs in both directions.

Puzzles run in increasing area, with ID breaking ties. Search uses fixed
scan orders, at most 60,000 nodes per puzzle, and a shared work counter for
propagation, projections and guesses (4M, 20M or 60M units by side length).
No clock or randomness is used. On exhaustion, unknown cells are written as `.`.

## Practice

The kit scorer awarded **10/10 puzzles, 1,000,000/1,000,000**. On Node
v22.22.0 the plain run took **0.697 s** wall time. A separately timed run
took 0.687 s and wrote byte-identical files. Its per-puzzle times, in solve
order, were measured between solution writes, starting after the last input
read; total wall time also includes Node startup and input loading.

| ID | Width x height | Time (ms) |
| --- | --- | ---: |
| i001 | 22 x 17 | 8.04 |
| i002 | 23 x 20 | 5.63 |
| i004 | 26 x 21 | 7.39 |
| i003 | 30 x 24 | 5.50 |
| i005 | 44 x 43 | 84.04 |
| i006 | 49 x 40 | 28.95 |
| i008 | 60 x 67 | 111.48 |
| i007 | 61 x 66 | 83.96 |
| i010 | 65 x 68 | 77.92 |
| i009 | 65 x 69 | 76.84 |
