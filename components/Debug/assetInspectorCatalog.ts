export type Category = 'hero' | 'enemy' | 'obstacle' | 'pickup';
export type AssetId = 'hero' | 'virus' | 'phage' | 'worm' | 'spore' | 'side-barrier' | 'coin' | 'dna' | 'magnet' | 'nitro';

export interface AssetDefinition {
  id: AssetId;
  category: Category;
  name: string;
  subtitle: string;
  dimensions: readonly [number, number, number];
  pivotHeight: number;
  animation: string;
}

export const ASSET_CATALOG: readonly AssetDefinition[] = [
  { id: 'hero', category: 'hero', name: 'Герой', subtitle: 'ToonSperm · хвіст · nitro', dimensions: [2.8, 2.2, 1.4], pivotHeight: 1.1, animation: 'Хвиля хвоста та плавання' },
  { id: 'virus', category: 'enemy', name: 'Червоний вірус', subtitle: 'Стрибкова загроза', dimensions: [1.8, 1.8, 1.8], pivotHeight: 0.9, animation: 'Дихання та пульсація' },
  { id: 'phage', category: 'obstacle', name: 'Бактеріофаг-арка', subtitle: 'Дві опори · прохід', dimensions: [2.8, 2.7, 1.1], pivotHeight: 1.35, animation: 'Рух опор' },
  { id: 'worm', category: 'enemy', name: 'Черв’як', subtitle: 'Рухома біологічна перешкода', dimensions: [2.8, 1.2, 1.2], pivotHeight: 0.6, animation: 'Хвиля корпусу' },
  { id: 'spore', category: 'enemy', name: 'Спора', subtitle: 'Компактний патоген', dimensions: [1.6, 1.6, 1.6], pivotHeight: 0.8, animation: 'М’яка пульсація' },
  { id: 'side-barrier', category: 'obstacle', name: 'Боковий бар’єр', subtitle: 'Габаритна перешкода', dimensions: [3.2, 1.8, 0.6], pivotHeight: 0.9, animation: 'Статичний огляд' },
  { id: 'coin', category: 'pickup', name: 'Монета', subtitle: 'Збірний бонус', dimensions: [1.2, 1.2, 0.28], pivotHeight: 0.6, animation: 'Обертання' },
  { id: 'dna', category: 'pickup', name: 'DNA HELIX', subtitle: 'Генетичний бонус', dimensions: [1.5, 2.0, 0.5], pivotHeight: 1, animation: 'Подвійна спіраль' },
  { id: 'magnet', category: 'pickup', name: 'Магніт', subtitle: 'Бонус притягання', dimensions: [1.5, 1.7, 0.5], pivotHeight: 0.85, animation: 'Пульсація поля' },
  { id: 'nitro', category: 'pickup', name: 'Сфера нітро', subtitle: 'Прискорення', dimensions: [1.4, 1.4, 1.4], pivotHeight: 0.7, animation: 'Енергетичний пульс' },
] as const;

export const CATEGORY_LABELS: Record<Category, string> = {
  hero: 'Герой',
  enemy: 'Вороги',
  obstacle: 'Перешкоди',
  pickup: 'Бонуси',
};
export const CATEGORIES: Category[] = ['hero', 'enemy', 'obstacle', 'pickup'];

export const clampInspectorPhase = (value: number): number =>
  Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 0;
