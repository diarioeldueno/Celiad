export type ContactFormValues = {
  name: string;
  email: string;
  subject: string;
  message: string;
};

export type ContactFormState = {
  ok?: boolean;
  error?: string;
  values?: ContactFormValues;
  attempt?: number;
};
