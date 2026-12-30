export interface ContactSourceOption {
  value: string;
  label: string;
}

export const CONTACT_SOURCE_OPTIONS: ContactSourceOption[] = [
  { value: 'product', label: 'Товар' },
  { value: 'company_site', label: 'Сайт компании' },
  { value: 'checko', label: 'Checko' },
  { value: 'catalog', label: 'Каталог' },
];

export const contactSourceLabel = (sourceType: string): string => {
  return CONTACT_SOURCE_OPTIONS.find((option) => option.value === sourceType)?.label ?? sourceType;
};

export const contactSourceColor = (sourceType: string): string => {
  switch (sourceType) {
    case 'product':
      return 'blue';
    case 'company_site':
      return 'green';
    case 'checko':
      return 'purple';
    case 'catalog':
      return 'orange';
    default:
      return 'default';
  }
};
