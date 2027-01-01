import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { NavigationBar } from "expo-navigation-bar";
import { useAppearance } from "../src/bootstrap/useAppearance";
import { brand, color } from "../src/ui/theme";
export default function Layout() {
  useAppearance();
  // The strip behind the status bar continues the green header of every page.
  return (
    <SafeAreaProvider>
      <SafeAreaView
        edges={["top", "left", "right"]}
        style={{ flex: 1, backgroundColor: brand.green }}
      >
        <SafeAreaView
          edges={["bottom"]}
          style={{ flex: 1, backgroundColor: color.paper }}
        >
          <StatusBar style="light" />
          <NavigationBar style="auto" />
          <Stack screenOptions={{ headerShown: false }} />
        </SafeAreaView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
