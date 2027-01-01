/*
 * =============================================================================
 * apps/chfeur/js/columns.js — lines up the columns of the second and third card
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   The Conversion card and the Conversions card are two separate lists, so each
 *   would make its columns as wide as its OWN texts. This file measures both and
 *   gives them the same widths: names over dates, euros over amounts, fees over
 *   fees (docs/chfeur.md §3.3).
 *   The widths are passed to chfeur.css as --ce-col-1 … --ce-col-4; the free space
 *   between the columns is split evenly there.
 *
 * WHO USES IT
 *   apps/chfeur/js/convert.js and conversions.js, each time they draw their lines.
 * =============================================================================
 */

// The first column is at most this wide, in pixels: a longer name goes on a new line.
const MAX_FIRST = 80;

/*
 * alignColumns() — measures the columns of the lists on the screen and gives each
 * column the widest of the two. With only one list, it keeps its own widths.
 */
export function alignColumns() {
  const style = document.documentElement.style;
  const columns = [1, 2, 3, 4];
  for (const n of columns) style.removeProperty(`--ce-col-${n}`);

  // Without the widths above, the browser makes each column as wide as its texts.
  // It answers with every width in pixels, also of the empty columns between them:
  // "46px 30px 75px 30px 0px 30px 45px". A hidden list gives no pixels: left out.
  const lists = [...document.querySelectorAll('.ce-columns')]
    .filter((list) => list.getClientRects().length > 0)
    .map((list) => getComputedStyle(list).gridTemplateColumns.split(' ').map(parseFloat));
  for (const n of columns) {
    const widest = Math.ceil(Math.max(0, ...lists.map((widths) => widths[(n - 1) * 2] || 0)));
    if (lists.length > 0) style.setProperty(`--ce-col-${n}`, `${n === 1 ? Math.min(widest, MAX_FIRST) : widest}px`);
  }
}

// The fonts (texts, ⓘ) may arrive after the first drawing, and then the widths change.
document.fonts.addEventListener('loadingdone', alignColumns);
window.addEventListener('resize', alignColumns);
