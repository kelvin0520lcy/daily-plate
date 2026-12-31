import logo from "../../assets/daily-plate.png";
import { Image } from "react-native";

/** The icon from the phone's home screen, while the diary opens. */
export function AppIcon({ size }: { size: number }) {
  return (
    <Image
      accessible={false}
      source={logo}
      style={{ width: size, height: size, borderRadius: size * 0.26 }}
    />
  );
}
