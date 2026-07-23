/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Which universe data file to load from public/universes/. Defaults to "nikke". */
  readonly VITE_UNIVERSE?: string
}