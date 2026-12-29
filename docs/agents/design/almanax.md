# Design: Almanax

`/almanax`: the bonus and the offering of today, the next days and the calendar. A reference that names a section and not its file («Components: Dialog») is in the table of `DESIGN.md`, Where each section is.

## Almanax

Decided 2026-12-28 with prototype `tmp/mockups/almanax/`, published at https://ta-prototipos.netlify.app/almanax/. `src/components/almanax/`, classes `ax`; data and rules in `src/lib/almanax/`.

- **The day**: the Almanax day starts at midnight in Paris, never at the visitor's midnight. The page is stored (ISR) and its data expires at the next midnight in Paris, or in an hour if that comes first (`loadAlmanax`), so a new day's first visitor can still get yesterday's copy. It is painted with the day it was made for and the visitor's clock corrects it (`useToday`), also at midnight with the page open. A clock that is not on one of the page's days changes nothing.
- **Today**: the title, the date in `--color-accent`, the bonus name in `--font-display` as the largest text, what it gives, the offering card, where to take it (Ontoral Zo, `[-4,-24]`, a chip that copies `/travel`) and the clock: a thin bar with how much of the day is gone, the hour it changes in the visitor's time and tomorrow's bonus. Behind it, the Almanax sanctuary under a veil of `--color-bg` from the left, and Ontoral Zo at the right. On phones the map stays in the top 22rem and he stands beside the title. The kamas are the game's for level 200, so they say «Hasta».
- **Next days**: seven cards after today, in a row; under 1024px the row slides, edge to edge. A card opens its day.
- **Calendar**: the current month starts in this week and goes on for five, so no past week shows; the others are whole months, asked for one at a time (`GET /api/almanax/<YYYY-MM>`, public and kept by the CDN). Today has an `--color-accent-2` border. On phones a cell shows only its number and icon. A month that does not arrive says so and offers «Probar de nuevo».
- **A day**: the site's Dialog with the offering, the bonus under the game icon of its kind (`bonus-icons.ts`) and the previous and next day, which slide in from their side. Its address is `/almanax#2027-01-08`: open it and the day opens.
- **Without data** (a new database, before the first refresh): the date and «El Almanax de hoy no está disponible ahora mismo.», with no empty days or calendar.
- **Motion**: the sanctuary settles, Ontoral Zo comes in from the right and the offering drops into its slot, once; the days rise one after another; months and days slide. Nothing moves with reduced motion.
