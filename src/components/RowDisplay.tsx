import { Pressable, View } from "react-native";
import { useRow } from "tinybase/ui-react";
import { AntDesign } from "@react-native-vector-icons/ant-design";
import { SongMetadata, SONGS_TABLE_ID, STORE_ID } from "../lib/musicStore";
import { usePlayerStore } from "../stateStore/usePlayerStore";
import { XSSubtitle, XSTitle } from "./ui/Text";
import colors from "../theme/colors";
import { Artwork } from "./ui/Artwork";
import { useRouter } from "expo-router";

export default function RowDisplay({ rowId }: { rowId: string }) {
  const router = useRouter();
  const row = useRow(SONGS_TABLE_ID, rowId, STORE_ID) as
    SongMetadata | undefined;
  const isCurrent = usePlayerStore((state) => state.currentTrack?.id === rowId);
  const isPlaying = usePlayerStore((state) => state.isPlaying);

  const handleSelectPress = () => {
    if (!row?.File) {
      console.log(row?.File);
      return;
    }

    router.navigate(`/MainPlayer`);
    if (!isCurrent) {
      usePlayerStore.getState().playTrack({ id: rowId, ...row });
    }
  };

  return (
    <Pressable
      onPress={handleSelectPress}
      accessibilityRole="button"
      className={`flex-row items-center justify-between px-4 py-3 active:bg-overcastSteel ${
        isCurrent ? "bg-overcastSteel/60" : ""
      }`}
    >
      <Artwork size={40} className="mr-2" artworkBase64={row?.Artwork} />
      <View className="flex-1 pr-4">
        <XSTitle
          numberOfLines={1}
          className={
            isCurrent ? "font-semibold text-smudgedAmber" : "font-semibold"
          }
        >
          {row?.Title}
        </XSTitle>
        {row?.Artist ? (
          <XSSubtitle numberOfLines={1} className="mt-0.5">
            {row.Artist}
          </XSSubtitle>
        ) : null}
      </View>
      <AntDesign
        name={isCurrent && isPlaying ? "pause" : "caret-right"}
        size={18}
        color={isCurrent ? colors.smudgedAmber : colors.washedBone}
      />
    </Pressable>
  );
}
