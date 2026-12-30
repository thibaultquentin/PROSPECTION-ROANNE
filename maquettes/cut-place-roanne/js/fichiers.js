// Les images, les films et les données que les scripts vont chercher.
// La version en un seul fichier (fabrication/rassembler.py) les porte en elle, dans FICHIERS ; ailleurs, ils sont dans img/.
const IMG = new URL("../img/", import.meta.url).href, ici = window.FICHIERS || {}, vus = {};
export const adresse = n => ici[n] ? vus[n] || (vus[n] = URL.createObjectURL(ici[n])) : IMG + n;
export const lis = async n => { if (ici[n]) return ici[n]; const r = await fetch(IMG + n); if (!r.ok) throw new Error(n); return r.blob(); };
