import { useState, type ReactNode } from "react";
import { Image, Pressable, View, useWindowDimensions } from "react-native";
import { IngredientTable, type Row } from "./IngredientTable";
import { MarkedPhoto } from "./MarkedPhoto";

/** A wide photo with room for a label and a button. Tapping shows it whole. */
export function PlatePhoto({
  photo,
  children,
}: {
  photo: string;
  children?: ReactNode;
}) {
  const [expanded, toggle] = useState(false);
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          expanded ? "Reduce meal photo" : "Enlarge meal photo"
        }
        accessibilityState={{ expanded }}
        onPress={() => toggle(!expanded)}
        style={{ width: "100%", aspectRatio: expanded ? 1 : 16 / 10 }}
      >
        <Image
          testID="plate-photo"
          accessibilityLabel="Meal crop"
          source={{ uri: "data:image/jpeg;base64," + photo }}
          resizeMode={expanded ? "contain" : "cover"}
          style={{ width: "100%", height: "100%", borderRadius: 24 }}
        />
      </Pressable>
      <View
        pointerEvents="box-none"
        style={{
          position: "absolute",
          left: 12,
          right: 12,
          bottom: 12,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
        }}
      >
        {children}
      </View>
    </View>
  );
}

/** A saved meal's photo and ingredients. Older meals have no dots. */
export function PhotoReview({
  photo,
  rows,
  children,
}: {
  photo: string;
  rows: Row[];
  children: ReactNode;
}) {
  const { width, fontScale } = useWindowDimensions();
  const [expanded, toggle] = useState(false);
  const [focus, inspect] = useState<number | null>(null);
  const column = expanded || width < 350 * fontScale;
  const table = (
    <IngredientTable rows={rows} focus={focus} inspect={inspect} saved />
  );
  if (rows.some((row) => row.point))
    return (
      <View style={{ gap: 14 }}>
        <View style={{ gap: 4 }}>{children}</View>
        <MarkedPhoto
          photo={photo}
          description="Saved meal photo"
          rows={rows}
          focus={focus}
          inspect={inspect}
        />
        {table}
      </View>
    );
  return (
    <View style={{ gap: 14 }}>
      <View
        style={{
          flexDirection: column ? "column" : "row",
          alignItems: "center",
          gap: 16,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            expanded ? "Reduce meal photo" : "Enlarge meal photo"
          }
          accessibilityState={{ expanded }}
          onPress={() => toggle(!expanded)}
          style={{ width: expanded ? "100%" : 112, aspectRatio: 1 }}
        >
          <Image
            testID="plate-photo"
            accessibilityLabel="Saved meal photo"
            source={{ uri: "data:image/jpeg;base64," + photo }}
            resizeMode="contain"
            style={{ width: "100%", height: "100%", borderRadius: 20 }}
          />
        </Pressable>
        <View style={[{ gap: 4 }, column ? { width: "100%" } : { flex: 1 }]}>
          {children}
        </View>
      </View>
      {table}
    </View>
  );
}
