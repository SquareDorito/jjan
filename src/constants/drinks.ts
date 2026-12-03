import { DrinkCategoryId, DrinkIconKey, DrinkItem } from '@/types/models';

export interface DrinkCategoryMeta {
  id: DrinkCategoryId;
  label: string;
}

export const DRINK_CATEGORIES: DrinkCategoryMeta[] = [
  { id: 'beer', label: 'Beer' },
  { id: 'soju_sake', label: 'Soju & Sake' },
  { id: 'cocktails', label: 'Cocktails' },
  { id: 'wine', label: 'Wine' },
  { id: 'seltzer_cider', label: 'Seltzer & Cider' },
  { id: 'spirits', label: 'Spirits & Shots' },
  { id: 'non_alcoholic', label: 'Zero Proof' },
];

const CATEGORY_VISUALS: Record<
  DrinkCategoryId,
  { icon: DrinkIconKey; liquidColor: string; label: string }
> = {
  beer: { icon: 'pint', liquidColor: '#F5B041', label: 'Beer' },
  soju_sake: { icon: 'soju', liquidColor: '#A9DFBF', label: 'Soju & Sake' },
  cocktails: { icon: 'highball', liquidColor: '#F8C471', label: 'Cocktails' },
  wine: { icon: 'wine', liquidColor: '#C0392B', label: 'Wine' },
  seltzer_cider: { icon: 'can', liquidColor: '#AED6F1', label: 'Seltzer & Cider' },
  spirits: { icon: 'rocks', liquidColor: '#AF601A', label: 'Spirits & Shots' },
  non_alcoholic: { icon: 'highball', liquidColor: '#AED6F1', label: 'Zero Proof' },
  other: { icon: 'cup', liquidColor: '#F5B041', label: 'Custom' },
};

export function getDrinkCategoryLabel(category: DrinkCategoryId | string): string {
  if (category in CATEGORY_VISUALS) {
    return CATEGORY_VISUALS[category as DrinkCategoryId].label;
  }
  return DRINK_CATEGORIES.find((c) => c.id === category)?.label ?? category;
}

function slugifyDrinkName(name: string): string {
  const normalized = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
  return normalized || 'drink';
}

export function createCustomDrink(
  rawName: string,
  category: DrinkCategoryId | 'all' = 'other'
): DrinkItem {
  const name = rawName.trim().slice(0, 40);
  const resolvedCategory: DrinkCategoryId = category === 'all' ? 'other' : category;
  const visual = CATEGORY_VISUALS[resolvedCategory] ?? CATEGORY_VISUALS.other;
  const slug = slugifyDrinkName(name);

  return {
    id: `custom:${resolvedCategory}:${slug}`,
    name,
    category: resolvedCategory,
    icon: visual.icon,
    liquidColor: visual.liquidColor,
    keywords: [],
  };
}

export const DRINKS_CATALOG: DrinkItem[] = [
  // Beer
  { id: 'lager', name: 'Lager', category: 'beer', icon: 'pint', liquidColor: '#F5B041', keywords: ['pilsner', 'draft', 'asahi', 'sapporo', 'cass', 'terra', 'heineken', 'corona', 'modelo', 'light'] },
  { id: 'ipa', name: 'IPA', category: 'beer', icon: 'pint', liquidColor: '#E67E22', keywords: ['hazy', 'craft', 'pale ale', 'hoppy'] },
  { id: 'stout', name: 'Stout', category: 'beer', icon: 'pint', liquidColor: '#3D2B1F', keywords: ['guinness', 'porter', 'dark beer'] },
  { id: 'wheat', name: 'Wheat Beer', category: 'beer', icon: 'pint', liquidColor: '#F7DC6F', keywords: ['hefeweizen', 'blue moon', 'hoegaarden', 'witbier'] },
  { id: 'sour_beer', name: 'Sour Beer', category: 'beer', icon: 'pint', liquidColor: '#EC7063', keywords: ['gose', 'fruited', 'craft'] },
  { id: 'bottle_beer', name: 'Bottled Beer', category: 'beer', icon: 'bottle', liquidColor: '#D4AC0D', keywords: ['corona', 'heineken', 'stella', 'pacific', 'tsingtao'] },
  { id: 'can_beer', name: 'Canned Beer', category: 'beer', icon: 'can', liquidColor: '#F4D03F', keywords: ['tallboy', 'pbr', 'coors', 'miller', 'bud', 'kirin'] },

  // Soju & Sake
  { id: 'soju', name: 'Soju', category: 'soju_sake', icon: 'soju', liquidColor: '#A9DFBF', keywords: ['chamisul', 'jinro', 'chumchurum', 'saero', 'korean'] },
  { id: 'flavored_soju', name: 'Flavored Soju', category: 'soju_sake', icon: 'soju', liquidColor: '#F1948A', keywords: ['peach', 'grape', 'plum', 'grapefruit', 'strawberry', 'yogurt'] },
  { id: 'somaek', name: 'Somaek', category: 'soju_sake', icon: 'pint', liquidColor: '#F9E79F', keywords: ['soju', 'beer', 'bomb', 'poktanju'] },
  { id: 'makgeolli', name: 'Makgeolli', category: 'soju_sake', icon: 'cup', liquidColor: '#F2F3F4', keywords: ['rice wine', 'korean', 'cloudy'] },
  { id: 'sake', name: 'Sake', category: 'soju_sake', icon: 'cup', liquidColor: '#D6EAF8', keywords: ['nihonshu', 'junmai', 'nigori', 'japanese', 'warm', 'cold'] },

  // Cocktails
  { id: 'highball', name: 'Highball', category: 'cocktails', icon: 'highball', liquidColor: '#F8C471', keywords: ['whisky', 'suntory', 'toki', 'soda', 'gin tonic', 'g&t'] },
  { id: 'old_fashioned', name: 'Old Fashioned', category: 'cocktails', icon: 'rocks', liquidColor: '#B9770E', keywords: ['bourbon', 'whiskey', 'rye'] },
  { id: 'negroni', name: 'Negroni', category: 'cocktails', icon: 'rocks', liquidColor: '#C0392B', keywords: ['campari', 'gin', 'vermouth', 'boulevardier'] },
  { id: 'margarita', name: 'Margarita', category: 'cocktails', icon: 'martini', liquidColor: '#D4EFDF', keywords: ['tequila', 'lime', 'spicy', 'mezcal'] },
  { id: 'espresso_martini', name: 'Espresso Martini', category: 'cocktails', icon: 'martini', liquidColor: '#4A2C2A', keywords: ['coffee', 'vodka', 'kahlua'] },
  { id: 'martini', name: 'Martini', category: 'cocktails', icon: 'martini', liquidColor: '#EBF5FB', keywords: ['dirty', 'gin', 'vodka', 'olive', 'vesper'] },
  { id: 'aperol_spritz', name: 'Spritz', category: 'cocktails', icon: 'wine', liquidColor: '#FF6B35', keywords: ['aperol', 'hugo', 'campari', 'prosecco'] },
  { id: 'mojito', name: 'Mojito', category: 'cocktails', icon: 'highball', liquidColor: '#ABEBC6', keywords: ['rum', 'mint', 'lime', 'caipirinha'] },
  { id: 'whiskey_sour', name: 'Whiskey Sour', category: 'cocktails', icon: 'rocks', liquidColor: '#F5B041', keywords: ['amaretto', 'pisco', 'egg white', 'bourbon'] },
  { id: 'moscow_mule', name: 'Moscow Mule', category: 'cocktails', icon: 'mug', liquidColor: '#E59866', keywords: ['ginger beer', 'vodka', 'copper', 'kentucky'] },

  // Wine
  { id: 'red_wine', name: 'Red Wine', category: 'wine', icon: 'wine', liquidColor: '#7B241C', keywords: ['cabernet', 'pinot noir', 'merlot', 'malbec', 'syrah'] },
  { id: 'white_wine', name: 'White Wine', category: 'wine', icon: 'wine', liquidColor: '#F9E79F', keywords: ['sauvignon blanc', 'chardonnay', 'pinot grigio', 'riesling'] },
  { id: 'rose', name: 'Rosé', category: 'wine', icon: 'wine', liquidColor: '#F5B7B1', keywords: ['pink', 'orange wine', 'natural'] },
  { id: 'champagne', name: 'Sparkling / Champagne', category: 'wine', icon: 'champagne', liquidColor: '#FCF3CF', keywords: ['prosecco', 'cava', 'bubbles', 'mimosa'] },

  // Seltzer & Cider
  { id: 'hard_seltzer', name: 'Hard Seltzer', category: 'seltzer_cider', icon: 'can', liquidColor: '#AED6F1', keywords: ['white claw', 'high noon', 'truly', 'surfside', 'sun cruiser'] },
  { id: 'cider', name: 'Hard Cider', category: 'seltzer_cider', icon: 'pint', liquidColor: '#F39C12', keywords: ['apple', 'pear', 'angry orchard', 'downeast'] },
  { id: 'chuhai', name: 'Chu-Hi / Strong Zero', category: 'seltzer_cider', icon: 'can', liquidColor: '#FAD7A0', keywords: ['lemon sour', 'suntory', 'horoyoi', 'japanese'] },

  // Spirits & Shots
  { id: 'whiskey', name: 'Whiskey / Bourbon', category: 'spirits', icon: 'rocks', liquidColor: '#AF601A', keywords: ['scotch', 'rye', 'neat', 'rocks', 'single malt'] },
  { id: 'tequila_shot', name: 'Tequila Shot', category: 'spirits', icon: 'shot', liquidColor: '#FDEBD0', keywords: ['mezcal', 'blanco', 'reposado', 'anejo'] },
  { id: 'shot', name: 'Shot', category: 'spirits', icon: 'shot', liquidColor: '#F5B041', keywords: ['vodka', 'jager', 'jameson', 'green tea', 'fireball', 'sambuca'] },

  // Zero Proof
  { id: 'na_beer', name: 'NA Beer', category: 'non_alcoholic', icon: 'can', liquidColor: '#F7DC6F', keywords: ['athletic', 'heineken 0', 'zero', 'non alcoholic'] },
  { id: 'mocktail', name: 'Mocktail', category: 'non_alcoholic', icon: 'highball', liquidColor: '#F1948A', keywords: ['virgin', 'zero proof', 'soda', 'tonic'] },
  { id: 'water', name: 'Hydration / Water', category: 'non_alcoholic', icon: 'highball', liquidColor: '#AED6F1', keywords: ['sparkling', 'seltzer', 'topo chico', 'water'] },
];

export function getDrinkById(id: string): DrinkItem {
  const catalogMatch = DRINKS_CATALOG.find((d) => d.id === id);
  if (catalogMatch) return catalogMatch;

  if (id.startsWith('custom:')) {
    const parts = id.split(':');
    const maybeCategory = parts[1];
    const resolvedCategory: DrinkCategoryId =
      maybeCategory && maybeCategory in CATEGORY_VISUALS
        ? (maybeCategory as DrinkCategoryId)
        : 'other';
    const visual = CATEGORY_VISUALS[resolvedCategory];
    const fallbackName = parts.slice(2).join(':').replace(/-/g, ' ') || 'Custom Drink';

    return {
      id,
      name: fallbackName,
      category: resolvedCategory,
      icon: visual.icon,
      liquidColor: visual.liquidColor,
      keywords: [],
    };
  }

  return {
    id,
    name: id,
    category: 'other',
    icon: CATEGORY_VISUALS.other.icon,
    liquidColor: CATEGORY_VISUALS.other.liquidColor,
    keywords: [],
  };
}

export function searchDrinks(query: string, category: DrinkCategoryId | 'all'): DrinkItem[] {
  const q = query.trim().toLowerCase();
  return DRINKS_CATALOG.filter((drink) => {
    if (category !== 'all' && drink.category !== category) {
      return false;
    }
    if (!q) return true;
    return (
      drink.name.toLowerCase().includes(q) ||
      drink.keywords.some((k) => k.toLowerCase().includes(q))
    );
  });
}
