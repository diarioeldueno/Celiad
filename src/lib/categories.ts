export const CATEGORIES = [
  {
    name: "Política",
    slug: "politica",
    description:
      "Poder, instituciones y las decisiones que marcan la agenda pública.",
  },
  {
    name: "Economía",
    slug: "economia",
    description:
      "Mercados, trabajo y las claves para entender la economía argentina.",
  },
  {
    name: "Internacional",
    slug: "internacional",
    description:
      "El mundo, la región y las historias que conectan con la Argentina.",
  },
  {
    name: "Deportes",
    slug: "deportes",
    description:
      "Historias, resultados y protagonistas dentro y fuera de la cancha.",
  },
  {
    name: "Sociedad",
    slug: "sociedad",
    description:
      "La vida cotidiana, la ciudad y los temas que nos atraviesan.",
  },
  {
    name: "Cultura",
    slug: "cultura",
    description:
      "Libros, cine, música y las ideas que mueven la escena cultural.",
  },
  {
    name: "Educación",
    slug: "educacion",
    description:
      "Escuelas, universidades y los debates que transforman el aula.",
  },
  {
    name: "Salud",
    slug: "salud",
    description:
      "Bienestar, investigación médica y las políticas que cuidan a la comunidad.",
  },
  {
    name: "Tecnología",
    slug: "tecnologia",
    description:
      "Innovación, inteligencia artificial y cómo cambia la forma en que vivimos.",
  },
  {
    name: "Ciencia",
    slug: "ciencia",
    description:
      "Descubrimientos, investigación y el conocimiento que cambia el futuro.",
  },
  {
    name: "Informes especiales",
    slug: "informes-especiales",
    description:
      "Efemérides, archivo y miradas en profundidad sobre las noticias que marcaron una época.",
  },
] as const;

export type Category = (typeof CATEGORIES)[number];

export function getCategoryBySlug(slug: string) {
  return CATEGORIES.find((category) => category.slug === slug);
}

export function getCategoryByName(name: string) {
  return CATEGORIES.find((category) => category.name === name);
}

export function isCategoryName(name: string): name is Category["name"] {
  return CATEGORIES.some((category) => category.name === name);
}

export function getCategoryHref(name: string) {
  const category = getCategoryByName(name);
  return category ? `/seccion/${category.slug}` : "/noticias";
}

export const CATEGORY_NAMES = CATEGORIES.map((category) => category.name);

/**
 * Guía breve para los prompts de IA. La sección la decide el contenido, no la
 * fuente ni la góndola del feed.
 */
export const CATEGORY_GUIDE = CATEGORIES.map(
  (category) => `${category.name}: ${category.description}`,
).join("\n");

