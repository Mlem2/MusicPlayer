import { useRowIds } from "tinybase/ui-react";
import { STORE_ID } from "../app/PlaceholderData";
import { FlatList } from "react-native";
import RowDisplay from "./RowDisplay";
import { Divider } from "./ui/Divider";

export default function ListDisplay() {
  const rowIds = useRowIds("music", STORE_ID);

  return (
    <FlatList
      className="flex-1"
      data={rowIds}
      keyExtractor={(item) => item}
      renderItem={({ item }) => <RowDisplay rowId={item} />}
      ItemSeparatorComponent={Divider}
      contentContainerStyle={{ paddingTop: 8, paddingBottom: 8 }}
      showsVerticalScrollIndicator={false}
    />
  );
}
