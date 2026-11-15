import React, { useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { Image as ExpoImage } from 'expo-image';

interface LazyImageProps {
  uri?: string;
  fallbackIcon?: string;
  width?: number | string;
  height?: number;
  borderRadius?: number;
  alt?: string;
}

export const LazyImage: React.FC<LazyImageProps> = ({
  uri,
  fallbackIcon = '▣',
  width = '100%',
  height = 120,
  borderRadius = 8,
  alt = 'Product image',
}) => {
  const [isLoading, setIsLoading] = useState<boolean>(!!uri);
  const [hasError, setHasError] = useState<boolean>(!uri);

  if (!uri || hasError) {
    return (
      <View
        style={[
          styles.fallbackContainer,
          { width: width as any, height, borderRadius },
        ]}
      >
        <Text style={styles.glyphIcon}>{fallbackIcon}</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { width: width as any, height, borderRadius }]}>
      <ExpoImage
        source={{ uri }}
        style={[StyleSheet.absoluteFillObject, { borderRadius }]}
        contentFit="contain"
        transition={300}
        cachePolicy="memory-disk"
        priority="medium"
        onLoadStart={() => setIsLoading(true)}
        onLoadEnd={() => setIsLoading(false)}
        onError={() => {
          setIsLoading(false);
          setHasError(true);
        }}
        accessibilityLabel={alt}
      />
      {isLoading && (
        <View style={[styles.loaderOverlay, { borderRadius }]}>
          <Text style={styles.glyphIconMuted}>{fallbackIcon}</Text>
          <ActivityIndicator size="small" color="#c91f31" style={styles.spinner} />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#fafafa',
    overflow: 'hidden',
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  fallbackContainer: {
    backgroundColor: '#f8fafc',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  glyphIcon: {
    fontSize: 44,
    color: '#64748b',
  },
  glyphIconMuted: {
    fontSize: 40,
    color: '#cbd5e1',
    opacity: 0.6,
  },
  loaderOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#f8fafc',
    justifyContent: 'center',
    alignItems: 'center',
  },
  spinner: {
    position: 'absolute',
    bottom: 8,
  },
});
