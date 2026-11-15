import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Animated } from 'react-native';

export const ShimmerView: React.FC<{
  width: number | string;
  height: number;
  borderRadius?: number;
  style?: any;
}> = ({ width, height, borderRadius = 6, style }) => {
  const pulseAnim = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 0.8,
          duration: 750,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0.3,
          duration: 750,
          useNativeDriver: true,
        }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [pulseAnim]);

  return (
    <Animated.View
      style={[
        {
          width: width as any,
          height,
          borderRadius,
          backgroundColor: '#e2e8f0',
          opacity: pulseAnim,
        },
        style,
      ]}
    />
  );
};

export const CategoryFilterSkeleton: React.FC = () => {
  return (
    <View style={styles.categoryRow}>
      {[80, 110, 95, 120, 100].map((w, idx) => (
        <ShimmerView
          key={idx}
          width={w}
          height={36}
          borderRadius={18}
          style={styles.categoryChip}
        />
      ))}
    </View>
  );
};

export const ProductCardSkeleton: React.FC = () => {
  return (
    <View style={styles.card}>
      <ShimmerView width="100%" height={120} borderRadius={8} />
      <View style={styles.cardDetails}>
        <ShimmerView width="85%" height={16} borderRadius={4} style={{ marginBottom: 6 }} />
        <ShimmerView width="50%" height={12} borderRadius={4} style={{ marginBottom: 10 }} />
        <ShimmerView width="60%" height={18} borderRadius={4} style={{ marginBottom: 8 }} />
        <ShimmerView width="100%" height={28} borderRadius={6} style={{ marginBottom: 10 }} />
        <ShimmerView width="100%" height={38} borderRadius={8} />
      </View>
    </View>
  );
};

export const ProductGridSkeleton: React.FC<{ count?: number }> = ({ count = 6 }) => {
  return (
    <View style={styles.grid}>
      {Array.from({ length: count }).map((_, index) => (
        <View key={index} style={styles.gridColumn}>
          <ProductCardSkeleton />
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  categoryRow: {
    flexDirection: 'row',
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  categoryChip: {
    marginRight: 8,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 8,
    justifyContent: 'space-between',
  },
  gridColumn: {
    width: '48.5%',
    marginBottom: 12,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e4e5e7',
    padding: 10,
    overflow: 'hidden',
  },
  cardDetails: {
    marginTop: 10,
  },
});
