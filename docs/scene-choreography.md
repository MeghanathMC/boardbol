# BoardBol — Scene Choreography

How each scene is drawn, stroke by stroke, the way a teacher draws on a board. Scenes are grouped by domain: computer science (array, searches, sorting, linked list, graph), maths (right triangle), physics (projectile), chemistry (atom).

## Two kinds of motion

| Kind | What it is | Controlled by |
| --- | --- | --- |
| **Build** | The drawing itself: outline, dividers, numbers, labels appearing in order | Plays once when a scene first appears. Speed (0.5x / 1x / 2x) stretches or shrinks it |
| **Step** | A teaching moment: one comparison, one pointer move, one re-link | The player. Play, pause, next, back and replay move between steps |

Rules that follow from this:

- A build plays only when you move **forward** onto a step for the first time. Going back, undo, redo and zoom show the finished drawing at once; nothing is redrawn.
- "Replay" replays from step 1, including the build.
- Every timing below is at 1x. At 0.5x every duration doubles, at 2x it halves.
- Searches draw on the array that is already there. The array is never redrawn for a search.

## Array

`"Board, make an array of 5 elements, 1 to 5"` → **1 step, built in 4 phases** (about 3.5 s for 5 elements).

| Phase | What appears | How | Timing |
| --- | --- | --- | --- |
| 1. Outline | One long empty box, 64 px tall, 64 px per element wide | Pen stroke traced from the top-left corner around the box | 600 ms |
| 2. Dividers | n − 1 vertical lines split it into n cells | Each line drawn top to bottom, left to right | 150 ms each, 60 ms apart |
| 3. Values | One number in each cell | Fade + small drop, **one cell at a time**, left to right | 300 ms apart (shorter for long arrays so the phase stays under 3 s) |
| 4. Indexes | 0, 1, 2 … below each cell, muted colour | One at a time, left to right | 120 ms apart |

After the build: caption "Array of 5: 1 to 5".

**Edits** (each is one step, about 300–600 ms):

| Command | Motion |
| --- | --- |
| Change 14 to 40 | Cell flashes; 14 lifts and fades; 40 drops in |
| Add 20 at the end | Outline stretches right by one cell; new divider draws; 20 drops in; new index appears |
| Make the middle box red | Cell fill fades to red |
| Sort it | Numbers glide to their sorted cells (600 ms); indexes stay put |
| Clear | Everything fades out (300 ms) |

## Binary search

`"Board, binary search for 12"` on 5 … 14 → **setup + one step per check + result**.

| Step | What happens, in order |
| --- | --- |
| Setup | Target chip "Find 12" appears above the array. **low** arrow rises under index 0, **high** arrow under the last index |
| Each check | 1. Step panel shows `mid = (low + high) / 2 = 4` → 2. **mid** arrow drops onto that cell from above → 3. cell fills yellow → 4. comparison appears: `9 < 12 → go right` → 5. the discarded half fades grey → 6. low (or high) arrow slides to its new place |
| Found | Cell turns green and pulses once. Caption "Found 12 at index 7 in 2 steps" |
| Not found | low slides past high; "low > high" label; caption "3 is not in the array — low crossed high" |

On 5 … 14, searching for 12 checks index 4 (9), then index 7 (12): **2 checks**. The PRD's "3 steps" was wrong. The caption counts checks from the real run, so it is always correct.

## Linear search

`"Board, linear search for 8"` → **one step per cell checked + result**.

| Step | What happens |
| --- | --- |
| Each check | Pointer arrow slides above cell i; cell outline turns purple; step panel shows `5 = 8? no`. Checked cells keep a faint outline |
| Found | Cell turns green. Caption "Found 8 at index 3 after 4 checks" |
| Not found | Pointer slides past the last cell; caption "8 is not in the array" |

## Linked list

`"Board, linked list 3, 7, 9"` → **1 step, built node by node**.

For each value, left to right: the circle is traced (300 ms) → the value appears → an arrow grows towards where the next node will be (250 ms). The last arrow points at a **null** label.

`"Board, insert 5 after 3"` → **3 steps, in the order the algorithm does it**:

| Step | What happens | Code it shows |
| --- | --- | --- |
| 1. New node | Node 5 drops in above the gap between 3 and 7 | `new = Node(5)` |
| 2. Connect new node | Arrow grows from 5 to 7 | `new.next = node3.next` |
| 3. Re-point | The arrow from 3 swings from 7 over to 5, then the row closes up so 5 sits in line | `node3.next = new` |

This is a change from the PRD, which re-points 3 → 5 first. Doing that first would lose the rest of the list, so the animation would teach the bug. Connecting the new node first is the correct order.

## Right triangle

`"Board, right triangle with sides 3 and 4, show squares"` → **4 steps**.

| Step | What happens |
| --- | --- |
| 1. Triangle | Base (3) drawn left to right, then the upright side (4) bottom to top, then the hypotenuse closes the shape. Right-angle mark at the corner. Labels 3, 4 and "c = ?" |
| 2. Square on 3 | A square grows outward from the base, with a 3 × 3 grid so the 9 unit squares can be counted. Label "9" |
| 3. Square on 4 | Same on the upright side: 4 × 4 grid, "16" |
| 4. Hypotenuse square | Its outline is traced on the hypotenuse; faint copies of the 9 and 16 squares slide into it and become a 5 × 5 grid, "25"; the step panel shows `3² + 4² = 9 + 16 = 25 = 5²`, and "c = ?" becomes "c = 5" |

If the hypotenuse is not a whole number (for example 2 and 3), the last square shows its area with no grid, and c is shown to 2 decimals.

## Decisions (defaults used unless changed)

1. **Builds sit inside a step**, not as separate steps. "Next step" skips the rest of a build; "go back" never replays one.
2. **Linked-list insert connects the new node before re-pointing**, as above.
3. **Steps last 1.5 s at 1x**, as in the PRD; the build and the comparison text fit inside that, with about 0.5 s to read. If that feels rushed in testing, raise it to 2 s; it is one constant.
4. **Number check before drawing:** the caption shows the parsed values ("5, 6, … 14") while the outline is drawn, instead of a separate 2-second preview. That still catches "14 heard as 40" without slowing every command.

## Sorting (computer science)

`"bubble sort it"`, `"merge sort 8 3 5 1 9 2"` → **one frame per comparison**, recorded by `ArrayRecorder` (`web/src/core/trace/array.ts`). Numbers keep their identity, so a swap glides them past each other (a small arc), and a written value drops in.

| Algorithm | Frames |
| --- | --- |
| Bubble sort | Intro → for each neighbour pair: compare (both cells blue, `j` and `j+1` arrows, "5 > 2 → swap" or "≤ → keep") → swap (if needed) → end of pass: the last unsorted cell turns green ("pass" frame). Stops early when a pass makes no swaps |
| Merge sort | Intro → split (an accent band over the subarray, blue/orange bands over the halves) → after both halves: merge, with `i` and `j` arrows and a **temp row** under the array, each comparison dropping the smaller value into it → copy back ("pass" frame). Stable (`<=`) |
| Both | A counters line (comparisons and swaps, or writes for merge), a final frame with everything green, plus the complexity in the reply (O(n²), O(n log n)) |

Runs over 40 frames speed up automatically. "Skip to the end", "show only passes" and "step by step" control long runs. The sorted array stays on the board, so a binary search can follow.

## Graph (computer science)

The sample graph: A–F, weights chosen so the shortest path A→C→B→D→E→F (13) is not the fewest-hops route A→B→D→F (15).

| Step | What happens |
| --- | --- |
| Draw | Nodes pop in one by one, then each edge draws with its weight pill |
| BFS | A queue panel on the right. Dequeue (node yellow), each new neighbour joins the queue (edge accent, node pale yellow), done nodes turn green; "Visited: A → B → …" |
| Dijkstra | A distance table (node, distance, from) with ∞ at the start, and distances above the nodes. Pick the closest unvisited node, relax each edge (the edge flashes; the row highlights with "4 → 3" when it improves, or "not shorter, keep" when not), mark the node done. Finish: the path's nodes and edges glow green, "A → C → B → D → E → F, distance 13" |

## Projectile motion (physics)

`"throw a ball at 45 degrees at 20 metres per second"` → **5 steps**, drawn to one scale on both axes so the parabola has its true shape.

| Step | What happens |
| --- | --- |
| 1. Launch | Axes with metre ticks, the launch arrow "u = 20 m/s", the angle arc "θ = 45°" |
| 2. Split | Dashed uₓ (orange) and u_y (purple) arrows with their values; the formula in the step panel |
| 3. Flight | The ball flies the parabola while the path draws behind it |
| 4. Max height | A dashed line from the peak to the ground, "H = 10.2 m" |
| 5. Range | A green bracket along the ground, "R = 40.8 m, T = 2.89 s" |

Missing inputs default to 20 m/s or 45°, and the first caption says so.

## Atomic structure (chemistry)

`"show the structure of sodium"` → nucleus, shells, one fill step per shell, summary.

| Step | What happens |
| --- | --- |
| 1. Nucleus | An orange nucleus with "11 p / 12 n"; the element card (number, mass, symbol, name) on the right |
| 2. Shells | Dashed rings K, L, M, N grow out from the nucleus |
| 3. Fill | One step per shell: electrons appear one at a time; filled shells turn slowly |
| 4. Summary | The card shows "Shells: 2, 8, 1"; "valence electrons 1, valency 1" |

Elements 1–20 only (2, 8, 8, 2 rule). Noble gases show valency 0.

## Code in memory (computer science)

One program, run by BoardBol's own interpreter (`web/src/core/program/`), never guessed by a model. Each step is one moment of execution:

| Panel | What it shows |
| --- | --- |
| Code (left) | The program in C, Java or Python. The running line is highlighted with ▶; on a `for` line the part running (`int i = 1`, `i <= 5`, `i++`) is underlined. |
| Check badge | During a loop or if check: `i <= 5 → 3 <= 5 → ✓ true` (green) or `✗ false` (red). |
| Stack | One box per variable, in the order they were made, with its type (C/Java). A changed value flashes, with the old value struck through. A variable leaving memory becomes a dashed "removed" ghost. Python's frame is labelled `global`, C/Java's `main()`. |
| Heap | Arrays as cells with an address (`0x1A40`). The stack variable holds the address and an arrow runs down the margin to the block. The cell being read lights amber, the cell being written green. |
| Output | A terminal; each new line slides in. |

Order for a `for` loop (C/Java): make the counter → check → body → update → check … → check is false → the counter is removed ("it lived only inside the loop"). Python: `range(1, 6)` is worked out once (one step listing its numbers), the counter takes each number in turn, and it stays in memory afterwards.

Steps at the start of each round are `pass` steps, so "show only passes" jumps one round at a time. Built-in programs: count, sum, squares (a variable made and removed every round), countdown (`while`), multiplication table, nested loops (star triangle). Limits: 200 steps, 16 array cells, about 40 lines, 12 rounds for built-in programs.

### Functions and the call stack

The stack panel becomes **Call stack** as soon as a function is called. The running function's frame sits on top, outlined in the accent colour and marked RUNNING, with full variable boxes (narrower, four to a row, so the callers stay visible). Below it, each waiting frame is a strip with its label (`fact(3)`, `add(a=2, b=3)`) and its variables, marked WAITING; when they don't all fit, the nearest callers are shown with "+ N more frames below".

A call: the arguments are worked out in the caller, a new frame slides in on top with the parameters as new boxes, and the caption says who waits. A return: the RETURN badge under the code shows `n * fact(n - 1) → 3 * 2 → 6`, the caption says where the value goes, and the next step shows the caller using it ("fact(3) gave back 6"). Arrays are passed by reference: the parameter's box holds the same address as the caller's variable, with the arrow to the one heap block. More than 12 nested calls stops with a stack-overflow step.

