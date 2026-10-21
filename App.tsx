import { StrictMode, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Provider } from "tinybase/ui-react";
import RootLayout from "./app/_layout";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { Store } from "./app/Store";

export default function App() {
  return (
    <SafeAreaProvider>
      <RootLayout />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
});
