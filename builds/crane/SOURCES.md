# Sources

- The crane: the traditional Japanese figure. Its flat stages are worked out here from the square with angles of 22.5 degrees (and half of that for the narrowed legs); nothing is traced.
- The rule of angles, for one crossing: https://en.wikipedia.org/wiki/Kawasaki's_theorem. It names Toshikazu Kawasaki, Stuart Robertson and Jacques Justin, who found independently in the late 1970s and early 1980s that the condition is necessary, and says that the converse may have been stated first by Thomas Hull in 1994. The case of four creases was known earlier, to S. Murata, Kodi Husimi and David Huffman.
- A thousand cranes on strings, for a wish: https://en.wikipedia.org/wiki/One_thousand_origami_cranes. There the usual form is 25 strings with 40 cranes each.
- The papers are drawn after common Japanese patterns: waves (seigaiha), hemp leaf (asanoha), seven treasures (shippo), arrow feathers (yagasuri), tortoise shell (kikko), checks (ichimatsu), rising steam (tatewaku).

## What is exact

- Moves 1 to 5 and 9 only turn stiff parts on creases. No edge of the paper changes its length (test.mjs measures it).
- In moves 6, 7, 8 and 10 real paper has to bend for a moment, because a closed leg cannot be turned with stiff parts. bend.mjs looks for the bent shape in which the paper stretches least. What is left is 0.06 to 0.24 percent on average, and 11 percent at the worst single edge, at the root of the neck and of the wings.
- At each of the crossings of the flat crane the alternate angles make 180 degrees.
- The round paper is worked out as four stiff parts. With both sums at 180 degrees it closes; one degree beside it, a crease stays more than twelve degrees open.

## What is simplified

- Layers are drawn a little further apart than real paper would be, so that they can be told apart.
- With stiff parts, one crossing with four creases can be closed when the sums are 180 degrees. For larger crease patterns the rule at every crossing is needed but not enough.
- The strings hold 20 cranes, so that they fit into the room.
