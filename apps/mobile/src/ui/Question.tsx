import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { Action, color, styles as s } from "./controls";

/** Asks before unsaved work is dropped, over any part of the page. */
export function Question({
  title,
  keep,
  drop,
  dropTitle,
}: {
  title: string;
  /** Also runs for the Back button and a tap beside the box. */
  keep: () => void;
  drop: () => void;
  dropTitle: string;
}) {
  return (
    <Modal
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      onRequestClose={keep}
    >
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          padding: 24,
        }}
      >
        <Pressable
          accessible={false}
          onPress={keep}
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: "rgba(6,22,16,0.6)" },
          ]}
        />
        <View
          accessibilityViewIsModal
          style={{
            width: "100%",
            maxWidth: 400,
            borderRadius: 28,
            padding: 24,
            gap: 12,
            backgroundColor: color.float,
          }}
        >
          <Text
            accessibilityRole="header"
            style={[s.heading, { marginBottom: 6 }]}
          >
            {title}
          </Text>
          <Action title="Keep editing" onPress={keep} />
          <Action title={dropTitle} kind="light" onPress={drop} />
        </View>
      </View>
    </Modal>
  );
}
