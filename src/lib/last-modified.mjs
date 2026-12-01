// @ts-check
/**
 * Fecha de la última modificación del contenido del sitio, en ISO 8601 (UTC).
 *
 * La usan `<lastmod>` del sitemap (astro.config.mjs) y `dateModified` de los
 * datos estructurados. Google solo hace caso a `<lastmod>` si es exacta de forma
 * constante, así que sale de git y no de la hora del build:
 * https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap#additional-notes-about-xml-sitemaps
 *
 * - Es la fecha del último commit de la rama (`--first-parent`, así cuenta cuándo
 *   llegó un merge) que tocó `CONTENT_PATHSPECS`.
 * - Si git no existe, la carpeta no es un repositorio, no hay commits, la salida
 *   no es una fecha o la fecha está en el futuro, usa la hora del build y lo
 *   avisa en la consola.
 * - Vercel clona con `--depth=10`. Si el último cambio de contenido es más viejo,
 *   git devuelve el commit más antiguo del clon: una fecha posterior a la real
 *   pero estable entre builds del mismo commit. También lo avisa.
 *
 * Se calcula una sola vez por proceso. La caché vive en `globalThis` porque
 * astro.config.mjs y las páginas cargan este archivo como módulos distintos;
 * así el sitemap y el JSON-LD tienen siempre la misma fecha.
 *
 * Solo para código que corre en Node (config y frontmatter de Astro), nunca en
 * scripts del navegador.
 */
import { spawnSync } from 'node:child_process';

/**
 * Rutas (pathspecs de git, relativas a la raíz del proyecto) que cambian lo que
 * Google indexa: textos, páginas, componentes, datos estructurados, imágenes,
 * OG y CV. Se excluyen el código de la escena 3D, el CSS, las fuentes y este
 * archivo, que no cambian el contenido.
 * @type {readonly string[]}
 */
export const CONTENT_PATHSPECS = Object.freeze([
  'src',
  'public',
  ':(exclude)src/scripts',
  ':(exclude)src/styles',
  ':(exclude)src/assets',
  ':(exclude)src/lib/last-modified.mjs',
]);

const CACHE_KEY = Symbol.for('danieljunco.lastModified');

/**
 * @param {string} message
 */
function warn(message) {
  console.warn(`[last-modified] ${message}`);
}

/**
 * Ejecuta git sin shell y sin lanzar excepciones.
 * @param {string[]} args
 * @returns {{ ok: true, out: string } | { ok: false, reason: string }}
 */
function git(args) {
  const result = spawnSync('git', args, {
    cwd: process.cwd(),
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    timeout: 10_000,
    windowsHide: true,
  });
  if (result.error) return { ok: false, reason: result.error.message };
  if (result.status !== 0) {
    const detail = (result.stderr ?? '').trim().split('\n')[0];
    return { ok: false, reason: detail || `git terminó con código ${result.status}` };
  }
  return { ok: true, out: (result.stdout ?? '').trim() };
}

/**
 * @returns {string}
 */
function compute() {
  const now = new Date();
  const fallback = (/** @type {string} */ reason) => {
    warn(`${reason}. Se usa la fecha del build: ${now.toISOString()}`);
    return now.toISOString();
  };

  // %cI: fecha del committer en ISO 8601 estricto; %P: padres (vacío en la raíz
  // o en el borde de un clon superficial).
  const log = git(['log', '-1', '--first-parent', '--format=%cI%x09%P', '--', ...CONTENT_PATHSPECS]);
  if (!log.ok) return fallback(`no se pudo leer la fecha con git (${log.reason})`);
  if (!log.out) return fallback('git no encontró commits que toquen el contenido');

  const [iso = '', parents = ''] = log.out.split('\t');
  const date = new Date(iso);
  if (!/^\d{4}-\d{2}-\d{2}T/.test(iso) || Number.isNaN(date.getTime())) {
    return fallback(`git devolvió una fecha no válida («${iso}»)`);
  }
  if (date.getTime() > now.getTime()) {
    return fallback(`la fecha del commit (${iso}) está en el futuro`);
  }
  if (!parents.trim()) {
    const shallow = git(['rev-parse', '--is-shallow-repository']);
    if (shallow.ok && shallow.out === 'true') {
      warn(
        `clon superficial: el último cambio de contenido es anterior a la historia disponible; ` +
          `se usa ${date.toISOString()}, posterior a la fecha real. ` +
          'Para la fecha exacta hace falta la historia completa ' +
          '(en Vercel, la variable VERCEL_DEEP_CLONE=true, que no está en su documentación oficial).',
      );
    }
  }
  return date.toISOString();
}

/**
 * Fecha ISO 8601 en UTC (p. ej. `2026-11-24T16:49:55.000Z`) del último cambio de
 * contenido según git, o la fecha del build si git no la da. Memorizada por proceso.
 * @returns {string}
 */
export function lastModified() {
  const cache = /** @type {Record<symbol, string | undefined>} */ (/** @type {unknown} */ (globalThis));
  return (cache[CACHE_KEY] ??= compute());
}
