/**
 * Datos estructurados (JSON-LD) de las páginas.
 *
 * Arma un `@graph` con nodos enlazados por `@id`, iguales en español e inglés:
 *   - WebSite  `<site>/#website`: nombre del sitio en Google.
 *     https://developers.google.com/search/docs/appearance/site-names
 *   - ProfilePage `<canonical>#profilepage`: la página trata de una sola persona.
 *     https://developers.google.com/search/docs/appearance/structured-data/profile-page
 *   - Person `<site>/#person`: la misma entidad en las dos páginas.
 *   - ImageObject `<canonical>#primaryimage`: la imagen para compartir de la página.
 *
 * Todos los textos salen de `content[lang]`. Solo se publican hechos que ya aparecen en el sitio
 * o en el CV; el correo y el teléfono se quedan fuera a propósito.
 */
import { content, profile, type Lang } from '../data/content';

export interface StructuredDataInput {
  lang: Lang;
  site: URL; // Astro.site
  canonical: string; // URL absoluta de la página actual
  esUrl: string;
  enUrl: string;
  ogImage: string; // URL absoluta
  /** Fecha ISO 8601 del último cambio del contenido. Si no llega, se omite `dateModified`. */
  dateModified?: string;
  /** Página que no se indexa (la 404): solo describe el sitio, sin ProfilePage ni Person. */
  noindex?: boolean;
}

/** Nombre y apellidos por separado; coinciden con `profile:first_name` y `profile:last_name` de Base.astro. */
const givenName = 'Kevin Daniel';
const familyName = 'Aguilar Junco';
/** Perfil de GitHub: los repositorios que enlaza la sección de apps viven ahí. */
const github = 'https://github.com/DanielAguilarJ';

export function buildStructuredData(input: StructuredDataInput): Record<string, unknown> {
  const { lang, site, canonical, esUrl, enUrl, ogImage, dateModified, noindex = false } = input;
  const t = content[lang];
  const home = new URL('/', site).href;
  const id = {
    website: `${home}#website`,
    person: `${home}#person`,
    page: `${canonical}#profilepage`,
    image: `${canonical}#primaryimage`,
  };

  if (dateModified !== undefined && (!/^\d{4}-\d{2}-\d{2}/.test(dateModified) || Number.isNaN(Date.parse(dateModified)))) {
    throw new Error(`buildStructuredData: dateModified no es una fecha ISO 8601 válida: «${dateModified}»`);
  }

  const website = {
    '@type': 'WebSite',
    '@id': id.website,
    url: home,
    name: profile.shortName,
    // En orden de preferencia; el dominio en minúsculas es el último respaldo que sugiere Google.
    alternateName: [profile.fullName, site.hostname.replace(/^www\./, '')],
    inLanguage: [content.es.meta.htmlLang, content.en.meta.htmlLang],
  };

  // La 404 no es un perfil ni muestra los datos de la persona: marcarla como ProfilePage no
  // representaría su contenido. Se deja solo el nodo del sitio, sin referencias sueltas.
  if (noindex) {
    return { '@context': 'https://schema.org', '@graph': [website] };
  }

  const otherLang: Lang = lang === 'es' ? 'en' : 'es';
  const otherUrl = lang === 'es' ? enUrl : esUrl;
  // La versión en el otro idioma. Se declara como WebPage (ProfilePage es un subtipo) para que
  // Google no la tome por un segundo perfil sin mainEntity.
  const translation = {
    '@type': 'WebPage',
    '@id': `${otherUrl}#profilepage`,
    url: otherUrl,
    inLanguage: content[otherLang].meta.htmlLang,
  };

  const profilePage = {
    '@type': 'ProfilePage',
    '@id': id.page,
    url: canonical,
    name: t.meta.title,
    description: t.meta.description,
    inLanguage: t.meta.htmlLang,
    isPartOf: { '@id': id.website },
    mainEntity: { '@id': id.person },
    primaryImageOfPage: { '@id': id.image },
    image: { '@id': id.image },
    ...(dateModified ? { dateModified } : {}),
    // El español es el original (x-default); el inglés es su traducción.
    ...(lang === 'es' ? { workTranslation: translation } : { translationOfWork: translation }),
  };

  const image = {
    '@type': 'ImageObject',
    '@id': id.image,
    url: ogImage,
    contentUrl: ogImage,
    caption: t.meta.ogAlt,
    inLanguage: t.meta.htmlLang,
  };

  const person = {
    '@type': 'Person',
    '@id': id.person,
    name: profile.fullName,
    givenName,
    familyName,
    honorificPrefix: t.hero.prefix,
    alternateName: profile.shortName,
    url: home,
    // Sin `image`: la imagen para compartir no es una foto de la persona y Google pide no usar
    // imágenes genéricas como foto de perfil. Si hay una foto real, va aquí.
    jobTitle: t.hero.role,
    description: t.meta.description,
    address: { '@type': 'PostalAddress', addressLocality: 'Aguascalientes', addressCountry: 'MX' },
    alumniOf: { '@type': 'CollegeOrUniversity', name: t.education.degree.school },
    knowsLanguage: ['es', 'en'],
    knowsAbout: t.skills.groups.flatMap((g) => g.items),
    sameAs: [profile.linkedin, github],
  };

  return {
    '@context': 'https://schema.org',
    '@graph': [{ ...website, publisher: { '@id': id.person }, about: { '@id': id.person } }, profilePage, person, image],
  };
}
