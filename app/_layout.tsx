import { Stack } from "expo-router";
import { Provider } from "tinybase/ui-react";
import { Store } from "./Store";

export default function RootLayout() {
  return (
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
  );
}
