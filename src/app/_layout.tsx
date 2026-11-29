import { Stack } from "expo-router";
import { Provider } from "tinybase/ui-react";
import { Store } from "../lib/StoreProvider";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useAudioPlayerEvents } from "../hooks/useAudioPlayerEvents";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import colors from "../theme/colors";

export default function RootLayout() {
  useAudioPlayerEvents();

  return (
    <GestureHandlerRootView
      style={{ flex: 1, backgroundColor: colors.fadedCharcoal }}
    >
      <Provider>
        <Store />
        <SafeAreaView
          style={{ flex: 1, backgroundColor: colors.fadedCharcoal }}
        >
          <StatusBar style="light" />
          <Stack
            screenOptions={{
              headerTitleAlign: "center",
              contentStyle: { backgroundColor: colors.fadedCharcoal },
            }}
          >
            <Stack.Screen name="index" options={{ headerShown: false }} />
            <Stack.Screen
              name="MainPlayer"
              options={{
                headerBackButtonDisplayMode: "minimal",
                headerStyle: { backgroundColor: colors.fadedCharcoal },
                headerTintColor: colors.washedBone,
              }}
            />
            <Stack.Screen
              name="Import"
              options={{
                title: "Import",
                headerBackButtonDisplayMode: "minimal",
                headerStyle: { backgroundColor: colors.fadedCharcoal },
                headerTintColor: colors.washedBone,
              }}
            />
          </Stack>
        </SafeAreaView>
      </Provider>
    </GestureHandlerRootView>
  );
}
