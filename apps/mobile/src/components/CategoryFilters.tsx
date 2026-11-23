import React from 'react';
import { ScrollView, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Category } from '@hg/core';
import { useTenantTheme } from '../theme/TenantThemeProvider';

interface CategoryFiltersProps {
  categories: Category[];
  selectedCategory: string; // 'All' or category.name
  onSelectCategory: (categoryName: string) => void;
}

export const CategoryFilters: React.FC<CategoryFiltersProps> = ({
  categories,
  selectedCategory,
  onSelectCategory,
}) => {
  const { theme } = useTenantTheme();

  const allCategories = [{ id: 'all', name: 'All', icon: '✦' }, ...categories];

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.container}
    >
      {allCategories.map((cat) => {
        const isSelected = selectedCategory === cat.name;

        return (
          <TouchableOpacity
            key={cat.id}
            onPress={() => onSelectCategory(cat.name)}
            activeOpacity={0.7}
            style={[
              styles.chip,
              {
                borderColor: isSelected ? theme.primaryColor : theme.borderColor,
                backgroundColor: isSelected ? '#fff0f1' : '#ffffff',
              },
            ]}
          >
            <Text
              style={[
                styles.chipText,
                {
                  color: isSelected ? theme.primaryColor : theme.textColor,
                  fontWeight: isSelected ? '700' : '500',
                },
              ]}
            >
              {cat.name}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  chipText: {
    fontSize: 12.5,
  },
});
