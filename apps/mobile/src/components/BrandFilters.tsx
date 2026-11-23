import React from 'react';
import { ScrollView, Text, TouchableOpacity, StyleSheet, View } from 'react-native';
import { useTenantTheme } from '../theme/TenantThemeProvider';

interface BrandFiltersProps {
  brands: string[];
  selectedBrand: string;
  onSelectBrand: (brand: string) => void;
}

export const BrandFilters: React.FC<BrandFiltersProps> = ({
  brands,
  selectedBrand,
  onSelectBrand,
}) => {
  const { theme } = useTenantTheme();

  if (brands.length <= 1) return null;

  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>2nd Brand Filter:</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.container}
      >
        {brands.map((b) => {
          const isSelected = selectedBrand === b;

          return (
            <TouchableOpacity
              key={b}
              onPress={() => onSelectBrand(b)}
              activeOpacity={0.7}
              style={[
                styles.chip,
                {
                  borderColor: isSelected ? '#0f766e' : '#cbd5e1',
                  backgroundColor: isSelected ? '#ccfbf1' : '#f8fafc',
                },
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  {
                    color: isSelected ? '#0f766e' : '#475569',
                    fontWeight: isSelected ? '800' : '600',
                  },
                ]}
              >
                {b === 'All' ? '✦ All Brands' : `🏷️ ${b}`}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    paddingVertical: 4,
    marginBottom: 6,
  },
  label: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0f766e',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginHorizontal: 16,
    marginBottom: 4,
  },
  container: {
    paddingHorizontal: 16,
    paddingVertical: 2,
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    marginRight: 8,
  },
  chipText: {
    fontSize: 12,
  },
});
