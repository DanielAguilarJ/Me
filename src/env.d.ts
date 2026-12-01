// Tipos de las variables de entorno propias del sitio.
// https://docs.astro.build/en/guides/environment-variables/#intellisense-for-typescript

interface ImportMetaEnv {
  /** Código de la etiqueta HTML de Google Search Console (solo el valor de `content`). Opcional. */
  readonly PUBLIC_GOOGLE_SITE_VERIFICATION?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
