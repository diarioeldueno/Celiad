export type NewsSource = {
  title: string;
  url: string;
};

export type NewsArticle = {
  id: string;
  slug: string;
  title: string;
  volanta: string;
  excerpt: string;
  category: string;
  image: string;
  publishedAt: string;
  body: string;
  sources: NewsSource[];
  author: string;
  featured: boolean;
  sectionFeatured: boolean;
  breaking: boolean;
  opinion: boolean;
  showOnHome: boolean;
  showInSection: boolean;
  createdAt: string;
  updatedAt: string;
};

export type PublicationScope = "both" | "home" | "section" | "hidden";

export type NewsInput = {
  title: string;
  volanta?: string;
  excerpt: string;
  category: string;
  image: string;
  publishedAt: string;
  body: string;
  sources?: NewsSource[];
  author: string;
  featured: boolean;
  sectionFeatured: boolean;
  breaking: boolean;
  opinion: boolean;
  showOnHome?: boolean;
  showInSection?: boolean;
};

export type NewsFormValues = {
  title: string;
  volanta: string;
  excerpt: string;
  category: string;
  image: string;
  publishedAt: string;
  author: string;
  body: string;
  sources: string;
  featured: boolean;
  sectionFeatured: boolean;
  breaking: boolean;
  opinion: boolean;
  publication: PublicationScope;
};

export type NewsFormState = {
  error?: string;
  values?: NewsFormValues;
  attempt?: number;
};
