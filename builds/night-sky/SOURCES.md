# Where the night sky comes from

**Stars** (`stars.js`): HYG database v4.1 by David Nash, https://github.com/astronexus/HYG-Database, licence CC BY-SA 4.0. Cut at magnitude 8, rounded and packed. The packed file is shared under the same licence.

**Constellation lines and label places** (`figures.js`): d3-celestial by Olaf Frohn, https://github.com/ofrohn/d3-celestial, BSD 3-clause (text below). The sentences about each constellation were written for this page.

**Milky Way** (`milkyway.js`): brightness outlines from Jose R. Vieira's Milky Way Outline Catalog as carried by d3-celestial, with mottling from the density of HYG stars. Shared under CC BY-SA 4.0.

**Planets and Moon** (`series.js`): VSOP87B (Bretagnon and Francou, 1988) and ELP/MPP02 (Chapront and Francou, 2002), shortened. The number tables were read from the npm package astronomia 4.3.1 (MIT, text below). The arithmetic in `astro.js` was written for this page, after the methods in Jean Meeus, *Astronomical Algorithms*, second edition, and the IAU 2006 precession.

**Brightness of the planets**: Mallama and Hilton, 2018. **How faint a star the eye can see**: Schaefer, 1990. **Light of the sky**: single and gathered scattering in clear air, after Hillaire, 2020; the glow of a dark night from the ESO sky brightness work. **Meteor showers**: dates and hourly numbers from the International Meteor Organization's calendar.

**Lettering**: Ysabeau Office by Christian Thalmann, SIL Open Font License, from Google Fonts.

**Made up**: the hill, trees, town lights, the smallest craters of the Moon, the shape of the Sun's corona.

**Used only for checking** (`test-reference.json`): positions, risings and settings worked out with Skyfield 1.x from NASA JPL's DE421, and lunar theory values from ERFA. Eclipse, equinox and conjunction figures in `test.mjs` are published ones (NASA eclipse pages, US Naval Observatory, Meeus's worked examples).

## d3-celestial licence

Copyright (c) 2015, Olaf Frohn
All rights reserved.

Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.

3. Neither the name of the copyright holder nor the names of its contributors may be used to endorse or promote products derived from this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.

## astronomia licence

The MIT License (MIT)

Copyright (c) 2013 Sonia Keys
Copyright (c) 2016 Commenthol

Permission is hereby granted, free of charge, to any person obtaining a copy of
this software and associated documentation files (the "Software"), to deal in
the Software without restriction, including without limitation the rights to
use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of
the Software, and to permit persons to whom the Software is furnished to do so,
subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS
FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER
IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN
CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
