# Sources

- Harmonic constants (amplitude and Greenwich phase lag of every constituent) for the ten harbours in `harbours.js`, and the hourly predictions and high and low waters in `noaa.json` used by `test.mjs`: NOAA Center for Operational Oceanographic Products and Services, https://tidesandcurrents.noaa.gov (metadata and data APIs). US government work, public domain. Heights are from mean sea level.
- Astronomical arguments, node factors f and corrections u: P. Schureman, *Manual of Harmonic Analysis and Prediction of Tides*, US Coast and Geodetic Survey Special Publication 98, 1958. Mean longitudes of the Moon, Sun, lunar perigee and node: J. Meeus, *Astronomical Algorithms*, 2nd ed., 1998, chapters 22, 25 and 47.
- Known gap: M1's u here follows Schureman's formula; NOAA's predictions use a different setting for M1, and the difference (up to 6 cm at Seattle, under 3 cm elsewhere) is most of what separates this machine from NOAA. Fitting M1's phase by hand brings every harbour within 1 mm, which is how the gap was found, but the fitted numbers are not used.
- Not for navigation.
