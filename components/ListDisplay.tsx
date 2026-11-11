import { FlatList } from "react-native";
import RowDisplay from "./RowDisplay";
import { Divider } from "./ui/Divider";
import { useQueueStore } from "../stateStore/useQueueStore";

export default function ListDisplay() {
  const queue = useQueueStore((state) => state.queue);

  return (
    <FlatList
      className="flex-1"
      data={queue}
      keyExtractor={(item) => item}
      renderItem={({ item }) => <RowDisplay rowId={item} />}
      ItemSeparatorComponent={Divider}
      contentContainerStyle={{ paddingTop: 8, paddingBottom: 8 }}
      showsVerticalScrollIndicator={false}
    />
  );
}
