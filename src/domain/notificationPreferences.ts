export const defaultPreferences = { meals: true, water: true, appointments: true, consultations: true, mealPhotos: true, planReviews: true };
export type NotificationPreferences = typeof defaultPreferences;

export const preferenceLabels: Record<keyof NotificationPreferences, string> = {
  meals: 'Comidas', water: 'Agua', appointments: 'Próximas consultas', consultations: 'Cambios de consultas',
  mealPhotos: 'Fotografías de comidas', planReviews: 'Cambios en el plan',
};
