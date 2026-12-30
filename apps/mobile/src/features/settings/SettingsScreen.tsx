import { useState } from "react";
import { Text, View } from "react-native";
import { MenuRow } from "../../ui/MenuRow";
import { Action, color, styles as s } from "../../ui/controls";
import type { Accounts } from "../account";
import { ScanUsage, type Login } from "../capture";
import type { Cloud } from "../cloud/model";
import { FoodSources } from "./FoodSources";

export type SettingsPage =
  "profile" | "goals" | "backup" | "cloud" | "recover" | "account";

export function SettingsScreen({
  version,
  account,
  cloud,
  login,
  syncMessage,
  open,
}: {
  version: string;
  account?: Accounts;
  cloud?: Cloud;
  login?: Login;
  syncMessage: string;
  open: (page: SettingsPage) => void;
}) {
  const [notice, setNotice] = useState("");
  return (
    <>
      <View style={[s.row, { justifyContent: "space-between" }]}>
        <Text accessibilityRole="header" style={s.title}>
          Settings
        </Text>
        <Text style={s.note}>Version {version}</Text>
      </View>
      <View
        style={{
          borderRadius: 18,
          overflow: "hidden",
          borderWidth: 1,
          borderColor: color.line,
        }}
      >
        <MenuRow
          label="Profile"
          note="Your details and estimated daily needs"
          icon="Profile"
          onPress={() => open("profile")}
        />
        <MenuRow
          label="Daily goals"
          note="Nutrition and spending limits"
          icon="Goals"
          onPress={() => open("goals")}
        />
        <MenuRow
          label="Backup & restore"
          note="Encrypted files, exports and reset"
          icon="Saved"
          onPress={() => open("backup")}
        />
      </View>
      {account && (
        <View style={[s.card, { borderRadius: 18, gap: 10 }]}>
          <Text style={s.heading}>
            {account.label ? account.label : "Shared device diary"}
          </Text>
          <Text style={s.note}>
            {account.label
              ? cloud?.enabled()
                ? "Encrypted sync on."
                : "Automatic sync off."
              : "Anyone using this unlocked app can open this diary."}{" "}
            {login?.resume?.()
              ? "Automatic GPT analysis is on."
              : "Automatic GPT analysis is off."}
          </Text>
          {cloud && (
            <>
              <Action title="Cloud sync" onPress={() => open("cloud")} />
              {!!syncMessage && <Text style={s.note}>{syncMessage}</Text>}
            </>
          )}
          {account.label && account.review && (
            <Action
              kind="light"
              title="Find missing meals"
              onPress={() => open("recover")}
            />
          )}
          <Action
            title={account.label ? "Account & privacy" : "Sign in"}
            kind="light"
            onPress={() => open("account")}
          />
        </View>
      )}
      {login?.quota && login.resume?.() && <ScanUsage check={login.quota} />}
      {login?.resume?.() && (
        <Action
          kind="light"
          title="Turn off GPT analysis"
          onPress={() => {
            try {
              login.signOut?.();
              setNotice(
                account?.label
                  ? "GPT is off. Account diary stays open."
                  : "Signed out. Meal photos stay offline.",
              );
            } catch {
              setNotice(
                "Could not clear sign-in. Unlock the device and retry.",
              );
            }
          }}
        />
      )}
      {notice && (notice.startsWith("Could") || !login?.resume?.()) && (
        <Text style={s.note}>{notice}</Text>
      )}
      <FoodSources />
    </>
  );
}
