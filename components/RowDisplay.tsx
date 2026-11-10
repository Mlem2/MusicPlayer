import { PermissionsAndroid, Platform, Pressable, View } from "react-native";
import { useRow } from "tinybase/ui-react";
import { AntDesign } from "@react-native-vector-icons/ant-design";
import { MusicMetadata, STORE_ID } from "../app/PlaceholderData";
import { usePlayerStore } from "../stateStore/usePlayerStore";
import { XSSubtitle, XSTitle } from "./ui/Text";
import colors from "../theme/colors";
import { Artwork } from "./ui/Artwork";
import { useRouter } from "expo-router";
import MiniPlayer from "./MiniPlayer";

export default function RowDisplay({ rowId }: { rowId: string }) {
  const router = useRouter();
  const row = useRow("music", rowId, STORE_ID) as MusicMetadata;
  const isCurrent = usePlayerStore((state) => state.currentTrack?.id === rowId);
  const isPlaying = usePlayerStore((state) => state.isPlaying);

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

    router.navigate(`/MainPlayer`);
    usePlayerStore.getState().playTrack({ id: rowId, ...row });
  };

  return (
    <Pressable
      onPress={handleSelectPress}
      accessibilityRole="button"
      className={`flex-row items-center justify-between px-4 py-3 active:bg-overcastSteel ${
        isCurrent ? "bg-overcastSteel/60" : ""
      }`}
    >
      <Artwork size={40} className="mr-2" />
      <View className="flex-1 pr-4">
        <XSTitle
          numberOfLines={1}
          className={
            isCurrent ? "font-semibold text-smudgedAmber" : "font-semibold"
          }
        >
          {row.name}
        </XSTitle>
        <XSSubtitle numberOfLines={1} className="mt-0.5">
          {row.artist}
        </XSSubtitle>
      </View>
      <AntDesign
        name={isCurrent && isPlaying ? "pause" : "caret-right"}
        size={18}
        color={isCurrent ? colors.smudgedAmber : colors.washedBone}
      />
    </Pressable>
  );
}
