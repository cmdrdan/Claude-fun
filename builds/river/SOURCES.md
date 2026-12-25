# Where the words come from

**The water** in `river.js` follows the shallow water equations in their local inertia form, with the push the water carries along (after Bates, Horritt and Fewtrell 2010) and Manning's law for a rough bed. **The sand** moves as bed load: the excess of the water's pull over a limit, to the power of 1.5 (the shape of the Meyer-Peter and Müller law). In a bend the flow at the bed turns towards the inside (after Engelund). Sand that lies too steep slides. The factors are chosen for a tray of 2.4 by 1.5 metres and tuned by eye; they are not measured.

**Quicker than real:** the factor `speed` in every tray says how much. With `speed` 1 the sand moves about 60 times faster than the law gives, with 3 about 180 times.

**The Niagara Falls** have moved about 11 kilometres since the end of the last ice age, about 12,000 years: [International Joint Commission](https://www.ijc.org/en/niagara-falls-moving), [New York State Museum](https://nysm.nysed.gov/node/23585). A firm layer over softer ones: [SERC, Carleton College](https://serc.carleton.edu/vignettes/collection/25474.html).

**Ditches for fields:** the oldest known canals, at Choga Mami in Iraq, are dated between 6000 and 5500 BC ([Wikipedia](https://en.wikipedia.org/wiki/Choga_Mami), [Guinness World Records](https://guinnessworldrecords.com/world-records/first-irrigation-canals)), an old channel at Tepe Pardis in Iran to the sixth millennium BC ([Gillmore and others 2009](https://dro.dur.ac.uk/5979)). The page says "more than seven thousand years".

**Water courts:** the one in Valencia meets every Thursday at noon: [Visit Valencia](https://www.visitvalencia.com/en/what-to-do-valencia/valencian-culture/monuments-in-valencia/water-court), [FAO](https://www.fao.org/world-food-day/food-heroes/detail/the-water-court-of-the-plain-of-valencia/en).

What the page says about bends, deltas, waterfalls and dams is what its own rivers do; `test.mjs` checks each of them.
