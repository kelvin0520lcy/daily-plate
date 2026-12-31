import { Appearance, Image, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import chickenRice from "../../assets/stickers/chicken-rice.png";
import chickenRiceDark from "../../assets/stickers/chicken-rice-dark.png";
import drink from "../../assets/stickers/drink.png";
import drinkDark from "../../assets/stickers/drink-dark.png";
import eggs from "../../assets/stickers/eggs.png";
import eggsDark from "../../assets/stickers/eggs-dark.png";
import fishball from "../../assets/stickers/fishball.png";
import fishballDark from "../../assets/stickers/fishball-dark.png";
import kopi from "../../assets/stickers/kopi.png";
import kopiDark from "../../assets/stickers/kopi-dark.png";
import laksa from "../../assets/stickers/laksa.png";
import laksaDark from "../../assets/stickers/laksa-dark.png";
import mixedRice from "../../assets/stickers/mixed-rice.png";
import mixedRiceDark from "../../assets/stickers/mixed-rice-dark.png";
import nasiLemak from "../../assets/stickers/nasi-lemak.png";
import nasiLemakDark from "../../assets/stickers/nasi-lemak-dark.png";
import noodles from "../../assets/stickers/noodles.png";
import noodlesDark from "../../assets/stickers/noodles-dark.png";
import packet from "../../assets/stickers/packet.png";
import packetDark from "../../assets/stickers/packet-dark.png";
import plate from "../../assets/stickers/plate.png";
import plateDark from "../../assets/stickers/plate-dark.png";
import rice from "../../assets/stickers/rice.png";
import riceDark from "../../assets/stickers/rice-dark.png";
import roti from "../../assets/stickers/roti.png";
import rotiDark from "../../assets/stickers/roti-dark.png";
import toast from "../../assets/stickers/toast.png";
import toastDark from "../../assets/stickers/toast-dark.png";
import { stickerFor } from "./stickerFor";
import { color } from "./theme";

const art = {
  "chicken-rice": [chickenRice, chickenRiceDark],
  drink: [drink, drinkDark],
  eggs: [eggs, eggsDark],
  fishball: [fishball, fishballDark],
  kopi: [kopi, kopiDark],
  laksa: [laksa, laksaDark],
  "mixed-rice": [mixedRice, mixedRiceDark],
  "nasi-lemak": [nasiLemak, nasiLemakDark],
  noodles: [noodles, noodlesDark],
  packet: [packet, packetDark],
  plate: [plate, plateDark],
  rice: [rice, riceDark],
  roti: [roti, rotiDark],
  toast: [toast, toastDark],
} as const;

/** The same tilt each time for one meal, so nothing moves on a redraw. */
function tilt(name: string, most: number) {
  let sum = 0;
  for (const letter of name) sum = (sum * 31 + letter.charCodeAt(0)) % 997;
  return ((sum % 5) - 2) * (most / 2) || most / 2;
}

/** A photo as a print, held by a piece of tape. */
export function TapedPhoto({
  photo,
  width,
  height = width,
  turn = -4,
}: {
  photo: string;
  width: number;
  height?: number;
  turn?: number;
}) {
  const edge = Math.max(4, Math.round(width * 0.045));
  const long = Math.round(width * 0.42);
  const wide = Math.max(9, Math.round(width * 0.15));
  return (
    <View
      style={{
        width,
        height,
        padding: edge,
        backgroundColor: color.print,
        transform: [{ rotate: turn + "deg" }],
        boxShadow:
          "0 1px 2px rgba(10,30,22,0.35), 0 5px 12px rgba(10,30,22,0.24)",
      }}
    >
      <Image
        accessibilityLabel="Saved meal photo"
        source={{ uri: "data:image/jpeg;base64," + photo }}
        style={{ width: "100%", height: "100%" }}
      />
      <Svg
        accessible={false}
        width={long}
        height={wide}
        viewBox="0 0 100 40"
        preserveAspectRatio="none"
        style={{
          position: "absolute",
          left: (width - long) / 2,
          top: -wide / 2,
          transform: [{ rotate: "-3deg" }],
        }}
      >
        <Path
          d="M0 0L3 10L0 20L3 30L0 40H100L97 30L100 20L97 10L100 0Z"
          fill={color.tape}
        />
      </Svg>
    </View>
  );
}

/** The meal's own photo, or a drawing of its kind of food. */
export function FoodPicture({
  photo,
  name,
  packaged = false,
  size = 64,
}: {
  photo?: string;
  name: string;
  /** Logged from a barcode. */
  packaged?: boolean;
  size?: number;
}) {
  // A drawing has clear space around it that a print doesn't.
  const drawn = Math.round(size * 1.12);
  return (
    <View
      style={{
        width: drawn,
        minHeight: size,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {photo ? (
        <TapedPhoto photo={photo} width={size} />
      ) : (
        <Image
          accessible={false}
          accessibilityElementsHidden
          importantForAccessibility="no"
          source={
            art[stickerFor(name, packaged)][
              Appearance.getColorScheme() === "dark" ? 1 : 0
            ]
          }
          style={{
            width: drawn,
            height: drawn,
            transform: [{ rotate: tilt(name, 5) + "deg" }],
          }}
        />
      )}
    </View>
  );
}
