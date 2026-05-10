/** Accès DOM centralisé — un seul endroit si tu changes la façon de cibler les éléments. */
export const $ = id => document.getElementById(id);

/** Crée un élément avec classe optionnelle (badges panneau, etc.). */
export function mk(tag, cls) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  return e;
}
