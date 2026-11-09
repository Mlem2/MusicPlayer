import {
  PermissionsAndroid,
  Platform,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useRow } from "tinybase/ui-react";
import { MusicMetadata, STORE_ID } from "../app/PlaceholderData";
import AudioModule from "../modules/audio-module/src/AudioModule";

export default function RowDisplay({ rowId }: { rowId: string }) {
  const row = useRow("music", rowId, STORE_ID) as MusicMetadata;

  const ensureAudioPermission = async () => {
    if (Platform.OS !== "android") {
      return true;
    }

    const permission =
      Number(Platform.Version) >= 33
        ? PermissionsAndroid.PERMISSIONS.READ_MEDIA_AUDIO
        : PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE;
    const result = await PermissionsAndroid.request(permission);
    return result === PermissionsAndroid.RESULTS.GRANTED;
  };

  const handleSelectPress = async () => {
    if (!(await ensureAudioPermission())) {
      return;
    }

    AudioModule.setupAudio(row.file);
  };

  return (
    <TouchableOpacity onPress={handleSelectPress}>
      <Text>{row.name}</Text>
      <Text>{row.artist}</Text>
    </TouchableOpacity>
  );
}
