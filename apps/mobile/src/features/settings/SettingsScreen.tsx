import { useState } from "react";
import { Text, View } from "react-native";
import { MenuRow } from "../../ui/MenuRow";
import { Action, styles as s } from "../../ui/controls";
import type { Accounts } from "../account";
import { ScanUsage, type Login } from "../capture";
import type { Cloud } from "../cloud/model";
import { AppearanceChoice } from "./AppearanceChoice";
import { FoodSources } from "./FoodSources";
import type { AppearanceSetting } from "./model";

export type SettingsPage =
  | "profile"
  | "goals"
  | "reminders"
  | "backup"
  | "cloud"
  | "recover"
  | "account";

export function SettingsScreen({
  version,
  account,
  cloud,
  login,
  syncMessage,
  reminders,
  appearance,
  open,
}: {
  version: string;
  account?: Accounts;
  cloud?: Cloud;
  login?: Login;
  syncMessage: string;
  /** The reminder times in words, on phones that can remind. */
  reminders?: string;
  appearance?: AppearanceSetting;
  open: (page: SettingsPage) => void;
}) {
  const [notice, setNotice] = useState("");
  return (
    <>
      <View>
        <MenuRow
          label="Daily goals"
          note="Nutrition and spending limits"
          onPress={() => open("goals")}
        />
        {reminders && (
          <MenuRow
            label="Meal reminders"
            note={reminders}
            onPress={() => open("reminders")}
          />
        )}
        <MenuRow
          label="Backup & restore"
          note="Encrypted files, exports and reset"
          onPress={() => open("backup")}
        />
        {appearance && <AppearanceChoice setting={appearance} />}
      </View>
      {account && (
        <View style={[s.card, { gap: 10 }]}>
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
      <Text style={[s.note, { textAlign: "center" }]}>Version {version}</Text>
    </>
  );
}
