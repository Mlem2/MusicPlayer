import { useRowIds } from "tinybase/ui-react";
import { STORE_ID } from "../app/PlaceholderData";
import { FlatList } from "react-native";
import RowDisplay from "./RowDisplay";

export default function ListDisplay() {
  const rowIds = useRowIds("music", STORE_ID);

  return (
    <FlatList
      data={rowIds}
      keyExtractor={(item) => item}
      renderItem={({ item }) => <RowDisplay rowId={item} />}
    />
  );
}
