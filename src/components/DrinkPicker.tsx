import * as Haptics from 'expo-haptics';
import { Check, Plus, Search, X } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { DrinkIcon } from '@/components/DrinkIcon';
import {
  createCustomDrink,
  DRINK_CATEGORIES,
  getDrinkCategoryLabel,
  searchDrinks,
} from '@/constants/drinks';
import { useAppTheme } from '@/context/ThemeContext';
import { DrinkCategoryId, DrinkItem } from '@/types/models';

interface DrinkPickerProps {
  selectedDrink: DrinkItem | null;
  onSelect: (drink: DrinkItem) => void;
}

export function DrinkPicker({ selectedDrink, onSelect }: DrinkPickerProps) {
  const { colors } = useAppTheme();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<DrinkCategoryId | 'all'>('all');

  const trimmedQuery = query.trim();
  const results = useMemo(() => searchDrinks(query, category), [query, category]);

  const customCandidate = useMemo(() => {
    if (!trimmedQuery) return null;
    const hasExactMatch = results.some(
      (d) => d.name.toLowerCase() === trimmedQuery.toLowerCase()
    );
    if (hasExactMatch) return null;
    return createCustomDrink(trimmedQuery, category);
  }, [trimmedQuery, results, category]);

  const isCustomSelected = Boolean(
    customCandidate && selectedDrink?.id === customCandidate.id
  );

  const handleSelectCustom = () => {
    if (!customCandidate) return;
    Haptics.selectionAsync().catch(() => {});
    onSelect(customCandidate);
  };

  return (
    <View style={styles.container}>
      {/* Instant text search / type-in */}
      <View
        style={[
          styles.searchBar,
          { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
        ]}
      >
        <Search size={18} color={colors.textMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search or type any drink (soju, ipa, boba...)"
          placeholderTextColor={colors.textMuted}
          style={[styles.searchInput, { color: colors.text }]}
          autoCorrect={false}
          maxLength={40}
          returnKeyType={results.length === 0 && customCandidate ? 'done' : 'search'}
          onSubmitEditing={() => {
            if (results.length === 0 && customCandidate) {
              handleSelectCustom();
            }
          }}
        />
        {query.length > 0 && (
          <Pressable onPress={() => setQuery('')} hitSlop={8}>
            <X size={16} color={colors.textMuted} />
          </Pressable>
        )}
      </View>

      {/* Category filter pills */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsRow}
      >
        <Pressable
          onPress={() => setCategory('all')}
          style={[
            styles.chip,
            {
              backgroundColor: category === 'all' ? colors.chipActiveBg : colors.chipBg,
            },
          ]}
        >
          <Text
            style={[
              styles.chipText,
              {
                color: category === 'all' ? colors.chipActiveText : colors.textSecondary,
              },
            ]}
          >
            All
          </Text>
        </Pressable>

        {DRINK_CATEGORIES.map((cat) => {
          const active = category === cat.id;
          return (
            <Pressable
              key={cat.id}
              onPress={() => setCategory(cat.id)}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? colors.chipActiveBg : colors.chipBg,
                },
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  { color: active ? colors.chipActiveText : colors.textSecondary },
                ]}
              >
                {cat.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Clean 2-column grid with minimal vector icons + custom type-in option */}
      {results.length === 0 && customCandidate ? (
        <Pressable
          onPress={handleSelectCustom}
          style={({ pressed }) => [
            styles.customHeroCard,
            {
              backgroundColor: isCustomSelected ? colors.accentSoft : colors.surface,
              borderColor: isCustomSelected ? colors.accent : colors.border,
            },
            pressed && { opacity: 0.85 },
          ]}
        >
          <DrinkIcon
            icon={customCandidate.icon}
            liquidColor={customCandidate.liquidColor}
            strokeColor={colors.text}
            size={32}
          />
          <View style={styles.customTextWrap}>
            <Text numberOfLines={1} style={[styles.customTitle, { color: colors.text }]}>
              Use &ldquo;{customCandidate.name}&rdquo;
            </Text>
            <Text style={[styles.customSub, { color: colors.textSecondary }]}>
              {isCustomSelected
                ? `Selected · ${getDrinkCategoryLabel(customCandidate.category)}`
                : `Add as custom drink · ${getDrinkCategoryLabel(customCandidate.category)}`}
            </Text>
          </View>
          <View
            style={[
              styles.customAddBadge,
              {
                backgroundColor: isCustomSelected ? colors.accent : colors.accentSoft,
              },
            ]}
          >
            {isCustomSelected ? (
              <Check size={16} color={colors.accentText} strokeWidth={2.5} />
            ) : (
              <Plus size={16} color={colors.accent} />
            )}
          </View>
        </Pressable>
      ) : (
        <>
          <View style={styles.grid}>
            {results.map((drink) => {
              const isSelected = selectedDrink?.id === drink.id;
              return (
                <Pressable
                  key={drink.id}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    onSelect(drink);
                  }}
                  style={({ pressed }) => [
                    styles.card,
                    {
                      backgroundColor: isSelected ? colors.accentSoft : colors.surface,
                      borderColor: isSelected ? colors.accent : colors.border,
                    },
                    pressed && { opacity: 0.85 },
                  ]}
                >
                  <DrinkIcon
                    icon={drink.icon}
                    liquidColor={drink.liquidColor}
                    strokeColor={colors.text}
                    size={30}
                  />
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.cardLabel,
                      { color: colors.text, fontWeight: isSelected ? '700' : '500' },
                    ]}
                  >
                    {drink.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {customCandidate && (
            <Pressable
              onPress={handleSelectCustom}
              style={({ pressed }) => [
                styles.customInlineCard,
                {
                  backgroundColor: isCustomSelected ? colors.accentSoft : colors.surface,
                  borderColor: isCustomSelected ? colors.accent : colors.border,
                },
                pressed && { opacity: 0.85 },
              ]}
            >
              <DrinkIcon
                icon={customCandidate.icon}
                liquidColor={customCandidate.liquidColor}
                strokeColor={colors.text}
                size={24}
              />
              <Text
                numberOfLines={1}
                style={[
                  styles.customInlineText,
                  { color: colors.text, fontWeight: isCustomSelected ? '700' : '600' },
                ]}
              >
                Use custom: &ldquo;{customCandidate.name}&rdquo;
              </Text>
              {isCustomSelected ? (
                <Check size={16} color={colors.accent} strokeWidth={2.5} />
              ) : (
                <Plus size={16} color={colors.accent} />
              )}
            </Pressable>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 0,
  },
  chipsRow: {
    gap: 8,
    paddingVertical: 2,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  card: {
    width: '48.4%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1.25,
  },
  cardLabel: {
    flex: 1,
    fontSize: 14,
  },
  customHeroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1.25,
    borderStyle: 'dashed',
  },
  customTextWrap: {
    flex: 1,
    gap: 2,
  },
  customTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  customSub: {
    fontSize: 12,
  },
  customAddBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customInlineCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  customInlineText: {
    flex: 1,
    fontSize: 13,
  },
});
