export type NewsArticle = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  image: string;
  publishedAt: string;
  body: string;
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
  excerpt: string;
  category: string;
  image: string;
  publishedAt: string;
  body: string;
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
  excerpt: string;
  category: string;
  image: string;
  publishedAt: string;
  author: string;
  body: string;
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
