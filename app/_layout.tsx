import { Stack } from "expo-router";
import { Provider } from "tinybase/ui-react";
import { Store } from "./Store";
import { GestureHandlerRootView } from "react-native-gesture-handler";

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <Provider>
        <Store />
        <Stack
          screenOptions={{
            headerTitleAlign: "center",
          }}
        >
          <Stack.Screen name="index" />
        </Stack>
      </Provider>
    </GestureHandlerRootView>
  );
}
