import { useState } from "react";
import { Alert, Pressable, View } from "react-native";
import { AntDesign } from "@react-native-vector-icons/ant-design";
import { Screen } from "../components/ui/Screen";
import { Body, Caption, STitle } from "../components/ui/Text";
import { pickAudioFiles } from "../lib/importAudio";
import colors from "../theme/colors";

export default function Import() {
  const [importing, setImporting] = useState(false);

  const handleImport = async () => {
    if (importing) {
      return;
    }

    setImporting(true);

    try {
      const result = await pickAudioFiles();

      if (!result.canceled) {
        const details = [
          `${result.imported} imported`,
          result.skipped > 0 ? `${result.skipped} skipped` : null,
          result.failed > 0 ? `${result.failed} failed` : null,
        ]
          .filter(Boolean)
          .join(", ");

        Alert.alert("Import complete", details);
      }
    } catch (error) {
      console.error(error);
      Alert.alert(
        "Import failed",
        "Something went wrong while importing your files.",
      );
    } finally {
      setImporting(false);
    }
  };

  return (
    <Screen>
      <View className="px-4 pt-4">
        <STitle>Add music</STitle>
        <Caption className="mt-1">
          Choose MP3, M4A, AAC, or WAV files from your device.
        </Caption>
        <Pressable
          accessibilityRole="button"
          disabled={importing}
          onPress={handleImport}
          className={`mt-6 flex-row items-center justify-center rounded-xl bg-smudgedAmber px-4 py-4 active:opacity-80 ${
            importing ? "opacity-50" : ""
          }`}
        >
          <AntDesign
            name="folder-open"
            size={20}
            color={colors.fadedCharcoal}
          />
          <Body className="ml-2 font-bold text-fadedCharcoal">
            {importing ? "Importing..." : "Choose audio files"}
          </Body>
        </Pressable>
      </View>
    </Screen>
  );
}
