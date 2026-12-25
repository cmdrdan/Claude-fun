# Where the words come from

**The water** in `river.js` follows the shallow water equations in their local inertia form, with the push the water carries along (after Bates, Horritt and Fewtrell 2010) and Manning's law for a rough bed. **The sand** moves as bed load: the excess of the water's pull over a limit, to the power of 1.5 (the shape of the Meyer-Peter and Müller law). In a bend the flow at the bed turns towards the inside (after Engelund). Sand that lies too steep slides, and comes to rest at 31 to 32 degrees on every side. The factors are chosen for a tray of 2.4 by 1.5 metres and tuned by eye; they are not measured.

**How good it is:** an even flow down an even slope is as deep as Manning's law says, to within 0.2 percent (slopes of 1 to 6 percent, water of 0.8 to 6 millimetres). A basin fills to the litre. When a dam breaks over a dry bed, the depths are 3 to 10 percent off a finer calculation, and the very front of the flood comes about a quarter to a third too slowly.

**Quicker than real:** the factor `speed` in every tray says how much. The law of Meyer-Peter and Müller, with its factor of 8 and sand of 2650 kilograms per cubic metre, counts solid sand. The heights in the tray are loose sand, with four tenths of air or water between the grains. So with `speed` 1 the sand moves about 36 times faster than the law gives, with 3 about 110 times.

**The Niagara Falls** have moved about 11 kilometres since the end of the last ice age, about 12,000 years: [International Joint Commission](https://www.ijc.org/en/niagara-falls-moving), [New York State Museum](https://nysm.nysed.gov/node/23585). A firm layer over softer ones: [SERC, Carleton College](https://serc.carleton.edu/vignettes/collection/25474.html).

**Bends and firm banks:** the banks in this tray are a little firmer than loose sand. So the bends grow for almost two and a half minutes before the river breaks through them. In loose sand it breaks through after less than two. Experiments say something like it: a small river in the laboratory kept its bends once sprouting plants held its banks ([Braudrick and others 2009](https://pmc.ncbi.nlm.nih.gov/articles/PMC2761352)).

**The upper Rhine** was straightened between 1817 and 1876 by cutting through its bends, and became about 81 kilometres shorter between Basel and Bingen: [Deutsches Historisches Museum](https://www.dhm.de/mediathek/en/ida/plittersdorf-en), [Planet Wissen](https://www.planet-wissen.de/natur/fluesse_und_seen/der_rhein/pwiejohanngottfriedtullabegradigerdesrheins100.html).

**Ditches for fields:** the oldest known canals, at Choga Mami in Iraq, are dated between 6000 and 5500 BC ([Wikipedia](https://en.wikipedia.org/wiki/Choga_Mami), [Guinness World Records](https://guinnessworldrecords.com/world-records/first-irrigation-canals)), an old channel at Tepe Pardis in Iran to the sixth millennium BC ([Gillmore and others 2009](https://dro.dur.ac.uk/5979)). The page says "more than seven thousand years".

**Water courts:** the one in Valencia meets every Thursday at noon: [Visit Valencia](https://www.visitvalencia.com/en/what-to-do-valencia/valencian-culture/monuments-in-valencia/water-court), [FAO](https://www.fao.org/world-food-day/food-heroes/detail/the-water-court-of-the-plain-of-valencia/en).

What the page says about bends, deltas, waterfalls, heaps and dams is what its own rivers do; `test.mjs` checks each of them.
