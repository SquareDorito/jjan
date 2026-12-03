import * as Haptics from 'expo-haptics';
import { Search, X } from 'lucide-react-native';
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
import { DRINK_CATEGORIES, searchDrinks } from '@/constants/drinks';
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

  const results = useMemo(() => searchDrinks(query, category), [query, category]);

  return (
    <View style={styles.container}>
      {/* Instant text search */}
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
          placeholder="What's the move? (soju, ipa, highball...)"
          placeholderTextColor={colors.textMuted}
          style={[styles.searchInput, { color: colors.text }]}
          autoCorrect={false}
          returnKeyType="search"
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

      {/* Clean 2-column grid with minimal vector icons */}
      {results.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
            Never heard of &ldquo;{query}&rdquo; — try another pour!
          </Text>
        </View>
      ) : (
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
  emptyBox: {
    paddingVertical: 28,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
  },
});
