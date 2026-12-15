// Découpe une image carrée en cols × cols blocs, couleur moyenne de chaque bloc.
(function (root) {
  function grid(data, size, cols) {
    const out = [];
    for (let by = 0; by < cols; by++) {
      const y0 = Math.floor((by * size) / cols);
      const y1 = Math.floor(((by + 1) * size) / cols);
      for (let bx = 0; bx < cols; bx++) {
        const x0 = Math.floor((bx * size) / cols);
        const x1 = Math.floor(((bx + 1) * size) / cols);
        let r = 0, g = 0, b = 0, n = 0;
        for (let y = y0; y < y1; y++) {
          for (let x = x0; x < x1; x++) {
            const i = (y * size + x) * 4;
            r += data[i]; g += data[i + 1]; b += data[i + 2]; n++;
          }
        }
        out.push([Math.round(r / n), Math.round(g / n), Math.round(b / n)]);
      }
    }
    return out;
  }

  const api = { grid };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.Muse = root.Muse || {}).pixelate = api;
})(this);
