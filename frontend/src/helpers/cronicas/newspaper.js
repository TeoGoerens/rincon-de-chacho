/* Diagramación del diario de Solicitadas: reparte los avisos en páginas y
   decide cuántas de las 12 columnas de la hoja ocupa cada uno. */

const LONG_TEXT = 220;
const LONG_TITLE = 55;

/* En el celular van de a uno por fila: menos por página, para no hacerla eterna */
export const pageSize = () =>
  window.matchMedia("(max-width: 768px)").matches ? 5 : 7;

/* Lo que pide cada aviso: 3 con foto, 2 con mucho para leer, 1 el resto.
   secretCount: el recuadro que avisa cuántas secretas hay. */
const weightOf = ({ secretCount, images, text, title }) => {
  if (secretCount) return 1;
  if (images.length > 0) return 3;
  return text.length > LONG_TEXT || title.length > LONG_TITLE ? 2 : 1;
};

/* Anchos de una fila. Siempre suman 12, así no quedan huecos. */
const widthsOf = (row) => {
  if (row.length === 1) return [12];
  if (row.length === 3) return [4, 4, 4];
  const [first, second] = row.map(weightOf);
  if (first === second) return first === 1 ? [7, 5] : [6, 6];
  const wide = Math.abs(first - second) === 2 ? 8 : 7;
  return first > second ? [wide, 12 - wide] : [12 - wide, wide];
};

/* Cuántos avisos entran en la próxima fila */
const rowLength = (rest) => {
  const allSmall = rest.slice(0, 3).every((ad) => weightOf(ad) === 1);
  // Los últimos tres: el más grande abre solo y los otros dos van juntos
  if (rest.length === 3) return allSmall ? 3 : 1;
  // Con cuatro van dos y dos: tres dejarían uno suelto
  if (allSmall && rest.length > 4) return 3;
  return Math.min(rest.length, 2);
};

const biggestFirst = (ads) => {
  const max = Math.max(...ads.map(weightOf));
  const index = ads.findIndex((ad) => weightOf(ad) === max);
  return [ads[index], ...ads.slice(0, index), ...ads.slice(index + 1)];
};

/* Marcos de los avisos sin foto: van rotando para que la hoja no sea pareja */
const FRAMES = ["frame", "rule", "double"];

/* Devuelve [{ ad, width, frame }]. Una foto, si hay, abre la página. */
export const layoutPage = (ads, pageNumber = 1) => {
  if (ads.length === 0) return [];
  let rest = biggestFirst(ads);
  const placed = [];

  for (let rowIndex = 0; rest.length > 0; rowIndex++) {
    if (rest.length === 3) rest = biggestFirst(rest);
    const row = rest.slice(0, rowLength(rest));
    rest = rest.slice(row.length);
    // Espeja una fila de cada dos, y al revés en la página siguiente
    if ((pageNumber + rowIndex) % 2 === 0) row.reverse();
    const widths = widthsOf(row);
    row.forEach((ad, index) =>
      placed.push({
        ad,
        width: widths[index],
        frame: FRAMES[(placed.length + pageNumber) % FRAMES.length],
      }),
    );
  }
  return placed;
};

/* Reparte en páginas. El recuadro de las secretas va siempre en la primera. */
export const splitPages = (solicitadas, size, secretCount = 0) => {
  const pages = [];
  for (let i = 0; i < solicitadas.length; i += size) {
    pages.push(solicitadas.slice(i, i + size));
  }
  if (secretCount > 0) {
    const [first = [], ...others] = pages;
    const secret = { _id: "secret", secretCount };
    return [[...first.slice(0, 3), secret, ...first.slice(3)], ...others];
  }
  return pages;
};
