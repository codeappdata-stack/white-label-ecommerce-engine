import React from 'react';
import { ScrollView, Text, TouchableOpacity, StyleSheet, View } from 'react-native';

interface SeriesFiltersProps {
  seriesList: string[];
  selectedSeries: string;
  onSelectSeries: (series: string) => void;
}

export const SeriesFilters: React.FC<SeriesFiltersProps> = ({
  seriesList,
  selectedSeries,
  onSelectSeries,
}) => {
  if (seriesList.length <= 1) return null;

  return (
    <View style={styles.wrapper}>
      <View style={styles.headerRow}>
        <Text style={styles.label}>3rd Series Filter:</Text>
        <Text style={styles.subLabel}>
          {selectedSeries === 'All' ? `${seriesList.length - 1} series available` : selectedSeries}
        </Text>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.container}
      >
        {seriesList.map((s) => {
          const isSelected = selectedSeries === s;

          return (
            <TouchableOpacity
              key={s}
              onPress={() => onSelectSeries(s)}
              activeOpacity={0.7}
              style={[
                styles.chip,
                {
                  borderColor: isSelected ? '#b45309' : '#e2e8f0',
                  backgroundColor: isSelected ? '#fef3c7' : '#ffffff',
                },
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  {
                    color: isSelected ? '#92400e' : '#475569',
                    fontWeight: isSelected ? '800' : '600',
                  },
                ]}
              >
                {s === 'All' ? '✦ All Series' : `✨ ${s}`}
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
    marginBottom: 8,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 16,
    marginBottom: 4,
  },
  label: {
    fontSize: 11,
    fontWeight: '800',
    color: '#b45309',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  subLabel: {
    fontSize: 10.5,
    color: '#94a3b8',
    fontWeight: '600',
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
    borderWidth: 1.5,
    marginRight: 8,
  },
  chipText: {
    fontSize: 12,
  },
});
