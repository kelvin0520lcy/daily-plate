import { useState, useRef, useEffect } from "react";
import { AppState, Linking, Text } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { capture } from "./photo";
import type { Camera } from "../../features/capture";
import { styles as s } from "../../ui/controls";
import { HeaderButton } from "../../ui/Header";
import { brand } from "../../ui/theme";
export const NativeCamera: Camera = ({ read, photo }) => {
  const [permission, request, refresh] = useCameraPermissions();
  const [failed, fail] = useState(false);
  const [active, setActive] = useState(AppState.currentState === "active");
  const ref = useRef<CameraView>(null);
  const [ready, setReady] = useState(false);
  const [tight, crop] = useState(false);
  const [busy, lock] = useState(false);
  async function take() {
    if (!ref.current || !photo || used.current) return;
    used.current = true;
    lock(true);
    try {
      photo(await capture(ref.current, tight));
    } catch {
      fail(true);
    }
  }
  const used = useRef(false);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") setReady(false);
      setActive(state === "active");
      // Access may have changed in the phone's settings.
      if (state === "active") void refresh().catch(() => {});
    });
    return () => sub.remove();
  }, [refresh]);
  const blocked = !permission?.granted && permission?.canAskAgain === false;
  if (failed || blocked)
    return (
      <>
        <Text style={[s.text, { color: brand.white }]}>
          {blocked
            ? "Camera access is off for Daily Plate. Turn it on in your phone's settings, or carry on without it."
            : "Camera unavailable. You can carry on without it."}
        </Text>
        {blocked && (
          <HeaderButton
            title="Open phone settings"
            onPress={() => void Linking.openSettings().catch(() => {})}
          />
        )}
      </>
    );
  if (!permission?.granted)
    return (
      <HeaderButton
        bright
        title="Allow camera"
        onPress={() => void request().catch(() => fail(true))}
      />
    );
  if (!active) return null;
  return (
    <>
      <CameraView
        ref={ref}
        onCameraReady={() => setReady(true)}
        style={{
          height: 270,
          width: "100%",
          borderRadius: 18,
          overflow: "hidden",
        }}
        facing="back"
        onMountError={() => fail(true)}
        barcodeScannerSettings={{
          barcodeTypes: ["ean13", "ean8", "upc_a", "upc_e", "itf14"],
        }}
        onBarcodeScanned={
          photo
            ? undefined
            : ({ data }) => {
                if (!used.current) {
                  used.current = true;
                  read?.(data);
                }
              }
        }
      />
      {photo && (
        <>
          <Text style={[s.text, { color: brand.white }]}>
            Centre the whole meal in the frame.
          </Text>
          <HeaderButton
            disabled={busy}
            title={tight ? "Cropped to the centre" : "Full square"}
            onPress={() => crop(!tight)}
          />
          <HeaderButton
            bright
            title={
              !ready ? "Starting camera…" : busy ? "Preparing…" : "Take photo"
            }
            disabled={!ready || busy}
            onPress={take}
          />
        </>
      )}
    </>
  );
};
