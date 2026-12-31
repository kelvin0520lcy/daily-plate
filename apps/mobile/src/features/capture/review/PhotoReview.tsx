import { useState, type ReactNode } from "react";
import { Image, Pressable, View, useWindowDimensions } from "react-native";
import { IngredientTable, type Row } from "./IngredientTable";
import { MarkedPhoto } from "./MarkedPhoto";

/** A saved meal's photo and ingredients. Older meals have no dots. */
export function PhotoReview({
  photo,
  rows,
  children,
  summary,
}: {
  photo: string;
  rows: Row[];
  /** The name, beside a small photo or above a marked one. */
  children: ReactNode;
  /** The totals, between the photo and the ingredients. */
  summary: ReactNode;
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
        {children}
        <MarkedPhoto
          photo={photo}
          description="Saved meal photo"
          rows={rows}
          focus={focus}
          inspect={inspect}
        />
        {summary}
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
          style={{
            width: expanded ? "100%" : 112,
            aspectRatio: 1,
          }}
        >
          <Image
            testID="plate-photo"
            accessibilityLabel="Saved meal photo"
            source={{ uri: "data:image/jpeg;base64," + photo }}
            resizeMode={expanded ? "contain" : "cover"}
            style={{ width: "100%", height: "100%", borderRadius: 24 }}
          />
        </Pressable>
        <View style={column ? { width: "100%" } : { flex: 1 }}>{children}</View>
      </View>
      {summary}
      {table}
    </View>
  );
}
